import { useState, useEffect, useCallback, useRef } from "react";
import { useWorkflow } from "../../hooks/useWorkflow";
import GlobalConfigPanel from "./panels/GlobalConfigPanel";
import ToolsPanel from "./panels/ToolsPanel";
import MCPServersPanel from "./panels/MCPServersPanel";
import ParametersPanel from "./panels/ParametersPanel";
import IntegrationsPanel from "./panels/IntegrationsPanel";
import NodeConfigPanel from "./panels/NodeConfigPanel";
import EdgeConfigPanel from "./panels/EdgeConfigPanel";
import TestCallPanel from "../testing/TestCallPanel";
import type { WorkflowGraph } from "../../lib/schema";

type Tab = "node" | "global" | "tools" | "params" | "integ" | "mcp" | "call";

interface ConfigSidebarProps {
  getWorkflow: () => WorkflowGraph;
}

const MIN_WIDTH = 280;
const MAX_WIDTH = 600;
const DEFAULT_WIDTH = 320;

export default function ConfigSidebar({ getWorkflow }: ConfigSidebarProps) {
  const selectedNodeId = useWorkflow((s) => s.selectedNodeId);
  const selectedEdgeId = useWorkflow((s) => s.selectedEdgeId);
  const testCallActive = useWorkflow((s) => s.testCallActive);
  const [tab, setTab] = useState<Tab>("node");
  const [width, setWidth] = useState(DEFAULT_WIDTH);
  const isResizing = useRef(false);

  // Auto-switch to call tab when test call becomes active
  useEffect(() => {
    if (testCallActive) setTab("call");
  }, [testCallActive]);

  // Auto-switch to node tab when a NEW node/edge is selected
  useEffect(() => {
    if (selectedNodeId || selectedEdgeId) setTab("node");
  }, [selectedNodeId, selectedEdgeId]);

  const startResize = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    isResizing.current = true;
    const startX = e.clientX;
    const startWidth = width;

    const onMouseMove = (e: MouseEvent) => {
      if (!isResizing.current) return;
      const delta = startX - e.clientX;
      const newWidth = Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, startWidth + delta));
      setWidth(newWidth);
    };

    const onMouseUp = () => {
      isResizing.current = false;
      document.removeEventListener("mousemove", onMouseMove);
      document.removeEventListener("mouseup", onMouseUp);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
    };

    document.addEventListener("mousemove", onMouseMove);
    document.addEventListener("mouseup", onMouseUp);
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
  }, [width]);

  const tabs: { id: Tab; label: string }[] = [
    { id: "node", label: "Node" },
    { id: "global", label: "Config" },
    { id: "tools", label: "Tools" },
    { id: "params", label: "Params" },
    { id: "integ", label: "Integ" },
    { id: "mcp", label: "MCP" },
    { id: "call", label: "Call" },
  ];

  return (
    <div
      className="border-l border-slate-800 flex h-full overflow-hidden bg-slate-900 relative"
      style={{ width, minWidth: MIN_WIDTH, maxWidth: MAX_WIDTH }}
    >
      {/* Resize handle */}
      <div
        onMouseDown={startResize}
        className="absolute left-0 top-0 bottom-0 w-1 cursor-col-resize hover:bg-blue-500/40 active:bg-blue-500/60 transition-colors z-10"
      />

      <div className="flex flex-col flex-1 overflow-hidden">
        {/* Tab bar */}
        <div className="flex border-b border-slate-800 bg-slate-900">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex-1 text-[11px] py-2.5 font-medium transition-colors ${
                tab === t.id
                  ? "text-slate-200 border-b-2 border-slate-400"
                  : "text-slate-500 hover:text-slate-400"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Panel content */}
        <div className="flex-1 overflow-y-auto p-3">
          {tab === "node" && (
            <>
              <NodeConfigPanel />
              <div className="mt-4">
                <EdgeConfigPanel />
              </div>
            </>
          )}
          {tab === "global" && <GlobalConfigPanel />}
          {tab === "tools" && <ToolsPanel />}
          {tab === "params" && <ParametersPanel />}
          {tab === "integ" && <IntegrationsPanel />}
          {tab === "mcp" && <MCPServersPanel />}
          {tab === "call" && <TestCallPanel getWorkflow={getWorkflow} />}
        </div>
      </div>
    </div>
  );
}
