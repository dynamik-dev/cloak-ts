// Provider interface - generic types for any LLM provider
export {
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
} from "./provider-interface.js";

export type {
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
} from "./provider-interface.js";

// Shared text utilities
export { stripThinkingTags } from "./text-utils.js";

// Ollama provider - concrete implementation for local Ollama
export {
  OllamaProviderConfigSchema,
  OllamaApiRequestSchema,
  OllamaApiResponseSchema,
  createOllamaProvider,
  getOllamaConfigFromEnv,
  categorizeError as categorizeOllamaError,
  mapHttpStatusToErrorCode as mapOllamaHttpStatusToErrorCode,
} from "./ollama-provider.js";

export type {
  OllamaProviderConfig,
  OllamaApiRequest,
  OllamaApiResponse,
  OllamaProviderDeps,
} from "./ollama-provider.js";

// OpenAI-compatible provider - works with OpenAI, Groq, OpenRouter, etc.
export {
  OpenAiProviderConfigSchema,
  OpenAiApiRequestSchema,
  OpenAiApiResponseSchema,
  OpenAiChoiceSchema,
  createOpenAiProvider,
  getOpenAiConfigFromEnv,
  categorizeError as categorizeOpenAiError,
  mapHttpStatusToErrorCode as mapOpenAiHttpStatusToErrorCode,
  buildHeaders as buildOpenAiHeaders,
} from "./openai-provider.js";

export type {
  OpenAiProviderConfig,
  OpenAiApiRequest,
  OpenAiApiResponse,
  OpenAiProviderDeps,
} from "./openai-provider.js";

// Provider factory - auto-select provider from environment
export { createProviderFromEnv, hasOpenAiApiKey } from "./create-provider-from-env.js";

// LLM service - high-level API for using providers
export {
  LlmServiceConfigSchema,
  LlmServiceStateSchema,
  createInitialServiceState,
  createLlmService,
  createMockProvider,
  createDelayedMockProvider,
} from "./llm-service.js";

export type {
  LlmServiceConfig,
  LlmServiceState,
  LlmService,
  LlmServiceDeps,
} from "./llm-service.js";
