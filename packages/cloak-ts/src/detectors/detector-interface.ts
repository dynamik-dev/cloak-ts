import { z } from "zod";

/**
 * Schema for a single detection result.
 */
const DetectionSchema = z.object({
  /** The matched sensitive data string */
  match: z.string(),
  /** The type/category of the detected data (e.g., "email", "phone") */
  type: z.string(),
});
type Detection = z.infer<typeof DetectionSchema>;

/**
 * Type definition for detectors that identify sensitive data in text.
 *
 * Implementations should scan text for specific patterns or categories
 * of sensitive information (emails, phone numbers, etc.) and return
 * all matches found.
 */
type Detector = {
  /**
   * Detect sensitive data in the given text.
   *
   * @param text - The text to scan for sensitive data
   * @returns Array of matches with their types
   */
  detect: (text: string) => Detection[];
};

export { DetectionSchema };
export type { Detection, Detector };
