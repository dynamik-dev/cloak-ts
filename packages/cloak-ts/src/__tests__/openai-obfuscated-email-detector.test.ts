import { describe, expect, it, vi } from "vitest";
import {
  createOpenAiObfuscatedEmailDetector,
  createOpenAiObfuscatedEmailDetectorWithClient,
} from "../index.js";
import type { OpenAiClient, OpenAiGenerateOptions, OpenAiResult } from "../index.js";
import { parseOpenAiResponse } from "../detectors/openai-obfuscated-email-detector.js";

/**
 * Create a mock OpenAI client for testing.
 */
const createMockOpenAiClient = (
  generateFn: (options: OpenAiGenerateOptions) => Promise<OpenAiResult>
): OpenAiClient => ({
  generate: generateFn,
});

/**
 * Helper to create an OpenAI chat completion response shape.
 */
const makeChatResponse = (content: string) => ({
  id: "chatcmpl-test",
  object: "chat.completion",
  model: "qwen3:8b",
  choices: [
    {
      index: 0,
      message: { role: "assistant", content },
      finish_reason: "stop",
    },
  ],
  usage: {
    prompt_tokens: 10,
    completion_tokens: 5,
    total_tokens: 15,
  },
});

describe("parseOpenAiResponse", () => {
  it("should parse valid JSON response with emails", () => {
    const response = JSON.stringify({
      emails: [{ obfuscated: "johndoe at example dot com", normalized: "johndoe@example.com" }],
    });

    const result = parseOpenAiResponse(response);

    expect(result).toEqual([
      {
        match: "johndoe at example dot com",
        type: "email-obfuscated",
        normalized: "johndoe@example.com",
      },
    ]);
  });

  it("should parse multiple emails", () => {
    const response = JSON.stringify({
      emails: [
        { obfuscated: "john at example dot com", normalized: "john@example.com" },
        { obfuscated: "jane [at] test [dot] org", normalized: "jane@test.org" },
      ],
    });

    const result = parseOpenAiResponse(response);

    expect(result).toHaveLength(2);
    expect(result[0]).toEqual({
      match: "john at example dot com",
      type: "email-obfuscated",
      normalized: "john@example.com",
    });
    expect(result[1]).toEqual({
      match: "jane [at] test [dot] org",
      type: "email-obfuscated",
      normalized: "jane@test.org",
    });
  });

  it("should return empty array for empty emails list", () => {
    const response = JSON.stringify({ emails: [] });

    const result = parseOpenAiResponse(response);

    expect(result).toEqual([]);
  });

  it("should extract JSON from response with thinking tags", () => {
    const response = `<think>
Let me analyze this text for obfuscated emails...
I see "johndoe at example dot com" which is clearly an obfuscated email.
</think>
{"emails": [{"obfuscated": "johndoe at example dot com", "normalized": "johndoe@example.com"}]}`;

    const result = parseOpenAiResponse(response);

    expect(result).toEqual([
      {
        match: "johndoe at example dot com",
        type: "email-obfuscated",
        normalized: "johndoe@example.com",
      },
    ]);
  });

  it("should return empty array for invalid JSON", () => {
    const response = "This is not JSON at all";

    const result = parseOpenAiResponse(response);

    expect(result).toEqual([]);
  });

  it("should return empty array for malformed JSON", () => {
    const response = '{"emails": [{"invalid": "structure"}]}';

    const result = parseOpenAiResponse(response);

    expect(result).toEqual([]);
  });

  it("should return empty array for syntactically invalid JSON with braces", () => {
    // This contains braces so it will be matched, but JSON.parse will throw
    const response = "Here is the result: {not valid json at all}";

    const result = parseOpenAiResponse(response);

    expect(result).toEqual([]);
  });

  it("should return empty array for invalid email format in response", () => {
    const response = JSON.stringify({
      emails: [{ obfuscated: "not an email", normalized: "invalid-email" }],
    });

    const result = parseOpenAiResponse(response);

    expect(result).toEqual([]);
  });

  it("should handle response with extra whitespace", () => {
    const response = `

    {"emails": [{"obfuscated": "test at example dot com", "normalized": "test@example.com"}]}

    `;

    const result = parseOpenAiResponse(response);

    expect(result).toEqual([
      {
        match: "test at example dot com",
        type: "email-obfuscated",
        normalized: "test@example.com",
      },
    ]);
  });
});

describe("createOpenAiObfuscatedEmailDetectorWithClient", () => {
  it("should return success result with detections when API responds with emails", async () => {
    const mockClient = createMockOpenAiClient(async () => ({
      success: true,
      data: makeChatResponse(
        JSON.stringify({
          emails: [
            {
              obfuscated: "johndoe at example dot com",
              normalized: "johndoe@example.com",
            },
          ],
        })
      ),
    }));

    const detector = createOpenAiObfuscatedEmailDetectorWithClient(mockClient);
    const result = await detector.detect("Contact me at johndoe at example dot com");

    expect(result.success).toBe(true);
    expect(result.detections).toEqual([
      {
        match: "johndoe at example dot com",
        type: "email-obfuscated",
        normalized: "johndoe@example.com",
      },
    ]);
  });

  it("should return success result with empty detections when no emails found", async () => {
    const mockClient = createMockOpenAiClient(async () => ({
      success: true,
      data: makeChatResponse(JSON.stringify({ emails: [] })),
    }));

    const detector = createOpenAiObfuscatedEmailDetectorWithClient(mockClient);
    const result = await detector.detect("No obfuscated emails here");

    expect(result.success).toBe(true);
    expect(result.detections).toEqual([]);
  });

  it("should return error result when API connection fails", async () => {
    const mockClient = createMockOpenAiClient(async () => ({
      success: false,
      error: {
        code: "CONNECTION_ERROR",
        message: "Failed to connect to API: ECONNREFUSED",
      },
    }));

    const detector = createOpenAiObfuscatedEmailDetectorWithClient(mockClient);
    const result = await detector.detect("Some text");

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.code).toBe("CONNECTION_ERROR");
      expect(result.error.message).toContain("ECONNREFUSED");
      expect(result.detections).toEqual([]);
    }
  });

  it("should return error result when API times out", async () => {
    const mockClient = createMockOpenAiClient(async () => ({
      success: false,
      error: {
        code: "TIMEOUT",
        message: "Request was aborted or timed out",
      },
    }));

    const detector = createOpenAiObfuscatedEmailDetectorWithClient(mockClient);
    const result = await detector.detect("Some text");

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.code).toBe("TIMEOUT");
      expect(result.detections).toEqual([]);
    }
  });

  it("should return error result when API returns invalid response", async () => {
    const mockClient = createMockOpenAiClient(async () => ({
      success: false,
      error: {
        code: "INVALID_RESPONSE",
        message: "API returned status 500",
      },
    }));

    const detector = createOpenAiObfuscatedEmailDetectorWithClient(mockClient);
    const result = await detector.detect("Some text");

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.code).toBe("INVALID_RESPONSE");
    }
  });

  it("should detect multiple obfuscation patterns", async () => {
    const mockClient = createMockOpenAiClient(async () => ({
      success: true,
      data: makeChatResponse(
        JSON.stringify({
          emails: [
            { obfuscated: "john at example dot com", normalized: "john@example.com" },
            { obfuscated: "jane [at] test [dot] org", normalized: "jane@test.org" },
            {
              obfuscated: "bob(at)company(dot)net",
              normalized: "bob@company.net",
            },
          ],
        })
      ),
    }));

    const detector = createOpenAiObfuscatedEmailDetectorWithClient(mockClient);
    const result = await detector.detect(
      "Contact john at example dot com or jane [at] test [dot] org or bob(at)company(dot)net"
    );

    expect(result.success).toBe(true);
    expect(result.detections).toHaveLength(3);
  });

  it("should pass abort signal to client", async () => {
    const generateFn = vi.fn().mockResolvedValue({
      success: true,
      data: makeChatResponse(JSON.stringify({ emails: [] })),
    });
    const mockClient = createMockOpenAiClient(generateFn);
    const controller = new AbortController();

    const detector = createOpenAiObfuscatedEmailDetectorWithClient(mockClient);
    await detector.detect("Some text", controller.signal);

    expect(generateFn).toHaveBeenCalledWith(
      expect.objectContaining({
        signal: controller.signal,
        messages: expect.arrayContaining([
          expect.objectContaining({ role: "user", content: "Some text" }),
        ]),
      })
    );
  });

  it("should use system/user message separation for prompt injection mitigation", async () => {
    const generateFn = vi.fn().mockResolvedValue({
      success: true,
      data: makeChatResponse(JSON.stringify({ emails: [] })),
    });
    const mockClient = createMockOpenAiClient(generateFn);

    const detector = createOpenAiObfuscatedEmailDetectorWithClient(mockClient);
    await detector.detect("Some text to analyze");

    const callOptions = generateFn.mock.calls[0]?.[0];
    expect(callOptions.messages).toHaveLength(2);
    expect(callOptions.messages[0].role).toBe("system");
    expect(callOptions.messages[1].role).toBe("user");
    expect(callOptions.messages[1].content).toBe("Some text to analyze");
  });

  it("should handle response with thinking tags from qwen3", async () => {
    const mockClient = createMockOpenAiClient(async () => ({
      success: true,
      data: makeChatResponse(
        `<think>
I need to analyze this text for obfuscated emails.
The pattern "johndoe at example dot com" is clearly an obfuscated email.
</think>
{"emails": [{"obfuscated": "johndoe at example dot com", "normalized": "johndoe@example.com"}]}`
      ),
    }));

    const detector = createOpenAiObfuscatedEmailDetectorWithClient(mockClient);
    const result = await detector.detect("Contact johndoe at example dot com");

    expect(result.success).toBe(true);
    expect(result.detections).toEqual([
      {
        match: "johndoe at example dot com",
        type: "email-obfuscated",
        normalized: "johndoe@example.com",
      },
    ]);
  });

  it("should return success with empty detections for unparseable model response", async () => {
    const mockClient = createMockOpenAiClient(async () => ({
      success: true,
      data: makeChatResponse("I could not find any obfuscated emails in the text."),
    }));

    const detector = createOpenAiObfuscatedEmailDetectorWithClient(mockClient);
    const result = await detector.detect("Some text without emails");

    expect(result.success).toBe(true);
    expect(result.detections).toEqual([]);
  });

  it("should handle empty choices array gracefully", async () => {
    const mockClient = createMockOpenAiClient(async () => ({
      success: true,
      data: {
        id: "chatcmpl-test",
        object: "chat.completion",
        model: "qwen3:8b",
        choices: [],
      },
    }));

    const detector = createOpenAiObfuscatedEmailDetectorWithClient(mockClient);
    const result = await detector.detect("Some text");

    expect(result.success).toBe(true);
    expect(result.detections).toEqual([]);
  });
});

describe("createOpenAiObfuscatedEmailDetector", () => {
  it("should create a detector with default configuration", () => {
    const detector = createOpenAiObfuscatedEmailDetector();

    expect(detector).toBeDefined();
    expect(detector.detect).toBeInstanceOf(Function);
  });

  it("should create a detector with custom configuration", () => {
    const detector = createOpenAiObfuscatedEmailDetector({
      openAi: {
        baseUrl: "http://custom-host:11434/v1",
        model: "custom-model",
        timeoutMs: 60000,
        apiKey: "sk-test",
      },
    });

    expect(detector).toBeDefined();
    expect(detector.detect).toBeInstanceOf(Function);
  });

  it("should create independent detector instances", () => {
    const detector1 = createOpenAiObfuscatedEmailDetector();
    const detector2 = createOpenAiObfuscatedEmailDetector();

    expect(detector1).not.toBe(detector2);
  });

  it("should validate configuration and reject invalid baseUrl", () => {
    expect(() =>
      createOpenAiObfuscatedEmailDetector({
        openAi: {
          baseUrl: "not-a-valid-url",
        },
      })
    ).toThrow();
  });

  it("should validate configuration and reject invalid timeoutMs", () => {
    expect(() =>
      createOpenAiObfuscatedEmailDetector({
        openAi: {
          timeoutMs: -1000,
        },
      })
    ).toThrow();
  });
});

describe("obfuscation pattern detection scenarios", () => {
  const createDetectorWithResponse = (
    emails: Array<{ obfuscated: string; normalized: string }>
  ) => {
    const mockClient = createMockOpenAiClient(async () => ({
      success: true,
      data: makeChatResponse(JSON.stringify({ emails })),
    }));
    return createOpenAiObfuscatedEmailDetectorWithClient(mockClient);
  };

  it("should detect 'at/dot' word substitution pattern", async () => {
    const detector = createDetectorWithResponse([
      { obfuscated: "johndoe at example dot com", normalized: "johndoe@example.com" },
    ]);

    const result = await detector.detect("Email me at johndoe at example dot com");

    expect(result.success).toBe(true);
    expect(result.detections[0]?.normalized).toBe("johndoe@example.com");
  });

  it("should detect bracket substitution pattern", async () => {
    const detector = createDetectorWithResponse([
      { obfuscated: "john.doe [at] example [dot] com", normalized: "john.doe@example.com" },
    ]);

    const result = await detector.detect("Contact john.doe [at] example [dot] com");

    expect(result.success).toBe(true);
    expect(result.detections[0]?.normalized).toBe("john.doe@example.com");
  });

  it("should detect parenthesis substitution pattern", async () => {
    const detector = createDetectorWithResponse([
      { obfuscated: "johndoe(at)example(dot)com", normalized: "johndoe@example.com" },
    ]);

    const result = await detector.detect("Write to johndoe(at)example(dot)com");

    expect(result.success).toBe(true);
    expect(result.detections[0]?.normalized).toBe("johndoe@example.com");
  });

  it("should detect dot spelled out in username pattern", async () => {
    const detector = createDetectorWithResponse([
      { obfuscated: "john dot doe at example dot com", normalized: "john.doe@example.com" },
    ]);

    const result = await detector.detect("Email john dot doe at example dot com");

    expect(result.success).toBe(true);
    expect(result.detections[0]?.normalized).toBe("john.doe@example.com");
  });

  it("should detect spaced out characters pattern", async () => {
    const detector = createDetectorWithResponse([
      { obfuscated: "j o h n @ e x a m p l e . c o m", normalized: "john@example.com" },
    ]);

    const result = await detector.detect("Contact: j o h n @ e x a m p l e . c o m");

    expect(result.success).toBe(true);
    expect(result.detections[0]?.normalized).toBe("john@example.com");
  });

  it("should detect uppercase AT/DOT pattern", async () => {
    const detector = createDetectorWithResponse([
      { obfuscated: "johndoe AT example DOT com", normalized: "johndoe@example.com" },
    ]);

    const result = await detector.detect("Send to johndoe AT example DOT com");

    expect(result.success).toBe(true);
    expect(result.detections[0]?.normalized).toBe("johndoe@example.com");
  });
});
