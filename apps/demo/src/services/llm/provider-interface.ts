import { z } from "zod";

/**
 * Schema for a chat message role.
 */
const ChatMessageRoleSchema = z.enum(["system", "user", "assistant"]);
type ChatMessageRole = z.infer<typeof ChatMessageRoleSchema>;

/**
 * Schema for a chat message.
 */
const ChatMessageSchema = z.object({
  role: ChatMessageRoleSchema,
  content: z.string(),
});
type ChatMessage = z.infer<typeof ChatMessageSchema>;

/**
 * Schema for LLM generation options.
 * These options control the behavior of text generation.
 */
const LlmOptionsSchema = z.object({
  /** Temperature controls randomness: 0 is deterministic, higher values increase creativity */
  temperature: z.number().min(0).max(2).default(0.7),
  /** Maximum number of tokens to generate */
  maxTokens: z.number().positive().default(1024),
  /** Stop sequences that will halt generation */
  stopSequences: z.array(z.string()).optional(),
});
type LlmOptions = z.infer<typeof LlmOptionsSchema>;
/** Input type for options (allows partial values since schema has defaults) */
type LlmOptionsInput = z.input<typeof LlmOptionsSchema>;

/**
 * Schema for LLM request input.
 * Supports both single prompt and message array for chat.
 */
const LlmRequestSchema = z.object({
  /** Chat messages for conversation context */
  messages: z.array(ChatMessageSchema).min(1),
  /** Optional generation options */
  options: LlmOptionsSchema.optional(),
});
type LlmRequest = z.infer<typeof LlmRequestSchema>;
/** Input type for request (allows partial options since schema has defaults) */
type LlmRequestInput = z.input<typeof LlmRequestSchema>;

/**
 * Schema for successful LLM response.
 */
const LlmResponseSchema = z.object({
  /** The generated text response */
  content: z.string(),
  /** Model identifier that generated the response */
  model: z.string(),
  /** Whether the generation completed normally */
  done: z.boolean(),
});
type LlmResponse = z.infer<typeof LlmResponseSchema>;

/**
 * Schema for LLM error codes.
 * These codes help consumers categorize and handle errors appropriately.
 */
const LlmErrorCodeSchema = z.enum([
  "CONNECTION_ERROR",
  "TIMEOUT",
  "INVALID_RESPONSE",
  "RATE_LIMITED",
  "MODEL_NOT_FOUND",
  "INVALID_REQUEST",
  "UNKNOWN",
]);
type LlmErrorCode = z.infer<typeof LlmErrorCodeSchema>;

/**
 * Schema for LLM error details.
 */
const LlmErrorSchema = z.object({
  /** Error code for programmatic handling */
  code: LlmErrorCodeSchema,
  /** Human-readable error message */
  message: z.string(),
  /** Original error cause for debugging */
  cause: z.unknown().optional(),
});
type LlmError = z.infer<typeof LlmErrorSchema>;

/**
 * Schema for LLM result using discriminated union.
 * This pattern ensures type-safe handling of success and failure cases.
 */
const LlmResultSchema = z.discriminatedUnion("success", [
  z.object({
    success: z.literal(true),
    data: LlmResponseSchema,
  }),
  z.object({
    success: z.literal(false),
    error: LlmErrorSchema,
  }),
]);
type LlmResult = z.infer<typeof LlmResultSchema>;

/**
 * Type definition for an LLM provider.
 * Providers implement this interface to enable swappable LLM backends.
 */
type LlmProvider = {
  /** Human-readable name of this provider */
  readonly name: string;

  /**
   * Generate a completion from the LLM.
   *
   * @param request - The request containing prompt and options
   * @param signal - Optional AbortSignal for cancellation
   * @returns Promise resolving to success with response or failure with error
   */
  generate: (request: LlmRequestInput, signal?: AbortSignal) => Promise<LlmResult>;
};

/**
 * Schema for provider configuration shared across providers.
 */
const LlmProviderConfigSchema = z.object({
  /** Base URL for the API endpoint */
  baseUrl: z.string().url(),
  /** Model identifier to use */
  model: z.string(),
  /** Request timeout in milliseconds */
  timeoutMs: z.number().positive().default(30000),
});
type LlmProviderConfig = z.infer<typeof LlmProviderConfigSchema>;

/**
 * Factory function type for creating LLM providers.
 * This enables dependency injection and testability.
 */
type CreateLlmProvider<TConfig extends LlmProviderConfig> = (
  config?: Partial<TConfig>
) => LlmProvider;

/**
 * Helper to create a success result.
 */
const createSuccessResult = (data: LlmResponse): LlmResult => ({
  success: true,
  data,
});

/**
 * Helper to create a failure result.
 */
const createFailureResult = (error: LlmError): LlmResult => ({
  success: false,
  error,
});

/**
 * Helper to create an error object.
 */
const createLlmError = (code: LlmErrorCode, message: string, cause?: unknown): LlmError => ({
  code,
  message,
  cause,
});

export {
  ChatMessageRoleSchema,
  ChatMessageSchema,
  LlmOptionsSchema,
  LlmRequestSchema,
  LlmResponseSchema,
  LlmErrorCodeSchema,
  LlmErrorSchema,
  LlmResultSchema,
  LlmProviderConfigSchema,
  createSuccessResult,
  createFailureResult,
  createLlmError,
};

export type {
  ChatMessageRole,
  ChatMessage,
  LlmOptions,
  LlmOptionsInput,
  LlmRequest,
  LlmRequestInput,
  LlmResponse,
  LlmErrorCode,
  LlmError,
  LlmResult,
  LlmProvider,
  LlmProviderConfig,
  CreateLlmProvider,
};
