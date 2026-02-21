import { useState } from "react";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
  SelectGroup,
  SelectLabel,
} from "@/components/ui/select";
import type { STTConfig, LLMConfig, TTSConfig } from "@/lib/schema";
import {
  STT_MODELS,
  STT_LANGUAGES,
  LLM_MODELS,
  TTS_MODELS,
  SUGGESTED_VOICES,
  groupByProvider,
  combineModelValue,
  getVoicesForProvider,
  splitModelValue,
} from "@/lib/modelCatalog";
import { ProviderIcon } from "../ProviderIcons";

const EMPTY_SENTINEL = "__empty__";
const GLOBAL_DEFAULT = "__global__";
const CUSTOM_VOICE = "__custom__";

interface ModelConfigFieldsProps {
  stt: STTConfig;
  llm: LLMConfig;
  tts: TTSConfig;
  onSttChange: (updates: Partial<STTConfig>) => void;
  onLlmChange: (updates: Partial<LLMConfig>) => void;
  onTtsChange: (updates: Partial<TTSConfig>) => void;
  allowGlobalDefault?: boolean;
}

function safe(v: string) {
  return v === "" ? EMPTY_SENTINEL : v;
}
function unsafe(v: string) {
  return v === EMPTY_SENTINEL ? "" : v;
}

/** Grouped model dropdown with optional "Global Default" option and provider icons */
function GroupedModelSelect({
  label,
  value,
  onChange,
  models,
  allowGlobalDefault,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  models: typeof STT_MODELS;
  allowGlobalDefault?: boolean;
}) {
  const grouped = groupByProvider(models);
  const providers = Object.keys(grouped);

  const displayValue = allowGlobalDefault && !value ? GLOBAL_DEFAULT : safe(value);

  const selectedModel = models.find((m) => m.value === value);
  const selectedProvider = value ? splitModelValue(value).provider : "";

  const selectedLabel = allowGlobalDefault && !value
    ? "Global Default"
    : selectedModel?.label || value || "Select...";

  return (
    <div className="space-y-1">
      <Label className="text-[11px] text-muted-foreground font-medium">{label}</Label>
      <Select
        value={displayValue}
        onValueChange={(v) => {
          if (v === GLOBAL_DEFAULT) onChange("");
          else onChange(unsafe(v));
        }}
      >
        <SelectTrigger className="bg-slate-800 border-slate-700 text-slate-200 focus:border-slate-500 focus:ring-slate-500/20 cursor-pointer">
          <SelectValue>
            <span className="flex items-center gap-1.5">
              {selectedProvider && <ProviderIcon provider={selectedProvider} size={13} />}
              {selectedLabel}
            </span>
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          {allowGlobalDefault && (
            <SelectItem value={GLOBAL_DEFAULT}>
              <span className="text-slate-400">Global Default</span>
            </SelectItem>
          )}
          {providers.map((provider) => (
            <SelectGroup key={provider}>
              <SelectLabel>
                <span className="flex items-center gap-1.5">
                  <ProviderIcon provider={provider} size={11} />
                  {provider.charAt(0).toUpperCase() + provider.slice(1)}
                </span>
              </SelectLabel>
              {grouped[provider].map((m) => (
                <SelectItem key={m.value} value={safe(m.value)}>
                  <span className="flex items-center gap-1.5">
                    <ProviderIcon provider={m.provider} size={12} />
                    {m.label}
                  </span>
                </SelectItem>
              ))}
            </SelectGroup>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

/** Voice selector with suggested voices + custom option */
function VoiceSelect({
  value,
  ttsProvider,
  onChange,
  allowGlobalDefault,
}: {
  value: string;
  ttsProvider: string;
  onChange: (voiceId: string) => void;
  allowGlobalDefault?: boolean;
}) {
  const providerVoices = getVoicesForProvider(ttsProvider);
  const allVoices = SUGGESTED_VOICES;
  const voices = providerVoices.length > 0 ? providerVoices : allVoices;
  const isCustom = value && !voices.some((v) => v.value === value);
  const [showCustomInput, setShowCustomInput] = useState(isCustom && !!value);

  const displayValue = allowGlobalDefault && !value
    ? GLOBAL_DEFAULT
    : showCustomInput || isCustom
      ? CUSTOM_VOICE
      : safe(value);

  const selectedVoice = voices.find((v) => v.value === value);

  const selectedLabel = allowGlobalDefault && !value
    ? "Global Default"
    : showCustomInput || isCustom
      ? "Custom..."
      : selectedVoice?.label || value || "Select voice...";

  // Group voices by provider when showing all
  const voicesByProvider = providerVoices.length > 0 ? null : groupVoicesByProvider(voices);

  return (
    <div className="space-y-1">
      <Label className="text-[11px] text-muted-foreground font-medium">Voice</Label>
      <Select
        value={displayValue}
        onValueChange={(v) => {
          if (v === GLOBAL_DEFAULT) {
            setShowCustomInput(false);
            onChange("");
          } else if (v === CUSTOM_VOICE) {
            setShowCustomInput(true);
          } else {
            setShowCustomInput(false);
            onChange(unsafe(v));
          }
        }}
      >
        <SelectTrigger className="bg-slate-800 border-slate-700 text-slate-200 focus:border-slate-500 focus:ring-slate-500/20 cursor-pointer">
          <SelectValue>
            <span className="flex items-center gap-1.5">
              {selectedVoice && <ProviderIcon provider={selectedVoice.provider} size={13} />}
              {selectedLabel}
            </span>
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          {allowGlobalDefault && (
            <SelectItem value={GLOBAL_DEFAULT}>
              <span className="text-slate-400">Global Default</span>
            </SelectItem>
          )}
          {voicesByProvider ? (
            // All voices grouped by provider
            Object.entries(voicesByProvider).map(([provider, pvs]) => (
              <SelectGroup key={provider}>
                <SelectLabel>
                  <span className="flex items-center gap-1.5">
                    <ProviderIcon provider={provider} size={11} />
                    {provider.charAt(0).toUpperCase() + provider.slice(1)}
                  </span>
                </SelectLabel>
                {pvs.map((v) => (
                  <SelectItem key={v.value} value={safe(v.value)}>
                    <span className="flex items-center gap-1.5">
                      <ProviderIcon provider={v.provider} size={12} />
                      <span>{v.label}</span>
                      <span className="text-[10px] text-slate-500">— {v.description}</span>
                    </span>
                  </SelectItem>
                ))}
              </SelectGroup>
            ))
          ) : (
            // Single provider voices
            <SelectGroup>
              <SelectLabel>Suggested Voices</SelectLabel>
              {voices.map((v) => (
                <SelectItem key={v.value} value={safe(v.value)}>
                  <span className="flex items-center gap-1.5">
                    <ProviderIcon provider={v.provider} size={12} />
                    <span>{v.label}</span>
                    <span className="text-[10px] text-slate-500">— {v.description}</span>
                  </span>
                </SelectItem>
              ))}
            </SelectGroup>
          )}
          <SelectGroup>
            <SelectItem value={CUSTOM_VOICE}>
              <span className="text-slate-400">Custom...</span>
            </SelectItem>
          </SelectGroup>
        </SelectContent>
      </Select>
      {(showCustomInput || isCustom) && (
        <Input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Enter voice ID..."
          className="h-8 text-xs bg-slate-800 border-slate-700 text-slate-200 placeholder:text-slate-600 focus-visible:ring-slate-500/20 focus-visible:border-slate-500 mt-1"
        />
      )}
    </div>
  );
}

function groupVoicesByProvider(voices: typeof SUGGESTED_VOICES) {
  const groups: Record<string, typeof SUGGESTED_VOICES> = {};
  for (const v of voices) {
    if (!groups[v.provider]) groups[v.provider] = [];
    groups[v.provider].push(v);
  }
  return groups;
}

export function ModelConfigFields({
  stt,
  llm,
  tts,
  onSttChange,
  onLlmChange,
  onTtsChange,
  allowGlobalDefault,
}: ModelConfigFieldsProps) {
  const sttValue = combineModelValue(stt.provider, stt.model);
  const llmValue = combineModelValue(llm.provider, llm.model);
  const ttsValue = combineModelValue(tts.provider, tts.model);

  const languageDisplayValue = allowGlobalDefault && !stt.language ? GLOBAL_DEFAULT : safe(stt.language);
  const languageSelectedLabel = allowGlobalDefault && !stt.language
    ? "Global Default"
    : STT_LANGUAGES.find((l) => l.value === stt.language)?.label || stt.language || "Select...";

  return (
    <div className="space-y-3">
      {/* STT */}
      <fieldset className="space-y-1">
        <legend className="text-xs text-slate-400 font-medium">STT</legend>
        <GroupedModelSelect
          label="Model"
          value={sttValue}
          onChange={(v) => {
            if (!v) {
              onSttChange({ provider: "", model: "", language: "" });
            } else {
              const idx = v.indexOf("/");
              onSttChange({ provider: v.slice(0, idx), model: v.slice(idx + 1) });
            }
          }}
          models={STT_MODELS}
          allowGlobalDefault={allowGlobalDefault}
        />
        <div className="space-y-1">
          <Label className="text-[11px] text-muted-foreground font-medium">Language</Label>
          <Select
            value={languageDisplayValue}
            onValueChange={(v) => {
              onSttChange({ language: v === GLOBAL_DEFAULT ? "" : unsafe(v) });
            }}
          >
            <SelectTrigger className="bg-slate-800 border-slate-700 text-slate-200 focus:border-slate-500 focus:ring-slate-500/20 cursor-pointer">
              <SelectValue>{languageSelectedLabel}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {allowGlobalDefault && (
                <SelectItem value={GLOBAL_DEFAULT}>
                  <span className="text-slate-400">Global Default</span>
                </SelectItem>
              )}
              {STT_LANGUAGES.map((l) => (
                <SelectItem key={l.value} value={safe(l.value)}>
                  {l.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </fieldset>

      {/* LLM */}
      <fieldset className="space-y-1">
        <legend className="text-xs text-slate-400 font-medium">LLM</legend>
        <GroupedModelSelect
          label="Model"
          value={llmValue}
          onChange={(v) => {
            if (!v) {
              onLlmChange({ provider: "", model: "" });
            } else {
              const idx = v.indexOf("/");
              onLlmChange({ provider: v.slice(0, idx), model: v.slice(idx + 1) });
            }
          }}
          models={LLM_MODELS}
          allowGlobalDefault={allowGlobalDefault}
        />
        <div className="space-y-1">
          <Label className="text-[11px] text-muted-foreground font-medium">Temperature</Label>
          <Input
            type="number"
            min={0}
            max={2}
            step={0.1}
            value={llm.temperature}
            onChange={(e) => onLlmChange({ temperature: parseFloat(e.target.value) || 0 })}
            className="h-8 text-xs bg-slate-800 border-slate-700 text-slate-200 placeholder:text-slate-600 focus-visible:ring-slate-500/20 focus-visible:border-slate-500"
          />
        </div>
      </fieldset>

      {/* TTS */}
      <fieldset className="space-y-1">
        <legend className="text-xs text-slate-400 font-medium">TTS</legend>
        <GroupedModelSelect
          label="Model"
          value={ttsValue}
          onChange={(v) => {
            if (!v) {
              onTtsChange({ provider: "", model: "", voice_id: "" });
            } else {
              const idx = v.indexOf("/");
              onTtsChange({ provider: v.slice(0, idx), model: v.slice(idx + 1) });
            }
          }}
          models={TTS_MODELS}
          allowGlobalDefault={allowGlobalDefault}
        />
        <VoiceSelect
          value={tts.voice_id}
          ttsProvider={tts.provider}
          onChange={(voiceId) => onTtsChange({ voice_id: voiceId })}
          allowGlobalDefault={allowGlobalDefault}
        />
      </fieldset>
    </div>
  );
}
