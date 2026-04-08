<p align="center">
  <img src="cloak-ts.png" alt="cloak-ts" width="1200" />
</p>

# cloak-ts

A TypeScript library for cloaking PII (personally identifiable information) (or anything) before sending text to LLMs, and uncloaking it in responses. Your sensitive data never leaves your environment.

## How it works

1. **Detect** -- Built-in detectors find PII in your text (emails, SSNs, IP addresses)
2. **Cloak** -- Each piece of PII is replaced with a unique placeholder like `{{EMAIL_abc123_1}}`
3. **Send** -- The cloaked text goes to the LLM with a system prompt that treats placeholders as real values
4. **Uncloak** -- Placeholders in the LLM response are swapped back to the original values

```
Input:   "Alert: alice@acme.com logged in from 203.0.113.42"
Cloaked: "Alert: {{EMAIL_xK2mNp_1}} logged in from {{IP_ADDRESS_xK2mNp_1}}"
  LLM responds using placeholders...
Output:  "Alert: alice@acme.com logged in from 203.0.113.42"
```

## Built-in detectors

| Type | Label | Examples |
|------|-------|----------|
| Email addresses | `EMAIL` | `alice@example.com` |
| Social Security Numbers | `SSN` | `451-23-7890`, `451 23 7890`, `451237890` |
| IPv4 addresses | `IP_ADDRESS` | `192.168.1.1`, `10.0.0.1` |

All three are active by default. You can also create custom detectors with `createPatternDetector()`.

## Quick start

### Install

```bash
npm install @repo/cloak-ts
```

### Basic usage

```typescript
import { cloak, uncloak } from "@repo/cloak-ts";

// Cloak PII in text
const cloaked = cloak("Contact alice@acme.com about SSN 451-23-7890");
// => "Contact {{EMAIL_xK2mNp_1}} about {{SSN_xK2mNp_1}}"

// Send `cloaked` to your LLM...

// Uncloak the response
const restored = uncloak(llmResponse);
```

### With a persistent store

```typescript
import { makeCloak, createLocalStorageStore } from "@repo/cloak-ts";

const store = createLocalStorageStore();
const c = makeCloak(store);

const cloaked = c.cloak("Login from 203.0.113.42 by alice@acme.com");
// Later, uncloak responses using the same store
const restored = c.uncloak(llmResponse);
```

### Custom detectors

```typescript
import { makeCloak, createPatternDetector, createArrayStore } from "@repo/cloak-ts";

const phoneDetector = createPatternDetector({
  type: "phone",
  pattern: /\b\d{3}[-.]?\d{3}[-.]?\d{4}\b/g,
});

const c = makeCloak(createArrayStore());
c.withDetectors([phoneDetector]);

const cloaked = c.cloak("Call me at 555-867-5309");
// => "Call me at {{PHONE_xK2mNp_1}}"
```

### System prompt for LLMs

cloak-ts ships a system prompt that prevents LLMs from commenting on or questioning the placeholders:

```typescript
import { CLOAK_SYSTEM_PROMPT } from "@repo/cloak-ts";

const messages = [
  { role: "system", content: CLOAK_SYSTEM_PROMPT },
  { role: "user", content: cloakedText },
];
```

You can also append custom instructions:

```typescript
import { createCloakSystemPrompt } from "@repo/cloak-ts";

const prompt = createCloakSystemPrompt({
  customInstructions: "Always respond in bullet points.",
});
```

## API reference

### Core

| Export | Description |
|--------|-------------|
| `cloak(text, detectors?, store?)` | One-shot cloak convenience function |
| `uncloak(text, store?)` | One-shot uncloak convenience function |
| `makeCloak(store?)` | Create a reusable `Cloak` instance |
| `createCloak(store)` | Create a `Cloak` with an explicit store |

### Cloak instance methods

| Method | Description |
|--------|-------------|
| `.cloak(text, detectors?)` | Replace PII with placeholders |
| `.uncloak(text)` | Restore original values from placeholders |
| `.withDetectors(detectors)` | Set default detectors |
| `.filter(callback)` | Add a detection filter |
| `.withPlaceholderGenerator(generator)` | Use a custom placeholder format |

### Detectors

| Export | Description |
|--------|-------------|
| `createEmailDetector()` | Detects email addresses |
| `createSsnDetector()` | Detects US Social Security Numbers |
| `createIpAddressDetector()` | Detects IPv4 addresses |
| `createPatternDetector(config)` | Create a detector from any regex pattern |

### Stores

| Export | Description |
|--------|-------------|
| `createArrayStore()` | In-memory store (default) |
| `createLocalStorageStore(options?)` | Browser localStorage store with persistence |

### Prompts

| Export | Description |
|--------|-------------|
| `CLOAK_SYSTEM_PROMPT` | System prompt string for LLM integration |
| `createCloakSystemPrompt(options?)` | Build a system prompt with optional custom instructions |

## Running the demo

The repo includes an interactive demo that shows the full cloak/uncloak flow with a live LLM.

### 1. Install dependencies

```bash
npm install
```

### 2. Configure your LLM

```bash
cp apps/demo/.env.example apps/demo/.env
```

Edit `apps/demo/.env` with your LLM details:

**Option A: OpenAI-compatible API** (OpenAI, Groq, OpenRouter, Together, etc.)

```env
VITE_OPENAI_API_KEY=sk-...
VITE_OPENAI_BASE_URL=https://api.openai.com/v1   # optional
VITE_OPENAI_MODEL=gpt-4o-mini                     # optional
```

**Option B: Ollama (local, no API key needed)**

```bash
ollama pull qwen3:8b
ollama serve
```

No `.env` changes needed -- Ollama defaults work out of the box.

### 3. Run

```bash
npm run dev --filter=demo
```

Open [http://localhost:5173](http://localhost:5173). A sample prompt with emails, SSNs, and IP addresses is pre-loaded -- click **Send** to see it in action.

## Development

```bash
npm install                      # install dependencies
npm run build                    # build all packages
npm run dev                      # dev mode for all apps
npx vitest run                   # run tests (from any package dir)
npm run format                   # format with Biome
npm run lint                     # lint with Biome
```
