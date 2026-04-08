import type { ReactNode } from "react";
import { Panel } from "./Panel";

type PanelContent = {
  readonly input?: ReactNode;
  readonly cloaked?: ReactNode;
  readonly llmResponse?: ReactNode;
  readonly uncloaked?: ReactNode;
};

type FourPanelLayoutProps = {
  readonly content?: PanelContent;
  readonly toolbar?: ReactNode;
};

const PANEL_TITLES = {
  input: "Input",
  cloaked: "Cloaked",
  llmResponse: "LLM Response",
  uncloaked: "Uncloaked",
} as const;

const FourPanelLayout = ({ content, toolbar }: FourPanelLayoutProps) => {
  return (
    <div className="h-screen w-screen bg-gray-50 flex flex-col overflow-hidden">
      <main className="flex-1 p-4 flex flex-col md:flex-row gap-4 overflow-hidden">
        <Panel title={PANEL_TITLES.input}>{content?.input}</Panel>
        <Panel title={PANEL_TITLES.cloaked}>{content?.cloaked}</Panel>
        <Panel title={PANEL_TITLES.llmResponse}>{content?.llmResponse}</Panel>
        <Panel title={PANEL_TITLES.uncloaked}>{content?.uncloaked}</Panel>
      </main>
      {toolbar}
    </div>
  );
};

export { FourPanelLayout };
export type { FourPanelLayoutProps, PanelContent };
