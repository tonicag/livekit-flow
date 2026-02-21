import { useState, useRef, useEffect, useCallback } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Plus, Trash2 } from "lucide-react";
import { useWorkflow } from "../../../hooks/useWorkflow";

export function KeyValueEditor({
  label,
  value,
  onChange,
  valuePlaceholder,
}: {
  label: string;
  value: Record<string, unknown>;
  onChange: (v: Record<string, unknown>) => void;
  valuePlaceholder?: string;
}) {
  const entries = Object.entries(value);

  const updateKey = (oldKey: string, newKey: string) => {
    const result: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      result[k === oldKey ? newKey : k] = v;
    }
    onChange(result);
  };

  const updateValue = (key: string, newValue: string) => {
    onChange({ ...value, [key]: newValue });
  };

  const addEntry = () => {
    let key = "key";
    let i = 1;
    while (key in value) {
      key = `key_${i++}`;
    }
    onChange({ ...value, [key]: "" });
  };

  const removeEntry = (key: string) => {
    const { [key]: _, ...rest } = value;
    onChange(rest);
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-1">
        <Label className="text-[11px] text-muted-foreground font-medium">
          {label}
        </Label>
        <button
          onClick={addEntry}
          className="flex items-center gap-1 text-[10px] bg-slate-800 hover:bg-slate-700 text-slate-400 px-1.5 py-0.5 rounded transition-colors"
        >
          <Plus size={10} />
          Add
        </button>
      </div>
      {entries.length === 0 && (
        <p className="text-[10px] text-slate-600 italic py-1">No entries</p>
      )}
      <div className="space-y-1">
        {entries.map(([k, v], idx) => (
          <KVRow
            key={idx}
            entryKey={k}
            entryValue={String(v ?? "")}
            onKeyChange={(newKey) => updateKey(k, newKey)}
            onValueChange={(newValue) => updateValue(k, newValue)}
            onRemove={() => removeEntry(k)}
            valuePlaceholder={valuePlaceholder}
          />
        ))}
      </div>
    </div>
  );
}

function KVRow({
  entryKey,
  entryValue,
  onKeyChange,
  onValueChange,
  onRemove,
  valuePlaceholder,
}: {
  entryKey: string;
  entryValue: string;
  onKeyChange: (v: string) => void;
  onValueChange: (v: string) => void;
  onRemove: () => void;
  valuePlaceholder?: string;
}) {
  const parameters = useWorkflow((s) => s.parameters);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [filter, setFilter] = useState("");
  const [cursorPos, setCursorPos] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const suggestionsRef = useRef<HTMLDivElement>(null);

  const allSuggestions = [
    ...parameters.map((p) => ({
      value: p.name,
      desc: p.description || p.type,
    })),
    { value: "parameters_json", desc: "All parameters as JSON" },
  ];

  const filtered = allSuggestions.filter(
    (s) => !filter || s.value.toLowerCase().includes(filter.toLowerCase())
  );

  const checkForTrigger = useCallback((val: string, cursor: number) => {
    const before = val.slice(0, cursor);
    const lastOpen = before.lastIndexOf("{{");
    const lastClose = before.lastIndexOf("}}");
    if (lastOpen !== -1 && lastOpen > lastClose) {
      setFilter(before.slice(lastOpen + 2));
      setShowSuggestions(true);
    } else {
      setShowSuggestions(false);
      setFilter("");
    }
  }, []);

  const handleValueChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    const cursor = e.target.selectionStart || 0;
    onValueChange(val);
    setCursorPos(cursor);
    checkForTrigger(val, cursor);
  };

  const handleKeyUp = (e: React.KeyboardEvent<HTMLInputElement>) => {
    const cursor = (e.target as HTMLInputElement).selectionStart || 0;
    setCursorPos(cursor);
    checkForTrigger(entryValue, cursor);
  };

  const insertSuggestion = (suggestion: string) => {
    const before = entryValue.slice(0, cursorPos);
    const after = entryValue.slice(cursorPos);
    const lastOpen = before.lastIndexOf("{{");
    if (lastOpen !== -1) {
      onValueChange(before.slice(0, lastOpen) + `{{${suggestion}}}` + after);
    }
    setShowSuggestions(false);
    setFilter("");
    inputRef.current?.focus();
  };

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (
        suggestionsRef.current &&
        !suggestionsRef.current.contains(e.target as Node) &&
        inputRef.current &&
        !inputRef.current.contains(e.target as Node)
      ) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  return (
    <div className="flex items-center gap-1 relative">
      <Input
        value={entryKey}
        onChange={(e) => onKeyChange(e.target.value)}
        placeholder="key"
        className="flex-[2] min-w-0 h-7 text-xs bg-slate-800 border-slate-700 text-slate-200 placeholder:text-slate-600"
      />
      <div className="flex-[3] min-w-0 relative">
        <Input
          ref={inputRef}
          value={entryValue}
          onChange={handleValueChange}
          onKeyUp={handleKeyUp}
          placeholder={valuePlaceholder || "value"}
          className="w-full h-7 text-xs bg-slate-800 border-slate-700 text-slate-200 placeholder:text-slate-600"
        />
        {showSuggestions && filtered.length > 0 && (
          <div
            ref={suggestionsRef}
            className="absolute z-50 top-full mt-1 left-0 right-0 bg-slate-800 border border-slate-600 rounded-md shadow-lg overflow-hidden"
          >
            {filtered.map((s) => (
              <button
                key={s.value}
                onMouseDown={(e) => {
                  e.preventDefault();
                  insertSuggestion(s.value);
                }}
                className="w-full text-left px-2 py-1 text-xs hover:bg-slate-700 transition-colors flex items-center justify-between gap-2"
              >
                <span className="text-slate-200 font-mono">{`{{${s.value}}}`}</span>
                <span className="text-[10px] text-slate-500 truncate">{s.desc}</span>
              </button>
            ))}
          </div>
        )}
      </div>
      <button
        onClick={onRemove}
        className="text-slate-600 hover:text-red-400 transition-colors shrink-0"
      >
        <Trash2 size={11} />
      </button>
    </div>
  );
}
