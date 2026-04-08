import { useCallback, useMemo, useRef, useState } from "react";
import { CloakedPanel } from "./components/CloakedPanel";
import { FourPanelLayout } from "./components/FourPanelLayout";
import { InputPanel } from "./components/InputPanel";
import { LlmResponsePanel } from "./components/LlmResponsePanel";
import { Toolbar } from "./components/Toolbar";
import { UncloakedPanel } from "./components/UncloakedPanel";
import { useCloak } from "./hooks/use-cloak";
import { CLOAK_SYSTEM_PROMPT } from "@repo/cloak-ts";
import type { ChatMessage } from "./services/llm/provider-interface";
import { createLlmService } from "./services/llm/llm-service";
import { createProviderFromEnv } from "./services/llm/create-provider-from-env";
import { type DemoState, createInitialDemoState } from "./state/demo-state";

const App = () => {
  const [state, setState] = useState<DemoState>(createInitialDemoState);
  const { cloak, uncloak, getRestoredValues, clearStorage } = useCloak();

  // Create LLM service instance once to avoid recreation on each render
  const llmService = useMemo(() => {
    const provider = createProviderFromEnv();
    return createLlmService({ provider });
  }, []);

  // AbortController ref for cancelling in-flight requests
  const abortControllerRef = useRef<AbortController | null>(null);

  // Compute uncloaked text and restored values from LLM response
  const uncloakedText = useMemo(() => {
    if (state.llmResponse.length === 0) {
      return "";
    }
    return uncloak(state.llmResponse);
  }, [state.llmResponse, uncloak]);

  const restoredValues = useMemo(() => {
    if (state.llmResponse.length === 0) {
      return [];
    }
    return getRestoredValues(state.llmResponse);
  }, [state.llmResponse, getRestoredValues]);

  const handleInputChange = useCallback((value: string) => {
    setState((prev) => ({
      ...prev,
      inputText: value,
    }));
  }, []);

  const handleSend = useCallback(async () => {
    // Abort any previous in-flight request
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }

    // Create a new AbortController for this request
    const controller = new AbortController();
    abortControllerRef.current = controller;

    // Cloak the input text now (on send, not reactively)
    const cloakedText = cloak(state.inputText);

    // Build messages array from conversation history + new user message
    const newUserMessage: ChatMessage = { role: "user", content: cloakedText };
    const messages: ChatMessage[] = [
      { role: "system", content: CLOAK_SYSTEM_PROMPT },
      ...state.conversationHistory.map((msg) => ({
        role: msg.role,
        content: msg.content,
      })),
      newUserMessage,
    ];

    // Set loading state, store cloaked text, clear input, and clear previous error
    setState((prev) => ({
      ...prev,
      cloakedText,
      inputText: "",
      isLoading: true,
      error: null,
    }));

    // Send messages to LLM
    const result = await llmService.chat(messages, undefined, controller.signal);

    // Check if this request was aborted (a newer request replaced it)
    if (controller.signal.aborted) {
      return;
    }

    // Update state based on result
    if (result.success) {
      const assistantMessage = { role: "assistant" as const, content: result.data.content };
      setState((prev) => ({
        ...prev,
        llmResponse: result.data.content,
        conversationHistory: [
          ...prev.conversationHistory,
          { role: "user" as const, content: cloakedText },
          assistantMessage,
        ],
        isLoading: false,
        error: null,
      }));
    } else {
      setState((prev) => ({
        ...prev,
        isLoading: false,
        error: result.error.message,
      }));
    }

    // Clear the controller ref since the request is complete
    if (abortControllerRef.current === controller) {
      abortControllerRef.current = null;
    }
  }, [cloak, state.inputText, state.conversationHistory, llmService]);

  const handleClear = useCallback(() => {
    // Clear just the input, keep conversation
    setState((prev) => ({
      ...prev,
      inputText: "",
    }));
  }, []);

  const handleNewConversation = useCallback(() => {
    // Reset conversation but keep cloak storage
    setState(() => createInitialDemoState());
  }, []);

  const handleClearStorage = useCallback(() => {
    clearStorage();
    setState(() => createInitialDemoState());
  }, [clearStorage]);

  return (
    <FourPanelLayout
      content={{
        input: (
          <InputPanel
            value={state.inputText}
            isLoading={state.isLoading}
            onInputChange={handleInputChange}
            onSend={handleSend}
            onClear={handleClear}
          />
        ),
        cloaked: <CloakedPanel cloakedText={state.cloakedText} />,
        llmResponse: (
          <LlmResponsePanel
            llmResponse={state.llmResponse}
            isLoading={state.isLoading}
            error={state.error}
          />
        ),
        uncloaked: <UncloakedPanel uncloakedText={uncloakedText} restoredValues={restoredValues} />,
      }}
      toolbar={
        <Toolbar
          onNewConversation={handleNewConversation}
          onClearStorage={handleClearStorage}
          messageCount={state.conversationHistory.length}
        />
      }
    />
  );
};

export { App };
