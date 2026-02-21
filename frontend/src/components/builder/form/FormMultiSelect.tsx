import { Label } from "@/components/ui/label";

export function FormMultiSelect({
  label,
  options,
  selected,
  onChange,
}: {
  label: string;
  options: { value: string; label: string }[];
  selected: string[];
  onChange: (v: string[]) => void;
}) {
  const toggle = (value: string) => {
    if (selected.includes(value)) {
      onChange(selected.filter((s) => s !== value));
    } else {
      onChange([...selected, value]);
    }
  };

  return (
    <div className="space-y-1">
      <Label className="text-[11px] text-muted-foreground font-medium">
        {label}
      </Label>
      <div className="flex flex-wrap gap-1">
        {options.map((opt) => (
          <button
            key={opt.value}
            onClick={() => toggle(opt.value)}
            className={`text-[10px] px-2 py-1 rounded-md transition-colors ${
              selected.includes(opt.value)
                ? "bg-blue-500/15 text-blue-400 border border-blue-500/30"
                : "bg-slate-800 text-slate-500 border border-slate-700 hover:border-slate-600 hover:text-slate-400"
            }`}
          >
            {opt.label}
          </button>
        ))}
        {options.length === 0 && (
          <span className="text-[10px] text-slate-600 italic">
            None defined
          </span>
        )}
      </div>
    </div>
  );
}
