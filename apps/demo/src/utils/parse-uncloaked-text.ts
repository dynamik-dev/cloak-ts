import { z } from "zod";

/**
 * Schema for a restored value that was previously cloaked.
 * Contains the original sensitive data and its detection type.
 */
const RestoredValueSchema = z.object({
  originalValue: z.string(),
  detectionType: z.string(),
});

type RestoredValue = z.infer<typeof RestoredValueSchema>;

/**
 * Schema for a parsed segment of uncloaked text.
 * Discriminated union distinguishes between regular text and restored values.
 */
const UncloakedSegmentSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("text"),
    content: z.string(),
  }),
  z.object({
    type: z.literal("restored"),
    content: z.string(),
    detectionType: z.string(),
  }),
]);

type UncloakedSegment = z.infer<typeof UncloakedSegmentSchema>;

/**
 * Schema for the result of parsing uncloaked text.
 */
const ParsedUncloakedTextSchema = z.object({
  segments: z.array(UncloakedSegmentSchema),
  hasRestoredValues: z.boolean(),
});

type ParsedUncloakedText = z.infer<typeof ParsedUncloakedTextSchema>;

/**
 * Represents a match found in the text with its position.
 */
type MatchInfo = {
  startIndex: number;
  endIndex: number;
  value: string;
  detectionType: string;
};

/**
 * Finds all occurrences of restored values in the text.
 * Returns matches sorted by their position in the text.
 */
const findAllMatches = (text: string, restoredValues: RestoredValue[]): MatchInfo[] => {
  const matches: MatchInfo[] = [];

  for (const restored of restoredValues) {
    let searchStart = 0;
    let foundIndex = text.indexOf(restored.originalValue, searchStart);

    while (foundIndex !== -1) {
      matches.push({
        startIndex: foundIndex,
        endIndex: foundIndex + restored.originalValue.length,
        value: restored.originalValue,
        detectionType: restored.detectionType,
      });
      searchStart = foundIndex + restored.originalValue.length;
      foundIndex = text.indexOf(restored.originalValue, searchStart);
    }
  }

  // Sort matches by start index to process them in order
  return matches.sort((a, b) => a.startIndex - b.startIndex);
};

/**
 * Removes overlapping matches, keeping the first occurrence.
 * This handles cases where restored values might overlap in the text.
 */
const removeOverlappingMatches = (matches: MatchInfo[]): MatchInfo[] => {
  if (matches.length === 0) {
    return [];
  }

  const result: MatchInfo[] = [matches[0]!];

  for (let i = 1; i < matches.length; i++) {
    const current = matches[i]!;
    const previous = result[result.length - 1]!;

    // Only add if this match starts after the previous one ends
    if (current.startIndex >= previous.endIndex) {
      result.push(current);
    }
  }

  return result;
};

/**
 * Parses uncloaked text into segments, separating regular text from restored values.
 * This enables visual highlighting of restored sensitive data in the UI.
 *
 * The function identifies portions of the text that match any of the restored values
 * and creates segments that can be rendered with appropriate styling.
 *
 * @param text - The uncloaked text containing restored sensitive data
 * @param restoredValues - Array of restored values with their detection types
 * @returns Parsed result with segments array and hasRestoredValues flag
 */
const parseUncloakedText = (text: string, restoredValues: RestoredValue[]): ParsedUncloakedText => {
  if (text.length === 0) {
    return { segments: [], hasRestoredValues: false };
  }

  if (restoredValues.length === 0) {
    return {
      segments: [{ type: "text", content: text }],
      hasRestoredValues: false,
    };
  }

  const allMatches = findAllMatches(text, restoredValues);
  const matches = removeOverlappingMatches(allMatches);

  if (matches.length === 0) {
    return {
      segments: [{ type: "text", content: text }],
      hasRestoredValues: false,
    };
  }

  const segments: UncloakedSegment[] = [];
  let lastIndex = 0;

  for (const match of matches) {
    // Add text segment before this match (if any)
    if (match.startIndex > lastIndex) {
      segments.push({
        type: "text",
        content: text.slice(lastIndex, match.startIndex),
      });
    }

    // Add the restored value segment
    segments.push({
      type: "restored",
      content: match.value,
      detectionType: match.detectionType,
    });

    lastIndex = match.endIndex;
  }

  // Add remaining text after the last match (if any)
  if (lastIndex < text.length) {
    segments.push({
      type: "text",
      content: text.slice(lastIndex),
    });
  }

  return { segments, hasRestoredValues: true };
};

export {
  parseUncloakedText,
  RestoredValueSchema,
  UncloakedSegmentSchema,
  ParsedUncloakedTextSchema,
};
export type { RestoredValue, UncloakedSegment, ParsedUncloakedText };
