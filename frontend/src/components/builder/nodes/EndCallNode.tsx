import { Handle, Position, type NodeProps } from "@xyflow/react";
import { PhoneOff } from "lucide-react";
import type { EndCallNodeData } from "../../../lib/schema";
import { useWorkflow } from "../../../hooks/useWorkflow";

export default function EndCallNode({ id, data, selected }: NodeProps) {
  const d = data as unknown as EndCallNodeData;
  const activeNodeId = useWorkflow((s) => s.activeNodeId);
  const isActive = id === activeNodeId;

  return (
    <div
      className={`rounded-lg border bg-slate-800/90 min-w-[140px] max-w-[200px] shadow-md transition-all duration-300 ${
        isActive
          ? "node-active-glow"
          : selected
            ? "border-slate-400 ring-2 ring-red-500/30"
            : "border-slate-700 hover:border-slate-600"
      }`}
    >
      <Handle type="target" position={Position.Top} className="!bg-slate-400 !border-slate-600 !w-2.5 !h-2.5" />

      <div className="flex items-center gap-2 px-3 pt-2.5 pb-1">
        <div className="w-5 h-5 rounded flex items-center justify-center bg-red-500/15 text-red-400 shrink-0">
          <PhoneOff size={12} />
        </div>
        <span className="font-medium text-slate-200 text-xs truncate">{d.name || "End Call"}</span>
      </div>

      {d.closing_message && (
        <div className="px-3 pb-2.5">
          <p className="text-[10px] text-slate-500 truncate">{d.closing_message}</p>
        </div>
      )}
    </div>
  );
}
