# LLM integration

## The problem

When you send cloaked text to an LLM, it may recognize placeholders like `{{EMAIL_abc123_1}}` as template variables and try to be "helpful":

> "I notice the email placeholders seem generic. Could you provide the actual addresses?"

## The system prompt

cloak-ts ships a system prompt that prevents this. It tells the LLM to treat placeholders as real values:

```typescript
import { CLOAK_SYSTEM_PROMPT } from "@repo/cloak-ts";

// Prepend as a system message
const messages = [
  { role: "system", content: CLOAK_SYSTEM_PROMPT },
  { role: "user", content: cloakedText },
];
```

## Custom instructions

Append domain-specific rules with `createCloakSystemPrompt()`:

```typescript
import { createCloakSystemPrompt } from "@repo/cloak-ts";

const systemPrompt = createCloakSystemPrompt({
  customInstructions: "Respond in JSON format. Keep responses under 200 words.",
});
```

## Full example

```typescript
import {
  makeCloak,
  createArrayStore,
  CLOAK_SYSTEM_PROMPT,
} from "@repo/cloak-ts";

const c = makeCloak(createArrayStore());

// 1. Cloak the user input
const cloaked = c.cloak(userInput);

// 2. Build messages with system prompt
const messages = [
  { role: "system", content: CLOAK_SYSTEM_PROMPT },
  { role: "user", content: cloaked },
];

// 3. Send to LLM (any provider)
const llmResponse = await fetch("https://api.openai.com/v1/chat/completions", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "Authorization": `Bearer ${apiKey}`,
  },
  body: JSON.stringify({
    model: "gpt-4o-mini",
    messages,
  }),
});

const data = await llmResponse.json();
const assistantMessage = data.choices[0].message.content;

// 4. Uncloak the response
const restored = c.uncloak(assistantMessage);
```

## Multi-turn conversations

For chat applications, keep the conversation history in cloaked form and only uncloak for display:

```typescript
const history = [];

// User sends a message
const cloaked = c.cloak(userInput);
history.push({ role: "user", content: cloaked });

// Send full history to LLM
const messages = [
  { role: "system", content: CLOAK_SYSTEM_PROMPT },
  ...history,
];

const response = await callLlm(messages);
history.push({ role: "assistant", content: response });

// Uncloak only for display
const display = c.uncloak(response);
```
