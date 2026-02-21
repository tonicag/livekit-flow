import { useWorkflow } from "../../../hooks/useWorkflow";
import type { GlobalConfig } from "../../../lib/schema";
import { ModelConfigFields } from "../form";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";

export default function GlobalConfigPanel() {
  const config = useWorkflow((s) => s.globalConfig);
  const setConfig = useWorkflow((s) => s.setGlobalConfig);

  const update = (path: string, value: string | number | boolean) => {
    const next = structuredClone(config);
    const keys = path.split(".");
    let obj: any = next;
    for (let i = 0; i < keys.length - 1; i++) {
      obj = obj[keys[i]];
    }
    obj[keys[keys.length - 1]] = value;
    setConfig(next as GlobalConfig);
  };

  return (
    <div className="space-y-3">
      <h3 className="text-sm font-semibold text-slate-300 uppercase tracking-wider">Global Config</h3>

      <ModelConfigFields
        stt={config.stt}
        llm={config.llm}
        tts={config.tts}
        onSttChange={(updates) => {
          for (const [k, v] of Object.entries(updates)) update(`stt.${k}`, v as string);
        }}
        onLlmChange={(updates) => {
          for (const [k, v] of Object.entries(updates)) update(`llm.${k}`, v as string | number);
        }}
        onTtsChange={(updates) => {
          for (const [k, v] of Object.entries(updates)) update(`tts.${k}`, v as string);
        }}
      />

      {/* Interruptions */}
      <div className="flex items-center gap-2">
        <Switch
          checked={config.allow_interruptions}
          onCheckedChange={(v) => update("allow_interruptions", v)}
        />
        <Label className="text-xs text-slate-400">Allow interruptions</Label>
      </div>
    </div>
  );
}
