import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Plus, Trash2, ChevronDown, ChevronRight } from "lucide-react";
import { useState } from "react";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";

interface ToolParam {
  name: string;
  type: string;
  description: string;
  required: boolean;
}

interface ToolParameterBuilderProps {
  /** The full JSON Schema parameters object, e.g. { type: "object", properties: {...}, required: [...] } */
  value: Record<string, unknown>;
  onChange: (v: Record<string, unknown>) => void;
}

/**
 * Convert JSON Schema parameters object to our flat list for the UI.
 */
function schemaToParams(schema: Record<string, unknown>): ToolParam[] {
  const properties = (schema.properties || {}) as Record<string, Record<string, unknown>>;
  const required = ((schema.required || []) as string[]);
  return Object.entries(properties).map(([name, prop]) => ({
    name,
    type: (prop.type as string) || "string",
    description: (prop.description as string) || "",
    required: required.includes(name),
  }));
}

/**
 * Convert our flat list back to a JSON Schema parameters object.
 */
function paramsToSchema(params: ToolParam[]): Record<string, unknown> {
  const properties: Record<string, Record<string, string>> = {};
  const required: string[] = [];
  for (const p of params) {
    properties[p.name] = {
      type: p.type,
      description: p.description,
    };
    if (p.required) {
      required.push(p.name);
    }
  }
  return { type: "object", properties, required };
}

export function ToolParameterBuilder({
  value,
  onChange,
}: ToolParameterBuilderProps) {
  const params = schemaToParams(value);
  const [expandedIdx, setExpandedIdx] = useState<number | null>(null);

  const update = (newParams: ToolParam[]) => {
    onChange(paramsToSchema(newParams));
  };

  const addParam = () => {
    let name = "param";
    let i = 1;
    const existing = new Set(params.map((p) => p.name));
    while (existing.has(name)) {
      name = `param_${i++}`;
    }
    const newParams = [...params, { name, type: "string", description: "", required: false }];
    update(newParams);
    setExpandedIdx(newParams.length - 1);
  };

  const removeParam = (idx: number) => {
    update(params.filter((_, i) => i !== idx));
    if (expandedIdx === idx) setExpandedIdx(null);
  };

  const updateParam = (idx: number, updates: Partial<ToolParam>) => {
    update(params.map((p, i) => (i === idx ? { ...p, ...updates } : p)));
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <Label className="text-[11px] text-muted-foreground font-medium">
          Parameters
        </Label>
        <button
          onClick={addParam}
          className="flex items-center gap-1 text-[10px] bg-slate-800 hover:bg-slate-700 text-slate-400 px-1.5 py-0.5 rounded transition-colors"
        >
          <Plus size={10} />
          Add
        </button>
      </div>

      {params.length === 0 && (
        <p className="text-[10px] text-slate-600 italic py-1">No parameters — the LLM will call this tool without arguments</p>
      )}

      <div className="space-y-1">
        {params.map((param, idx) => (
          <div
            key={idx}
            className="bg-slate-900/50 border border-slate-700/50 rounded-md overflow-hidden"
          >
            {/* Header row */}
            <div
              className="flex items-center gap-1.5 px-2 py-1.5 cursor-pointer hover:bg-slate-800/50 transition-colors"
              onClick={() => setExpandedIdx(expandedIdx === idx ? null : idx)}
            >
              {expandedIdx === idx ? (
                <ChevronDown size={10} className="text-slate-500 shrink-0" />
              ) : (
                <ChevronRight size={10} className="text-slate-500 shrink-0" />
              )}
              <span className="text-xs text-slate-300 font-mono flex-1 truncate">
                {param.name}
              </span>
              <span className="text-[10px] text-slate-600">{param.type}</span>
              {param.required && (
                <span className="text-[9px] text-amber-500/70">req</span>
              )}
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  removeParam(idx);
                }}
                className="text-slate-600 hover:text-red-400 transition-colors shrink-0"
              >
                <Trash2 size={11} />
              </button>
            </div>

            {/* Expanded editor */}
            {expandedIdx === idx && (
              <div className="px-2 pb-2 pt-1 space-y-2 border-t border-slate-700/30">
                {/* Name */}
                <div className="space-y-1">
                  <Label className="text-[10px] text-slate-500">Name</Label>
                  <Input
                    value={param.name}
                    onChange={(e) => updateParam(idx, { name: e.target.value })}
                    placeholder="parameter_name"
                    className="h-7 text-xs bg-slate-800 border-slate-700 text-slate-200 font-mono placeholder:text-slate-600"
                  />
                </div>

                {/* Type */}
                <div className="space-y-1">
                  <Label className="text-[10px] text-slate-500">Type</Label>
                  <Select
                    value={param.type}
                    onValueChange={(v) => updateParam(idx, { type: v })}
                  >
                    <SelectTrigger className="h-7 bg-slate-800 border-slate-700 text-slate-200 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="string">string</SelectItem>
                      <SelectItem value="number">number</SelectItem>
                      <SelectItem value="boolean">boolean</SelectItem>
                      <SelectItem value="integer">integer</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* Description */}
                <div className="space-y-1">
                  <Label className="text-[10px] text-slate-500">Description</Label>
                  <Input
                    value={param.description}
                    onChange={(e) => updateParam(idx, { description: e.target.value })}
                    placeholder="What this parameter is for"
                    className="h-7 text-xs bg-slate-800 border-slate-700 text-slate-200 placeholder:text-slate-600"
                  />
                </div>

                {/* Required */}
                <div className="flex items-center gap-2">
                  <Switch
                    checked={param.required}
                    onCheckedChange={(v) => updateParam(idx, { required: v })}
                  />
                  <Label className="text-[10px] text-slate-400">Required</Label>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
