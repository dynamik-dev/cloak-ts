export { createEmailDetector } from "./email-detector.js";
export { createSsnDetector } from "./ssn-detector.js";
export { createIpAddressDetector } from "./ip-address-detector.js";
export { createPatternDetector } from "./pattern-detector.js";
export type { PatternDetectorConfig } from "./pattern-detector.js";
export { DetectionSchema } from "./detector-interface.js";
export type { Detection, Detector } from "./detector-interface.js";

// Async detector types
export {
  AsyncDetectionSchema,
  ObfuscatedEmailDetectionSchema,
  AsyncDetectorErrorSchema,
  AsyncDetectionResultSchema,
} from "./async-detector-interface.js";
export type {
  AsyncDetection,
  ObfuscatedEmailDetection,
  AsyncDetectorError,
  AsyncDetectionResult,
  AsyncDetector,
} from "./async-detector-interface.js";

// OpenAI-compatible client
export {
  OpenAiConfigSchema,
  OpenAiMessageSchema,
  OpenAiChatRequestSchema,
  OpenAiChatResponseSchema,
  OpenAiClientErrorSchema,
  OpenAiResultSchema,
  createOpenAiClient,
} from "./openai-client.js";
export type {
  OpenAiConfig,
  OpenAiMessage,
  OpenAiChatRequest,
  OpenAiChatResponse,
  OpenAiClientError,
  OpenAiResult,
  OpenAiGenerateOptions,
  OpenAiClient,
} from "./openai-client.js";

// OpenAI obfuscated email detector
export {
  OpenAiObfuscatedEmailDetectorConfigSchema,
  createOpenAiObfuscatedEmailDetector,
  createOpenAiObfuscatedEmailDetectorWithClient,
  parseOpenAiResponse,
  DETECTION_PROMPT,
} from "./openai-obfuscated-email-detector.js";
export type { OpenAiObfuscatedEmailDetectorConfig } from "./openai-obfuscated-email-detector.js";
