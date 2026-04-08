import { z } from "zod";
import {
  ChatMessageSchema,
  type LlmErrorCode,
  type LlmProvider,
  LlmProviderConfigSchema,
  type LlmRequestInput,
  type LlmResult,
  createFailureResult,
  createLlmError,
  createSuccessResult,
} from "./provider-interface.js";
import { stripThinkingTags } from "./text-utils.js";

/**
 * Schema for OpenAI-compatible provider configuration.
 * Extends the base provider config with OpenAI defaults and an optional API key.
 */
const OpenAiProviderConfigSchema = LlmProviderConfigSchema.extend({
  baseUrl: z.string().url().default("https://api.openai.com/v1"),
  model: z.string().default("gpt-4o-mini"),
  apiKey: z.string().optional(),
});
type OpenAiProviderConfig = z.infer<typeof OpenAiProviderConfigSchema>;

/**
 * Schema for OpenAI chat completion request body.
 * Follows the standard OpenAI /chat/completions format, which is also used by
 * Groq, OpenRouter, and other compatible APIs.
 */
const OpenAiApiRequestSchema = z.object({
  model: z.string(),
  messages: z.array(ChatMessageSchema),
  temperature: z.number().min(0).max(2).optional(),
  max_tokens: z.number().positive().optional(),
  stop: z.union([z.string(), z.array(z.string())]).optional(),
});
type OpenAiApiRequest = z.infer<typeof OpenAiApiRequestSchema>;

/**
 * Schema for a single choice in the OpenAI chat completion response.
 */
const OpenAiChoiceSchema = z.object({
  message: z.object({
    role: z.string(),
    content: z.string().nullable(),
  }),
  finish_reason: z.string().nullable(),
});

/**
 * Schema for OpenAI chat completion response.
 * Validates only the fields we actually consume so the provider stays
 * compatible with any API that returns the standard shape.
 */
const OpenAiApiResponseSchema = z.object({
  model: z.string(),
  choices: z.array(OpenAiChoiceSchema).min(1),
});
type OpenAiApiResponse = z.infer<typeof OpenAiApiResponseSchema>;

/**
 * Categorize an error from fetch into an appropriate error code.
 * Mirrors the Ollama provider's approach for consistent error handling.
 */
const categorizeError = (error: unknown): { code: LlmErrorCode; message: string } => {
  if (error instanceof Error) {
    if (error.name === "AbortError") {
      return { code: "TIMEOUT", message: "Request was aborted or timed out" };
    }
    if (
      error.message.includes("ECONNREFUSED") ||
      error.message.includes("fetch failed") ||
      error.message.includes("network")
    ) {
      return {
        code: "CONNECTION_ERROR",
        message: `Failed to connect to OpenAI-compatible API: ${error.message}`,
      };
    }
    return { code: "UNKNOWN", message: error.message };
  }
  return { code: "UNKNOWN", message: String(error) };
};

/**
 * Map HTTP status codes to appropriate error codes.
 */
const mapHttpStatusToErrorCode = (status: number): LlmErrorCode => {
  if (status === 401) return "INVALID_REQUEST";
  if (status === 429) return "RATE_LIMITED";
  if (status === 404) return "MODEL_NOT_FOUND";
  if (status === 400) return "INVALID_REQUEST";
  return "INVALID_RESPONSE";
};

/**
 * Type for the fetch function to enable dependency injection in tests.
 */
type FetchFunction = typeof globalThis.fetch;

/**
 * Dependencies that can be injected for testing.
 */
type OpenAiProviderDeps = {
  fetch: FetchFunction;
};

/**
 * Default dependencies using global fetch.
 */
const defaultDeps: OpenAiProviderDeps = {
  fetch: globalThis.fetch,
};

/**
 * Build the headers for an OpenAI-compatible API request.
 * Includes the Authorization bearer token only when an API key is provided.
 */
const buildHeaders = (apiKey: string | undefined): Record<string, string> => {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (apiKey) {
    headers["Authorization"] = `Bearer ${apiKey}`;
  }
  return headers;
};

/**
 * Create an OpenAI-compatible LLM provider with injectable configuration and dependencies.
 *
 * This provider works with any API that implements the OpenAI chat completions
 * interface, including OpenAI itself, Groq, OpenRouter, and others.
 *
 * @param config - Partial configuration, defaults will be applied
 * @param deps - Injectable dependencies for testing
 * @returns An LlmProvider instance configured for OpenAI-compatible APIs
 */
const createOpenAiProvider = (
  config?: Partial<OpenAiProviderConfig>,
  deps: OpenAiProviderDeps = defaultDeps,
): LlmProvider => {
  const resolvedConfig = OpenAiProviderConfigSchema.parse(config ?? {});
  const { fetch } = deps;

  const generate = async (request: LlmRequestInput, signal?: AbortSignal): Promise<LlmResult> => {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), resolvedConfig.timeoutMs);

    // Combine external signal with timeout signal for comprehensive cancellation
    const combinedSignal = signal
      ? AbortSignal.any([signal, controller.signal])
      : controller.signal;

    try {
      const options = request.options;

      const apiRequest: OpenAiApiRequest = {
        model: resolvedConfig.model,
        messages: request.messages,
        temperature: options?.temperature ?? 0.7,
        max_tokens: options?.maxTokens ?? 1024,
        stop: options?.stopSequences,
      };

      const response = await fetch(`${resolvedConfig.baseUrl}/chat/completions`, {
        method: "POST",
        headers: buildHeaders(resolvedConfig.apiKey),
        body: JSON.stringify(apiRequest),
        signal: combinedSignal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const errorCode = mapHttpStatusToErrorCode(response.status);
        return createFailureResult(
          createLlmError(
            errorCode,
            `OpenAI API returned status ${response.status}: ${response.statusText}`,
          ),
        );
      }

      const rawData = await response.json();
      const parseResult = OpenAiApiResponseSchema.safeParse(rawData);

      if (!parseResult.success) {
        return createFailureResult(
          createLlmError(
            "INVALID_RESPONSE",
            `Invalid response format: ${parseResult.error.message}`,
          ),
        );
      }

      const choice = parseResult.data.choices[0];
      const content = choice?.message.content ?? "";
      const done = choice?.finish_reason === "stop";

      return createSuccessResult({
        content: stripThinkingTags(content),
        model: parseResult.data.model,
        done,
      });
    } catch (error) {
      clearTimeout(timeoutId);
      const { code, message } = categorizeError(error);
      return createFailureResult(createLlmError(code, message, error));
    }
  };

  return {
    name: "openai",
    generate,
  };
};

/**
 * Get OpenAI-compatible configuration from environment variables.
 *
 * Supports both Node-style `process.env` and Vite-style `import.meta.env` lookups.
 * The `VITE_` prefix variants are checked as fallbacks when the standard names
 * are not set, since Vite requires the prefix for browser-side env vars.
 */
/**
 * Read a single env var, checking Vite's import.meta.env first (browser),
 * then falling back to process.env (Node / SSR / tests).
 */
const readEnv = (viteKey: string, nodeKey: string): string | undefined => {
  try {
    const viteVal = import.meta.env?.[viteKey];
    if (viteVal) return viteVal;
  } catch {
    // import.meta.env may not exist outside Vite
  }
  if (typeof process !== "undefined") {
    return process.env[nodeKey] ?? process.env[viteKey];
  }
  return undefined;
};

const getOpenAiConfigFromEnv = (): Partial<OpenAiProviderConfig> => ({
  apiKey: readEnv("VITE_OPENAI_API_KEY", "OPENAI_API_KEY"),
  baseUrl: readEnv("VITE_OPENAI_BASE_URL", "OPENAI_BASE_URL"),
  model: readEnv("VITE_OPENAI_MODEL", "OPENAI_MODEL"),
});

export {
  OpenAiProviderConfigSchema,
  OpenAiApiRequestSchema,
  OpenAiApiResponseSchema,
  OpenAiChoiceSchema,
  createOpenAiProvider,
  getOpenAiConfigFromEnv,
  categorizeError,
  mapHttpStatusToErrorCode,
  buildHeaders,
};

export type { OpenAiProviderConfig, OpenAiApiRequest, OpenAiApiResponse, OpenAiProviderDeps };
