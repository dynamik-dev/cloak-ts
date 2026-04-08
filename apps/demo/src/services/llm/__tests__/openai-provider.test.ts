import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  OpenAiApiRequestSchema,
  OpenAiApiResponseSchema,
  OpenAiProviderConfigSchema,
  buildHeaders,
  categorizeError,
  createOpenAiProvider,
  getOpenAiConfigFromEnv,
  mapHttpStatusToErrorCode,
} from "../openai-provider.js";
import type { ChatMessage } from "../provider-interface.js";

// Helper to create a simple user message
const userMessage = (content: string): ChatMessage => ({ role: "user", content });

describe("OpenAiProviderConfigSchema", () => {
  it("should apply default values", () => {
    const result = OpenAiProviderConfigSchema.parse({});

    expect(result.baseUrl).toBe("https://api.openai.com/v1");
    expect(result.model).toBe("gpt-4o-mini");
    expect(result.timeoutMs).toBe(30000);
    expect(result.apiKey).toBeUndefined();
  });

  it("should allow custom baseUrl", () => {
    const result = OpenAiProviderConfigSchema.parse({
      baseUrl: "https://api.groq.com/openai/v1",
    });

    expect(result.baseUrl).toBe("https://api.groq.com/openai/v1");
  });

  it("should allow custom model", () => {
    const result = OpenAiProviderConfigSchema.parse({
      model: "gpt-4o",
    });

    expect(result.model).toBe("gpt-4o");
  });

  it("should allow custom timeout", () => {
    const result = OpenAiProviderConfigSchema.parse({
      timeoutMs: 60000,
    });

    expect(result.timeoutMs).toBe(60000);
  });

  it("should accept an API key", () => {
    const result = OpenAiProviderConfigSchema.parse({
      apiKey: "sk-test-1234",
    });

    expect(result.apiKey).toBe("sk-test-1234");
  });

  it("should reject invalid URL", () => {
    expect(() => OpenAiProviderConfigSchema.parse({ baseUrl: "not-a-url" })).toThrow();
  });

  it("should reject non-positive timeout", () => {
    expect(() => OpenAiProviderConfigSchema.parse({ timeoutMs: 0 })).toThrow();
  });
});

describe("OpenAiApiRequestSchema", () => {
  it("should validate a complete request", () => {
    const request = {
      model: "gpt-4o-mini",
      messages: [{ role: "user" as const, content: "Hello" }],
      temperature: 0.5,
      max_tokens: 512,
      stop: ["END"],
    };

    const result = OpenAiApiRequestSchema.parse(request);

    expect(result).toEqual(request);
  });

  it("should validate request without optional fields", () => {
    const result = OpenAiApiRequestSchema.parse({
      model: "gpt-4o-mini",
      messages: [{ role: "user", content: "Hello" }],
    });

    expect(result.temperature).toBeUndefined();
    expect(result.max_tokens).toBeUndefined();
    expect(result.stop).toBeUndefined();
  });

  it("should validate multi-turn conversation", () => {
    const result = OpenAiApiRequestSchema.parse({
      model: "gpt-4o-mini",
      messages: [
        { role: "system", content: "You are a helpful assistant." },
        { role: "user", content: "Hello" },
        { role: "assistant", content: "Hi!" },
        { role: "user", content: "How are you?" },
      ],
    });

    expect(result.messages).toHaveLength(4);
  });

  it("should accept stop as a single string", () => {
    const result = OpenAiApiRequestSchema.parse({
      model: "gpt-4o-mini",
      messages: [{ role: "user", content: "Hello" }],
      stop: "END",
    });

    expect(result.stop).toBe("END");
  });

  it("should accept stop as an array of strings", () => {
    const result = OpenAiApiRequestSchema.parse({
      model: "gpt-4o-mini",
      messages: [{ role: "user", content: "Hello" }],
      stop: ["END", "STOP"],
    });

    expect(result.stop).toEqual(["END", "STOP"]);
  });

  it("should reject missing model", () => {
    expect(() =>
      OpenAiApiRequestSchema.parse({
        messages: [{ role: "user", content: "Hello" }],
      }),
    ).toThrow();
  });

  it("should reject missing messages", () => {
    expect(() =>
      OpenAiApiRequestSchema.parse({
        model: "gpt-4o-mini",
      }),
    ).toThrow();
  });
});

describe("OpenAiApiResponseSchema", () => {
  it("should validate a complete response", () => {
    const response = {
      model: "gpt-4o-mini",
      choices: [
        {
          message: { role: "assistant", content: "Hello, world!" },
          finish_reason: "stop",
        },
      ],
    };

    const result = OpenAiApiResponseSchema.parse(response);

    expect(result).toEqual(response);
  });

  it("should accept null content in message", () => {
    const result = OpenAiApiResponseSchema.parse({
      model: "gpt-4o-mini",
      choices: [
        {
          message: { role: "assistant", content: null },
          finish_reason: "stop",
        },
      ],
    });

    expect(result.choices[0]?.message.content).toBeNull();
  });

  it("should accept null finish_reason", () => {
    const result = OpenAiApiResponseSchema.parse({
      model: "gpt-4o-mini",
      choices: [
        {
          message: { role: "assistant", content: "Hello" },
          finish_reason: null,
        },
      ],
    });

    expect(result.choices[0]?.finish_reason).toBeNull();
  });

  it("should reject response without model", () => {
    expect(() =>
      OpenAiApiResponseSchema.parse({
        choices: [
          {
            message: { role: "assistant", content: "Hello" },
            finish_reason: "stop",
          },
        ],
      }),
    ).toThrow();
  });

  it("should reject response with empty choices array", () => {
    expect(() =>
      OpenAiApiResponseSchema.parse({
        model: "gpt-4o-mini",
        choices: [],
      }),
    ).toThrow();
  });

  it("should reject response without choices field", () => {
    expect(() =>
      OpenAiApiResponseSchema.parse({
        model: "gpt-4o-mini",
      }),
    ).toThrow();
  });
});

describe("buildHeaders", () => {
  it("should include Content-Type for all requests", () => {
    const headers = buildHeaders(undefined);

    expect(headers["Content-Type"]).toBe("application/json");
  });

  it("should include Authorization when API key is provided", () => {
    const headers = buildHeaders("sk-test-key");

    expect(headers["Authorization"]).toBe("Bearer sk-test-key");
    expect(headers["Content-Type"]).toBe("application/json");
  });

  it("should omit Authorization when API key is undefined", () => {
    const headers = buildHeaders(undefined);

    expect(headers["Authorization"]).toBeUndefined();
  });

  it("should omit Authorization when API key is empty string", () => {
    const headers = buildHeaders("");

    expect(headers["Authorization"]).toBeUndefined();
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

  it("should include provider name in connection error message", () => {
    const error = new Error("ECONNREFUSED");

    const result = categorizeError(error);

    expect(result.message).toContain("OpenAI-compatible API");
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
  it("should map 401 to INVALID_REQUEST", () => {
    expect(mapHttpStatusToErrorCode(401)).toBe("INVALID_REQUEST");
  });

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

describe("createOpenAiProvider", () => {
  const createMockFetch = (
    response: { ok: boolean; status?: number; statusText?: string; json?: () => Promise<unknown> },
    error?: Error,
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

  const createSuccessResponse = (content = "Test response", model = "gpt-4o-mini") => ({
    model,
    choices: [
      {
        message: { role: "assistant", content },
        finish_reason: "stop",
      },
    ],
  });

  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("should create a provider with default configuration", () => {
    const mockFetch = createMockFetch({ ok: true });
    const provider = createOpenAiProvider({}, { fetch: mockFetch });

    expect(provider).toBeDefined();
    expect(provider.name).toBe("openai");
    expect(provider.generate).toBeInstanceOf(Function);
  });

  it("should create a provider with custom configuration", () => {
    const mockFetch = createMockFetch({ ok: true });
    const provider = createOpenAiProvider(
      {
        baseUrl: "https://api.groq.com/openai/v1",
        model: "llama-3.1-70b-versatile",
        apiKey: "gsk-test-key",
        timeoutMs: 60000,
      },
      { fetch: mockFetch },
    );

    expect(provider).toBeDefined();
    expect(provider.name).toBe("openai");
  });

  it("should return success result on successful API call", async () => {
    const mockFetch = createMockFetch({
      ok: true,
      json: () => Promise.resolve(createSuccessResponse()),
    });

    const provider = createOpenAiProvider({}, { fetch: mockFetch });
    const resultPromise = provider.generate({ messages: [userMessage("Test prompt")] });

    await vi.runAllTimersAsync();
    const result = await resultPromise;

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.content).toBe("Test response");
      expect(result.data.model).toBe("gpt-4o-mini");
      expect(result.data.done).toBe(true);
    }
  });

  it("should set done to false when finish_reason is not stop", async () => {
    const mockFetch = createMockFetch({
      ok: true,
      json: () =>
        Promise.resolve({
          model: "gpt-4o-mini",
          choices: [
            {
              message: { role: "assistant", content: "Partial response" },
              finish_reason: "length",
            },
          ],
        }),
    });

    const provider = createOpenAiProvider({}, { fetch: mockFetch });
    const resultPromise = provider.generate({ messages: [userMessage("Test")] });

    await vi.runAllTimersAsync();
    const result = await resultPromise;

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.done).toBe(false);
    }
  });

  it("should handle null content by returning empty string", async () => {
    const mockFetch = createMockFetch({
      ok: true,
      json: () =>
        Promise.resolve({
          model: "gpt-4o-mini",
          choices: [
            {
              message: { role: "assistant", content: null },
              finish_reason: "stop",
            },
          ],
        }),
    });

    const provider = createOpenAiProvider({}, { fetch: mockFetch });
    const resultPromise = provider.generate({ messages: [userMessage("Test")] });

    await vi.runAllTimersAsync();
    const result = await resultPromise;

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.content).toBe("");
    }
  });

  it("should strip thinking tags from response content", async () => {
    const mockFetch = createMockFetch({
      ok: true,
      json: () =>
        Promise.resolve(
          createSuccessResponse("<think>internal reasoning</think>Actual answer"),
        ),
    });

    const provider = createOpenAiProvider({}, { fetch: mockFetch });
    const resultPromise = provider.generate({ messages: [userMessage("Test")] });

    await vi.runAllTimersAsync();
    const result = await resultPromise;

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.content).toBe("Actual answer");
    }
  });

  it("should send correct request body", async () => {
    const mockFetch = createMockFetch({
      ok: true,
      json: () => Promise.resolve(createSuccessResponse()),
    });

    const provider = createOpenAiProvider({ model: "gpt-4o" }, { fetch: mockFetch });
    const resultPromise = provider.generate({
      messages: [userMessage("Test prompt")],
      options: { temperature: 0.5, maxTokens: 500 },
    });

    await vi.runAllTimersAsync();
    await resultPromise;

    expect(mockFetch).toHaveBeenCalledWith(
      "https://api.openai.com/v1/chat/completions",
      expect.objectContaining({
        method: "POST",
        headers: { "Content-Type": "application/json" },
      }),
    );

    const callArgs = mockFetch.mock.calls[0];
    const callBody = JSON.parse((callArgs?.[1] as RequestInit)?.body as string);
    expect(callBody.model).toBe("gpt-4o");
    expect(callBody.messages).toHaveLength(1);
    expect(callBody.messages[0].content).toBe("Test prompt");
    expect(callBody.temperature).toBe(0.5);
    expect(callBody.max_tokens).toBe(500);
  });

  it("should include Authorization header when API key is set", async () => {
    const mockFetch = createMockFetch({
      ok: true,
      json: () => Promise.resolve(createSuccessResponse()),
    });

    const provider = createOpenAiProvider({ apiKey: "sk-test-key" }, { fetch: mockFetch });
    const resultPromise = provider.generate({ messages: [userMessage("Test")] });

    await vi.runAllTimersAsync();
    await resultPromise;

    expect(mockFetch).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer sk-test-key",
        },
      }),
    );
  });

  it("should omit Authorization header when API key is not set", async () => {
    const mockFetch = createMockFetch({
      ok: true,
      json: () => Promise.resolve(createSuccessResponse()),
    });

    const provider = createOpenAiProvider({}, { fetch: mockFetch });
    const resultPromise = provider.generate({ messages: [userMessage("Test")] });

    await vi.runAllTimersAsync();
    await resultPromise;

    expect(mockFetch).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({
        headers: { "Content-Type": "application/json" },
      }),
    );
  });

  it("should use custom baseUrl in request", async () => {
    const mockFetch = createMockFetch({
      ok: true,
      json: () => Promise.resolve(createSuccessResponse()),
    });

    const provider = createOpenAiProvider(
      { baseUrl: "https://api.groq.com/openai/v1" },
      { fetch: mockFetch },
    );
    const resultPromise = provider.generate({ messages: [userMessage("Test")] });

    await vi.runAllTimersAsync();
    await resultPromise;

    expect(mockFetch).toHaveBeenCalledWith(
      "https://api.groq.com/openai/v1/chat/completions",
      expect.any(Object),
    );
  });

  it("should include stop sequences in request", async () => {
    const mockFetch = createMockFetch({
      ok: true,
      json: () => Promise.resolve(createSuccessResponse()),
    });

    const provider = createOpenAiProvider({}, { fetch: mockFetch });
    const resultPromise = provider.generate({
      messages: [userMessage("Test")],
      options: { stopSequences: ["STOP", "END"] },
    });

    await vi.runAllTimersAsync();
    await resultPromise;

    const callArgs = mockFetch.mock.calls[0];
    const callBody = JSON.parse((callArgs?.[1] as RequestInit)?.body as string);
    expect(callBody.stop).toEqual(["STOP", "END"]);
  });

  it("should return error result on non-ok HTTP response", async () => {
    const mockFetch = createMockFetch({
      ok: false,
      status: 500,
      statusText: "Internal Server Error",
    });

    const provider = createOpenAiProvider({}, { fetch: mockFetch });
    const resultPromise = provider.generate({ messages: [userMessage("Test")] });

    await vi.runAllTimersAsync();
    const result = await resultPromise;

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.code).toBe("INVALID_RESPONSE");
      expect(result.error.message).toContain("500");
    }
  });

  it("should return INVALID_REQUEST on 401 response", async () => {
    const mockFetch = createMockFetch({
      ok: false,
      status: 401,
      statusText: "Unauthorized",
    });

    const provider = createOpenAiProvider({}, { fetch: mockFetch });
    const resultPromise = provider.generate({ messages: [userMessage("Test")] });

    await vi.runAllTimersAsync();
    const result = await resultPromise;

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.code).toBe("INVALID_REQUEST");
      expect(result.error.message).toContain("401");
    }
  });

  it("should return RATE_LIMITED on 429 response", async () => {
    const mockFetch = createMockFetch({
      ok: false,
      status: 429,
      statusText: "Too Many Requests",
    });

    const provider = createOpenAiProvider({}, { fetch: mockFetch });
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

    const provider = createOpenAiProvider({}, { fetch: mockFetch });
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

    const provider = createOpenAiProvider({}, { fetch: mockFetch });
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

    const provider = createOpenAiProvider({}, { fetch: mockFetch });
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

    const provider = createOpenAiProvider({}, { fetch: mockFetch });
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

    const provider = createOpenAiProvider({}, { fetch: mockFetch });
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

    const provider = createOpenAiProvider({}, { fetch: mockFetch });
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

    const provider = createOpenAiProvider({}, { fetch: mockFetch });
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
    const provider1 = createOpenAiProvider({}, { fetch: mockFetch });
    const provider2 = createOpenAiProvider({}, { fetch: mockFetch });

    expect(provider1).not.toBe(provider2);
  });

  it("should use default options when not provided", async () => {
    const mockFetch = createMockFetch({
      ok: true,
      json: () => Promise.resolve(createSuccessResponse()),
    });

    const provider = createOpenAiProvider({}, { fetch: mockFetch });
    const resultPromise = provider.generate({ messages: [userMessage("Test")] });

    await vi.runAllTimersAsync();
    await resultPromise;

    const callArgs = mockFetch.mock.calls[0];
    const callBody = JSON.parse((callArgs?.[1] as RequestInit)?.body as string);
    expect(callBody.temperature).toBe(0.7);
    expect(callBody.max_tokens).toBe(1024);
  });
});

describe("getOpenAiConfigFromEnv", () => {
  const originalEnv = process.env;
  const originalMetaEnv = { ...import.meta.env };

  beforeEach(() => {
    vi.resetModules();
    process.env = { ...originalEnv };
    // Clear Vite env vars so process.env values are used in tests
    delete import.meta.env.VITE_OPENAI_API_KEY;
    delete import.meta.env.VITE_OPENAI_BASE_URL;
    delete import.meta.env.VITE_OPENAI_MODEL;
  });

  afterEach(() => {
    process.env = originalEnv;
    Object.assign(import.meta.env, originalMetaEnv);
  });

  it("should return undefined values when env vars not set", () => {
    process.env.OPENAI_API_KEY = undefined;
    process.env.OPENAI_BASE_URL = undefined;
    process.env.OPENAI_MODEL = undefined;
    process.env.VITE_OPENAI_API_KEY = undefined;
    process.env.VITE_OPENAI_BASE_URL = undefined;
    process.env.VITE_OPENAI_MODEL = undefined;

    const config = getOpenAiConfigFromEnv();

    expect(config.apiKey).toBeUndefined();
    expect(config.baseUrl).toBeUndefined();
    expect(config.model).toBeUndefined();
  });

  it("should fall back to process.env.OPENAI_API_KEY when VITE_ not set", () => {
    delete import.meta.env.VITE_OPENAI_API_KEY;
    process.env.VITE_OPENAI_API_KEY = undefined;
    process.env.OPENAI_API_KEY = "sk-test-1234";

    const config = getOpenAiConfigFromEnv();

    expect(config.apiKey).toBe("sk-test-1234");
  });

  it("should fall back to process.env.OPENAI_BASE_URL when VITE_ not set", () => {
    delete import.meta.env.VITE_OPENAI_BASE_URL;
    process.env.VITE_OPENAI_BASE_URL = undefined;
    process.env.OPENAI_BASE_URL = "https://api.groq.com/openai/v1";

    const config = getOpenAiConfigFromEnv();

    expect(config.baseUrl).toBe("https://api.groq.com/openai/v1");
  });

  it("should fall back to process.env.OPENAI_MODEL when VITE_ not set", () => {
    delete import.meta.env.VITE_OPENAI_MODEL;
    process.env.VITE_OPENAI_MODEL = undefined;
    process.env.OPENAI_MODEL = "gpt-4o";

    const config = getOpenAiConfigFromEnv();

    expect(config.model).toBe("gpt-4o");
  });

  it("should prefer VITE_* via import.meta.env over process.env", () => {
    import.meta.env.VITE_OPENAI_API_KEY = "sk-vite";
    import.meta.env.VITE_OPENAI_BASE_URL = "https://vite.api.com/v1";
    process.env.OPENAI_API_KEY = "sk-process";
    process.env.OPENAI_BASE_URL = "https://process.api.com/v1";

    const config = getOpenAiConfigFromEnv();

    expect(config.apiKey).toBe("sk-vite");
    expect(config.baseUrl).toBe("https://vite.api.com/v1");
  });

  it("should fall back to VITE_OPENAI_* when OPENAI_* not set", () => {
    process.env.OPENAI_API_KEY = undefined;
    process.env.VITE_OPENAI_API_KEY = "sk-vite-key";
    process.env.OPENAI_BASE_URL = undefined;
    process.env.VITE_OPENAI_BASE_URL = "https://vite.api.com/v1";
    process.env.OPENAI_MODEL = undefined;
    process.env.VITE_OPENAI_MODEL = "gpt-4o";

    const config = getOpenAiConfigFromEnv();

    expect(config.apiKey).toBe("sk-vite-key");
    expect(config.baseUrl).toBe("https://vite.api.com/v1");
    expect(config.model).toBe("gpt-4o");
  });
});
