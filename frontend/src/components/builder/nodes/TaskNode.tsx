import { Handle, Position, type NodeProps } from "@xyflow/react";
import { ClipboardCheck } from "lucide-react";
import type { TaskNodeData } from "../../../lib/schema";
import { useWorkflow } from "../../../hooks/useWorkflow";

const TASK_LABELS: Record<string, string> = {
  get_email: "Get Email",
  get_address: "Get Address",
  get_dtmf: "Get DTMF",
  warm_transfer: "Warm Transfer",
  custom: "Custom Task",
};

export default function TaskNode({ id, data, selected }: NodeProps) {
  const d = data as unknown as TaskNodeData;
  const activeNodeId = useWorkflow((s) => s.activeNodeId);
  const isActive = id === activeNodeId;

  return (
    <div
      className={`rounded-lg border bg-slate-800/90 min-w-[140px] max-w-[200px] shadow-md transition-all duration-300 ${
        isActive
          ? "node-active-glow"
          : selected
            ? "border-slate-400 ring-2 ring-amber-500/30"
            : "border-slate-700 hover:border-slate-600"
      }`}
    >
      <Handle type="target" position={Position.Top} className="!bg-slate-400 !border-slate-600 !w-2.5 !h-2.5" />

      <div className="flex items-center gap-2 px-3 pt-2.5 pb-1">
        <div className="w-5 h-5 rounded flex items-center justify-center bg-amber-500/15 text-amber-400 shrink-0">
          <ClipboardCheck size={12} />
        </div>
        <span className="font-medium text-slate-200 text-xs truncate">{d.name || "Task"}</span>
      </div>

      <div className="px-3 pb-2.5">
        <p className="text-[10px] text-amber-400/70">{TASK_LABELS[d.task_type] || d.task_type}</p>
        {d.result_variable && (
          <p className="text-[10px] text-slate-500">&rarr; {d.result_variable}</p>
        )}
      </div>

      <Handle type="source" position={Position.Bottom} className="!bg-slate-400 !border-slate-600 !w-2.5 !h-2.5" />
    </div>
  );
}
