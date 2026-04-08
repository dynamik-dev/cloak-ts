import type { PlaceholderMap, Store } from "./store-interface.js";

/**
 * Create an in-memory store for testing and single-request use cases.
 *
 * This store uses a Map internally and does not persist data across
 * process restarts. Suitable for testing, development, or scenarios
 * where cloaking and uncloaking happen within the same request/session.
 *
 * The store maintains both forward (placeholder->value) and inverse
 * (value->placeholder) mappings for O(1) lookups in both directions.
 * This enables stable placeholder assignment where the same value
 * always receives the same placeholder.
 *
 * @returns A Store instance with put, get, forget, and getPlaceholderForValue operations
 */
const createArrayStore = (): Store => {
  const data = new Map<string, PlaceholderMap>();
  const inverseIndex = new Map<string, string>();

  /**
   * Remove inverse index entries for values in the given map.
   */
  const removeInverseEntries = (map: PlaceholderMap): void => {
    for (const value of Object.values(map)) {
      inverseIndex.delete(value);
    }
  };

  /**
   * Add inverse index entries from the given map.
   */
  const addInverseEntries = (map: PlaceholderMap): void => {
    for (const [placeholder, value] of Object.entries(map)) {
      inverseIndex.set(value, placeholder);
    }
  };

  return {
    put: (key: string, map: PlaceholderMap): void => {
      const existingMap = data.get(key);

      // Remove old inverse entries if overwriting
      if (existingMap !== undefined) {
        removeInverseEntries(existingMap);
      }

      // Store forward mapping
      data.set(key, { ...map });

      // Add new inverse entries
      addInverseEntries(map);
    },

    get: (key: string): PlaceholderMap | null => {
      const value = data.get(key);
      return value !== undefined ? { ...value } : null;
    },

    forget: (key: string): void => {
      const existingMap = data.get(key);

      // Remove inverse entries before deleting
      if (existingMap !== undefined) {
        removeInverseEntries(existingMap);
      }

      data.delete(key);
    },

    getPlaceholderForValue: (value: string): string | null => {
      return inverseIndex.get(value) ?? null;
    },
  };
};

export { createArrayStore };
