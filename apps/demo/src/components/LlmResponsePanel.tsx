import Markdown from "react-markdown";
import { parseCloakedText } from "../utils/parse-cloaked-text";

type LlmResponsePanelProps = {
  readonly llmResponse: string;
  readonly isLoading: boolean;
  readonly error: string | null;
};

/**
 * Renders a placeholder token with visual highlighting.
 * Uses amber styling to match CloakedPanel for consistency.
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
 * Parses text content and renders placeholders with highlighting.
 * Used as a helper to process text nodes within markdown.
 */
const renderTextWithPlaceholders = (text: string): React.ReactNode => {
  const parsed = parseCloakedText(text);

  if (parsed.segments.length === 0) {
    return text;
  }

  return parsed.segments.map((segment, index) => {
    const key = `segment-${index}`;
    if (segment.type === "text") {
      return <span key={key}>{segment.content}</span>;
    }
    return (
      <PlaceholderDisplay
        key={key}
        content={segment.content}
        detectionType={segment.detectionType}
      />
    );
  });
};

/**
 * Custom components for react-markdown that handle placeholder highlighting.
 */
const markdownComponents = {
  // Override paragraph to handle placeholders in text
  p: ({ children }: { children?: React.ReactNode }) => {
    const processedChildren = processChildren(children);
    return <p className="mb-4 last:mb-0">{processedChildren}</p>;
  },
  // Override other text-containing elements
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
    // Check if this is inline code or a code block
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

/**
 * Process React children to find and highlight placeholders in text nodes.
 */
const processChildren = (children: React.ReactNode): React.ReactNode => {
  if (typeof children === "string") {
    return renderTextWithPlaceholders(children);
  }

  if (Array.isArray(children)) {
    return children.map((child, index) => {
      if (typeof child === "string") {
        return <span key={index}>{renderTextWithPlaceholders(child)}</span>;
      }
      return child;
    });
  }

  return children;
};

/**
 * Renders the LLM response with markdown formatting and highlighted placeholders.
 */
const ResponseTextDisplay = ({ content }: { readonly content: string }) => {
  return (
    <div className="prose prose-gray max-w-none break-words leading-relaxed text-gray-800">
      <Markdown components={markdownComponents}>{content}</Markdown>
    </div>
  );
};

/**
 * Renders the loading state with a spinner and processing text.
 */
const LoadingState = () => {
  return (
    <div className="flex items-center justify-center h-full gap-3">
      <div
        className="h-5 w-5 border-2 border-blue-500 border-t-transparent rounded-full animate-spin"
        role="status"
        aria-label="Loading"
      />
      <span className="text-gray-600">Processing...</span>
    </div>
  );
};

/**
 * Renders the error state with the error message.
 */
const ErrorState = ({ message }: { readonly message: string }) => {
  return (
    <div className="flex flex-col items-center justify-center h-full gap-2 text-red-600">
      <svg
        className="h-6 w-6"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        aria-hidden="true"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
        />
      </svg>
      <span className="text-sm font-medium">Error</span>
      <span className="text-sm text-red-500">{message}</span>
    </div>
  );
};

/**
 * Renders the empty state when no response has been received.
 */
const EmptyState = () => {
  return (
    <div className="flex items-center justify-center h-full text-gray-400 italic">
      No response yet. Submit a prompt to see the LLM response.
    </div>
  );
};

/**
 * LlmResponsePanel displays the LLM response with markdown formatting and
 * placeholder tokens highlighted.
 *
 * Features:
 * - Shows loading spinner during API calls
 * - Displays error messages when requests fail
 * - Renders markdown formatting (headers, lists, code blocks, etc.)
 * - Visually highlights placeholders with amber styling
 * - Shows empty state when no response is present
 */
const LlmResponsePanel = ({ llmResponse, isLoading, error }: LlmResponsePanelProps) => {
  if (isLoading) {
    return <LoadingState />;
  }

  if (error !== null) {
    return <ErrorState message={error} />;
  }

  if (llmResponse.length === 0) {
    return <EmptyState />;
  }

  return <ResponseTextDisplay content={llmResponse} />;
};

export { LlmResponsePanel };
export type { LlmResponsePanelProps };
