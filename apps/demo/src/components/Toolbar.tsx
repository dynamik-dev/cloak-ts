type ToolbarProps = {
  readonly onNewConversation: () => void;
  readonly onClearStorage: () => void;
  readonly messageCount: number;
};

const Toolbar = ({ onNewConversation, onClearStorage, messageCount }: ToolbarProps) => {
  return (
    <div className="h-12 bg-gray-100 border-t border-gray-200 px-4 flex items-center justify-between">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onNewConversation}
          className="px-3 py-1.5 text-sm bg-blue-500 text-white rounded hover:bg-blue-600 transition-colors"
        >
          New Conversation
        </button>
        <button
          type="button"
          onClick={onClearStorage}
          className="px-3 py-1.5 text-sm bg-red-500 text-white rounded hover:bg-red-600 transition-colors"
        >
          Clear Storage
        </button>
      </div>
      {messageCount > 0 && (
        <span className="text-sm text-gray-500">
          {messageCount} message{messageCount !== 1 ? "s" : ""} in conversation
        </span>
      )}
    </div>
  );
};

export { Toolbar };
export type { ToolbarProps };
