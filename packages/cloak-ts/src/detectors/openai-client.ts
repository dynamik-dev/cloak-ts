import { z } from "zod";

/**
 * Schema for OpenAI-compatible API configuration.
 * Works with any provider that implements the OpenAI Chat Completions API
 * (Ollama, vLLM, LM Studio, OpenRouter, Groq, Together AI, OpenAI, etc.).
 */
const OpenAiConfigSchema = z.object({
  /** Base URL for the OpenAI-compatible API */
  baseUrl: z.string().url().default("http://localhost:11434/v1"),
  /** Model to use for generation */
  model: z.string().default("qwen3:8b"),
  /** Request timeout in milliseconds */
  timeoutMs: z.number().positive().default(30000),
  /** Optional API key for authenticated endpoints */
  apiKey: z.string().optional(),
});
type OpenAiConfig = z.infer<typeof OpenAiConfigSchema>;

/**
 * Schema for an OpenAI chat message.
 */
const OpenAiMessageSchema = z.object({
  role: z.enum(["system", "user", "assistant"]),
  content: z.string(),
});
type OpenAiMessage = z.infer<typeof OpenAiMessageSchema>;

/**
 * Schema for OpenAI chat completion request body.
 */
const OpenAiChatRequestSchema = z.object({
  model: z.string(),
  messages: z.array(OpenAiMessageSchema),
  temperature: z.number().min(0).max(2).optional(),
  max_tokens: z.number().positive().optional(),
  stream: z.literal(false),
});
type OpenAiChatRequest = z.infer<typeof OpenAiChatRequestSchema>;

/**
 * Schema for OpenAI chat completion response.
 */
const OpenAiChatResponseSchema = z.object({
  id: z.string(),
  object: z.string(),
  model: z.string(),
  choices: z.array(
    z.object({
      index: z.number(),
      message: z.object({
        role: z.string(),
        content: z.string(),
      }),
      finish_reason: z.string().optional(),
    })
  ),
  usage: z
    .object({
      prompt_tokens: z.number(),
      completion_tokens: z.number(),
      total_tokens: z.number(),
    })
    .optional(),
});
type OpenAiChatResponse = z.infer<typeof OpenAiChatResponseSchema>;

/**
 * Schema for OpenAI client error.
 */
const OpenAiClientErrorSchema = z.object({
  code: z.enum(["CONNECTION_ERROR", "TIMEOUT", "INVALID_RESPONSE", "UNKNOWN"]),
  message: z.string(),
  cause: z.unknown().optional(),
});
type OpenAiClientError = z.infer<typeof OpenAiClientErrorSchema>;

/**
 * Schema for OpenAI client result using discriminated union.
 */
const OpenAiResultSchema = z.discriminatedUnion("success", [
  z.object({
    success: z.literal(true),
    data: OpenAiChatResponseSchema,
  }),
  z.object({
    success: z.literal(false),
    error: OpenAiClientErrorSchema,
  }),
]);
type OpenAiResult = z.infer<typeof OpenAiResultSchema>;

/**
 * Options for a single generate call.
 */
type OpenAiGenerateOptions = {
  /** Messages to send to the model */
  messages: OpenAiMessage[];
  /** Sampling temperature (0-2). Defaults to 0. */
  temperature?: number;
  /** Maximum tokens to generate. Defaults to 1024. */
  maxTokens?: number;
  /** Optional AbortSignal for cancellation */
  signal?: AbortSignal;
};

/**
 * Type definition for the OpenAI-compatible client.
 */
type OpenAiClient = {
  /**
   * Generate a completion from the OpenAI-compatible API.
   *
   * @param options - Messages, optional temperature/maxTokens overrides, and signal
   * @returns Promise resolving to success with response or failure with error
   */
  generate: (options: OpenAiGenerateOptions) => Promise<OpenAiResult>;
};

/**
 * Determine error code from fetch error.
 */
const categorizeError = (error: unknown): { code: OpenAiClientError["code"]; message: string } => {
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
        message: `Failed to connect to API: ${error.message}`,
      };
    }
    return { code: "UNKNOWN", message: error.message };
  }
  return { code: "UNKNOWN", message: String(error) };
};

/**
 * Create an OpenAI-compatible API client with injectable configuration.
 *
 * The client handles connection errors, timeouts, and response validation
 * gracefully, returning typed error results instead of throwing.
 *
 * Compatible with any provider implementing the OpenAI Chat Completions API:
 * Ollama, vLLM, LM Studio, OpenRouter, Groq, Together AI, OpenAI, etc.
 *
 * @param config - Partial configuration, defaults will be applied
 * @returns An OpenAiClient instance
 */
const createOpenAiClient = (config?: Partial<OpenAiConfig>): OpenAiClient => {
  const resolvedConfig = OpenAiConfigSchema.parse(config ?? {});

  const generate = async (options: OpenAiGenerateOptions): Promise<OpenAiResult> => {
    const { messages, temperature = 0, maxTokens = 1024, signal } = options;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), resolvedConfig.timeoutMs);

    // Combine external signal with timeout signal
    const combinedSignal = signal
      ? AbortSignal.any([signal, controller.signal])
      : controller.signal;

    try {
      const requestBody: OpenAiChatRequest = {
        model: resolvedConfig.model,
        messages,
        temperature,
        max_tokens: maxTokens,
        stream: false,
      };

      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };

      if (resolvedConfig.apiKey) {
        headers["Authorization"] = `Bearer ${resolvedConfig.apiKey}`;
      }

      const response = await fetch(`${resolvedConfig.baseUrl}/chat/completions`, {
        method: "POST",
        headers,
        body: JSON.stringify(requestBody),
        signal: combinedSignal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        return {
          success: false,
          error: {
            code: "INVALID_RESPONSE",
            message: `API returned status ${response.status}: ${response.statusText}`,
          },
        };
      }

      const rawData = await response.json();
      const parseResult = OpenAiChatResponseSchema.safeParse(rawData);

      if (!parseResult.success) {
        return {
          success: false,
          error: {
            code: "INVALID_RESPONSE",
            message: `Invalid response format: ${parseResult.error.message}`,
          },
        };
      }

      return { success: true, data: parseResult.data };
    } catch (error) {
      clearTimeout(timeoutId);
      const { code, message } = categorizeError(error);
      return {
        success: false,
        error: { code, message, cause: error },
      };
    }
  };

  return { generate };
};

export {
  OpenAiConfigSchema,
  OpenAiMessageSchema,
  OpenAiChatRequestSchema,
  OpenAiChatResponseSchema,
  OpenAiClientErrorSchema,
  OpenAiResultSchema,
  createOpenAiClient,
};
export type {
  OpenAiConfig,
  OpenAiMessage,
  OpenAiChatRequest,
  OpenAiChatResponse,
  OpenAiClientError,
  OpenAiResult,
  OpenAiGenerateOptions,
  OpenAiClient,
};
