import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  OllamaApiRequestSchema,
  OllamaApiResponseSchema,
  OllamaProviderConfigSchema,
  categorizeError,
  createOllamaProvider,
  getOllamaConfigFromEnv,
  mapHttpStatusToErrorCode,
} from "../ollama-provider.js";
import type { ChatMessage } from "../provider-interface.js";

// Helper to create a simple user message
const userMessage = (content: string): ChatMessage => ({ role: "user", content });

describe("OllamaProviderConfigSchema", () => {
  it("should apply default values", () => {
    const result = OllamaProviderConfigSchema.parse({});

    expect(result.baseUrl).toBe("http://localhost:11434");
    expect(result.model).toBe("qwen3:8b");
    expect(result.timeoutMs).toBe(30000);
  });

  it("should allow custom baseUrl", () => {
    const result = OllamaProviderConfigSchema.parse({
      baseUrl: "http://custom:8080",
    });

    expect(result.baseUrl).toBe("http://custom:8080");
  });

  it("should allow custom model", () => {
    const result = OllamaProviderConfigSchema.parse({
      model: "llama2",
    });

    expect(result.model).toBe("llama2");
  });

  it("should allow custom timeout", () => {
    const result = OllamaProviderConfigSchema.parse({
      timeoutMs: 60000,
    });

    expect(result.timeoutMs).toBe(60000);
  });

  it("should reject invalid URL", () => {
    expect(() => OllamaProviderConfigSchema.parse({ baseUrl: "not-a-url" })).toThrow();
  });

  it("should reject non-positive timeout", () => {
    expect(() => OllamaProviderConfigSchema.parse({ timeoutMs: 0 })).toThrow();
  });
});

describe("OllamaApiRequestSchema", () => {
  it("should validate a complete request", () => {
    const request = {
      model: "qwen3:8b",
      messages: [{ role: "user" as const, content: "Hello" }],
      stream: false as const,
      options: {
        temperature: 0.5,
        num_predict: 512,
        stop: ["END"],
      },
    };

    const result = OllamaApiRequestSchema.parse(request);

    expect(result).toEqual(request);
  });

  it("should validate request without options", () => {
    const result = OllamaApiRequestSchema.parse({
      model: "qwen3:8b",
      messages: [{ role: "user", content: "Hello" }],
      stream: false,
    });

    expect(result.options).toBeUndefined();
  });

  it("should validate multi-turn conversation", () => {
    const result = OllamaApiRequestSchema.parse({
      model: "qwen3:8b",
      messages: [
        { role: "user", content: "Hello" },
        { role: "assistant", content: "Hi!" },
        { role: "user", content: "How are you?" },
      ],
      stream: false,
    });

    expect(result.messages).toHaveLength(3);
  });

  it("should reject non-false stream value", () => {
    expect(() =>
      OllamaApiRequestSchema.parse({
        model: "qwen3:8b",
        messages: [{ role: "user", content: "Hello" }],
        stream: true,
      })
    ).toThrow();
  });

  it("should reject missing model", () => {
    expect(() =>
      OllamaApiRequestSchema.parse({
        messages: [{ role: "user", content: "Hello" }],
        stream: false,
      })
    ).toThrow();
  });

  it("should reject missing messages", () => {
    expect(() =>
      OllamaApiRequestSchema.parse({
        model: "qwen3:8b",
        stream: false,
      })
    ).toThrow();
  });
});

describe("OllamaApiResponseSchema", () => {
  it("should validate a complete response", () => {
    const response = {
      model: "qwen3:8b",
      message: { role: "assistant", content: "Hello, world!" },
      done: true,
    };

    const result = OllamaApiResponseSchema.parse(response);

    expect(result).toEqual(response);
  });

  it("should reject response without model", () => {
    expect(() =>
      OllamaApiResponseSchema.parse({
        message: { role: "assistant", content: "Hello" },
        done: true,
      })
    ).toThrow();
  });

  it("should reject response without message field", () => {
    expect(() =>
      OllamaApiResponseSchema.parse({
        model: "qwen3:8b",
        done: true,
      })
    ).toThrow();
  });

  it("should reject response without done field", () => {
    expect(() =>
      OllamaApiResponseSchema.parse({
        model: "qwen3:8b",
        message: { role: "assistant", content: "Hello" },
      })
    ).toThrow();
  });
});

describe("categorizeError", () => {
  it("should categorize AbortError as TIMEOUT", () => {
    const error = new Error("Aborted");
    error.name = "AbortError";

    const result = categorizeError(error);

    expect(result.code).toBe("TIMEOUT");
    expect(result.message).toBe("Request was aborted or timed out");
  });

  it("should categorize ECONNREFUSED as CONNECTION_ERROR", () => {
    const error = new Error("ECONNREFUSED");

    const result = categorizeError(error);

    expect(result.code).toBe("CONNECTION_ERROR");
    expect(result.message).toContain("ECONNREFUSED");
  });

  it("should categorize fetch failed as CONNECTION_ERROR", () => {
    const error = new Error("fetch failed");

    const result = categorizeError(error);

    expect(result.code).toBe("CONNECTION_ERROR");
    expect(result.message).toContain("fetch failed");
  });

  it("should categorize network error as CONNECTION_ERROR", () => {
    const error = new Error("network error occurred");

    const result = categorizeError(error);

    expect(result.code).toBe("CONNECTION_ERROR");
    expect(result.message).toContain("network");
  });

  it("should categorize other errors as UNKNOWN", () => {
    const error = new Error("Something unexpected");

    const result = categorizeError(error);

    expect(result.code).toBe("UNKNOWN");
    expect(result.message).toBe("Something unexpected");
  });

  it("should handle non-Error objects as UNKNOWN", () => {
    const result = categorizeError("string error");

    expect(result.code).toBe("UNKNOWN");
    expect(result.message).toBe("string error");
  });

  it("should handle null as UNKNOWN", () => {
    const result = categorizeError(null);

    expect(result.code).toBe("UNKNOWN");
    expect(result.message).toBe("null");
  });

  it("should handle undefined as UNKNOWN", () => {
    const result = categorizeError(undefined);

    expect(result.code).toBe("UNKNOWN");
    expect(result.message).toBe("undefined");
  });
});

describe("mapHttpStatusToErrorCode", () => {
  it("should map 429 to RATE_LIMITED", () => {
    expect(mapHttpStatusToErrorCode(429)).toBe("RATE_LIMITED");
  });

  it("should map 404 to MODEL_NOT_FOUND", () => {
    expect(mapHttpStatusToErrorCode(404)).toBe("MODEL_NOT_FOUND");
  });

  it("should map 400 to INVALID_REQUEST", () => {
    expect(mapHttpStatusToErrorCode(400)).toBe("INVALID_REQUEST");
  });

  it("should map 500 to INVALID_RESPONSE", () => {
    expect(mapHttpStatusToErrorCode(500)).toBe("INVALID_RESPONSE");
  });

  it("should map 502 to INVALID_RESPONSE", () => {
    expect(mapHttpStatusToErrorCode(502)).toBe("INVALID_RESPONSE");
  });

  it("should map 503 to INVALID_RESPONSE", () => {
    expect(mapHttpStatusToErrorCode(503)).toBe("INVALID_RESPONSE");
  });
});

describe("createOllamaProvider", () => {
  const createMockFetch = (
    response: { ok: boolean; status?: number; statusText?: string; json?: () => Promise<unknown> },
    error?: Error
  ) => {
    if (error) {
      return vi.fn().mockRejectedValue(error);
    }
    return vi.fn().mockResolvedValue({
      ok: response.ok,
      status: response.status ?? (response.ok ? 200 : 500),
      statusText: response.statusText ?? (response.ok ? "OK" : "Error"),
      json: response.json ?? (() => Promise.resolve({})),
    });
  };

  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("should create a provider with default configuration", () => {
    const mockFetch = createMockFetch({ ok: true });
    const provider = createOllamaProvider({}, { fetch: mockFetch });

    expect(provider).toBeDefined();
    expect(provider.name).toBe("ollama");
    expect(provider.generate).toBeInstanceOf(Function);
  });

  it("should create a provider with custom configuration", () => {
    const mockFetch = createMockFetch({ ok: true });
    const provider = createOllamaProvider(
      {
        baseUrl: "http://custom:8080",
        model: "custom-model",
        timeoutMs: 60000,
      },
      { fetch: mockFetch }
    );

    expect(provider).toBeDefined();
    expect(provider.name).toBe("ollama");
  });

  it("should return success result on successful API call", async () => {
    const mockResponse = {
      model: "qwen3:8b",
      message: { role: "assistant", content: "Test response" },
      done: true,
    };

    const mockFetch = createMockFetch({
      ok: true,
      json: () => Promise.resolve(mockResponse),
    });

    const provider = createOllamaProvider({}, { fetch: mockFetch });
    const resultPromise = provider.generate({ messages: [userMessage("Test prompt")] });

    await vi.runAllTimersAsync();
    const result = await resultPromise;

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.content).toBe("Test response");
      expect(result.data.model).toBe("qwen3:8b");
      expect(result.data.done).toBe(true);
    }
  });

  it("should send correct request body", async () => {
    const mockFetch = createMockFetch({
      ok: true,
      json: () =>
        Promise.resolve({
          model: "qwen3:8b",
          message: { role: "assistant", content: "Response" },
          done: true,
        }),
    });

    const provider = createOllamaProvider({ model: "custom-model" }, { fetch: mockFetch });
    const resultPromise = provider.generate({
      messages: [userMessage("Test prompt")],
      options: { temperature: 0.5, maxTokens: 500 },
    });

    await vi.runAllTimersAsync();
    await resultPromise;

    expect(mockFetch).toHaveBeenCalledWith(
      "http://localhost:11434/api/chat",
      expect.objectContaining({
        method: "POST",
        headers: { "Content-Type": "application/json" },
      })
    );

    const callArgs = mockFetch.mock.calls[0];
    const callBody = JSON.parse((callArgs?.[1] as RequestInit)?.body as string);
    expect(callBody.model).toBe("custom-model");
    expect(callBody.messages).toHaveLength(1);
    expect(callBody.messages[0].content).toBe("Test prompt");
    expect(callBody.stream).toBe(false);
    expect(callBody.options.temperature).toBe(0.5);
    expect(callBody.options.num_predict).toBe(500);
  });

  it("should use custom baseUrl in request", async () => {
    const mockFetch = createMockFetch({
      ok: true,
      json: () =>
        Promise.resolve({
          model: "qwen3:8b",
          message: { role: "assistant", content: "Response" },
          done: true,
        }),
    });

    const provider = createOllamaProvider({ baseUrl: "http://custom:8080" }, { fetch: mockFetch });
    const resultPromise = provider.generate({ messages: [userMessage("Test")] });

    await vi.runAllTimersAsync();
    await resultPromise;

    expect(mockFetch).toHaveBeenCalledWith("http://custom:8080/api/chat", expect.any(Object));
  });

  it("should include stop sequences in options", async () => {
    const mockFetch = createMockFetch({
      ok: true,
      json: () =>
        Promise.resolve({
          model: "qwen3:8b",
          message: { role: "assistant", content: "Response" },
          done: true,
        }),
    });

    const provider = createOllamaProvider({}, { fetch: mockFetch });
    const resultPromise = provider.generate({
      messages: [userMessage("Test")],
      options: { stopSequences: ["STOP", "END"] },
    });

    await vi.runAllTimersAsync();
    await resultPromise;

    const callArgs = mockFetch.mock.calls[0];
    const callBody = JSON.parse((callArgs?.[1] as RequestInit)?.body as string);
    expect(callBody.options.stop).toEqual(["STOP", "END"]);
  });

  it("should return error result on non-ok HTTP response", async () => {
    const mockFetch = createMockFetch({
      ok: false,
      status: 500,
      statusText: "Internal Server Error",
    });

    const provider = createOllamaProvider({}, { fetch: mockFetch });
    const resultPromise = provider.generate({ messages: [userMessage("Test")] });

    await vi.runAllTimersAsync();
    const result = await resultPromise;

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.code).toBe("INVALID_RESPONSE");
      expect(result.error.message).toContain("500");
    }
  });

  it("should return RATE_LIMITED on 429 response", async () => {
    const mockFetch = createMockFetch({
      ok: false,
      status: 429,
      statusText: "Too Many Requests",
    });

    const provider = createOllamaProvider({}, { fetch: mockFetch });
    const resultPromise = provider.generate({ messages: [userMessage("Test")] });

    await vi.runAllTimersAsync();
    const result = await resultPromise;

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.code).toBe("RATE_LIMITED");
    }
  });

  it("should return MODEL_NOT_FOUND on 404 response", async () => {
    const mockFetch = createMockFetch({
      ok: false,
      status: 404,
      statusText: "Not Found",
    });

    const provider = createOllamaProvider({}, { fetch: mockFetch });
    const resultPromise = provider.generate({ messages: [userMessage("Test")] });

    await vi.runAllTimersAsync();
    const result = await resultPromise;

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.code).toBe("MODEL_NOT_FOUND");
    }
  });

  it("should return INVALID_REQUEST on 400 response", async () => {
    const mockFetch = createMockFetch({
      ok: false,
      status: 400,
      statusText: "Bad Request",
    });

    const provider = createOllamaProvider({}, { fetch: mockFetch });
    const resultPromise = provider.generate({ messages: [userMessage("Test")] });

    await vi.runAllTimersAsync();
    const result = await resultPromise;

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.code).toBe("INVALID_REQUEST");
    }
  });

  it("should return error result on invalid response format", async () => {
    const mockFetch = createMockFetch({
      ok: true,
      json: () => Promise.resolve({ invalid: "response" }),
    });

    const provider = createOllamaProvider({}, { fetch: mockFetch });
    const resultPromise = provider.generate({ messages: [userMessage("Test")] });

    await vi.runAllTimersAsync();
    const result = await resultPromise;

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.code).toBe("INVALID_RESPONSE");
      expect(result.error.message).toContain("Invalid response format");
    }
  });

  it("should return connection error on ECONNREFUSED", async () => {
    const fetchError = new Error("ECONNREFUSED");
    const mockFetch = createMockFetch({ ok: false }, fetchError);

    const provider = createOllamaProvider({}, { fetch: mockFetch });
    const resultPromise = provider.generate({ messages: [userMessage("Test")] });

    await vi.runAllTimersAsync();
    const result = await resultPromise;

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.code).toBe("CONNECTION_ERROR");
      expect(result.error.cause).toBe(fetchError);
    }
  });

  it("should return connection error on fetch failed", async () => {
    const fetchError = new Error("fetch failed");
    const mockFetch = createMockFetch({ ok: false }, fetchError);

    const provider = createOllamaProvider({}, { fetch: mockFetch });
    const resultPromise = provider.generate({ messages: [userMessage("Test")] });

    await vi.runAllTimersAsync();
    const result = await resultPromise;

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.code).toBe("CONNECTION_ERROR");
    }
  });

  it("should return timeout error on abort", async () => {
    const abortError = new Error("Aborted");
    abortError.name = "AbortError";
    const mockFetch = createMockFetch({ ok: false }, abortError);

    const provider = createOllamaProvider({}, { fetch: mockFetch });
    const resultPromise = provider.generate({ messages: [userMessage("Test")] });

    await vi.runAllTimersAsync();
    const result = await resultPromise;

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.code).toBe("TIMEOUT");
    }
  });

  it("should return unknown error for other exceptions", async () => {
    const fetchError = new Error("Unexpected error");
    const mockFetch = createMockFetch({ ok: false }, fetchError);

    const provider = createOllamaProvider({}, { fetch: mockFetch });
    const resultPromise = provider.generate({ messages: [userMessage("Test")] });

    await vi.runAllTimersAsync();
    const result = await resultPromise;

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.code).toBe("UNKNOWN");
      expect(result.error.message).toBe("Unexpected error");
    }
  });

  it("should create independent provider instances", () => {
    const mockFetch = createMockFetch({ ok: true });
    const provider1 = createOllamaProvider({}, { fetch: mockFetch });
    const provider2 = createOllamaProvider({}, { fetch: mockFetch });

    expect(provider1).not.toBe(provider2);
  });

  it("should use default options when not provided", async () => {
    const mockFetch = createMockFetch({
      ok: true,
      json: () =>
        Promise.resolve({
          model: "qwen3:8b",
          message: { role: "assistant", content: "Response" },
          done: true,
        }),
    });

    const provider = createOllamaProvider({}, { fetch: mockFetch });
    const resultPromise = provider.generate({ messages: [userMessage("Test")] });

    await vi.runAllTimersAsync();
    await resultPromise;

    const callArgs = mockFetch.mock.calls[0];
    const callBody = JSON.parse((callArgs?.[1] as RequestInit)?.body as string);
    expect(callBody.options.temperature).toBe(0.7);
    expect(callBody.options.num_predict).toBe(1024);
  });
});

describe("getOllamaConfigFromEnv", () => {
  const originalEnv = process.env;
  const originalMetaEnv = { ...import.meta.env };

  beforeEach(() => {
    vi.resetModules();
    process.env = { ...originalEnv };
    // Clear Vite env vars so process.env values are used in tests
    delete import.meta.env.VITE_OLLAMA_BASE_URL;
    delete import.meta.env.VITE_OLLAMA_MODEL;
  });

  afterEach(() => {
    process.env = originalEnv;
    Object.assign(import.meta.env, originalMetaEnv);
  });

  it("should return undefined values when env vars not set", () => {
    process.env.OLLAMA_BASE_URL = undefined;
    process.env.OLLAMA_MODEL = undefined;
    process.env.VITE_OLLAMA_BASE_URL = undefined;
    process.env.VITE_OLLAMA_MODEL = undefined;

    const config = getOllamaConfigFromEnv();

    expect(config.baseUrl).toBeUndefined();
    expect(config.model).toBeUndefined();
  });

  it("should read OLLAMA_BASE_URL from env", () => {
    process.env.OLLAMA_BASE_URL = "http://custom:8080";

    const config = getOllamaConfigFromEnv();

    expect(config.baseUrl).toBe("http://custom:8080");
  });

  it("should read OLLAMA_MODEL from env", () => {
    process.env.OLLAMA_MODEL = "llama2";

    const config = getOllamaConfigFromEnv();

    expect(config.model).toBe("llama2");
  });

  it("should prefer VITE_* via import.meta.env over process.env", () => {
    import.meta.env.VITE_OLLAMA_BASE_URL = "http://vite:8080";
    process.env.OLLAMA_BASE_URL = "http://process:8080";

    const config = getOllamaConfigFromEnv();

    expect(config.baseUrl).toBe("http://vite:8080");
  });

  it("should fall back to VITE_OLLAMA_* when OLLAMA_* not set", () => {
    process.env.OLLAMA_BASE_URL = undefined;
    process.env.VITE_OLLAMA_BASE_URL = "http://vite:8080";

    const config = getOllamaConfigFromEnv();

    expect(config.baseUrl).toBe("http://vite:8080");
  });
});
