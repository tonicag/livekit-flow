import { useState, useRef, useEffect, useCallback } from "react";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useWorkflow } from "../../../hooks/useWorkflow";

interface TemplateTextAreaProps {
  label: string;
  value: string;
  onChange: (v: string) => void;
  rows?: number;
  placeholder?: string;
}

export function TemplateTextArea({
  label,
  value,
  onChange,
  rows = 3,
  placeholder,
}: TemplateTextAreaProps) {
  const parameters = useWorkflow((s) => s.parameters);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [filter, setFilter] = useState("");
  const [cursorPos, setCursorPos] = useState(0);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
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
      const partial = before.slice(lastOpen + 2);
      setFilter(partial);
      setShowSuggestions(true);
      setSelectedIdx(0);
    } else {
      setShowSuggestions(false);
      setFilter("");
    }
  }, []);

  const insertSuggestion = useCallback((suggestion: string) => {
    const before = value.slice(0, cursorPos);
    const after = value.slice(cursorPos);
    const lastOpen = before.lastIndexOf("{{");

    if (lastOpen !== -1) {
      const newValue = before.slice(0, lastOpen) + `{{${suggestion}}}` + after;
      onChange(newValue);
    }
    setShowSuggestions(false);
    setFilter("");
    textareaRef.current?.focus();
  }, [value, cursorPos, onChange]);

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value;
    const cursor = e.target.selectionStart || 0;
    onChange(val);
    setCursorPos(cursor);
    checkForTrigger(val, cursor);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (!showSuggestions || filtered.length === 0) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIdx((prev) => (prev + 1) % filtered.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIdx((prev) => (prev - 1 + filtered.length) % filtered.length);
    } else if (e.key === "Tab") {
      e.preventDefault();
      insertSuggestion(filtered[selectedIdx].value);
    } else if (e.key === "Enter" && filtered.length > 0) {
      // Only intercept Enter when suggestions are visible
      e.preventDefault();
      insertSuggestion(filtered[selectedIdx].value);
    } else if (e.key === "Escape") {
      e.preventDefault();
      setShowSuggestions(false);
    }
  };

  const handleSelect = () => {
    const cursor = textareaRef.current?.selectionStart || 0;
    setCursorPos(cursor);
    checkForTrigger(value, cursor);
  };

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (
        suggestionsRef.current &&
        !suggestionsRef.current.contains(e.target as Node) &&
        textareaRef.current &&
        !textareaRef.current.contains(e.target as Node)
      ) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  return (
    <div className="space-y-1 relative">
      <Label className="text-[11px] text-muted-foreground font-medium">
        {label}
      </Label>
      <Textarea
        ref={textareaRef}
        value={value}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        onSelect={handleSelect}
        rows={rows}
        placeholder={placeholder}
        className="text-xs bg-slate-800 border-slate-700 text-slate-200 placeholder:text-slate-600 focus-visible:ring-slate-500/20 focus-visible:border-slate-500 resize-y"
      />
      {showSuggestions && filtered.length > 0 && (
        <div
          ref={suggestionsRef}
          className="absolute z-50 top-full mt-1 left-0 right-0 bg-slate-800 border border-slate-600 rounded-md shadow-lg overflow-hidden"
        >
          {filtered.map((s, i) => (
            <button
              key={s.value}
              onMouseDown={(e) => {
                e.preventDefault();
                insertSuggestion(s.value);
              }}
              className={`w-full text-left px-2.5 py-1.5 text-xs transition-colors flex items-center justify-between gap-2 ${
                i === selectedIdx ? "bg-slate-700 text-slate-100" : "hover:bg-slate-700/50 text-slate-200"
              }`}
            >
              <span className="font-mono">{`{{${s.value}}}`}</span>
              <span className="text-[10px] text-slate-500 truncate">{s.desc}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
