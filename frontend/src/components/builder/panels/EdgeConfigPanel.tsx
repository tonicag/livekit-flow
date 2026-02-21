import { useMemo } from "react";
import { useWorkflow } from "../../../hooks/useWorkflow";
import type { EdgeData } from "../../../lib/schema";
import { computeAvailableVariables } from "../../../lib/availableVariables";
import { FormField, FormSelect, FormMultiSelect, TemplateTextArea } from "../form";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
  SelectGroup,
  SelectLabel,
  SelectSeparator,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";

const EMPTY_SENTINEL = "__empty__";

export default function EdgeConfigPanel() {
  const selectedEdgeId = useWorkflow((s) => s.selectedEdgeId);
  const edges = useWorkflow((s) => s.edges);
  const updateEdgeData = useWorkflow((s) => s.updateEdgeData);
  const nodes = useWorkflow((s) => s.nodes);
  const parameters = useWorkflow((s) => s.parameters);
  const entryNodeId = useWorkflow((s) => s.entryNodeId);

  const availableVars = useMemo(
    () => computeAvailableVariables(nodes, edges, parameters, entryNodeId),
    [nodes, edges, parameters, entryNodeId],
  );

  if (!selectedEdgeId) {
    return null;
  }

  const edge = edges.find((e) => e.id === selectedEdgeId);
  if (!edge) return null;

  const data = (edge.data as unknown as EdgeData) || { condition_type: "ai", ai_condition: "" };
  const sourceNode = nodes.find((n) => n.id === edge.source);
  const targetNode = nodes.find((n) => n.id === edge.target);

  const update = (updates: Partial<EdgeData>) => {
    updateEdgeData(selectedEdgeId, { ...data, ...updates });
  };

  // Get variables available at this edge
  const edgeVars = availableVars.edges[selectedEdgeId] || [];
  const paramGroup = edgeVars.filter((v) => v.kind === "parameter");
  const varGroup = edgeVars.filter((v) => v.kind === "variable");

  // For rule condition: determine if selected variable is an enum parameter
  const selectedRuleVar = paramGroup.find((v) => v.path === data.rule_variable);
  const selectedParam = selectedRuleVar
    ? parameters.find((p) => p.name === selectedRuleVar.name)
    : undefined;
  const isEnum = selectedParam?.type === "enum" && selectedParam.enum_values?.length;

  // Check if the selected rule_variable has a nested field (e.g. "variables.crm_contact.status")
  const ruleVarParts = (data.rule_variable || "").split(".");
  const isNestedVar =
    ruleVarParts[0] === "variables" && ruleVarParts.length > 2;
  // The base path is the first two segments, nested field is the rest
  const ruleVarBase =
    ruleVarParts.length >= 2 ? `${ruleVarParts[0]}.${ruleVarParts[1]}` : data.rule_variable || "";
  const nestedField = isNestedVar ? ruleVarParts.slice(2).join(".") : "";

  // Build AI context variable options from the same edge vars
  const contextVarOptions = edgeVars.map((v) => ({
    value: v.path,
    label: v.kind === "variable" ? `${v.name} (from ${v.sourceNodeName})` : v.name,
  }));

  return (
    <div className="space-y-3">
      <h3 className="text-sm font-semibold text-slate-300 uppercase tracking-wider">Edge Config</h3>

      <div className="text-xs text-slate-400">
        <span className="text-blue-400">{(sourceNode?.data as any)?.name || edge.source}</span>
        {" → "}
        <span className="text-blue-400">{(targetNode?.data as any)?.name || edge.target}</span>
      </div>

      <FormSelect
        label="Condition Type"
        value={data.condition_type}
        onChange={(v) => update({ condition_type: v as EdgeData["condition_type"] })}
        options={[
          { value: "ai", label: "AI Decides" },
          { value: "always", label: "Always (auto-advance)" },
          { value: "rule", label: "Rule" },
        ]}
      />

      {data.condition_type === "ai" && (
        <>
          <TemplateTextArea
            label="When should the agent follow this path?"
            value={data.ai_condition}
            onChange={(v) => update({ ai_condition: v })}
            placeholder="e.g. The customer wants help with billing"
            rows={3}
          />
          <p className="text-[10px] text-slate-500">
            This text becomes the tool description that the LLM uses to decide when to transfer.
          </p>

          <FormMultiSelect
            label="Include Variable Context"
            options={contextVarOptions}
            selected={data.ai_context_variables || []}
            onChange={(v) => update({ ai_context_variables: v })}
          />
          <p className="text-[10px] text-slate-500">
            Selected variables' values will be included in the AI's context at runtime, allowing it to reason about complex data like API responses.
          </p>
        </>
      )}

      {data.condition_type === "rule" && (
        <div className="space-y-2">
          <div className="bg-slate-900/50 border border-slate-700/30 rounded-lg p-2.5">
            <p className="text-[10px] text-slate-500 leading-relaxed">
              This edge is followed automatically when the rule condition matches. No LLM involvement.
            </p>
          </div>

          {/* Grouped variable selector */}
          <div className="space-y-1">
            <Label className="text-[11px] text-muted-foreground font-medium">When</Label>
            <Select
              value={ruleVarBase === "" ? EMPTY_SENTINEL : ruleVarBase}
              onValueChange={(v) => {
                const val = v === EMPTY_SENTINEL ? "" : v;
                // Clear nested field when changing base variable
                update({ rule_variable: val });
              }}
            >
              <SelectTrigger className="bg-slate-800 border-slate-700 text-slate-200 focus:border-slate-500 focus:ring-slate-500/20 cursor-pointer">
                <SelectValue>
                  {ruleVarBase
                    ? edgeVars.find((v) => v.path === ruleVarBase)?.name || ruleVarBase
                    : "Select a variable..."}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={EMPTY_SENTINEL}>Select a variable...</SelectItem>
                {paramGroup.length > 0 && (
                  <SelectGroup>
                    <SelectLabel>Parameters</SelectLabel>
                    {paramGroup.map((v) => (
                      <SelectItem key={v.path} value={v.path}>
                        {v.name}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                )}
                {varGroup.length > 0 && (
                  <>
                    {paramGroup.length > 0 && <SelectSeparator />}
                    <SelectGroup>
                      <SelectLabel>Variables</SelectLabel>
                      {varGroup.map((v) => (
                        <SelectItem key={v.path} value={v.path}>
                          {v.name}
                          <span className="text-slate-500 ml-1">
                            ({v.sourceNodeName})
                          </span>
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </>
                )}
              </SelectContent>
            </Select>
          </div>

          {/* Nested field input for variables */}
          {ruleVarBase.startsWith("variables.") && (
            <FormField
              label="Nested Field (optional)"
              value={nestedField}
              onChange={(v) => {
                const fullPath = v ? `${ruleVarBase}.${v}` : ruleVarBase;
                update({ rule_variable: fullPath });
              }}
              placeholder="e.g. status or data.items"
              hint="Dot-path into the variable's value"
            />
          )}

          <div className="flex gap-2">
            <div className="w-1/3">
              <FormSelect
                label="Is"
                value={data.rule_operator || "equals"}
                onChange={(v) => update({ rule_operator: v as EdgeData["rule_operator"] })}
                options={[
                  { value: "equals", label: "=" },
                  { value: "not_equals", label: "\u2260" },
                  { value: "contains", label: "contains" },
                  { value: "gt", label: ">" },
                  { value: "lt", label: "<" },
                  { value: "exists", label: "exists" },
                  { value: "not_exists", label: "!exists" },
                ]}
              />
            </div>
            <div className="flex-1">
              {isEnum ? (
                <FormSelect
                  label="Value"
                  value={String(data.rule_value ?? "")}
                  onChange={(v) => update({ rule_value: v })}
                  options={[
                    { value: "", label: "Select value..." },
                    ...selectedParam!.enum_values!.map((v) => ({ value: v, label: v })),
                  ]}
                />
              ) : (
                <FormField
                  label="Value"
                  value={String(data.rule_value ?? "")}
                  onChange={(v) => update({ rule_value: v })}
                  placeholder="comparison value"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
