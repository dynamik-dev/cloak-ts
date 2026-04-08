import { describe, expect, it } from "vitest";
import {
  LlmErrorCodeSchema,
  LlmErrorSchema,
  LlmOptionsSchema,
  LlmProviderConfigSchema,
  LlmRequestSchema,
  LlmResponseSchema,
  LlmResultSchema,
  createFailureResult,
  createLlmError,
  createSuccessResult,
} from "../provider-interface.js";

describe("LlmOptionsSchema", () => {
  it("should apply default values", () => {
    const result = LlmOptionsSchema.parse({});

    expect(result.temperature).toBe(0.7);
    expect(result.maxTokens).toBe(1024);
    expect(result.stopSequences).toBeUndefined();
  });

  it("should allow custom temperature", () => {
    const result = LlmOptionsSchema.parse({ temperature: 0.5 });

    expect(result.temperature).toBe(0.5);
  });

  it("should allow temperature of 0", () => {
    const result = LlmOptionsSchema.parse({ temperature: 0 });

    expect(result.temperature).toBe(0);
  });

  it("should allow temperature of 2", () => {
    const result = LlmOptionsSchema.parse({ temperature: 2 });

    expect(result.temperature).toBe(2);
  });

  it("should reject temperature below 0", () => {
    expect(() => LlmOptionsSchema.parse({ temperature: -0.1 })).toThrow();
  });

  it("should reject temperature above 2", () => {
    expect(() => LlmOptionsSchema.parse({ temperature: 2.1 })).toThrow();
  });

  it("should allow custom maxTokens", () => {
    const result = LlmOptionsSchema.parse({ maxTokens: 2048 });

    expect(result.maxTokens).toBe(2048);
  });

  it("should reject non-positive maxTokens", () => {
    expect(() => LlmOptionsSchema.parse({ maxTokens: 0 })).toThrow();
    expect(() => LlmOptionsSchema.parse({ maxTokens: -100 })).toThrow();
  });

  it("should allow stop sequences", () => {
    const result = LlmOptionsSchema.parse({
      stopSequences: ["STOP", "END"],
    });

    expect(result.stopSequences).toEqual(["STOP", "END"]);
  });

  it("should allow empty stop sequences array", () => {
    const result = LlmOptionsSchema.parse({ stopSequences: [] });

    expect(result.stopSequences).toEqual([]);
  });
});

describe("LlmRequestSchema", () => {
  it("should validate a minimal request", () => {
    const result = LlmRequestSchema.parse({
      messages: [{ role: "user", content: "Hello" }],
    });

    expect(result.messages).toHaveLength(1);
    expect(result.messages[0]?.content).toBe("Hello");
    expect(result.options).toBeUndefined();
  });

  it("should validate a request with options", () => {
    const result = LlmRequestSchema.parse({
      messages: [{ role: "user", content: "Hello" }],
      options: { temperature: 0.5, maxTokens: 500 },
    });

    expect(result.messages[0]?.content).toBe("Hello");
    expect(result.options?.temperature).toBe(0.5);
    expect(result.options?.maxTokens).toBe(500);
  });

  it("should validate multi-turn conversation", () => {
    const result = LlmRequestSchema.parse({
      messages: [
        { role: "user", content: "Hello" },
        { role: "assistant", content: "Hi there!" },
        { role: "user", content: "How are you?" },
      ],
    });

    expect(result.messages).toHaveLength(3);
    expect(result.messages[1]?.role).toBe("assistant");
  });

  it("should reject empty messages array", () => {
    expect(() => LlmRequestSchema.parse({ messages: [] })).toThrow();
  });

  it("should reject missing messages", () => {
    expect(() => LlmRequestSchema.parse({})).toThrow();
  });

  it("should validate system message", () => {
    const result = LlmRequestSchema.parse({
      messages: [
        { role: "system", content: "You are a helpful assistant" },
        { role: "user", content: "Hello" },
      ],
    });

    expect(result.messages[0]?.role).toBe("system");
  });
});

describe("LlmResponseSchema", () => {
  it("should validate a complete response", () => {
    const response = {
      content: "Hello, world!",
      model: "qwen3:8b",
      done: true,
    };

    const result = LlmResponseSchema.parse(response);

    expect(result).toEqual(response);
  });

  it("should reject response without content", () => {
    expect(() =>
      LlmResponseSchema.parse({
        model: "qwen3:8b",
        done: true,
      })
    ).toThrow();
  });

  it("should reject response without model", () => {
    expect(() =>
      LlmResponseSchema.parse({
        content: "Hello",
        done: true,
      })
    ).toThrow();
  });

  it("should reject response without done", () => {
    expect(() =>
      LlmResponseSchema.parse({
        content: "Hello",
        model: "qwen3:8b",
      })
    ).toThrow();
  });

  it("should allow empty content string", () => {
    const result = LlmResponseSchema.parse({
      content: "",
      model: "qwen3:8b",
      done: true,
    });

    expect(result.content).toBe("");
  });

  it("should allow done to be false", () => {
    const result = LlmResponseSchema.parse({
      content: "Partial",
      model: "qwen3:8b",
      done: false,
    });

    expect(result.done).toBe(false);
  });
});

describe("LlmErrorCodeSchema", () => {
  it("should accept all valid error codes", () => {
    const validCodes = [
      "CONNECTION_ERROR",
      "TIMEOUT",
      "INVALID_RESPONSE",
      "RATE_LIMITED",
      "MODEL_NOT_FOUND",
      "INVALID_REQUEST",
      "UNKNOWN",
    ];

    for (const code of validCodes) {
      const result = LlmErrorCodeSchema.parse(code);
      expect(result).toBe(code);
    }
  });

  it("should reject invalid error codes", () => {
    expect(() => LlmErrorCodeSchema.parse("INVALID")).toThrow();
    expect(() => LlmErrorCodeSchema.parse("error")).toThrow();
    expect(() => LlmErrorCodeSchema.parse("")).toThrow();
  });
});

describe("LlmErrorSchema", () => {
  it("should validate a complete error", () => {
    const error = {
      code: "CONNECTION_ERROR" as const,
      message: "Failed to connect",
      cause: new Error("Network error"),
    };

    const result = LlmErrorSchema.parse(error);

    expect(result.code).toBe("CONNECTION_ERROR");
    expect(result.message).toBe("Failed to connect");
    expect(result.cause).toBeInstanceOf(Error);
  });

  it("should validate error without cause", () => {
    const result = LlmErrorSchema.parse({
      code: "TIMEOUT",
      message: "Request timed out",
    });

    expect(result.code).toBe("TIMEOUT");
    expect(result.cause).toBeUndefined();
  });

  it("should reject error without code", () => {
    expect(() =>
      LlmErrorSchema.parse({
        message: "Error message",
      })
    ).toThrow();
  });

  it("should reject error without message", () => {
    expect(() =>
      LlmErrorSchema.parse({
        code: "TIMEOUT",
      })
    ).toThrow();
  });
});

describe("LlmResultSchema", () => {
  it("should validate a success result", () => {
    const result = LlmResultSchema.parse({
      success: true,
      data: {
        content: "Hello",
        model: "qwen3:8b",
        done: true,
      },
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.content).toBe("Hello");
    }
  });

  it("should validate a failure result", () => {
    const result = LlmResultSchema.parse({
      success: false,
      error: {
        code: "TIMEOUT",
        message: "Request timed out",
      },
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.code).toBe("TIMEOUT");
    }
  });

  it("should reject success result without data", () => {
    expect(() =>
      LlmResultSchema.parse({
        success: true,
      })
    ).toThrow();
  });

  it("should reject failure result without error", () => {
    expect(() =>
      LlmResultSchema.parse({
        success: false,
      })
    ).toThrow();
  });

  it("should strip extra fields from success result", () => {
    // Zod discriminated unions strip unknown fields by default
    const result = LlmResultSchema.parse({
      success: true,
      data: { content: "Hi", model: "test", done: true },
      error: { code: "TIMEOUT", message: "error" },
    });

    expect(result.success).toBe(true);
    // The error field should be stripped
    expect("error" in result).toBe(false);
  });
});

describe("LlmProviderConfigSchema", () => {
  it("should validate a complete config", () => {
    const config = {
      baseUrl: "http://localhost:11434",
      model: "qwen3:8b",
      timeoutMs: 30000,
    };

    const result = LlmProviderConfigSchema.parse(config);

    expect(result).toEqual(config);
  });

  it("should apply default timeout", () => {
    const result = LlmProviderConfigSchema.parse({
      baseUrl: "http://localhost:11434",
      model: "qwen3:8b",
    });

    expect(result.timeoutMs).toBe(30000);
  });

  it("should reject invalid URL", () => {
    expect(() =>
      LlmProviderConfigSchema.parse({
        baseUrl: "not-a-url",
        model: "qwen3:8b",
      })
    ).toThrow();
  });

  it("should reject non-positive timeout", () => {
    expect(() =>
      LlmProviderConfigSchema.parse({
        baseUrl: "http://localhost:11434",
        model: "qwen3:8b",
        timeoutMs: 0,
      })
    ).toThrow();
  });

  it("should reject negative timeout", () => {
    expect(() =>
      LlmProviderConfigSchema.parse({
        baseUrl: "http://localhost:11434",
        model: "qwen3:8b",
        timeoutMs: -1000,
      })
    ).toThrow();
  });

  it("should reject missing baseUrl", () => {
    expect(() =>
      LlmProviderConfigSchema.parse({
        model: "qwen3:8b",
      })
    ).toThrow();
  });

  it("should reject missing model", () => {
    expect(() =>
      LlmProviderConfigSchema.parse({
        baseUrl: "http://localhost:11434",
      })
    ).toThrow();
  });
});

describe("createSuccessResult", () => {
  it("should create a valid success result", () => {
    const data = {
      content: "Hello",
      model: "qwen3:8b",
      done: true,
    };

    const result = createSuccessResult(data);

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toEqual(data);
    }
  });

  it("should create result that passes schema validation", () => {
    const data = {
      content: "Test response",
      model: "test-model",
      done: false,
    };

    const result = createSuccessResult(data);
    const validated = LlmResultSchema.parse(result);

    expect(validated).toEqual(result);
  });
});

describe("createFailureResult", () => {
  it("should create a valid failure result", () => {
    const error = {
      code: "TIMEOUT" as const,
      message: "Request timed out",
    };

    const result = createFailureResult(error);

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error).toEqual(error);
    }
  });

  it("should create result that passes schema validation", () => {
    const error = {
      code: "CONNECTION_ERROR" as const,
      message: "Failed to connect",
      cause: new Error("Network"),
    };

    const result = createFailureResult(error);
    const validated = LlmResultSchema.parse(result);

    expect(validated).toEqual(result);
  });
});

describe("createLlmError", () => {
  it("should create error without cause", () => {
    const error = createLlmError("TIMEOUT", "Request timed out");

    expect(error.code).toBe("TIMEOUT");
    expect(error.message).toBe("Request timed out");
    expect(error.cause).toBeUndefined();
  });

  it("should create error with cause", () => {
    const cause = new Error("Original error");
    const error = createLlmError("UNKNOWN", "Something went wrong", cause);

    expect(error.code).toBe("UNKNOWN");
    expect(error.message).toBe("Something went wrong");
    expect(error.cause).toBe(cause);
  });

  it("should create error that passes schema validation", () => {
    const error = createLlmError("RATE_LIMITED", "Too many requests");
    const validated = LlmErrorSchema.parse(error);

    expect(validated).toEqual(error);
  });

  it("should allow any type as cause", () => {
    const stringCause = createLlmError("UNKNOWN", "Error", "string cause");
    expect(stringCause.cause).toBe("string cause");

    const objectCause = createLlmError("UNKNOWN", "Error", { key: "value" });
    expect(objectCause.cause).toEqual({ key: "value" });

    const numberCause = createLlmError("UNKNOWN", "Error", 42);
    expect(numberCause.cause).toBe(42);
  });
});
