import { Handle, Position, type NodeProps } from "@xyflow/react";
import { MessageSquare } from "lucide-react";
import type { ConversationNodeData, STTConfig, LLMConfig, TTSConfig } from "../../../lib/schema";
import { useWorkflow } from "../../../hooks/useWorkflow";
import { ProviderIcon } from "../ProviderIcons";

export default function ConversationNode({ id, data, selected }: NodeProps) {
  const d = data as unknown as ConversationNodeData;
  const entryNodeId = useWorkflow((s) => s.entryNodeId);
  const activeNodeId = useWorkflow((s) => s.activeNodeId);
  const globalConfig = useWorkflow((s) => s.globalConfig);
  const isEntry = id === entryNodeId;
  const isActive = id === activeNodeId;

  // Resolve effective providers (override > global)
  const overrides = d.overrides || {};
  const sttProvider = (overrides.stt as STTConfig)?.provider || globalConfig.stt.provider;
  const llmProvider = (overrides.llm as LLMConfig)?.provider || globalConfig.llm.provider;
  const ttsProvider = (overrides.tts as TTSConfig)?.provider || globalConfig.tts.provider;

  return (
    <div
      className={`rounded-lg border bg-slate-800/90 min-w-[180px] max-w-[240px] shadow-md transition-all duration-300 ${
        isActive
          ? "node-active-glow"
          : selected
            ? "border-slate-400 ring-2 ring-blue-500/30"
            : "border-slate-700 hover:border-slate-600"
      }`}
    >
      <Handle type="target" position={Position.Top} className="!bg-slate-400 !border-slate-600 !w-2.5 !h-2.5" />

      {/* Header */}
      <div className="flex items-center gap-2 px-3 pt-2.5 pb-1.5">
        <div className="w-5 h-5 rounded flex items-center justify-center bg-blue-500/15 text-blue-400 shrink-0">
          <MessageSquare size={12} />
        </div>
        <span className="font-medium text-slate-200 text-xs truncate">{d.name || "Agent"}</span>
        {isEntry && (
          <span className="ml-auto text-[9px] bg-blue-500/20 text-blue-400 px-1.5 py-0.5 rounded font-medium">
            ENTRY
          </span>
        )}
      </div>

      {/* Body */}
      <div className="px-3 pb-2.5 space-y-1.5">
        {d.instructions && (
          <p className="text-[10px] text-slate-500 truncate">{d.instructions}</p>
        )}

        {d.extract_parameters.length > 0 && (
          <div className="flex gap-1 flex-wrap">
            {d.extract_parameters.map((p) => (
              <span key={p} className="text-[9px] bg-slate-700/80 text-slate-400 px-1.5 py-0.5 rounded">
                {p}
              </span>
            ))}
          </div>
        )}

        {/* Provider icons */}
        <div className="flex items-center gap-2 pt-0.5">
          <div className="flex items-center gap-1" title={`STT: ${sttProvider}`}>
            <span className="text-[8px] text-slate-600 uppercase font-medium">STT</span>
            <ProviderIcon provider={sttProvider} size={12} />
          </div>
          <div className="flex items-center gap-1" title={`LLM: ${llmProvider}`}>
            <span className="text-[8px] text-slate-600 uppercase font-medium">LLM</span>
            <ProviderIcon provider={llmProvider} size={12} />
          </div>
          <div className="flex items-center gap-1" title={`TTS: ${ttsProvider}`}>
            <span className="text-[8px] text-slate-600 uppercase font-medium">TTS</span>
            <ProviderIcon provider={ttsProvider} size={12} />
          </div>
        </div>
      </div>

      <Handle type="source" position={Position.Bottom} className="!bg-slate-400 !border-slate-600 !w-2.5 !h-2.5" />
    </div>
  );
}
