import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  OpenAiConfigSchema,
  OpenAiChatResponseSchema,
  createOpenAiClient,
} from "../index.js";

describe("OpenAiConfigSchema", () => {
  it("should apply default values", () => {
    const result = OpenAiConfigSchema.parse({});

    expect(result.baseUrl).toBe("http://localhost:11434/v1");
    expect(result.model).toBe("qwen3:8b");
    expect(result.timeoutMs).toBe(30000);
    expect(result.apiKey).toBeUndefined();
  });

  it("should allow custom values", () => {
    const config = {
      baseUrl: "http://custom:8080",
      model: "llama2",
      timeoutMs: 60000,
      apiKey: "sk-test-key",
    };

    const result = OpenAiConfigSchema.parse(config);

    expect(result).toEqual(config);
  });

  it("should reject invalid baseUrl", () => {
    expect(() => OpenAiConfigSchema.parse({ baseUrl: "not-a-url" })).toThrow();
  });

  it("should reject negative timeout", () => {
    expect(() => OpenAiConfigSchema.parse({ timeoutMs: -1000 })).toThrow();
  });

  it("should reject zero timeout", () => {
    expect(() => OpenAiConfigSchema.parse({ timeoutMs: 0 })).toThrow();
  });
});

describe("OpenAiChatResponseSchema", () => {
  it("should validate correct response", () => {
    const response = {
      id: "chatcmpl-123",
      object: "chat.completion",
      model: "qwen3:8b",
      choices: [
        {
          index: 0,
          message: { role: "assistant", content: "Hello, world!" },
          finish_reason: "stop",
        },
      ],
      usage: {
        prompt_tokens: 10,
        completion_tokens: 5,
        total_tokens: 15,
      },
    };

    const result = OpenAiChatResponseSchema.parse(response);

    expect(result).toEqual(response);
  });

  it("should reject response without id", () => {
    expect(() =>
      OpenAiChatResponseSchema.parse({
        object: "chat.completion",
        model: "qwen3:8b",
        choices: [],
      })
    ).toThrow();
  });

  it("should reject response without model", () => {
    expect(() =>
      OpenAiChatResponseSchema.parse({
        id: "chatcmpl-123",
        object: "chat.completion",
        choices: [],
      })
    ).toThrow();
  });

  it("should reject response without choices", () => {
    expect(() =>
      OpenAiChatResponseSchema.parse({
        id: "chatcmpl-123",
        object: "chat.completion",
        model: "qwen3:8b",
      })
    ).toThrow();
  });

  it("should allow response without usage", () => {
    const response = {
      id: "chatcmpl-123",
      object: "chat.completion",
      model: "qwen3:8b",
      choices: [
        {
          index: 0,
          message: { role: "assistant", content: "Hello!" },
        },
      ],
    };

    const result = OpenAiChatResponseSchema.parse(response);

    expect(result.usage).toBeUndefined();
  });
});

describe("createOpenAiClient", () => {
  const originalFetch = globalThis.fetch;

  const mockChatResponse = {
    id: "chatcmpl-123",
    object: "chat.completion",
    model: "qwen3:8b",
    choices: [
      {
        index: 0,
        message: { role: "assistant", content: "Test response" },
        finish_reason: "stop",
      },
    ],
    usage: {
      prompt_tokens: 10,
      completion_tokens: 5,
      total_tokens: 15,
    },
  };

  const testMessages = [{ role: "user" as const, content: "Test prompt" }];

  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    globalThis.fetch = originalFetch;
  });

  it("should create a client with default configuration", () => {
    const client = createOpenAiClient();

    expect(client).toBeDefined();
    expect(client.generate).toBeInstanceOf(Function);
  });

  it("should create a client with custom configuration", () => {
    const client = createOpenAiClient({
      baseUrl: "http://custom:8080",
      model: "custom-model",
      timeoutMs: 60000,
      apiKey: "sk-test",
    });

    expect(client).toBeDefined();
  });

  it("should return success result on successful API call", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve(mockChatResponse),
    });

    const client = createOpenAiClient();
    const resultPromise = client.generate({ messages: testMessages });

    await vi.runAllTimersAsync();
    const result = await resultPromise;

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toEqual(mockChatResponse);
    }
  });

  it("should send correct request body with messages array", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve(mockChatResponse),
    });
    globalThis.fetch = fetchMock;

    const client = createOpenAiClient({ model: "custom-model" });
    const resultPromise = client.generate({ messages: testMessages });

    await vi.runAllTimersAsync();
    await resultPromise;

    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:11434/v1/chat/completions",
      expect.objectContaining({
        method: "POST",
      })
    );

    const callArgs = fetchMock.mock.calls[0];
    const callBody = JSON.parse((callArgs?.[1] as RequestInit)?.body as string);
    expect(callBody.model).toBe("custom-model");
    expect(callBody.messages).toEqual([{ role: "user", content: "Test prompt" }]);
    expect(callBody.temperature).toBe(0);
    expect(callBody.max_tokens).toBe(1024);
    expect(callBody.stream).toBe(false);
  });

  it("should allow per-call temperature and maxTokens overrides", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve(mockChatResponse),
    });
    globalThis.fetch = fetchMock;

    const client = createOpenAiClient();
    const resultPromise = client.generate({
      messages: testMessages,
      temperature: 0.7,
      maxTokens: 2048,
    });

    await vi.runAllTimersAsync();
    await resultPromise;

    const callArgs = fetchMock.mock.calls[0];
    const callBody = JSON.parse((callArgs?.[1] as RequestInit)?.body as string);
    expect(callBody.temperature).toBe(0.7);
    expect(callBody.max_tokens).toBe(2048);
  });

  it("should send system and user messages separately", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve(mockChatResponse),
    });
    globalThis.fetch = fetchMock;

    const client = createOpenAiClient();
    const resultPromise = client.generate({
      messages: [
        { role: "system", content: "You are a helpful assistant." },
        { role: "user", content: "Hello" },
      ],
    });

    await vi.runAllTimersAsync();
    await resultPromise;

    const callArgs = fetchMock.mock.calls[0];
    const callBody = JSON.parse((callArgs?.[1] as RequestInit)?.body as string);
    expect(callBody.messages).toEqual([
      { role: "system", content: "You are a helpful assistant." },
      { role: "user", content: "Hello" },
    ]);
  });

  it("should send Authorization header when apiKey is provided", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve(mockChatResponse),
    });
    globalThis.fetch = fetchMock;

    const client = createOpenAiClient({ apiKey: "sk-test-key-123" });
    const resultPromise = client.generate({ messages: testMessages });

    await vi.runAllTimersAsync();
    await resultPromise;

    const callArgs = fetchMock.mock.calls[0];
    const callHeaders = (callArgs?.[1] as RequestInit)?.headers as Record<string, string>;
    expect(callHeaders["Authorization"]).toBe("Bearer sk-test-key-123");
    expect(callHeaders["Content-Type"]).toBe("application/json");
  });

  it("should not send Authorization header when apiKey is not provided", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve(mockChatResponse),
    });
    globalThis.fetch = fetchMock;

    const client = createOpenAiClient();
    const resultPromise = client.generate({ messages: testMessages });

    await vi.runAllTimersAsync();
    await resultPromise;

    const callArgs = fetchMock.mock.calls[0];
    const callHeaders = (callArgs?.[1] as RequestInit)?.headers as Record<string, string>;
    expect(callHeaders["Authorization"]).toBeUndefined();
    expect(callHeaders["Content-Type"]).toBe("application/json");
  });

  it("should return error result on non-ok HTTP response", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 500,
      statusText: "Internal Server Error",
    });

    const client = createOpenAiClient();
    const resultPromise = client.generate({ messages: testMessages });

    await vi.runAllTimersAsync();
    const result = await resultPromise;

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.code).toBe("INVALID_RESPONSE");
      expect(result.error.message).toContain("500");
    }
  });

  it("should return error result on invalid response format", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ invalid: "response" }),
    });

    const client = createOpenAiClient();
    const resultPromise = client.generate({ messages: testMessages });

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
    globalThis.fetch = vi.fn().mockRejectedValue(fetchError);

    const client = createOpenAiClient();
    const resultPromise = client.generate({ messages: testMessages });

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
    globalThis.fetch = vi.fn().mockRejectedValue(fetchError);

    const client = createOpenAiClient();
    const resultPromise = client.generate({ messages: testMessages });

    await vi.runAllTimersAsync();
    const result = await resultPromise;

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.code).toBe("CONNECTION_ERROR");
      expect(result.error.message).toContain("fetch failed");
    }
  });

  it("should return connection error on network error", async () => {
    const fetchError = new Error("network error occurred");
    globalThis.fetch = vi.fn().mockRejectedValue(fetchError);

    const client = createOpenAiClient();
    const resultPromise = client.generate({ messages: testMessages });

    await vi.runAllTimersAsync();
    const result = await resultPromise;

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.code).toBe("CONNECTION_ERROR");
      expect(result.error.message).toContain("network");
    }
  });

  it("should return unknown error for other Error types", async () => {
    const fetchError = new Error("some other error");
    globalThis.fetch = vi.fn().mockRejectedValue(fetchError);

    const client = createOpenAiClient();
    const resultPromise = client.generate({ messages: testMessages });

    await vi.runAllTimersAsync();
    const result = await resultPromise;

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.code).toBe("UNKNOWN");
      expect(result.error.message).toBe("some other error");
    }
  });

  it("should return unknown error for non-Error exceptions", async () => {
    globalThis.fetch = vi.fn().mockRejectedValue("string error");

    const client = createOpenAiClient();
    const resultPromise = client.generate({ messages: testMessages });

    await vi.runAllTimersAsync();
    const result = await resultPromise;

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.code).toBe("UNKNOWN");
      expect(result.error.message).toBe("string error");
    }
  });

  it("should return timeout error on abort", async () => {
    const abortError = new Error("Aborted");
    abortError.name = "AbortError";
    globalThis.fetch = vi.fn().mockRejectedValue(abortError);

    const client = createOpenAiClient();
    const resultPromise = client.generate({ messages: testMessages });

    await vi.runAllTimersAsync();
    const result = await resultPromise;

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.code).toBe("TIMEOUT");
    }
  });

  it("should use custom baseUrl in request", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve(mockChatResponse),
    });
    globalThis.fetch = fetchMock;

    const client = createOpenAiClient({ baseUrl: "http://custom:8080" });
    const resultPromise = client.generate({ messages: testMessages });

    await vi.runAllTimersAsync();
    await resultPromise;

    expect(fetchMock).toHaveBeenCalledWith("http://custom:8080/chat/completions", expect.any(Object));
  });

  it("should create independent client instances", () => {
    const client1 = createOpenAiClient();
    const client2 = createOpenAiClient();

    expect(client1).not.toBe(client2);
  });

  it("should use default temperature and max_tokens when not specified", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve(mockChatResponse),
    });
    globalThis.fetch = fetchMock;

    const client = createOpenAiClient();
    const resultPromise = client.generate({ messages: testMessages });

    await vi.runAllTimersAsync();
    await resultPromise;

    const callArgs = fetchMock.mock.calls[0];
    const callBody = JSON.parse((callArgs?.[1] as RequestInit)?.body as string);
    expect(callBody.temperature).toBe(0);
    expect(callBody.max_tokens).toBe(1024);
    expect(callBody.options).toBeUndefined();
  });

  it("should combine external signal with timeout signal", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve(mockChatResponse),
    });
    globalThis.fetch = fetchMock;

    const client = createOpenAiClient();
    const controller = new AbortController();
    const resultPromise = client.generate({ messages: testMessages, signal: controller.signal });

    await vi.runAllTimersAsync();
    const result = await resultPromise;

    expect(result.success).toBe(true);
    // The fetch should have been called with a combined signal
    expect(fetchMock).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({
        signal: expect.any(AbortSignal),
      })
    );
  });
});
