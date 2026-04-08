import { z } from "zod";
import type { Detection } from "../detectors/detector-interface.js";
import type { PlaceholderMap } from "../stores/store-interface.js";

/**
 * Schema for the result of generating placeholders from detections.
 */
const GenerateResultSchema = z.object({
  key: z.string(),
  map: z.record(z.string(), z.string()),
});
type GenerateResult = z.infer<typeof GenerateResultSchema>;

/**
 * Schema for parsed placeholder groups, keyed by the unique key portion.
 */
const ParsedPlaceholdersSchema = z.record(z.string(), z.array(z.string()));
type ParsedPlaceholders = z.infer<typeof ParsedPlaceholdersSchema>;

/**
 * Type definition for generating and parsing placeholders.
 *
 * Implementations transform detected sensitive data into placeholder tokens
 * and handle the reverse operation of parsing placeholders from text.
 */
type PlaceholderGenerator = {
  /**
   * Generate a placeholder map from detections.
   *
   * @param detections - Array of detected sensitive data matches
   * @returns Object containing a unique key and the placeholder-to-value mapping
   */
  generate: (detections: Detection[]) => GenerateResult;

  /**
   * Replace original values with placeholders in text.
   *
   * @param text - The text to process
   * @param map - Placeholder to original value mapping
   * @returns Text with sensitive data replaced by placeholders
   */
  replace: (text: string, map: PlaceholderMap) => string;

  /**
   * Parse placeholders from text and group them by key.
   *
   * @param text - The text containing placeholders
   * @returns Grouped placeholders by their unique key
   */
  parse: (text: string) => ParsedPlaceholders;
};

export { GenerateResultSchema, ParsedPlaceholdersSchema };
export type { GenerateResult, ParsedPlaceholders, PlaceholderGenerator };
