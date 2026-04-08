import type { ChangeEvent } from "react";

type InputPanelProps = {
  readonly value: string;
  readonly isLoading: boolean;
  readonly onInputChange: (value: string) => void;
  readonly onSend: () => void;
  readonly onClear: () => void;
};

/**
 * InputPanel provides user input controls for the demo application.
 * It is a controlled component that receives its current value and
 * communicates changes through callback props.
 */
const InputPanel = ({ value, isLoading, onInputChange, onSend, onClear }: InputPanelProps) => {
  const handleTextareaChange = (event: ChangeEvent<HTMLTextAreaElement>) => {
    onInputChange(event.target.value);
  };

  const handleSendClick = () => {
    onSend();
  };

  const handleClearClick = () => {
    onClear();
  };

  return (
    <div className="flex flex-col h-full gap-3">
      <textarea
        value={value}
        onChange={handleTextareaChange}
        placeholder="Enter text containing sensitive information (e.g., email addresses, names)..."
        disabled={isLoading}
        className="flex-1 w-full p-3 border border-gray-300 rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-gray-100 disabled:cursor-not-allowed text-gray-800 placeholder-gray-400"
        aria-label="Input text"
      />
      <div className="flex gap-2">
        <button
          type="button"
          onClick={handleSendClick}
          disabled={isLoading || value.trim().length === 0}
          className="flex-1 px-4 py-2 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:bg-blue-300 disabled:cursor-not-allowed transition-colors"
        >
          {isLoading ? "Processing..." : "Send"}
        </button>
        <button
          type="button"
          onClick={handleClearClick}
          disabled={isLoading}
          className="px-4 py-2 bg-gray-200 text-gray-700 font-medium rounded-lg hover:bg-gray-300 focus:outline-none focus:ring-2 focus:ring-gray-500 focus:ring-offset-2 disabled:bg-gray-100 disabled:text-gray-400 disabled:cursor-not-allowed transition-colors"
        >
          Clear
        </button>
      </div>
    </div>
  );
};

export { InputPanel };
export type { InputPanelProps };
