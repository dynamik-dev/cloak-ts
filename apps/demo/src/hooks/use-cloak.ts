import {
  type Cloak,
  PLACEHOLDER_PATTERN,
  type Store,
  createLocalStorageStore,
  makeCloak,
} from "@repo/cloak-ts";
import { useCallback, useMemo, useRef } from "react";
import type { RestoredValue } from "../utils/parse-uncloaked-text";

/**
 * Configuration for the useCloak hook with injectable dependencies.
 * This enables testing by allowing injection of mock stores.
 */
type UseCloakConfig = {
  /**
   * Factory function to create a store instance.
   * Defaults to createLocalStorageStore for browser persistence.
   */
  createStore?: () => Store;
};

/**
 * Return type for the useCloak hook.
 */
type UseCloakResult = {
  /**
   * Transform input text by replacing sensitive data with placeholders.
   */
  cloak: (text: string) => string;

  /**
   * Restore original values from placeholders in text.
   */
  uncloak: (text: string) => string;

  /**
   * Extract restored values from cloaked text for highlighting.
   * Parses placeholders and looks up their original values from the store.
   */
  getRestoredValues: (cloakedText: string) => RestoredValue[];

  /**
   * Clear all stored cloak mappings from localStorage.
   */
  clearStorage: () => void;

  /**
   * The underlying store instance (exposed for advanced use cases).
   */
  store: Store;
};

/**
 * Hook providing access to a shared Cloak instance for the demo application.
 *
 * The store is created once and persisted across renders, enabling the uncloak
 * operation to restore original values even after multiple cloak operations.
 *
 * @param config - Optional configuration with injectable store factory
 * @returns Object with cloak, uncloak functions and the underlying store
 */
const useCloak = (config: UseCloakConfig = {}): UseCloakResult => {
  const createStore = config.createStore ?? createLocalStorageStore;

  // Create store once and persist across renders
  const storeRef = useRef<Store | null>(null);
  if (storeRef.current === null) {
    storeRef.current = createStore();
  }
  // storeRef.current is guaranteed to be non-null after initialization
  const store = storeRef.current as Store;

  // Create cloak instance once with the persistent store
  const cloakInstance = useMemo((): Cloak => {
    return makeCloak(store);
  }, [store]);

  const cloak = useCallback(
    (text: string): string => {
      return cloakInstance.cloak(text);
    },
    [cloakInstance]
  );

  const uncloak = useCallback(
    (text: string): string => {
      return cloakInstance.uncloak(text);
    },
    [cloakInstance]
  );

  const getRestoredValues = useCallback(
    (cloakedText: string): RestoredValue[] => {
      if (cloakedText.length === 0) {
        return [];
      }

      const restoredValues: RestoredValue[] = [];
      const seenValues = new Set<string>();

      // Reset lastIndex for global regex
      PLACEHOLDER_PATTERN.lastIndex = 0;

      let match = PLACEHOLDER_PATTERN.exec(cloakedText);
      while (match !== null) {
        const detectionType = match[1]!;
        const key = match[2]!;
        const placeholder = match[0];

        // Look up the original value from the store
        const map = store.get(`cloak:${key}`);
        if (map !== null && map[placeholder] !== undefined) {
          const originalValue = map[placeholder];
          // Avoid duplicates
          if (!seenValues.has(originalValue)) {
            seenValues.add(originalValue);
            restoredValues.push({
              originalValue,
              detectionType,
            });
          }
        }

        match = PLACEHOLDER_PATTERN.exec(cloakedText);
      }

      return restoredValues;
    },
    [store]
  );

  const clearStorage = useCallback(() => {
    // Clear all cloak-related entries from localStorage
    if (typeof window !== "undefined" && window.localStorage) {
      const keysToRemove: string[] = [];
      for (let i = 0; i < window.localStorage.length; i++) {
        const key = window.localStorage.key(i);
        if (key !== null && key.startsWith("cloak:")) {
          keysToRemove.push(key);
        }
      }
      for (const key of keysToRemove) {
        window.localStorage.removeItem(key);
      }
    }
  }, []);

  return { cloak, uncloak, getRestoredValues, clearStorage, store };
};

export { useCloak };
export type { UseCloakConfig, UseCloakResult };
