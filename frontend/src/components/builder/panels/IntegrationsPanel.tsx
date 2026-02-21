import { useState } from "react";
import { useWorkflow } from "../../../hooks/useWorkflow";
import { allIntegrations, getIntegration } from "../../../lib/integrations";
import type { IntegrationInstance } from "../../../lib/schema";
import { FormField } from "../form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function IntegrationsPanel() {
  const integrations = useWorkflow((s) => s.integrations);
  const addIntegration = useWorkflow((s) => s.addIntegration);
  const updateIntegration = useWorkflow((s) => s.updateIntegration);
  const removeIntegration = useWorkflow((s) => s.removeIntegration);
  const [showAdd, setShowAdd] = useState(false);

  const available = allIntegrations();

  const handleAdd = (integrationId: string) => {
    const def = getIntegration(integrationId);
    if (!def) return;

    const instance: IntegrationInstance = {
      id: `intg_${Date.now().toString(36)}`,
      integration_id: integrationId,
      name: `My ${def.name}`,
      credentials: {},
    };
    addIntegration(instance);
    setShowAdd(false);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-slate-300 uppercase tracking-wider">
          Integrations
        </h3>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => setShowAdd(!showAdd)}
          className="h-6 text-[10px] px-2 bg-teal-600 hover:bg-teal-500 text-white"
        >
          + Add
        </Button>
      </div>

      {showAdd && (
        <div className="bg-slate-900 border border-slate-700 rounded p-2 space-y-1">
          <span className="text-[10px] text-slate-400">Select an integration:</span>
          {available.map((def) => (
            <button
              key={def.id}
              onClick={() => handleAdd(def.id)}
              className="w-full text-left text-xs bg-slate-800 hover:bg-slate-700 rounded px-2 py-1.5 text-slate-200 flex items-center gap-2"
            >
              <div>
                <div className="font-medium">{def.name}</div>
                <div className="text-[10px] text-slate-400">{def.description}</div>
              </div>
            </button>
          ))}
          {available.length === 0 && (
            <span className="text-[10px] text-slate-600">No integrations available</span>
          )}
        </div>
      )}

      {integrations.map((inst) => {
        const def = getIntegration(inst.integration_id);
        return (
          <div key={inst.id} className="bg-slate-900 border border-slate-700 rounded p-2 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-teal-300">
                {def?.name || inst.integration_id}
              </span>
              <button
                onClick={() => removeIntegration(inst.id)}
                className="text-[10px] text-red-400 hover:text-red-300"
              >
                Remove
              </button>
            </div>

            <FormField
              label="Name"
              value={inst.name}
              onChange={(v) => updateIntegration(inst.id, { name: v })}
            />

            {def?.credential_fields.map((field) => (
              <div key={field.name} className="space-y-1">
                <Label className="text-[11px] text-muted-foreground font-medium">{field.label}</Label>
                <Input
                  type={field.type === "password" ? "password" : "text"}
                  value={inst.credentials[field.name] || ""}
                  onChange={(e) =>
                    updateIntegration(inst.id, {
                      credentials: { ...inst.credentials, [field.name]: e.target.value },
                    })
                  }
                  placeholder={field.description}
                  className="h-8 text-xs bg-slate-800 border-slate-700 text-slate-200 placeholder:text-slate-600"
                />
              </div>
            ))}

            <p className="text-[10px] text-slate-600">ID: {inst.id}</p>
          </div>
        );
      })}

      {integrations.length === 0 && !showAdd && (
        <p className="text-xs text-slate-500">
          No integrations configured. Click + Add to get started.
        </p>
      )}
    </div>
  );
}
