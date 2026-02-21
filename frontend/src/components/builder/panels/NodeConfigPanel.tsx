import { useWorkflow } from "../../../hooks/useWorkflow";
import { useState } from "react";
import {
  MessageSquare,
  Wrench,
  Globe,
  PhoneOff,
  Plug,
  Zap,
  ClipboardCheck,
  Plus,
  Trash2,
  ChevronDown,
} from "lucide-react";
import type {
  ConversationNodeData,
  ToolCallNodeData,
  APIRequestNodeData,
  EndCallNodeData,
  IntegrationNodeData,
  GlobalNodeData,
  TaskNodeData,
  IntegrationActionRef,
} from "../../../lib/schema";
import { getIntegration } from "../../../lib/integrations";
import {
  FormField,
  FormSelect,
  FormMultiSelect,
  KeyValueEditor,
  TemplateInput,
  TemplateTextArea,
  ModelConfigFields,
} from "../form";
import type { STTConfig, LLMConfig, TTSConfig } from "../../../lib/schema";

export default function NodeConfigPanel() {
  const selectedNodeId = useWorkflow((s) => s.selectedNodeId);
  const nodes = useWorkflow((s) => s.nodes);
  const updateNodeData = useWorkflow((s) => s.updateNodeData);
  const entryNodeId = useWorkflow((s) => s.entryNodeId);
  const setEntryNodeId = useWorkflow((s) => s.setEntryNodeId);
  const tools = useWorkflow((s) => s.tools);
  const parameters = useWorkflow((s) => s.parameters);
  const mcpServers = useWorkflow((s) => s.mcpServers);
  const integrations = useWorkflow((s) => s.integrations);

  if (!selectedNodeId) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <div className="w-10 h-10 rounded-lg bg-slate-800 flex items-center justify-center mb-3">
          <MessageSquare size={18} className="text-slate-600" />
        </div>
        <p className="text-xs text-slate-500">Select a node to configure</p>
      </div>
    );
  }

  const node = nodes.find((n) => n.id === selectedNodeId);
  if (!node) return null;

  const update = (data: Record<string, unknown>) => updateNodeData(selectedNodeId, data);

  const typeConfig: Record<string, { icon: typeof MessageSquare; label: string; color: string }> = {
    conversation: { icon: MessageSquare, label: "Agent", color: "text-blue-400" },
    tool_call: { icon: Wrench, label: "Tool Call", color: "text-green-400" },
    api_request: { icon: Globe, label: "API Request", color: "text-violet-400" },
    end_call: { icon: PhoneOff, label: "End Call", color: "text-red-400" },
    integration: { icon: Plug, label: "Integration", color: "text-teal-400" },
    global: { icon: Zap, label: "Global", color: "text-orange-400" },
    task: { icon: ClipboardCheck, label: "Task", color: "text-amber-400" },
  };

  const tc = typeConfig[node.type!] || typeConfig.conversation;
  const Icon = tc.icon;

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center gap-2">
        <div className={`w-6 h-6 rounded flex items-center justify-center bg-slate-800 ${tc.color}`}>
          <Icon size={13} />
        </div>
        <h3 className="text-sm font-medium text-slate-300">{tc.label}</h3>
        {node.type === "conversation" && (
          <button
            onClick={() => setEntryNodeId(node.id)}
            className={`ml-auto text-[10px] px-2 py-0.5 rounded transition-colors ${
              entryNodeId === node.id
                ? "bg-blue-500/20 text-blue-400"
                : "bg-slate-800 text-slate-500 hover:text-slate-300"
            }`}
          >
            {entryNodeId === node.id ? "Entry Node" : "Set as Entry"}
          </button>
        )}
      </div>

      {node.type === "conversation" && <ConversationConfig data={node.data as unknown as ConversationNodeData} update={update} tools={tools} parameters={parameters} mcpServers={mcpServers} integrations={integrations} />}
      {node.type === "tool_call" && <ToolCallConfig data={node.data as unknown as ToolCallNodeData} update={update} tools={tools} />}
      {node.type === "api_request" && <APIRequestConfig data={node.data as unknown as APIRequestNodeData} update={update} />}
      {node.type === "end_call" && <EndCallConfig data={node.data as unknown as EndCallNodeData} update={update} />}
      {node.type === "integration" && <IntegrationConfig data={node.data as unknown as IntegrationNodeData} update={update} integrations={integrations} />}
      {node.type === "global" && <GlobalConfig data={node.data as unknown as GlobalNodeData} update={update} nodes={nodes as any} />}
      {node.type === "task" && <TaskConfig data={node.data as unknown as TaskNodeData} update={update} tools={tools} mcpServers={mcpServers} />}
    </div>
  );
}

// --- Sub-panels ---

function ConversationConfig({
  data,
  update,
  tools: allTools,
  parameters: allParams,
  mcpServers: allMcp,
  integrations: allIntegrations,
}: {
  data: ConversationNodeData;
  update: (d: Record<string, unknown>) => void;
  tools: { id: string; name: string }[];
  parameters: { name: string }[];
  mcpServers: { id: string; name: string }[];
  integrations: { id: string; integration_id: string; name: string }[];
}) {
  const integrationTools = data.integration_tools || [];

  const addIntegrationTool = () => {
    const newRef: IntegrationActionRef = {
      integration_instance_id: "",
      action_id: "",
      input_mapping: {},
      output_variable: "",
    };
    update({ integration_tools: [...integrationTools, newRef] });
  };

  const updateIntegrationTool = (idx: number, updates: Partial<IntegrationActionRef>) => {
    const updated = integrationTools.map((t, i) => (i === idx ? { ...t, ...updates } : t));
    update({ integration_tools: updated });
  };

  const removeIntegrationTool = (idx: number) => {
    update({ integration_tools: integrationTools.filter((_, i) => i !== idx) });
  };

  return (
    <div className="space-y-3">
      <FormField label="Name" value={data.name} onChange={(v) => update({ name: v })} />
      <TemplateTextArea label="Instructions" value={data.instructions} onChange={(v) => update({ instructions: v })} rows={4} placeholder="What should this agent do?" />
      <TemplateTextArea label="On Enter Message" value={data.on_enter_message} onChange={(v) => update({ on_enter_message: v })} rows={2} placeholder="What to say when entering this node" />

      <FormMultiSelect
        label="Tools"
        options={allTools.map((t) => ({ value: t.id, label: t.name }))}
        selected={data.tools}
        onChange={(v) => update({ tools: v })}
      />

      <FormMultiSelect
        label="Extract Parameters"
        options={allParams.map((p) => ({ value: p.name, label: p.name }))}
        selected={data.extract_parameters}
        onChange={(v) => update({ extract_parameters: v })}
      />

      <FormMultiSelect
        label="MCP Servers"
        options={allMcp.map((m) => ({ value: m.id, label: m.name }))}
        selected={data.mcp_servers}
        onChange={(v) => update({ mcp_servers: v })}
      />

      {/* Context sharing */}
      <FormSelect
        label="Context from Previous Agent"
        value={data.context_mode || "none"}
        onChange={(v) => update({ context_mode: v })}
        options={[
          { value: "none", label: "None (fresh start)" },
          { value: "full", label: "Full history" },
          { value: "last_n", label: "Last N messages" },
        ]}
      />
      {data.context_mode === "last_n" && (
        <FormField
          label="Number of Messages"
          value={String(data.context_messages || 10)}
          onChange={(v) => update({ context_messages: parseInt(v) || 10 })}
          type="number"
        />
      )}

      {/* Integration tools */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs text-slate-400">Integration Tools</span>
          <button
            onClick={addIntegrationTool}
            className="flex items-center gap-1 text-[10px] bg-slate-800 hover:bg-slate-700 text-slate-400 px-2 py-0.5 rounded transition-colors"
          >
            <Plus size={10} />
            Add
          </button>
        </div>

        {integrationTools.map((ref, idx) => {
          const inst = allIntegrations.find((i) => i.id === ref.integration_instance_id);
          const def = inst ? getIntegration(inst.integration_id) : undefined;
          const actions = def?.actions || [];

          return (
            <div key={idx} className="bg-slate-900/50 border border-slate-700/50 rounded-lg p-2.5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] text-teal-400 font-medium flex items-center gap-1">
                  <Plug size={10} /> Integration Tool
                </span>
                <button onClick={() => removeIntegrationTool(idx)} className="text-slate-600 hover:text-red-400 transition-colors">
                  <Trash2 size={11} />
                </button>
              </div>

              <FormSelect
                label="Integration"
                value={ref.integration_instance_id}
                onChange={(v) => updateIntegrationTool(idx, { integration_instance_id: v, action_id: "" })}
                options={[
                  { value: "", label: "Select integration..." },
                  ...allIntegrations.map((i) => ({ value: i.id, label: i.name })),
                ]}
              />

              <FormSelect
                label="Action"
                value={ref.action_id}
                onChange={(v) => updateIntegrationTool(idx, { action_id: v })}
                options={[
                  { value: "", label: "Select action..." },
                  ...actions.map((a) => ({ value: a.id, label: a.name })),
                ]}
              />

              <FormField label="Output Variable" value={ref.output_variable} onChange={(v) => updateIntegrationTool(idx, { output_variable: v })} placeholder="variable_name" />
            </div>
          );
        })}
      </div>

      {/* Model Overrides */}
      <ModelOverridesSection overrides={data.overrides || {}} update={update} />
    </div>
  );
}

function ModelOverridesSection({
  overrides,
  update,
}: {
  overrides: Record<string, unknown>;
  update: (d: Record<string, unknown>) => void;
}) {
  const [expanded, setExpanded] = useState(
    !!(overrides.stt || overrides.llm || overrides.tts)
  );

  const stt: STTConfig = (overrides.stt as STTConfig) || { provider: "", model: "", language: "" };
  const llm: LLMConfig = (overrides.llm as LLMConfig) || { provider: "", model: "", temperature: 0.7 };
  const tts: TTSConfig = (overrides.tts as TTSConfig) || { provider: "", model: "", voice_id: "" };

  const updateOverrides = (next: Record<string, unknown>) => {
    // Clean out empty overrides
    const cleaned: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(next)) {
      if (val && typeof val === "object") {
        const obj = val as Record<string, unknown>;
        const hasValue = Object.values(obj).some((v) => v !== "" && v !== 0);
        if (hasValue) cleaned[key] = val;
      }
    }
    update({ overrides: cleaned });
  };

  const hasOverrides = !!(overrides.stt || overrides.llm || overrides.tts);

  return (
    <div className="space-y-1">
      <button
        onClick={() => setExpanded(!expanded)}
        className="flex items-center gap-1.5 w-full text-left"
      >
        <ChevronDown
          size={12}
          className={`text-slate-500 transition-transform ${expanded ? "" : "-rotate-90"}`}
        />
        <span className="text-xs text-slate-400 font-medium">Model Overrides</span>
        {hasOverrides && (
          <span className="ml-auto text-[9px] bg-blue-500/20 text-blue-400 px-1.5 py-0.5 rounded">
            Active
          </span>
        )}
      </button>
      {expanded && (
        <div className="bg-slate-900/50 border border-slate-700/50 rounded-lg p-2.5 mt-1">
          <p className="text-[10px] text-slate-500 mb-2">
            Override global models for this node. Leave as "Global Default" to use global config.
          </p>
          <ModelConfigFields
            stt={stt}
            llm={llm}
            tts={tts}
            onSttChange={(updates) => {
              const next = { ...stt, ...updates };
              updateOverrides({ ...overrides, stt: next });
            }}
            onLlmChange={(updates) => {
              const next = { ...llm, ...updates };
              updateOverrides({ ...overrides, llm: next });
            }}
            onTtsChange={(updates) => {
              const next = { ...tts, ...updates };
              updateOverrides({ ...overrides, tts: next });
            }}
            allowGlobalDefault
          />
        </div>
      )}
    </div>
  );
}

function ToolCallConfig({
  data,
  update,
  tools,
}: {
  data: ToolCallNodeData;
  update: (d: Record<string, unknown>) => void;
  tools: { id: string; name: string }[];
}) {
  return (
    <div className="space-y-3">
      <FormField label="Name" value={data.name} onChange={(v) => update({ name: v })} />
      <FormSelect
        label="Tool"
        value={data.tool_id}
        onChange={(v) => update({ tool_id: v })}
        options={[
          { value: "", label: "Select a tool..." },
          ...tools.map((t) => ({ value: t.id, label: t.name })),
        ]}
      />
      <FormField label="Output Variable" value={data.output_variable} onChange={(v) => update({ output_variable: v })} placeholder="variable_name" />
      <KeyValueEditor
        label="Input Mapping"
        value={data.input_mapping}
        onChange={(v) => update({ input_mapping: v })}
        valuePlaceholder="{{parameters.value}}"
      />
    </div>
  );
}

function APIRequestConfig({ data, update }: { data: APIRequestNodeData; update: (d: Record<string, unknown>) => void }) {
  return (
    <div className="space-y-3">
      <FormField label="Name" value={data.name} onChange={(v) => update({ name: v })} />
      <div className="flex gap-2">
        <div className="w-24">
          <FormSelect
            label="Method"
            value={data.method}
            onChange={(v) => update({ method: v })}
            options={["GET", "POST", "PUT", "DELETE"].map((m) => ({ value: m, label: m }))}
          />
        </div>
        <div className="flex-1">
          <TemplateInput label="URL" value={data.url} onChange={(v) => update({ url: v })} placeholder="https://..." />
        </div>
      </div>
      <FormField label="Output Variable" value={data.output_variable} onChange={(v) => update({ output_variable: v })} placeholder="variable_name" />
      <KeyValueEditor
        label="Headers"
        value={data.headers}
        onChange={(v) => update({ headers: v })}
        valuePlaceholder="header value"
      />
      <KeyValueEditor
        label="Body Template"
        value={data.body_template}
        onChange={(v) => update({ body_template: v })}
        valuePlaceholder="{{parameters.value}}"
      />
    </div>
  );
}

function EndCallConfig({ data, update }: { data: EndCallNodeData; update: (d: Record<string, unknown>) => void }) {
  return (
    <div className="space-y-3">
      <FormField label="Name" value={data.name} onChange={(v) => update({ name: v })} />
      <TemplateTextArea label="Closing Message" value={data.closing_message} onChange={(v) => update({ closing_message: v })} rows={2} placeholder="Message to say before hanging up" />
    </div>
  );
}

function IntegrationConfig({
  data,
  update,
  integrations,
}: {
  data: IntegrationNodeData;
  update: (d: Record<string, unknown>) => void;
  integrations: { id: string; integration_id: string; name: string }[];
}) {
  const inst = integrations.find((i) => i.id === data.integration_instance_id);
  const def = inst ? getIntegration(inst.integration_id) : undefined;
  const actions = def?.actions || [];
  const selectedAction = actions.find((a) => a.id === data.action_id);

  return (
    <div className="space-y-3">
      <FormField label="Name" value={data.name} onChange={(v) => update({ name: v })} />

      <FormSelect
        label="Integration"
        value={data.integration_instance_id}
        onChange={(v) => update({ integration_instance_id: v, action_id: "" })}
        options={[
          { value: "", label: "Select integration..." },
          ...integrations.map((i) => ({ value: i.id, label: i.name })),
        ]}
      />

      <FormSelect
        label="Action"
        value={data.action_id}
        onChange={(v) => update({ action_id: v })}
        options={[
          { value: "", label: "Select action..." },
          ...actions.map((a) => ({ value: a.id, label: `${a.name} - ${a.description}` })),
        ]}
      />

      {selectedAction && selectedAction.params.length > 0 && (
        <div className="space-y-2">
          <span className="text-xs text-slate-400">Input Mapping</span>
          {selectedAction.params.map((param) => (
            <TemplateInput
              key={param.name}
              label={`${param.name}${param.required ? " *" : ""}`}
              value={data.input_mapping[param.name] || ""}
              onChange={(v) =>
                update({
                  input_mapping: { ...data.input_mapping, [param.name]: v },
                })
              }
              placeholder={`{{parameters.${param.name}}}`}
              hint={param.description}
            />
          ))}
        </div>
      )}

      <FormField label="Output Variable" value={data.output_variable} onChange={(v) => update({ output_variable: v })} placeholder="variable_name" />
    </div>
  );
}

function GlobalConfig({
  data,
  update,
  nodes,
}: {
  data: GlobalNodeData;
  update: (d: Record<string, unknown>) => void;
  nodes: { id: string; type: string; data: any }[];
}) {
  const targetableNodes = nodes.filter((n) => n.type === "conversation" || n.type === "end_call");
  return (
    <div className="space-y-3">
      <FormField label="Name" value={data.name} onChange={(v) => update({ name: v })} />
      <TemplateTextArea
        label="Trigger Description"
        value={data.trigger_description}
        onChange={(v) => update({ trigger_description: v })}
        rows={2}
        placeholder="When should this global handler activate?"
      />
      <FormSelect
        label="Target Node"
        value={data.target_node_id}
        onChange={(v) => update({ target_node_id: v })}
        options={[
          { value: "", label: "Select target node..." },
          ...targetableNodes.map((n) => ({ value: n.id, label: n.data.name || n.id })),
        ]}
      />
    </div>
  );
}

function TaskConfig({
  data,
  update,
  tools: allTools,
  mcpServers: allMcp,
}: {
  data: TaskNodeData;
  update: (d: Record<string, unknown>) => void;
  tools: { id: string; name: string }[];
  mcpServers: { id: string; name: string }[];
}) {
  return (
    <div className="space-y-3">
      <FormField label="Name" value={data.name} onChange={(v) => update({ name: v })} />

      <FormSelect
        label="Task Type"
        value={data.task_type}
        onChange={(v) => update({ task_type: v })}
        options={[
          { value: "get_email", label: "Get Email" },
          { value: "get_address", label: "Get Address" },
          { value: "get_dtmf", label: "Get DTMF" },
          { value: "warm_transfer", label: "Warm Transfer" },
          { value: "custom", label: "Custom" },
        ]}
      />

      <FormField
        label="Result Variable"
        value={data.result_variable}
        onChange={(v) => update({ result_variable: v })}
        placeholder="variable_name"
        hint="Where to store the task result"
      />

      <TemplateTextArea
        label={data.task_type === "custom" ? "Instructions" : "Extra Instructions"}
        value={data.instructions}
        onChange={(v) => update({ instructions: v })}
        rows={3}
        placeholder={data.task_type === "custom" ? "What should the agent do?" : "Additional instructions for the task"}
      />

      {data.task_type === "get_dtmf" && (
        <>
          <FormField
            label="Number of Digits"
            value={String(data.dtmf_num_digits || 4)}
            onChange={(v) => update({ dtmf_num_digits: parseInt(v) || 4 })}
            type="number"
          />
          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={data.dtmf_ask_confirmation}
              onChange={(e) => update({ dtmf_ask_confirmation: e.target.checked })}
              className="rounded"
            />
            <span className="text-xs text-slate-400">Ask for confirmation</span>
          </div>
        </>
      )}

      {data.task_type === "warm_transfer" && (
        <>
          <TemplateInput
            label="Phone Number"
            value={data.transfer_phone_number}
            onChange={(v) => update({ transfer_phone_number: v })}
            placeholder="+1234567890 or {{parameters.phone}}"
          />
          <FormField
            label="SIP Trunk ID"
            value={data.sip_trunk_id}
            onChange={(v) => update({ sip_trunk_id: v })}
            placeholder="Optional SIP trunk ID"
          />
        </>
      )}

      {data.task_type === "custom" && (
        <>
          <FormMultiSelect
            label="Tools"
            options={allTools.map((t) => ({ value: t.id, label: t.name }))}
            selected={data.tools || []}
            onChange={(v) => update({ tools: v })}
          />
          <FormMultiSelect
            label="MCP Servers"
            options={allMcp.map((m) => ({ value: m.id, label: m.name }))}
            selected={data.mcp_servers || []}
            onChange={(v) => update({ mcp_servers: v })}
          />
        </>
      )}
    </div>
  );
}
