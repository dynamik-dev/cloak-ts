import { z } from "zod";
import {
  type ChatMessage,
  type LlmOptions,
  LlmOptionsSchema,
  type LlmProvider,
  type LlmResult,
  createFailureResult,
  createLlmError,
} from "./provider-interface.js";

/**
 * Schema for LLM service configuration.
 */
const LlmServiceConfigSchema = z.object({
  /** Default options to apply to all requests */
  defaultOptions: LlmOptionsSchema.optional(),
});
type LlmServiceConfig = z.infer<typeof LlmServiceConfigSchema>;

/**
 * Schema for service state to support loading state management.
 */
const LlmServiceStateSchema = z.object({
  /** Whether a request is currently in progress */
  isLoading: z.boolean(),
  /** The last error that occurred, if any */
  lastError: z.string().nullable(),
  /** The last response content, if any */
  lastResponse: z.string().nullable(),
});
type LlmServiceState = z.infer<typeof LlmServiceStateSchema>;

/**
 * Create initial service state.
 * Factory function ensures fresh state for each call.
 */
const createInitialServiceState = (): LlmServiceState => ({
  isLoading: false,
  lastError: null,
  lastResponse: null,
});

/**
 * Type definition for the LLM service.
 * The service wraps a provider with additional convenience methods.
 */
type LlmService = {
  /** The underlying provider */
  readonly provider: LlmProvider;

  /**
   * Send messages to the LLM for a chat completion.
   *
   * @param messages - Array of chat messages (conversation history)
   * @param options - Optional generation options
   * @param signal - Optional AbortSignal for cancellation
   * @returns Promise resolving to the LLM result
   */
  chat: (
    messages: ChatMessage[],
    options?: Partial<LlmOptions>,
    signal?: AbortSignal
  ) => Promise<LlmResult>;

  /**
   * Get the current service state for UI binding.
   * Note: State is computed per-call, not reactive.
   */
  getState: () => LlmServiceState;
};

/**
 * Dependencies for the LLM service.
 */
type LlmServiceDeps = {
  provider: LlmProvider;
  config?: LlmServiceConfig;
  /** Optional state update callback for reactive state management */
  onStateChange?: (state: LlmServiceState) => void;
};

/**
 * Create an LLM service with the given provider.
 *
 * The service provides a high-level API for sending cloaked text to an LLM
 * and receiving responses with tokens intact. It manages loading state
 * and error handling.
 *
 * @param deps - The service dependencies including the provider
 * @returns An LlmService instance
 */
const createLlmService = (deps: LlmServiceDeps): LlmService => {
  const { provider, config, onStateChange } = deps;
  const defaultOptions = config?.defaultOptions;

  // Mutable state for tracking service status
  let currentState = createInitialServiceState();

  const updateState = (updates: Partial<LlmServiceState>): void => {
    currentState = { ...currentState, ...updates };
    onStateChange?.(currentState);
  };

  const mergeOptions = (options?: Partial<LlmOptions>): LlmOptions | undefined => {
    if (!defaultOptions && !options) return undefined;
    return LlmOptionsSchema.parse({
      ...defaultOptions,
      ...options,
    });
  };

  const chat = async (
    messages: ChatMessage[],
    options?: Partial<LlmOptions>,
    signal?: AbortSignal
  ): Promise<LlmResult> => {
    // Validate that we have at least one message
    if (messages.length === 0) {
      return createFailureResult(createLlmError("INVALID_REQUEST", "Messages cannot be empty"));
    }

    updateState({ isLoading: true, lastError: null });

    try {
      const result = await provider.generate(
        {
          messages,
          options: mergeOptions(options),
        },
        signal
      );

      if (result.success) {
        updateState({
          isLoading: false,
          lastResponse: result.data.content,
          lastError: null,
        });
      } else {
        updateState({
          isLoading: false,
          lastError: result.error.message,
        });
      }

      return result;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      updateState({
        isLoading: false,
        lastError: errorMessage,
      });

      return createFailureResult(createLlmError("UNKNOWN", errorMessage, error));
    }
  };

  const getState = (): LlmServiceState => ({ ...currentState });

  return {
    provider,
    chat,
    getState,
  };
};

/**
 * Create a mock provider for testing purposes.
 * Returns configurable responses without making network calls.
 */
const createMockProvider = (mockResponse: LlmResult, name = "mock"): LlmProvider => ({
  name,
  generate: async () => mockResponse,
});

/**
 * Create a mock provider that simulates delay.
 */
const createDelayedMockProvider = (
  mockResponse: LlmResult,
  delayMs: number,
  name = "delayed-mock"
): LlmProvider => ({
  name,
  generate: async (_request, signal) => {
    return new Promise((resolve, reject) => {
      const timeoutId = setTimeout(() => resolve(mockResponse), delayMs);

      signal?.addEventListener("abort", () => {
        clearTimeout(timeoutId);
        reject(new DOMException("Aborted", "AbortError"));
      });
    });
  },
});

export {
  LlmServiceConfigSchema,
  LlmServiceStateSchema,
  createInitialServiceState,
  createLlmService,
  createMockProvider,
  createDelayedMockProvider,
};

export type { LlmServiceConfig, LlmServiceState, LlmService, LlmServiceDeps };
