import { z } from "zod";
import { DetectionSchema } from "./detector-interface.js";

/**
 * Schema for an async detection result that extends the base detection
 * with additional metadata that may be extracted by async processing.
 */
const AsyncDetectionSchema = DetectionSchema.extend({
  /** Optional normalized/extracted value from the obfuscated match */
  normalized: z.string().optional(),
});
type AsyncDetection = z.infer<typeof AsyncDetectionSchema>;

/**
 * Schema for obfuscated email detection results.
 * Includes the normalized email address extracted from obfuscated text.
 */
const ObfuscatedEmailDetectionSchema = z.object({
  /** The original obfuscated text that was matched */
  match: z.string(),
  /** Detection type identifier */
  type: z.literal("email-obfuscated"),
  /** The normalized email address extracted from the obfuscated text */
  normalized: z.string(),
});
type ObfuscatedEmailDetection = z.infer<typeof ObfuscatedEmailDetectionSchema>;

/**
 * Schema for async detector error results.
 * Used when the async operation fails but we want to handle gracefully.
 */
const AsyncDetectorErrorSchema = z.object({
  code: z.enum(["CONNECTION_ERROR", "TIMEOUT", "INVALID_RESPONSE", "UNKNOWN"]),
  message: z.string(),
});
type AsyncDetectorError = z.infer<typeof AsyncDetectorErrorSchema>;

/**
 * Schema for the result of an async detection operation.
 * Uses a discriminated union to represent success or failure.
 */
const AsyncDetectionResultSchema = z.discriminatedUnion("success", [
  z.object({
    success: z.literal(true),
    detections: z.array(AsyncDetectionSchema),
  }),
  z.object({
    success: z.literal(false),
    error: AsyncDetectorErrorSchema,
    detections: z.array(AsyncDetectionSchema),
  }),
]);
type AsyncDetectionResult = z.infer<typeof AsyncDetectionResultSchema>;

/**
 * Type definition for async detectors that identify sensitive data in text.
 *
 * Unlike synchronous Detector, AsyncDetector performs async operations
 * (e.g., calling OpenAI-compatible endpoints) to detect patterns that
 * require more sophisticated analysis.
 */
type AsyncDetector = {
  /**
   * Detect sensitive data in the given text asynchronously.
   *
   * @param text - The text to scan for sensitive data
   * @param signal - Optional AbortSignal for cancellation
   * @returns Promise resolving to detection result with success/failure status
   */
  detect: (text: string, signal?: AbortSignal) => Promise<AsyncDetectionResult>;
};

export {
  AsyncDetectionSchema,
  ObfuscatedEmailDetectionSchema,
  AsyncDetectorErrorSchema,
  AsyncDetectionResultSchema,
};
export type {
  AsyncDetection,
  ObfuscatedEmailDetection,
  AsyncDetectorError,
  AsyncDetectionResult,
  AsyncDetector,
};
