import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Mock the provider factory functions so we can verify which one gets called
// without needing actual network connectivity
vi.mock("../ollama-provider.js", () => ({
  createOllamaProvider: vi.fn(() => ({ name: "ollama", generate: vi.fn() })),
  getOllamaConfigFromEnv: vi.fn(() => ({})),
}));

vi.mock("../openai-provider.js", () => ({
  createOpenAiProvider: vi.fn(() => ({ name: "openai", generate: vi.fn() })),
  getOpenAiConfigFromEnv: vi.fn(() => ({ apiKey: "sk-test" })),
}));

import { createProviderFromEnv, hasOpenAiApiKey } from "../create-provider-from-env.js";
import { createOllamaProvider, getOllamaConfigFromEnv } from "../ollama-provider.js";
import { createOpenAiProvider, getOpenAiConfigFromEnv } from "../openai-provider.js";

describe("hasOpenAiApiKey", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    vi.resetModules();
    process.env = { ...originalEnv };
    // Clear any VITE env vars that might leak in
    delete process.env.OPENAI_API_KEY;
    delete process.env.VITE_OPENAI_API_KEY;
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  it("should return true when OPENAI_API_KEY is set", () => {
    process.env.OPENAI_API_KEY = "sk-test-key";

    expect(hasOpenAiApiKey()).toBe(true);
  });

  it("should return true when VITE_OPENAI_API_KEY is set via process.env", () => {
    process.env.VITE_OPENAI_API_KEY = "sk-vite-key";

    expect(hasOpenAiApiKey()).toBe(true);
  });

  it("should return false when no API key env vars are set", () => {
    expect(hasOpenAiApiKey()).toBe(false);
  });

  it("should return false when env vars are empty strings", () => {
    process.env.OPENAI_API_KEY = "";
    process.env.VITE_OPENAI_API_KEY = "";

    expect(hasOpenAiApiKey()).toBe(false);
  });
});

describe("createProviderFromEnv", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env = { ...originalEnv };
    delete process.env.OPENAI_API_KEY;
    delete process.env.VITE_OPENAI_API_KEY;
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  it("should create an OpenAI provider when API key is available", () => {
    process.env.OPENAI_API_KEY = "sk-test-key";

    const provider = createProviderFromEnv();

    expect(provider.name).toBe("openai");
    expect(createOpenAiProvider).toHaveBeenCalledTimes(1);
    expect(getOpenAiConfigFromEnv).toHaveBeenCalledTimes(1);
    expect(createOllamaProvider).not.toHaveBeenCalled();
  });

  it("should create an Ollama provider when no API key is available", () => {
    const provider = createProviderFromEnv();

    expect(provider.name).toBe("ollama");
    expect(createOllamaProvider).toHaveBeenCalledTimes(1);
    expect(getOllamaConfigFromEnv).toHaveBeenCalledTimes(1);
    expect(createOpenAiProvider).not.toHaveBeenCalled();
  });

  it("should pass env config to OpenAI provider factory", () => {
    process.env.OPENAI_API_KEY = "sk-test-key";

    createProviderFromEnv();

    expect(getOpenAiConfigFromEnv).toHaveBeenCalledTimes(1);
    expect(createOpenAiProvider).toHaveBeenCalledWith(
      expect.objectContaining({ apiKey: "sk-test" }),
    );
  });

  it("should pass env config to Ollama provider factory", () => {
    createProviderFromEnv();

    expect(getOllamaConfigFromEnv).toHaveBeenCalledTimes(1);
    expect(createOllamaProvider).toHaveBeenCalledWith(expect.objectContaining({}));
  });

  it("should return a provider with a generate function", () => {
    const provider = createProviderFromEnv();

    expect(provider.generate).toBeInstanceOf(Function);
  });

  it("should prefer VITE_OPENAI_API_KEY when OPENAI_API_KEY is not set", () => {
    process.env.VITE_OPENAI_API_KEY = "sk-vite-key";

    const provider = createProviderFromEnv();

    expect(provider.name).toBe("openai");
    expect(createOpenAiProvider).toHaveBeenCalledTimes(1);
  });
});
