import { makeCloak } from "./cloak.js";
import type { Detector } from "./detectors/detector-interface.js";
import type { Store } from "./stores/store-interface.js";

/**
 * Cloak sensitive data in text using the provided detectors.
 *
 * This is a convenience function that creates a Cloak instance and calls cloak().
 * For repeated operations, consider creating a Cloak instance directly for better performance.
 *
 * @param text - The text to cloak
 * @param detectors - Optional detectors to use (defaults to EmailDetector)
 * @param store - Optional store instance (defaults to the default store)
 * @returns The cloaked text with placeholders
 */
const cloak = (text: string, detectors?: Detector[], store?: Store): string => {
  return makeCloak(store).cloak(text, detectors);
};

/**
 * Uncloak text by replacing placeholders with original values.
 *
 * This is a convenience function that creates a Cloak instance and calls uncloak().
 * For repeated operations, consider creating a Cloak instance directly for better performance.
 *
 * @param text - The text containing placeholders
 * @param store - Optional store instance (defaults to the default store)
 * @returns The uncloaked text with original values
 */
const uncloak = (text: string, store?: Store): string => {
  return makeCloak(store).uncloak(text);
};

export { cloak, uncloak };
