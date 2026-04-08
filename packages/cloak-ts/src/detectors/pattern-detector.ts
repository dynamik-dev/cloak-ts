import type { Detection, Detector } from "./detector-interface.js";

/**
 * Configuration for creating a pattern detector.
 */
type PatternDetectorConfig = {
  /**
   * The regex pattern to match.
   * Should have the global flag if multiple matches are expected.
   */
  pattern: RegExp;
  /**
   * The type label for detections (e.g., "api_key", "order_id")
   */
  type: string;
};

/**
 * Create a configurable detector that uses a custom regex pattern.
 *
 * Useful for detecting application-specific patterns like
 * custom ID formats, tokens, or other structured data.
 *
 * @param config - Configuration containing the pattern and detection type
 * @returns A Detector that identifies matches using the provided pattern
 */
const createPatternDetector = (config: PatternDetectorConfig): Detector => {
  // Ensure the pattern has the global flag for matchAll
  const pattern = config.pattern.global
    ? config.pattern
    : new RegExp(config.pattern.source, `${config.pattern.flags}g`);

  return {
    detect: (text: string): Detection[] => {
      const matches = text.match(pattern) ?? [];
      return matches.map((match) => ({ match, type: config.type }));
    },
  };
};

export { createPatternDetector };
export type { PatternDetectorConfig };
