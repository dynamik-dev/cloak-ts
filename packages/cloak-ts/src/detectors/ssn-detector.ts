import { createPatternDetector } from "./pattern-detector.js";
import type { Detector } from "./detector-interface.js";

/**
 * Build the SSN regex from its logical parts for clarity.
 *
 * The pattern must handle three separator styles (dash, space, none) while
 * enforcing SSA validity rules on each numeric group. Using a backreference
 * on the separator ensures the two separators in a single match are consistent
 * (i.e. no mix of dash and space).
 */
const buildSsnPattern = (): RegExp => {
  // Area number: 001-899 — excludes 000 and 900-999
  const area = "(?!000)(?!9\\d{2})[0-8]\\d{2}";
  // Group number: 01-99 — excludes 00
  const group = "(?!00)\\d{2}";
  // Serial number: 0001-9999 — excludes 0000
  const serial = "(?!0000)\\d{4}";

  // Separated format: dash or space between groups, backreference ensures consistency
  const separated = `${area}([\\-\\s])${group}\\1${serial}`;
  // Compact format: exactly 9 digits with no separators
  const compact = `${area}${group}${serial}`;

  return new RegExp(`\\b(?:${separated}|${compact})\\b`, "g");
};

/**
 * Create a detector for US Social Security Numbers.
 *
 * Detects SSNs in dashed (123-45-6789), space-separated (123 45 6789),
 * and compact (123456789) formats. Enforces SSA validity rules to reduce
 * false positives: area 001-899, group 01-99, serial 0001-9999.
 *
 * @returns A Detector that identifies SSNs in text
 */
const createSsnDetector = (): Detector =>
  createPatternDetector({
    pattern: buildSsnPattern(),
    type: "ssn",
  });

export { createSsnDetector, buildSsnPattern };
