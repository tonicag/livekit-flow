import { Handle, Position, type NodeProps } from "@xyflow/react";
import { Plug } from "lucide-react";
import type { IntegrationNodeData } from "../../../lib/schema";
import { getIntegration } from "../../../lib/integrations";
import { useWorkflow } from "../../../hooks/useWorkflow";

export default function IntegrationNode({ id, data, selected }: NodeProps) {
  const d = data as unknown as IntegrationNodeData;
  const integrations = useWorkflow((s) => s.integrations);
  const activeNodeId = useWorkflow((s) => s.activeNodeId);
  const instance = integrations.find((i) => i.id === d.integration_instance_id);
  const def = instance ? getIntegration(instance.integration_id) : undefined;
  const action = def?.actions.find((a) => a.id === d.action_id);
  const isActive = id === activeNodeId;

  return (
    <div
      className={`rounded-lg border bg-slate-800/90 min-w-[140px] max-w-[200px] shadow-md transition-all duration-300 ${
        isActive
          ? "node-active-glow"
          : selected
            ? "border-slate-400 ring-2 ring-teal-500/30"
            : "border-slate-700 hover:border-slate-600"
      }`}
    >
      <Handle type="target" position={Position.Top} className="!bg-slate-400 !border-slate-600 !w-2.5 !h-2.5" />

      <div className="flex items-center gap-2 px-3 pt-2.5 pb-1">
        <div className="w-5 h-5 rounded flex items-center justify-center bg-teal-500/15 text-teal-400 shrink-0">
          <Plug size={12} />
        </div>
        <span className="font-medium text-slate-200 text-xs truncate">{d.name || "Integration"}</span>
      </div>

      <div className="px-3 pb-2.5 space-y-0.5">
        {def && action && (
          <p className="text-[10px] text-slate-500">
            {def.name} &middot; {action.name}
          </p>
        )}
        {d.output_variable && (
          <p className="text-[10px] text-slate-500">&rarr; {d.output_variable}</p>
        )}
      </div>

      <Handle type="source" position={Position.Bottom} className="!bg-slate-400 !border-slate-600 !w-2.5 !h-2.5" />
    </div>
  );
}
