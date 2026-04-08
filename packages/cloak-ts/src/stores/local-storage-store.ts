import { InverseIndexSchema, PlaceholderMapSchema } from "./store-interface.js";
import type { InverseIndex, PlaceholderMap, Store } from "./store-interface.js";

/**
 * Configuration options for the localStorage store.
 */
type LocalStorageStoreOptions = {
  /**
   * Optional localStorage implementation to use.
   * Defaults to window.localStorage when available.
   * Useful for testing or custom storage backends.
   */
  storage?: Storage;
};

/**
 * Safely retrieves the localStorage object, returning null if unavailable.
 * This handles SSR/Node environments where window is not defined.
 *
 * @param windowObj - Optional window object for testing. Defaults to globalThis.window.
 * @returns The localStorage object or null if unavailable.
 */
const getLocalStorage = (
  windowObj: (Window & typeof globalThis) | undefined = typeof window !== "undefined"
    ? window
    : undefined
): Storage | null => {
  if (windowObj === undefined) {
    return null;
  }
  try {
    return windowObj.localStorage;
  } catch {
    // localStorage may throw in certain contexts (e.g., sandboxed iframes)
    return null;
  }
};

/**
 * Safely parses JSON and validates it against the PlaceholderMap schema.
 * Returns null for any parse errors or validation failures.
 */
const safeParseJson = (value: string): PlaceholderMap | null => {
  try {
    const parsed: unknown = JSON.parse(value);
    const result = PlaceholderMapSchema.safeParse(parsed);
    return result.success ? result.data : null;
  } catch {
    return null;
  }
};

/**
 * Safely parses JSON and validates it against the InverseIndex schema.
 * Returns null for any parse errors or validation failures.
 */
const safeParseInverseIndex = (value: string): InverseIndex | null => {
  try {
    const parsed: unknown = JSON.parse(value);
    const result = InverseIndexSchema.safeParse(parsed);
    return result.success ? result.data : null;
  } catch {
    return null;
  }
};

/**
 * Create a simple hash of a string for use as an index key.
 * This is used to hash potentially long or sensitive values for the inverse index.
 * Uses a simple djb2-like hash that is fast and produces reasonable distribution.
 */
const hashValue = (value: string): string => {
  let hash = 5381;
  for (let i = 0; i < value.length; i++) {
    hash = (hash * 33) ^ value.charCodeAt(i);
  }
  // Convert to unsigned 32-bit integer and then to base36 for compact representation
  return (hash >>> 0).toString(36);
};

/**
 * The key used to store the global inverse index in localStorage.
 */
const INVERSE_INDEX_KEY = "cloak:inverse-index";

/**
 * Create a localStorage-backed store for persisting cloaked data mappings.
 *
 * This store uses the browser's localStorage API to persist data across
 * page reloads and browser sessions. Suitable for client-side applications
 * where cloaking data needs to survive navigation.
 *
 * The store maintains both forward (placeholder->value) and inverse
 * (value->placeholder) mappings. The inverse index enables O(1) lookups
 * to find existing placeholders for values, supporting stable placeholder
 * assignment across multiple cloak operations.
 *
 * When localStorage is not available (SSR, Node.js, sandboxed iframes),
 * the store operations become no-ops: put does nothing, get returns null,
 * and forget does nothing. This allows code to work seamlessly across
 * environments without conditional checks.
 *
 * @param options - Optional configuration including custom storage implementation
 * @returns A Store instance with put, get, forget, and getPlaceholderForValue operations
 */
const createLocalStorageStore = (options: LocalStorageStoreOptions = {}): Store => {
  const storage: Storage | null = options.storage ?? getLocalStorage();

  /**
   * Load the inverse index from storage.
   */
  const loadInverseIndex = (): InverseIndex => {
    if (storage === null) {
      return {};
    }
    try {
      const value = storage.getItem(INVERSE_INDEX_KEY);
      if (value === null) {
        return {};
      }
      const parsed = safeParseInverseIndex(value);
      return parsed ?? {};
    } catch {
      return {};
    }
  };

  /**
   * Save the inverse index to storage.
   */
  const saveInverseIndex = (index: InverseIndex): void => {
    if (storage === null) {
      return;
    }
    try {
      storage.setItem(INVERSE_INDEX_KEY, JSON.stringify(index));
    } catch {
      // Silently fail if storage is full or write fails
    }
  };

  /**
   * Add entries to the inverse index for the given placeholder map.
   */
  const addInverseEntries = (map: PlaceholderMap): void => {
    const index = loadInverseIndex();
    for (const [placeholder, value] of Object.entries(map)) {
      const hashedValue = hashValue(value);
      // Store both the placeholder and the original value for verification
      index[hashedValue] = JSON.stringify({ placeholder, value });
    }
    saveInverseIndex(index);
  };

  /**
   * Remove entries from the inverse index for the given placeholder map.
   */
  const removeInverseEntries = (map: PlaceholderMap): void => {
    const index = loadInverseIndex();
    for (const value of Object.values(map)) {
      const hashedValue = hashValue(value);
      delete index[hashedValue];
    }
    saveInverseIndex(index);
  };

  return {
    put: (key: string, map: PlaceholderMap): void => {
      if (storage === null) {
        return;
      }

      // Get existing map to clean up old inverse entries
      try {
        const existingValue = storage.getItem(key);
        if (existingValue !== null) {
          const existingMap = safeParseJson(existingValue);
          if (existingMap !== null) {
            removeInverseEntries(existingMap);
          }
        }
      } catch {
        // Continue even if we can't clean up old entries
      }

      try {
        const serialized = JSON.stringify({ ...map });
        storage.setItem(key, serialized);
        addInverseEntries(map);
      } catch {
        // Silently fail if storage is full or write fails
      }
    },

    get: (key: string): PlaceholderMap | null => {
      if (storage === null) {
        return null;
      }
      try {
        const value = storage.getItem(key);
        if (value === null) {
          return null;
        }
        const parsed = safeParseJson(value);
        // Return defensive copy
        return parsed !== null ? { ...parsed } : null;
      } catch {
        return null;
      }
    },

    forget: (key: string): void => {
      if (storage === null) {
        return;
      }

      // Get existing map to clean up inverse entries
      try {
        const existingValue = storage.getItem(key);
        if (existingValue !== null) {
          const existingMap = safeParseJson(existingValue);
          if (existingMap !== null) {
            removeInverseEntries(existingMap);
          }
        }
      } catch {
        // Continue even if we can't clean up inverse entries
      }

      try {
        storage.removeItem(key);
      } catch {
        // Silently fail if removal fails
      }
    },

    getPlaceholderForValue: (value: string): string | null => {
      if (storage === null) {
        return null;
      }

      try {
        const index = loadInverseIndex();
        const hashedValue = hashValue(value);
        const entry = index[hashedValue];

        if (entry === undefined) {
          return null;
        }

        // Parse the stored entry and verify the value matches
        // This handles potential hash collisions
        const parsed: unknown = JSON.parse(entry);
        if (
          typeof parsed === "object" &&
          parsed !== null &&
          "placeholder" in parsed &&
          "value" in parsed &&
          typeof (parsed as { placeholder: unknown }).placeholder === "string" &&
          (parsed as { value: unknown }).value === value
        ) {
          return (parsed as { placeholder: string }).placeholder;
        }

        return null;
      } catch {
        return null;
      }
    },
  };
};

export { createLocalStorageStore, getLocalStorage, hashValue, INVERSE_INDEX_KEY };
export type { LocalStorageStoreOptions };
