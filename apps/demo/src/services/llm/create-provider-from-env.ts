import type { LlmProvider } from "./provider-interface.js";
import { createOllamaProvider, getOllamaConfigFromEnv } from "./ollama-provider.js";
import { createOpenAiProvider, getOpenAiConfigFromEnv } from "./openai-provider.js";

/**
 * Detect whether an OpenAI-compatible API key is available in the environment.
 *
 * In a Vite app, browser-side env vars are exposed on `import.meta.env` with the
 * `VITE_` prefix. We check that path first since it covers the primary deployment
 * scenario. Falls back to `process.env` for SSR / test contexts.
 */
const hasOpenAiApiKey = (): boolean => {
  // Vite browser context: import.meta.env is always available at build time
  try {
    if (import.meta.env?.VITE_OPENAI_API_KEY) {
      return true;
    }
  } catch {
    // import.meta.env may not exist in Node/test contexts without Vite transform
  }

  // Node / SSR context
  if (typeof process !== "undefined" && (process.env.OPENAI_API_KEY || process.env.VITE_OPENAI_API_KEY)) {
    return true;
  }

  return false;
};

/**
 * Create an LLM provider based on environment configuration.
 *
 * Selection logic:
 * - If an OpenAI API key is detected in the environment, creates an OpenAI-compatible
 *   provider using the configured base URL and model.
 * - Otherwise, falls back to a local Ollama provider.
 *
 * This allows the demo app to switch between providers purely through environment
 * variables without any code changes.
 */
const createProviderFromEnv = (): LlmProvider => {
  if (hasOpenAiApiKey()) {
    return createOpenAiProvider(getOpenAiConfigFromEnv());
  }
  return createOllamaProvider(getOllamaConfigFromEnv());
};

export { createProviderFromEnv, hasOpenAiApiKey };
