# Getting started

## Install

```bash
npm install @repo/cloak-ts
```

## Basic usage

The simplest way to use cloak-ts is with the `cloak` and `uncloak` helper functions:

```typescript
import { cloak, uncloak } from "@repo/cloak-ts";

const input = "Please update the account for alice@acme.com (SSN 451-23-7890)";

// Replace PII with placeholders
const cloaked = cloak(input);
// => "Please update the account for {{EMAIL_xK2mNp_1}} (SSN {{SSN_xK2mNp_1}})"

// Send cloaked text to your LLM...
const llmResponse = await callYourLlm(cloaked);

// Restore original values in the response
const output = uncloak(llmResponse);
```

These helpers create a fresh `Cloak` instance per call using the default in-memory store. For most use cases you'll want a persistent instance instead.

## Using a Cloak instance

Create a `Cloak` instance with `makeCloak()` to reuse the same store across multiple operations:

```typescript
import { makeCloak, createArrayStore } from "@repo/cloak-ts";

const store = createArrayStore();
const c = makeCloak(store);

// First message
const cloaked1 = c.cloak("Contact alice@acme.com");

// Second message — same store, so alice@acme.com gets the same placeholder
const cloaked2 = c.cloak("Reminder: alice@acme.com needs access");

// Uncloak any response that contains placeholders from this store
const restored = c.uncloak(llmResponse);
```

## Browser persistence with localStorage

For browser apps where you want placeholders to survive page reloads:

```typescript
import { makeCloak, createLocalStorageStore } from "@repo/cloak-ts";

const store = createLocalStorageStore();
const c = makeCloak(store);

// Placeholders persist across page reloads
const cloaked = c.cloak("Login from 203.0.113.42");
```

## Adding the system prompt

LLMs may comment on placeholders if they recognize them as template tokens. cloak-ts ships a system prompt that prevents this:

```typescript
import { CLOAK_SYSTEM_PROMPT } from "@repo/cloak-ts";

const messages = [
  { role: "system", content: CLOAK_SYSTEM_PROMPT },
  { role: "user", content: cloakedText },
];

const response = await callYourLlm(messages);
```
