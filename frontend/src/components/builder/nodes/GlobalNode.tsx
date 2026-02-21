import { Handle, Position, type NodeProps } from "@xyflow/react";
import { Zap } from "lucide-react";
import type { GlobalNodeData } from "../../../lib/schema";
import { useWorkflow } from "../../../hooks/useWorkflow";

export default function GlobalNode({ id, data, selected }: NodeProps) {
  const d = data as unknown as GlobalNodeData;
  const activeNodeId = useWorkflow((s) => s.activeNodeId);
  const isActive = id === activeNodeId;

  return (
    <div
      className={`rounded-lg border border-dashed bg-slate-800/60 min-w-[150px] max-w-[200px] shadow-md transition-all duration-300 ${
        isActive
          ? "node-active-glow"
          : selected
            ? "border-slate-400 ring-2 ring-orange-500/30"
            : "border-slate-600 hover:border-slate-500"
      }`}
    >
      <div className="flex items-center gap-2 px-3 pt-2.5 pb-1">
        <div className="w-5 h-5 rounded flex items-center justify-center bg-orange-500/15 text-orange-400 shrink-0">
          <Zap size={12} />
        </div>
        <span className="font-medium text-slate-200 text-xs truncate">{d.name || "Global"}</span>
      </div>

      {d.trigger_description && (
        <div className="px-3 pb-2.5">
          <p className="text-[10px] text-slate-500 truncate">{d.trigger_description}</p>
        </div>
      )}

      <Handle type="source" position={Position.Bottom} className="!bg-slate-400 !border-slate-600 !w-2.5 !h-2.5" />
    </div>
  );
}
