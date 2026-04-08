// Core
export {
  createCloak,
  makeCloak,
  setCloakResolver,
  clearCloakResolver,
  getDefaultStore,
  setDefaultStore,
  resetDefaultStore,
} from "./cloak.js";
export type { CloakConfig, DetectionFilter, Cloak } from "./cloak.js";

// Helper functions
export { cloak, uncloak } from "./helpers.js";

// Stores
export {
  createArrayStore,
  createLocalStorageStore,
  PlaceholderMapSchema,
} from "./stores/index.js";
export type { LocalStorageStoreOptions, PlaceholderMap, Store } from "./stores/index.js";

// Placeholder generators
export {
  createPlaceholderGenerator,
  GenerateResultSchema,
  ParsedPlaceholdersSchema,
  PLACEHOLDER_PATTERN,
} from "./placeholder-generator/index.js";
export type {
  PlaceholderGeneratorConfig,
  GenerateResult,
  ParsedPlaceholders,
  PlaceholderGenerator,
} from "./placeholder-generator/index.js";

// Detectors
export {
  createEmailDetector,
  createSsnDetector,
  createIpAddressDetector,
  createPatternDetector,
  DetectionSchema,
  // Async detector schemas
  AsyncDetectionSchema,
  ObfuscatedEmailDetectionSchema,
  AsyncDetectorErrorSchema,
  AsyncDetectionResultSchema,
  // OpenAI-compatible client
  OpenAiConfigSchema,
  OpenAiMessageSchema,
  OpenAiChatRequestSchema,
  OpenAiChatResponseSchema,
  OpenAiClientErrorSchema,
  OpenAiResultSchema,
  createOpenAiClient,
  // OpenAI obfuscated email detector
  OpenAiObfuscatedEmailDetectorConfigSchema,
  createOpenAiObfuscatedEmailDetector,
  createOpenAiObfuscatedEmailDetectorWithClient,
  parseOpenAiResponse,
  DETECTION_PROMPT,
} from "./detectors/index.js";
export type {
  PatternDetectorConfig,
  Detection,
  Detector,
  // Async detector types
  AsyncDetection,
  ObfuscatedEmailDetection,
  AsyncDetectorError,
  AsyncDetectionResult,
  AsyncDetector,
  // OpenAI-compatible client types
  OpenAiConfig,
  OpenAiMessage,
  OpenAiChatRequest,
  OpenAiChatResponse,
  OpenAiClientError,
  OpenAiResult,
  OpenAiGenerateOptions,
  OpenAiClient,
  // OpenAI detector config type
  OpenAiObfuscatedEmailDetectorConfig,
} from "./detectors/index.js";

// Prompts
export {
  CLOAK_SYSTEM_PROMPT,
  createCloakSystemPrompt,
  CloakSystemPromptOptionsSchema,
} from "./prompts/index.js";
export type { CloakSystemPromptOptions } from "./prompts/index.js";

const VERSION = "0.0.0";

export { VERSION };
