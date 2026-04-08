# Stores

Stores persist the mapping between placeholders and original values. cloak-ts includes two built-in stores.

## Array store (in-memory)

The default store. Mappings live in memory and are lost when the process exits.

```typescript
import { createArrayStore } from "@repo/cloak-ts";

const store = createArrayStore();
```

Use this for server-side or ephemeral contexts where persistence isn't needed.

## localStorage store (browser)

Persists mappings to the browser's `localStorage`. Survives page reloads and browser restarts.

```typescript
import { createLocalStorageStore } from "@repo/cloak-ts";

const store = createLocalStorageStore();
```

When `localStorage` is unavailable (SSR, Node.js, sandboxed iframes), all operations become silent no-ops — `put` does nothing, `get` returns `null`. No conditional checks needed.

### Custom storage backend

You can inject any `Storage`-compatible object:

```typescript
const store = createLocalStorageStore({
  storage: myCustomStorage,
});
```

## Store interface

To build a custom store, implement the `Store` type:

```typescript
import type { PlaceholderMap, Store } from "@repo/cloak-ts";

const myStore: Store = {
  put: (key: string, map: PlaceholderMap): void => {
    // Save the placeholder-to-value mapping
  },
  get: (key: string): PlaceholderMap | null => {
    // Retrieve a mapping by key
  },
  forget: (key: string): void => {
    // Remove a mapping
  },
  getPlaceholderForValue: (value: string): string | null => {
    // Reverse lookup: find the placeholder for a given original value
    // This enables stable placeholder assignment
  },
};
```

The `getPlaceholderForValue` method is what enables stable placeholders — the same value always gets the same placeholder within a store's lifetime.
