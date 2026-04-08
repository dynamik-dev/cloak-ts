import { PLACEHOLDER_PATTERN } from "@repo/cloak-ts";
import { z } from "zod";

/**
 * Schema for a parsed segment of cloaked text.
 * Discriminated union distinguishes between regular text and placeholder tokens.
 */
const TextSegmentSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("text"),
    content: z.string(),
  }),
  z.object({
    type: z.literal("placeholder"),
    content: z.string(),
    detectionType: z.string(),
    key: z.string(),
    index: z.number(),
  }),
]);

type TextSegment = z.infer<typeof TextSegmentSchema>;

/**
 * Schema for the result of parsing cloaked text.
 */
const ParsedCloakedTextSchema = z.object({
  segments: z.array(TextSegmentSchema),
  hasPlaceholders: z.boolean(),
});

type ParsedCloakedText = z.infer<typeof ParsedCloakedTextSchema>;

/**
 * Parses cloaked text into segments, separating regular text from placeholder tokens.
 * This enables visual highlighting of placeholders in the UI.
 *
 * @param text - The cloaked text containing potential placeholders
 * @returns Parsed result with segments array and hasPlaceholders flag
 */
const parseCloakedText = (text: string): ParsedCloakedText => {
  if (text.length === 0) {
    return { segments: [], hasPlaceholders: false };
  }

  const segments: TextSegment[] = [];
  let lastIndex = 0;
  let hasPlaceholders = false;

  // Reset lastIndex for global regex
  PLACEHOLDER_PATTERN.lastIndex = 0;

  let match = PLACEHOLDER_PATTERN.exec(text);

  while (match !== null) {
    hasPlaceholders = true;

    // Add text segment before this placeholder (if any)
    if (match.index > lastIndex) {
      segments.push({
        type: "text",
        content: text.slice(lastIndex, match.index),
      });
    }

    // Add the placeholder segment
    segments.push({
      type: "placeholder",
      content: match[0],
      detectionType: match[1]!,
      key: match[2]!,
      index: Number.parseInt(match[3]!, 10),
    });

    lastIndex = match.index + match[0].length;
    match = PLACEHOLDER_PATTERN.exec(text);
  }

  // Add remaining text after the last placeholder (if any)
  if (lastIndex < text.length) {
    segments.push({
      type: "text",
      content: text.slice(lastIndex),
    });
  }

  return { segments, hasPlaceholders };
};

export { parseCloakedText, TextSegmentSchema, ParsedCloakedTextSchema };
export type { TextSegment, ParsedCloakedText };
