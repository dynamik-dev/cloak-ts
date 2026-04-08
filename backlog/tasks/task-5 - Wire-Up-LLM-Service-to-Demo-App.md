---
id: task-5
title: Wire Up LLM Service to Demo App
status: To Do
assignee: []
created_date: '2026-01-08 10:00'
labels:
  - bug
  - demo
  - integration
dependencies:
  - task-3.4
priority: high
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The demo app's "Send" button currently sets `isLoading: true` but never actually calls the LLM service. The `handleSend` function in `App.tsx` is a placeholder implementation that leaves the UI stuck in a "Processing..." state forever.

The LLM service (`llm-service.ts`) and Ollama provider (`ollama-provider.ts`) already exist and are properly implemented, but they are never instantiated or invoked from the App component.

### Current Behavior
1. User enters text in the input panel
2. Text is cloaked and displayed in the Cloaked panel
3. User clicks "Send"
4. UI shows "Processing..." indefinitely
5. No network request is made
6. No LLM response is ever received

### Expected Behavior
1. User enters text in the input panel
2. Text is cloaked and displayed in the Cloaked panel
3. User clicks "Send"
4. Cloaked text is sent to the configured LLM (Ollama)
5. LLM response is displayed in the LLM Response panel
6. Response is uncloaked and displayed in the Uncloaked panel

### Root Cause
`App.tsx` lines 44-52 - `handleSend` is a placeholder:
```typescript
const handleSend = useCallback(() => {
  // Placeholder implementation: sets isLoading to true
  // Future implementation will trigger the cloak -> LLM -> uncloak pipeline
  setState((prev) => ({
    ...prev,
    isLoading: true,
    error: null,
  }));
}, []);
```
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 `handleSend` instantiates or uses the LLM service with Ollama provider
- [ ] #2 Cloaked text is sent to the LLM when Send is clicked
- [ ] #3 LLM response is stored in state and displayed in LLM Response panel
- [ ] #4 `isLoading` is set to `false` after response is received or on error
- [ ] #5 Errors are captured in state and displayed to the user
- [ ] #6 Response is automatically uncloaked and displayed in Uncloaked panel
- [ ] #7 AbortController support for cancelling in-flight requests
<!-- AC:END -->

## Technical Notes

### Files to Modify
- `apps/demo/src/App.tsx` - Wire up LLM service to handleSend

### Files to Reference
- `apps/demo/src/services/llm/llm-service.ts` - Existing LLM service
- `apps/demo/src/services/llm/ollama-provider.ts` - Ollama provider implementation
- `apps/demo/src/hooks/use-cloak.ts` - Existing cloak/uncloak hook

### Implementation Approach
1. Create or import the Ollama provider with appropriate configuration
2. Create an LLM service instance using `createLlmService`
3. In `handleSend`, call `llmService.processCloakedText(cloakedText)`
4. Update state with the response or error
5. Consider using `useMemo` or `useRef` for service instance to avoid recreation
