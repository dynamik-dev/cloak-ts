import type { Detection, Detector } from "./detector-interface.js";

const EMAIL_PATTERN = /[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}/g;

/**
 * Create an email address detector.
 *
 * Uses a standard email regex pattern that matches most common email formats.
 * All detections are tagged with type "email".
 *
 * @returns A Detector that identifies email addresses in text
 */
const createEmailDetector = (): Detector => ({
  detect: (text: string): Detection[] => {
    const matches = text.match(EMAIL_PATTERN) ?? [];
    return matches.map((match) => ({ match, type: "email" }));
  },
});

export { createEmailDetector };
