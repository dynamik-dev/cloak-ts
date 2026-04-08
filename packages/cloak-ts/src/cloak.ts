import type { Detection, Detector } from "./detectors/detector-interface.js";
import { createEmailDetector } from "./detectors/email-detector.js";
import { createSsnDetector } from "./detectors/ssn-detector.js";
import { createIpAddressDetector } from "./detectors/ip-address-detector.js";
import {
  type PlaceholderGenerator,
  createPlaceholderGenerator,
} from "./placeholder-generator/index.js";
import { type PlaceholderMap, type Store, createArrayStore } from "./stores/index.js";

/**
 * Configuration for creating a Cloak instance with injectable dependencies.
 */
type CloakConfig = {
  store: Store;
  placeholderGenerator?: PlaceholderGenerator;
};

/**
 * Filter function type for excluding certain detections.
 * Return false to exclude the detection from cloaking.
 */
type DetectionFilter = (detection: Detection) => boolean;

/**
 * Cloak instance with methods for cloaking and uncloaking sensitive data.
 */
type Cloak = {
  /**
   * Set the default detectors to use when none are specified.
   */
  withDetectors: (detectors: Detector[]) => Cloak;

  /**
   * Add a filter to exclude certain detections.
   * Multiple filters can be added - all must return true for a detection to be included.
   *
   * @param callback - Return false to exclude the detection
   */
  filter: (callback: DetectionFilter) => Cloak;

  /**
   * Set a custom placeholder generator.
   */
  withPlaceholderGenerator: (generator: PlaceholderGenerator) => Cloak;

  /**
   * Cloak sensitive data in text, replacing it with placeholders.
   * Uses stable placeholder assignment - the same value will always
   * receive the same placeholder within a store's lifetime.
   *
   * @param text - The text containing sensitive data
   * @param detectors - Optional detectors to use (defaults to configured detectors or EmailDetector)
   * @returns Text with sensitive data replaced by placeholders
   */
  cloak: (text: string, detectors?: Detector[]) => string;

  /**
   * Uncloak text by replacing placeholders with original values.
   *
   * @param text - The text containing placeholders
   * @returns Text with placeholders replaced by original values
   */
  uncloak: (text: string) => string;
};

// Module-level state for default store and resolver
let defaultStore: Store | null = null;
let resolver: (() => Cloak) | null = null;

/**
 * Run detectors on text and collect all detections.
 */
const runDetectors = (text: string, detectors: Detector[]): Detection[] => {
  const detections: Detection[] = [];

  for (const detector of detectors) {
    const results = detector.detect(text);
    detections.push(...results);
  }

  return detections;
};

/**
 * Apply filters to detections.
 */
const applyFilters = (detections: Detection[], filters: DetectionFilter[]): Detection[] => {
  if (filters.length === 0) {
    return detections;
  }

  return detections.filter((detection) => filters.every((filter) => filter(detection)));
};

/**
 * Partition detections into those with existing placeholders and those needing new ones.
 * Returns stable mappings for values that already have placeholders, and the
 * detections that need new placeholders generated.
 */
const partitionDetections = (
  detections: Detection[],
  store: Store
): {
  stableMap: PlaceholderMap;
  newDetections: Detection[];
} => {
  const stableMap: PlaceholderMap = {};
  const newDetections: Detection[] = [];
  const processedValues = new Set<string>();

  for (const detection of detections) {
    // Skip if we've already processed this value in this batch
    if (processedValues.has(detection.match)) {
      continue;
    }
    processedValues.add(detection.match);

    const existingPlaceholder = store.getPlaceholderForValue(detection.match);

    if (existingPlaceholder !== null) {
      stableMap[existingPlaceholder] = detection.match;
    } else {
      newDetections.push(detection);
    }
  }

  return { stableMap, newDetections };
};

/**
 * Create a Cloak instance with the given configuration.
 *
 * Cloak provides a fluent API for:
 * - Detecting sensitive data using configurable detectors
 * - Replacing sensitive data with placeholders
 * - Restoring original values from placeholders
 *
 * Stable Placeholder Assignment:
 * The same value will always receive the same placeholder within a store's
 * lifetime. This is essential for real-time input cloaking where users may
 * type, backspace, and retype the same value - the placeholder remains stable.
 *
 * @param config - Configuration with store and optional placeholder generator
 * @returns A Cloak instance
 */
const createCloakWithConfig = (config: CloakConfig): Cloak => {
  // Internal state - these are captured in the closure
  let defaultDetectors: Detector[] | null = null;
  let filters: DetectionFilter[] = [];
  let placeholderGenerator = config.placeholderGenerator ?? createPlaceholderGenerator();
  const store = config.store;

  const instance: Cloak = {
    withDetectors: (detectors: Detector[]): Cloak => {
      defaultDetectors = detectors;
      return instance;
    },

    filter: (callback: DetectionFilter): Cloak => {
      filters = [...filters, callback];
      return instance;
    },

    withPlaceholderGenerator: (generator: PlaceholderGenerator): Cloak => {
      placeholderGenerator = generator;
      return instance;
    },

    cloak: (text: string, detectors?: Detector[]): string => {
      const activeDetectors = detectors ?? defaultDetectors ?? [createEmailDetector(), createSsnDetector(), createIpAddressDetector()];
      const detections = applyFilters(runDetectors(text, activeDetectors), filters);

      if (detections.length === 0) {
        return text;
      }

      // Partition into stable (reuse) and new (generate) detections
      const { stableMap, newDetections } = partitionDetections(detections, store);

      // Only generate new placeholders for values that don't have them
      let combinedMap: PlaceholderMap = { ...stableMap };

      if (newDetections.length > 0) {
        const result = placeholderGenerator.generate(newDetections);

        // Merge new mappings into combined map
        combinedMap = { ...combinedMap, ...result.map };

        // Store the new mappings (this also updates the inverse index)
        store.put(`cloak:${result.key}`, result.map);
      }

      return placeholderGenerator.replace(text, combinedMap);
    },

    uncloak: (text: string): string => {
      const grouped = placeholderGenerator.parse(text);

      if (Object.keys(grouped).length === 0) {
        return text;
      }

      let result = text;

      for (const [key, placeholders] of Object.entries(grouped)) {
        const map = store.get(`cloak:${key}`);

        if (map === null) {
          continue;
        }

        for (const [placeholder, value] of Object.entries(map)) {
          if (placeholders.includes(placeholder)) {
            result = result.split(placeholder).join(value);
          }
        }
      }

      return result;
    },
  };

  return instance;
};

/**
 * Create a Cloak instance using a specific store.
 *
 * @param store - The store to use for persisting placeholder mappings
 * @returns A Cloak instance
 */
const createCloak = (store: Store): Cloak => {
  return createCloakWithConfig({ store });
};

/**
 * Create a Cloak instance, optionally with a specific store.
 * If no store is provided, uses the default store.
 * If a resolver is set, uses the resolver instead.
 *
 * @param store - Optional store to use
 * @returns A Cloak instance
 */
const makeCloak = (store?: Store): Cloak => {
  if (resolver !== null) {
    return resolver();
  }
  return createCloakWithConfig({ store: store ?? getDefaultStore() });
};

/**
 * Set a custom resolver for creating Cloak instances.
 * This allows framework adapters to override the default factory behavior.
 *
 * @param newResolver - Function that returns a Cloak instance
 */
const setCloakResolver = (newResolver: () => Cloak): void => {
  resolver = newResolver;
};

/**
 * Clear the custom resolver, reverting to default factory behavior.
 */
const clearCloakResolver = (): void => {
  resolver = null;
};

/**
 * Get the default store instance, creating one if necessary.
 *
 * @returns The default Store instance
 */
const getDefaultStore = (): Store => {
  if (defaultStore === null) {
    defaultStore = createArrayStore();
  }
  return defaultStore;
};

/**
 * Set the default store instance.
 * Useful for configuring a shared store across the application.
 *
 * @param store - The store to use as default
 */
const setDefaultStore = (store: Store): void => {
  defaultStore = store;
};

/**
 * Reset the default store to null, forcing a new one to be created on next use.
 */
const resetDefaultStore = (): void => {
  defaultStore = null;
};

export {
  createCloak,
  makeCloak,
  setCloakResolver,
  clearCloakResolver,
  getDefaultStore,
  setDefaultStore,
  resetDefaultStore,
};
export type { CloakConfig, DetectionFilter, Cloak };
