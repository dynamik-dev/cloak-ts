import type { Detection } from "../detectors/detector-interface.js";
import type { PlaceholderMap } from "../stores/store-interface.js";
import type {
  GenerateResult,
  ParsedPlaceholders,
  PlaceholderGenerator,
} from "./placeholder-generator-interface.js";

const PLACEHOLDER_PATTERN = /\{\{([A-Z_]+)_([a-zA-Z0-9]{6})_(\d+)\}\}/g;
const KEY_LENGTH = 6;
const KEY_CHARS = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";

/**
 * Configuration for creating a placeholder generator with injectable randomness.
 */
type PlaceholderGeneratorConfig = {
  /**
   * Function to generate random integers.
   * Defaults to crypto.getRandomValues for secure randomness.
   */
  randomInt?: (min: number, max: number) => number;
};

/**
 * Generate a random integer between min and max (inclusive) using crypto.
 */
const cryptoRandomInt = (min: number, max: number): number => {
  const range = max - min + 1;
  const randomBuffer = new Uint32Array(1);
  crypto.getRandomValues(randomBuffer);
  return min + (randomBuffer[0]! % range);
};

/**
 * Generate a random key of specified length using the provided randomInt function.
 */
const generateKey = (randomInt: (min: number, max: number) => number): string => {
  let key = "";
  const charsLength = KEY_CHARS.length;

  for (let i = 0; i < KEY_LENGTH; i++) {
    const index = randomInt(0, charsLength - 1);
    key += KEY_CHARS[index];
  }

  return key;
};

/**
 * Create a default placeholder generator.
 *
 * Generates placeholders in the format: {{TYPE_KEY_INDEX}}
 * - TYPE: Uppercase detection type (e.g., EMAIL, PHONE)
 * - KEY: 6 random alphanumeric characters shared across a single cloak operation
 * - INDEX: Sequential number for each unique value of a given type
 *
 * Example: {{EMAIL_abc123_1}}
 *
 * @param config - Optional configuration with injectable randomness
 * @returns A PlaceholderGenerator with generate, replace, and parse methods
 */
const createPlaceholderGenerator = (
  config: PlaceholderGeneratorConfig = {}
): PlaceholderGenerator => {
  const randomInt = config.randomInt ?? cryptoRandomInt;

  return {
    generate: (detections: Detection[]): GenerateResult => {
      const key = generateKey(randomInt);
      const map: PlaceholderMap = {};
      const typeCounters: Record<string, number> = {};
      const valueToPlaceholder: Record<string, string> = {};

      for (const detection of detections) {
        // Skip if we already have a placeholder for this exact value
        if (valueToPlaceholder[detection.match] !== undefined) {
          continue;
        }

        const type = detection.type.toUpperCase();
        typeCounters[type] = (typeCounters[type] ?? 0) + 1;
        const placeholder = `{{${type}_${key}_${typeCounters[type]}}}`;

        map[placeholder] = detection.match;
        valueToPlaceholder[detection.match] = placeholder;
      }

      return { key, map };
    },

    replace: (text: string, map: PlaceholderMap): string => {
      let result = text;
      for (const [placeholder, original] of Object.entries(map)) {
        result = result.split(original).join(placeholder);
      }
      return result;
    },

    parse: (text: string): ParsedPlaceholders => {
      const groups: ParsedPlaceholders = {};

      // Reset lastIndex for global regex
      PLACEHOLDER_PATTERN.lastIndex = 0;

      let match = PLACEHOLDER_PATTERN.exec(text);
      while (match !== null) {
        const key = match[2]!;
        const placeholder = match[0];

        if (groups[key] === undefined) {
          groups[key] = [];
        }
        groups[key].push(placeholder);

        match = PLACEHOLDER_PATTERN.exec(text);
      }

      return groups;
    },
  };
};

export { createPlaceholderGenerator, PLACEHOLDER_PATTERN };
export type { PlaceholderGeneratorConfig };
