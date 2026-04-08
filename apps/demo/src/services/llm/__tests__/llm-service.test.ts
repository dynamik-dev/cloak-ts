import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  LlmServiceConfigSchema,
  LlmServiceStateSchema,
  createDelayedMockProvider,
  createInitialServiceState,
  createLlmService,
  createMockProvider,
} from "../llm-service.js";
import {
  type ChatMessage,
  type LlmProvider,
  type LlmRequestInput,
  createFailureResult,
  createLlmError,
  createSuccessResult,
} from "../provider-interface.js";

// Helper to create a simple user message
const userMessage = (content: string): ChatMessage => ({ role: "user", content });

describe("LlmServiceConfigSchema", () => {
  it("should validate empty config", () => {
    const result = LlmServiceConfigSchema.parse({});

    expect(result.defaultOptions).toBeUndefined();
  });

  it("should validate config with default options", () => {
    const result = LlmServiceConfigSchema.parse({
      defaultOptions: {
        temperature: 0.5,
        maxTokens: 500,
      },
    });

    expect(result.defaultOptions?.temperature).toBe(0.5);
    expect(result.defaultOptions?.maxTokens).toBe(500);
  });

  it("should apply defaults to nested options", () => {
    const result = LlmServiceConfigSchema.parse({
      defaultOptions: {},
    });

    expect(result.defaultOptions?.temperature).toBe(0.7);
    expect(result.defaultOptions?.maxTokens).toBe(1024);
  });
});

describe("LlmServiceStateSchema", () => {
  it("should validate a complete state", () => {
    const state = {
      isLoading: true,
      lastError: "Some error",
      lastResponse: "Some response",
    };

    const result = LlmServiceStateSchema.parse(state);

    expect(result).toEqual(state);
  });

  it("should validate state with null values", () => {
    const result = LlmServiceStateSchema.parse({
      isLoading: false,
      lastError: null,
      lastResponse: null,
    });

    expect(result.lastError).toBeNull();
    expect(result.lastResponse).toBeNull();
  });

  it("should reject missing isLoading", () => {
    expect(() =>
      LlmServiceStateSchema.parse({
        lastError: null,
        lastResponse: null,
      })
    ).toThrow();
  });
});

describe("createInitialServiceState", () => {
  it("should create state with default values", () => {
    const state = createInitialServiceState();

    expect(state.isLoading).toBe(false);
    expect(state.lastError).toBeNull();
    expect(state.lastResponse).toBeNull();
  });

  it("should create independent state objects", () => {
    const state1 = createInitialServiceState();
    const state2 = createInitialServiceState();

    expect(state1).not.toBe(state2);
    expect(state1).toEqual(state2);
  });

  it("should create state that passes schema validation", () => {
    const state = createInitialServiceState();
    const validated = LlmServiceStateSchema.parse(state);

    expect(validated).toEqual(state);
  });
});

describe("createMockProvider", () => {
  it("should create a provider with the given name", () => {
    const mockResult = createSuccessResult({
      content: "Hello",
      model: "mock",
      done: true,
    });

    const provider = createMockProvider(mockResult, "test-provider");

    expect(provider.name).toBe("test-provider");
  });

  it("should use default name when not provided", () => {
    const mockResult = createSuccessResult({
      content: "Hello",
      model: "mock",
      done: true,
    });

    const provider = createMockProvider(mockResult);

    expect(provider.name).toBe("mock");
  });

  it("should return the configured response", async () => {
    const mockResult = createSuccessResult({
      content: "Mock response",
      model: "mock-model",
      done: true,
    });

    const provider = createMockProvider(mockResult);
    const result = await provider.generate({ messages: [userMessage("Test")] });

    expect(result).toEqual(mockResult);
  });

  it("should return error result when configured", async () => {
    const mockResult = createFailureResult(createLlmError("TIMEOUT", "Request timed out"));

    const provider = createMockProvider(mockResult);
    const result = await provider.generate({ messages: [userMessage("Test")] });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.code).toBe("TIMEOUT");
    }
  });
});

describe("createDelayedMockProvider", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("should delay the response", async () => {
    const mockResult = createSuccessResult({
      content: "Delayed",
      model: "mock",
      done: true,
    });

    const provider = createDelayedMockProvider(mockResult, 1000);
    let resolved = false;

    const resultPromise = provider.generate({ messages: [userMessage("Test")] }).then((r) => {
      resolved = true;
      return r;
    });

    expect(resolved).toBe(false);

    await vi.advanceTimersByTimeAsync(500);
    expect(resolved).toBe(false);

    await vi.advanceTimersByTimeAsync(500);
    const result = await resultPromise;

    expect(resolved).toBe(true);
    expect(result).toEqual(mockResult);
  });

  it("should abort on signal", async () => {
    const mockResult = createSuccessResult({
      content: "Test",
      model: "mock",
      done: true,
    });

    const controller = new AbortController();
    const provider = createDelayedMockProvider(mockResult, 5000);

    const resultPromise = provider.generate({ messages: [userMessage("Test")] }, controller.signal);

    await vi.advanceTimersByTimeAsync(1000);
    controller.abort();

    await expect(resultPromise).rejects.toThrow("Aborted");
  });
});

describe("createLlmService", () => {
  const createSuccessMockProvider = (content = "Response"): LlmProvider =>
    createMockProvider(
      createSuccessResult({
        content,
        model: "mock",
        done: true,
      })
    );

  const createErrorMockProvider = (
    code: "TIMEOUT" | "CONNECTION_ERROR" | "UNKNOWN" = "UNKNOWN",
    message = "Error"
  ): LlmProvider => createMockProvider(createFailureResult(createLlmError(code, message)));

  it("should create a service with the given provider", () => {
    const provider = createSuccessMockProvider();
    const service = createLlmService({ provider });

    expect(service.provider).toBe(provider);
  });

  it("should expose provider name through provider property", () => {
    const provider = createMockProvider(
      createSuccessResult({ content: "Hi", model: "test", done: true }),
      "custom-provider"
    );
    const service = createLlmService({ provider });

    expect(service.provider.name).toBe("custom-provider");
  });

  describe("chat", () => {
    it("should return success result from provider", async () => {
      const provider = createSuccessMockProvider("Hello, world!");
      const service = createLlmService({ provider });

      const result = await service.chat([userMessage("Test prompt")]);

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.content).toBe("Hello, world!");
      }
    });

    it("should return error result from provider", async () => {
      const provider = createErrorMockProvider("TIMEOUT", "Request timed out");
      const service = createLlmService({ provider });

      const result = await service.chat([userMessage("Test prompt")]);

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.code).toBe("TIMEOUT");
      }
    });

    it("should reject empty messages array", async () => {
      const provider = createSuccessMockProvider();
      const service = createLlmService({ provider });

      const result = await service.chat([]);

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.code).toBe("INVALID_REQUEST");
        expect(result.error.message).toContain("empty");
      }
    });

    it("should handle multi-turn conversation", async () => {
      let capturedRequest: LlmRequestInput | null = null;
      const provider: LlmProvider = {
        name: "capture",
        generate: async (request) => {
          capturedRequest = request;
          return createSuccessResult({
            content: "Response",
            model: "mock",
            done: true,
          });
        },
      };

      const service = createLlmService({ provider });

      const messages: ChatMessage[] = [
        { role: "user", content: "Hello" },
        { role: "assistant", content: "Hi there!" },
        { role: "user", content: "How are you?" },
      ];

      await service.chat(messages);

      expect(capturedRequest).not.toBeNull();
      expect(capturedRequest!.messages).toHaveLength(3);
      expect(capturedRequest!.messages[0]?.content).toBe("Hello");
      expect(capturedRequest!.messages[1]?.role).toBe("assistant");
    });

    it("should merge request options with default options", async () => {
      let capturedRequest: LlmRequestInput | null = null;
      const provider: LlmProvider = {
        name: "capture",
        generate: async (request) => {
          capturedRequest = request;
          return createSuccessResult({
            content: "Response",
            model: "mock",
            done: true,
          });
        },
      };

      const service = createLlmService({
        provider,
        config: {
          defaultOptions: { temperature: 0.3, maxTokens: 500 },
        },
      });

      await service.chat([userMessage("Test")], { temperature: 0.8 });

      expect(capturedRequest).not.toBeNull();
      const request = capturedRequest!;
      expect(request.options?.temperature).toBe(0.8);
      expect(request.options?.maxTokens).toBe(500);
    });
  });

  describe("getState", () => {
    it("should return initial state before any requests", () => {
      const provider = createSuccessMockProvider();
      const service = createLlmService({ provider });

      const state = service.getState();

      expect(state.isLoading).toBe(false);
      expect(state.lastError).toBeNull();
      expect(state.lastResponse).toBeNull();
    });

    it("should return a copy of state", () => {
      const provider = createSuccessMockProvider();
      const service = createLlmService({ provider });

      const state1 = service.getState();
      const state2 = service.getState();

      expect(state1).not.toBe(state2);
      expect(state1).toEqual(state2);
    });

    it("should update lastResponse on success", async () => {
      const provider = createSuccessMockProvider("Success response");
      const service = createLlmService({ provider });

      await service.chat([userMessage("Test")]);
      const state = service.getState();

      expect(state.isLoading).toBe(false);
      expect(state.lastResponse).toBe("Success response");
      expect(state.lastError).toBeNull();
    });

    it("should update lastError on failure", async () => {
      const provider = createErrorMockProvider("TIMEOUT", "Request timed out");
      const service = createLlmService({ provider });

      await service.chat([userMessage("Test")]);
      const state = service.getState();

      expect(state.isLoading).toBe(false);
      expect(state.lastError).toBe("Request timed out");
    });
  });

  describe("onStateChange callback", () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it("should call onStateChange when loading starts", async () => {
      const stateChanges: Array<{ isLoading: boolean }> = [];
      const provider = createDelayedMockProvider(
        createSuccessResult({ content: "Hi", model: "mock", done: true }),
        100
      );

      const service = createLlmService({
        provider,
        onStateChange: (state) => stateChanges.push({ isLoading: state.isLoading }),
      });

      const resultPromise = service.chat([userMessage("Test")]);

      // First state change should set isLoading to true
      expect(stateChanges.length).toBeGreaterThanOrEqual(1);
      expect(stateChanges[0]?.isLoading).toBe(true);

      await vi.runAllTimersAsync();
      await resultPromise;
    });

    it("should call onStateChange when loading completes", async () => {
      const stateChanges: Array<{ isLoading: boolean; lastResponse: string | null }> = [];
      const provider = createSuccessMockProvider("Response");

      const service = createLlmService({
        provider,
        onStateChange: (state) =>
          stateChanges.push({
            isLoading: state.isLoading,
            lastResponse: state.lastResponse,
          }),
      });

      await service.chat([userMessage("Test")]);

      // Should have at least loading start and end
      expect(stateChanges.length).toBeGreaterThanOrEqual(2);
      const lastChange = stateChanges[stateChanges.length - 1];
      expect(lastChange?.isLoading).toBe(false);
      expect(lastChange?.lastResponse).toBe("Response");
    });

    it("should call onStateChange with error on failure", async () => {
      const stateChanges: Array<{ lastError: string | null }> = [];
      const provider = createErrorMockProvider("TIMEOUT", "Timed out");

      const service = createLlmService({
        provider,
        onStateChange: (state) => stateChanges.push({ lastError: state.lastError }),
      });

      await service.chat([userMessage("Test")]);

      const lastChange = stateChanges[stateChanges.length - 1];
      expect(lastChange?.lastError).toBe("Timed out");
    });
  });

  describe("abort signal handling", () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it("should pass abort signal to provider", async () => {
      let receivedSignal: AbortSignal | undefined;
      const provider: LlmProvider = {
        name: "signal-capture",
        generate: async (_request, signal) => {
          receivedSignal = signal;
          return createSuccessResult({
            content: "Response",
            model: "mock",
            done: true,
          });
        },
      };

      const service = createLlmService({ provider });
      const controller = new AbortController();

      await service.chat([userMessage("Test")], undefined, controller.signal);

      expect(receivedSignal).toBe(controller.signal);
    });

    it("should handle aborted requests gracefully", async () => {
      const provider = createDelayedMockProvider(
        createSuccessResult({ content: "Hi", model: "mock", done: true }),
        5000
      );

      const service = createLlmService({ provider });
      const controller = new AbortController();

      const resultPromise = service.chat([userMessage("Test")], undefined, controller.signal);

      await vi.advanceTimersByTimeAsync(1000);
      controller.abort();

      // The service catches the abort and returns an error result
      const result = await resultPromise;
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.message).toContain("Aborted");
      }
    });
  });

  describe("exception handling", () => {
    it("should handle provider throwing exception", async () => {
      const provider: LlmProvider = {
        name: "throwing",
        generate: async () => {
          throw new Error("Unexpected exception");
        },
      };

      const service = createLlmService({ provider });
      const result = await service.chat([userMessage("Test")]);

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.code).toBe("UNKNOWN");
        expect(result.error.message).toBe("Unexpected exception");
      }
    });

    it("should handle non-Error exceptions", async () => {
      const provider: LlmProvider = {
        name: "throwing",
        generate: async () => {
          throw "string error";
        },
      };

      const service = createLlmService({ provider });
      const result = await service.chat([userMessage("Test")]);

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.code).toBe("UNKNOWN");
        expect(result.error.message).toBe("string error");
      }
    });

    it("should update state on exception", async () => {
      const provider: LlmProvider = {
        name: "throwing",
        generate: async () => {
          throw new Error("Crash");
        },
      };

      const service = createLlmService({ provider });
      await service.chat([userMessage("Test")]);

      const state = service.getState();
      expect(state.isLoading).toBe(false);
      expect(state.lastError).toBe("Crash");
    });
  });

  describe("options handling", () => {
    it("should use default options when none provided", async () => {
      let capturedRequest: LlmRequestInput | null = null;
      const provider: LlmProvider = {
        name: "capture",
        generate: async (request) => {
          capturedRequest = request;
          return createSuccessResult({
            content: "Response",
            model: "mock",
            done: true,
          });
        },
      };

      const service = createLlmService({
        provider,
        config: {
          defaultOptions: { temperature: 0.2, maxTokens: 1024 },
        },
      });

      await service.chat([userMessage("Test")]);

      expect(capturedRequest).not.toBeNull();
      const request = capturedRequest!;
      expect(request.options?.temperature).toBe(0.2);
    });

    it("should work without any options", async () => {
      let capturedRequest: LlmRequestInput | null = null;
      const provider: LlmProvider = {
        name: "capture",
        generate: async (request) => {
          capturedRequest = request;
          return createSuccessResult({
            content: "Response",
            model: "mock",
            done: true,
          });
        },
      };

      const service = createLlmService({ provider });
      await service.chat([userMessage("Test")]);

      expect(capturedRequest).not.toBeNull();
      const request = capturedRequest!;
      expect(request.options).toBeUndefined();
    });
  });
});
