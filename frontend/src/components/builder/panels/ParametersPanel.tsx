import { useState } from "react";
import { useWorkflow } from "../../../hooks/useWorkflow";
import type { Parameter } from "../../../lib/schema";
import { FormField, FormSelect } from "../form";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";

export default function ParametersPanel() {
  const parameters = useWorkflow((s) => s.parameters);
  const setParameters = useWorkflow((s) => s.setParameters);
  const addParameter = useWorkflow((s) => s.addParameter);
  const removeParameter = useWorkflow((s) => s.removeParameter);

  const [editingName, setEditingName] = useState<string | null>(null);

  const handleAdd = () => {
    const name = `param_${Date.now().toString(36)}`;
    addParameter({ name, type: "string", description: "", required: false });
    setEditingName(name);
  };

  const updateParam = (name: string, updates: Partial<Parameter>) => {
    setParameters(parameters.map((p) => (p.name === name ? { ...p, ...updates } : p)));
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-slate-300 uppercase tracking-wider">Parameters</h3>
        <Button variant="secondary" size="sm" onClick={handleAdd} className="h-6 text-[10px] px-2">
          + Add
        </Button>
      </div>

      {parameters.map((param) => (
        <div key={param.name} className="bg-slate-800 border border-slate-700 rounded p-2 space-y-1">
          <div className="flex items-center justify-between">
            <button
              onClick={() => setEditingName(editingName === param.name ? null : param.name)}
              className="text-xs text-cyan-400 font-medium hover:text-cyan-300"
            >
              {param.name}
              <span className="text-slate-500 ml-1">({param.type})</span>
            </button>
            <button onClick={() => removeParameter(param.name)} className="text-xs text-red-400 hover:text-red-300">
              Remove
            </button>
          </div>

          {editingName === param.name && (
            <div className="space-y-2 pt-1">
              <FormField
                label="Name"
                value={param.name}
                onChange={(v) => {
                  const oldName = param.name;
                  setParameters(parameters.map((p) => (p.name === oldName ? { ...p, name: v } : p)));
                  setEditingName(v);
                }}
                placeholder="Parameter name"
              />
              <FormSelect
                label="Type"
                value={param.type}
                onChange={(v) => updateParam(param.name, { type: v as Parameter["type"] })}
                options={[
                  { value: "string", label: "String" },
                  { value: "number", label: "Number" },
                  { value: "boolean", label: "Boolean" },
                  { value: "enum", label: "Enum" },
                ]}
              />
              <FormField
                label="Description"
                value={param.description}
                onChange={(v) => updateParam(param.name, { description: v })}
                placeholder="Description for LLM"
              />
              {param.type === "enum" && (
                <FormField
                  label="Enum Values"
                  value={(param.enum_values || []).join(", ")}
                  onChange={(v) =>
                    updateParam(param.name, {
                      enum_values: v.split(",").map((s) => s.trim()).filter(Boolean),
                    })
                  }
                  placeholder="Comma-separated values"
                />
              )}
              <div className="flex items-center gap-2">
                <Switch
                  checked={param.required}
                  onCheckedChange={(v) => updateParam(param.name, { required: v })}
                />
                <Label className="text-xs text-slate-400">Required</Label>
              </div>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
