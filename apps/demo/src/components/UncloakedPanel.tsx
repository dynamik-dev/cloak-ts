import { useMemo } from "react";
import Markdown from "react-markdown";
import { type RestoredValue, parseUncloakedText } from "../utils/parse-uncloaked-text";

type UncloakedPanelProps = {
  readonly uncloakedText: string;
  readonly restoredValues: RestoredValue[];
};

/**
 * Renders a restored value with visual highlighting.
 * Uses green styling to indicate successfully restored/safe data,
 * distinct from amber placeholder styling used in other panels.
 */
const RestoredValueDisplay = ({
  content,
  detectionType,
}: {
  readonly content: string;
  readonly detectionType: string;
}) => {
  return (
    <span
      className="inline-block px-1.5 py-0.5 mx-0.5 bg-green-100 text-green-800 font-mono text-sm rounded border border-green-300"
      title={`Restored ${detectionType.toLowerCase()} data`}
    >
      {content}
    </span>
  );
};

/**
 * Parses text content and renders restored values with highlighting.
 * Used as a helper to process text nodes within markdown.
 */
const createTextRenderer = (restoredValues: RestoredValue[]) => {
  return (text: string): React.ReactNode => {
    const parsed = parseUncloakedText(text, restoredValues);

    if (parsed.segments.length === 0) {
      return text;
    }

    return parsed.segments.map((segment, index) => {
      const key = `segment-${index}`;
      if (segment.type === "text") {
        return <span key={key}>{segment.content}</span>;
      }
      return (
        <RestoredValueDisplay
          key={key}
          content={segment.content}
          detectionType={segment.detectionType}
        />
      );
    });
  };
};

/**
 * Process React children to find and highlight restored values in text nodes.
 */
const createChildrenProcessor = (restoredValues: RestoredValue[]) => {
  const renderTextWithRestoredValues = createTextRenderer(restoredValues);

  return (children: React.ReactNode): React.ReactNode => {
    if (typeof children === "string") {
      return renderTextWithRestoredValues(children);
    }

    if (Array.isArray(children)) {
      return children.map((child, index) => {
        if (typeof child === "string") {
          return <span key={index}>{renderTextWithRestoredValues(child)}</span>;
        }
        return child;
      });
    }

    return children;
  };
};

/**
 * Creates custom components for react-markdown that handle restored value highlighting.
 */
const createMarkdownComponents = (restoredValues: RestoredValue[]) => {
  const processChildren = createChildrenProcessor(restoredValues);

  return {
    p: ({ children }: { children?: React.ReactNode }) => {
      const processedChildren = processChildren(children);
      return <p className="mb-4 last:mb-0">{processedChildren}</p>;
    },
    li: ({ children }: { children?: React.ReactNode }) => {
      const processedChildren = processChildren(children);
      return <li className="ml-4">{processedChildren}</li>;
    },
    strong: ({ children }: { children?: React.ReactNode }) => {
      const processedChildren = processChildren(children);
      return <strong className="font-bold">{processedChildren}</strong>;
    },
    em: ({ children }: { children?: React.ReactNode }) => {
      const processedChildren = processChildren(children);
      return <em className="italic">{processedChildren}</em>;
    },
    code: ({ children, className }: { children?: React.ReactNode; className?: string }) => {
      const isBlock = className?.includes("language-");
      if (isBlock) {
        return (
          <code className={`block bg-gray-100 p-3 rounded overflow-x-auto ${className ?? ""}`}>
            {children}
          </code>
        );
      }
      const processedChildren = processChildren(children);
      return (
        <code className="bg-gray-100 px-1 py-0.5 rounded text-sm font-mono">
          {processedChildren}
        </code>
      );
    },
    pre: ({ children }: { children?: React.ReactNode }) => {
      return <pre className="mb-4 last:mb-0">{children}</pre>;
    },
    ul: ({ children }: { children?: React.ReactNode }) => {
      return <ul className="list-disc mb-4 last:mb-0 pl-4">{children}</ul>;
    },
    ol: ({ children }: { children?: React.ReactNode }) => {
      return <ol className="list-decimal mb-4 last:mb-0 pl-4">{children}</ol>;
    },
    h1: ({ children }: { children?: React.ReactNode }) => {
      const processedChildren = processChildren(children);
      return <h1 className="text-2xl font-bold mb-3">{processedChildren}</h1>;
    },
    h2: ({ children }: { children?: React.ReactNode }) => {
      const processedChildren = processChildren(children);
      return <h2 className="text-xl font-bold mb-2">{processedChildren}</h2>;
    },
    h3: ({ children }: { children?: React.ReactNode }) => {
      const processedChildren = processChildren(children);
      return <h3 className="text-lg font-bold mb-2">{processedChildren}</h3>;
    },
    blockquote: ({ children }: { children?: React.ReactNode }) => {
      return (
        <blockquote className="border-l-4 border-gray-300 pl-4 italic mb-4 last:mb-0">
          {children}
        </blockquote>
      );
    },
  };
};

/**
 * Renders the uncloaked text with markdown formatting and highlighted restored values.
 */
const UncloakedTextDisplay = ({
  content,
  restoredValues,
}: {
  readonly content: string;
  readonly restoredValues: RestoredValue[];
}) => {
  const markdownComponents = useMemo(
    () => createMarkdownComponents(restoredValues),
    [restoredValues]
  );

  return (
    <div className="prose prose-gray max-w-none break-words leading-relaxed text-gray-800">
      <Markdown components={markdownComponents}>{content}</Markdown>
    </div>
  );
};

/**
 * Renders the empty state when no uncloaked response is present.
 */
const EmptyState = () => {
  return (
    <div className="flex items-center justify-center h-full text-gray-400 italic">
      No uncloaked response yet. Submit a prompt to see the final output.
    </div>
  );
};

/**
 * Renders a badge indicating this is the final output.
 */
const FinalOutputBadge = () => {
  return (
    <div className="flex items-center gap-2 mb-3 pb-3 border-b border-gray-200">
      <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800 border border-green-300">
        <svg
          className="w-3.5 h-3.5 mr-1"
          fill="currentColor"
          viewBox="0 0 20 20"
          aria-hidden="true"
        >
          <path
            fillRule="evenodd"
            d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
            clipRule="evenodd"
          />
        </svg>
        Final Output
      </span>
      <span className="text-xs text-gray-500">Original sensitive data has been restored</span>
    </div>
  );
};

/**
 * UncloakedPanel displays the final uncloaked response with markdown formatting
 * and restored sensitive data highlighted.
 *
 * Features:
 * - Renders markdown formatting (headers, lists, code blocks, etc.)
 * - Visually highlights restored values with green styling
 * - Shows clear "Final Output" badge to indicate completion
 * - Shows empty state when no response is present
 */
const UncloakedPanel = ({ uncloakedText, restoredValues }: UncloakedPanelProps) => {
  if (uncloakedText.length === 0) {
    return <EmptyState />;
  }

  return (
    <div className="flex flex-col h-full">
      <FinalOutputBadge />
      <UncloakedTextDisplay content={uncloakedText} restoredValues={restoredValues} />
    </div>
  );
};

export { UncloakedPanel };
export type { UncloakedPanelProps };
