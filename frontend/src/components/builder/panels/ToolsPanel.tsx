import { useState } from "react";
import { useWorkflow } from "../../../hooks/useWorkflow";
import type { ToolDef } from "../../../lib/schema";
import { FormField, FormSelect, TemplateInput, ToolParameterBuilder } from "../form";
import { Button } from "@/components/ui/button";

export default function ToolsPanel() {
  const tools = useWorkflow((s) => s.tools);
  const addTool = useWorkflow((s) => s.addTool);
  const removeTool = useWorkflow((s) => s.removeTool);
  const setTools = useWorkflow((s) => s.setTools);

  const [editingId, setEditingId] = useState<string | null>(null);

  const handleAdd = () => {
    const id = `tool_${Date.now().toString(36)}`;
    addTool({
      id,
      name: "new_tool",
      type: "webhook",
      description: "",
      parameters: { type: "object", properties: {}, required: [] },
      webhook: { url: "", method: "GET", headers: {}, timeout_seconds: 10 },
    });
    setEditingId(id);
  };

  const updateTool = (id: string, updates: Partial<ToolDef>) => {
    setTools(tools.map((t) => (t.id === id ? { ...t, ...updates } : t)));
  };

  const updateWebhook = (id: string, field: string, value: string | number) => {
    const tool = tools.find((t) => t.id === id);
    if (!tool) return;
    updateTool(id, { webhook: { ...tool.webhook, [field]: value } });
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-slate-300 uppercase tracking-wider">Tools</h3>
        <Button variant="secondary" size="sm" onClick={handleAdd} className="h-6 text-[10px] px-2">
          + Add
        </Button>
      </div>

      {tools.map((tool) => (
        <div key={tool.id} className="bg-slate-800 border border-slate-700 rounded p-2 space-y-1">
          <div className="flex items-center justify-between">
            <button
              onClick={() => setEditingId(editingId === tool.id ? null : tool.id)}
              className="text-xs text-green-400 font-medium hover:text-green-300"
            >
              {tool.name || tool.id}
            </button>
            <button onClick={() => removeTool(tool.id)} className="text-xs text-red-400 hover:text-red-300">
              Remove
            </button>
          </div>

          {editingId === tool.id && (
            <div className="space-y-2 pt-1">
              <FormField label="Name" value={tool.name} onChange={(v) => updateTool(tool.id, { name: v })} placeholder="Tool name" />
              <FormField label="Description" value={tool.description} onChange={(v) => updateTool(tool.id, { description: v })} placeholder="Description for LLM" />
              <div className="flex gap-1">
                <div className="w-24">
                  <FormSelect
                    label="Method"
                    value={tool.webhook.method}
                    onChange={(v) => updateWebhook(tool.id, "method", v)}
                    options={["GET", "POST", "PUT", "DELETE"].map((m) => ({ value: m, label: m }))}
                  />
                </div>
                <div className="flex-1">
                  <TemplateInput
                    label="URL"
                    value={tool.webhook.url}
                    onChange={(v) => updateWebhook(tool.id, "url", v)}
                    placeholder="https://api.example.com/..."
                  />
                </div>
              </div>
              <ToolParameterBuilder
                value={tool.parameters}
                onChange={(v) => updateTool(tool.id, { parameters: v })}
              />
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
