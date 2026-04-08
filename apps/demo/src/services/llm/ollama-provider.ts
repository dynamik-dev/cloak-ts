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
 * Schema for Ollama-specific configuration.
 * Extends the base provider config with Ollama defaults.
 */
const OllamaProviderConfigSchema = LlmProviderConfigSchema.extend({
  baseUrl: z.string().url().default("http://localhost:11434"),
  model: z.string().default("qwen3:8b"),
});
type OllamaProviderConfig = z.infer<typeof OllamaProviderConfigSchema>;

/**
 * Schema for Ollama API chat request body.
 */
const OllamaApiRequestSchema = z.object({
  model: z.string(),
  messages: z.array(ChatMessageSchema),
  stream: z.literal(false),
  options: z
    .object({
      temperature: z.number().min(0).max(2).optional(),
      num_predict: z.number().positive().optional(),
      stop: z.array(z.string()).optional(),
    })
    .optional(),
});
type OllamaApiRequest = z.infer<typeof OllamaApiRequestSchema>;

/**
 * Schema for Ollama API chat response.
 */
const OllamaApiResponseSchema = z.object({
  model: z.string(),
  message: z.object({
    role: z.string(),
    content: z.string(),
  }),
  done: z.boolean(),
});
type OllamaApiResponse = z.infer<typeof OllamaApiResponseSchema>;

/**
 * Categorize an error from fetch into an appropriate error code.
 * This enables consistent error handling across different failure modes.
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
        message: `Failed to connect to Ollama: ${error.message}`,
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
type OllamaProviderDeps = {
  fetch: FetchFunction;
};

/**
 * Default dependencies using global fetch.
 */
const defaultDeps: OllamaProviderDeps = {
  fetch: globalThis.fetch,
};

/**
 * Create an Ollama LLM provider with injectable configuration and dependencies.
 *
 * The provider handles connection errors, timeouts, and response validation
 * gracefully, returning typed error results instead of throwing.
 *
 * @param config - Partial configuration, defaults will be applied
 * @param deps - Injectable dependencies for testing
 * @returns An LlmProvider instance configured for Ollama
 */
const createOllamaProvider = (
  config?: Partial<OllamaProviderConfig>,
  deps: OllamaProviderDeps = defaultDeps
): LlmProvider => {
  const resolvedConfig = OllamaProviderConfigSchema.parse(config ?? {});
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

      const apiRequest: OllamaApiRequest = {
        model: resolvedConfig.model,
        messages: request.messages,
        stream: false,
        options: {
          temperature: options?.temperature ?? 0.7,
          num_predict: options?.maxTokens ?? 1024,
          stop: options?.stopSequences,
        },
      };

      const response = await fetch(`${resolvedConfig.baseUrl}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(apiRequest),
        signal: combinedSignal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const errorCode = mapHttpStatusToErrorCode(response.status);
        return createFailureResult(
          createLlmError(
            errorCode,
            `Ollama API returned status ${response.status}: ${response.statusText}`
          )
        );
      }

      const rawData = await response.json();
      const parseResult = OllamaApiResponseSchema.safeParse(rawData);

      if (!parseResult.success) {
        return createFailureResult(
          createLlmError(
            "INVALID_RESPONSE",
            `Invalid response format: ${parseResult.error.message}`
          )
        );
      }

      return createSuccessResult({
        content: stripThinkingTags(parseResult.data.message.content),
        model: parseResult.data.model,
        done: parseResult.data.done,
      });
    } catch (error) {
      clearTimeout(timeoutId);
      const { code, message } = categorizeError(error);
      return createFailureResult(createLlmError(code, message, error));
    }
  };

  return {
    name: "ollama",
    generate,
  };
};

/**
 * Get Ollama configuration from environment variables.
 * This enables configuration through environment for different deployment contexts.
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

const getOllamaConfigFromEnv = (): Partial<OllamaProviderConfig> => ({
  baseUrl: readEnv("VITE_OLLAMA_BASE_URL", "OLLAMA_BASE_URL"),
  model: readEnv("VITE_OLLAMA_MODEL", "OLLAMA_MODEL"),
});

export {
  OllamaProviderConfigSchema,
  OllamaApiRequestSchema,
  OllamaApiResponseSchema,
  createOllamaProvider,
  getOllamaConfigFromEnv,
  categorizeError,
  mapHttpStatusToErrorCode,
};

export type { OllamaProviderConfig, OllamaApiRequest, OllamaApiResponse, OllamaProviderDeps };
