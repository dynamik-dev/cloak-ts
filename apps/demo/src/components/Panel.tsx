import type { ReactNode } from "react";

type PanelProps = {
  readonly title: string;
  readonly children?: ReactNode;
};

const Panel = ({ title, children }: PanelProps) => {
  return (
    <section className="flex flex-col border border-gray-300 bg-white rounded-lg overflow-hidden min-h-0 flex-1">
      <header className="flex-shrink-0 px-4 py-3 bg-gray-100 border-b border-gray-300">
        <h2 className="text-lg font-semibold text-gray-800">{title}</h2>
      </header>
      <div className="flex-1 overflow-y-auto p-4 min-h-0">{children}</div>
    </section>
  );
};

export { Panel };
export type { PanelProps };
