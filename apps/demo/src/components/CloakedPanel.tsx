import { useMemo } from "react";
import { type ParsedCloakedText, parseCloakedText } from "../utils/parse-cloaked-text";

type CloakedPanelProps = {
  readonly cloakedText: string;
};

/**
 * Renders a single text segment (non-placeholder content).
 */
const TextSegmentDisplay = ({ content }: { readonly content: string }) => {
  return <span className="text-gray-800 whitespace-pre-wrap">{content}</span>;
};

/**
 * Renders a placeholder token with visual highlighting.
 * Uses a distinct background and text color to differentiate from regular text.
 */
const PlaceholderDisplay = ({
  content,
  detectionType,
}: {
  readonly content: string;
  readonly detectionType: string;
}) => {
  return (
    <span
      className="inline-block px-1.5 py-0.5 mx-0.5 bg-amber-100 text-amber-800 font-mono text-sm rounded border border-amber-300"
      title={`Placeholder for ${detectionType.toLowerCase()} data`}
    >
      {content}
    </span>
  );
};

/**
 * Renders the parsed cloaked text with highlighted placeholders.
 */
const CloakedTextDisplay = ({ parsed }: { readonly parsed: ParsedCloakedText }) => {
  return (
    <div className="whitespace-pre-wrap break-words leading-relaxed">
      {parsed.segments.map((segment, index) => {
        const key = `segment-${index}`;
        if (segment.type === "text") {
          return <TextSegmentDisplay key={key} content={segment.content} />;
        }
        return (
          <PlaceholderDisplay
            key={key}
            content={segment.content}
            detectionType={segment.detectionType}
          />
        );
      })}
    </div>
  );
};

/**
 * Renders the empty state when no input has been provided.
 */
const EmptyState = () => {
  return (
    <div className="flex items-center justify-center h-full text-gray-400 italic">
      No input yet. Start typing in the Input panel to see cloaked output.
    </div>
  );
};

/**
 * CloakedPanel displays the cloaked version of user input in real-time.
 *
 * Features:
 * - Parses cloaked text to identify placeholder tokens
 * - Visually highlights placeholders with distinct styling
 * - Shows an empty state when no input is present
 * - Updates efficiently using memoization
 */
const CloakedPanel = ({ cloakedText }: CloakedPanelProps) => {
  const parsed = useMemo(() => parseCloakedText(cloakedText), [cloakedText]);

  if (cloakedText.length === 0) {
    return <EmptyState />;
  }

  return <CloakedTextDisplay parsed={parsed} />;
};

export { CloakedPanel };
export type { CloakedPanelProps };
