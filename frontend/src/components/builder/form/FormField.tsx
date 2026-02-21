import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function FormField({
  label,
  value,
  onChange,
  placeholder,
  hint,
  type,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  hint?: string;
  type?: string;
}) {
  return (
    <div className="space-y-1">
      <Label className="text-[11px] text-muted-foreground font-medium">
        {label}
      </Label>
      <Input
        type={type || "text"}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="h-8 text-xs bg-slate-800 border-slate-700 text-slate-200 placeholder:text-slate-600 focus-visible:ring-slate-500/20 focus-visible:border-slate-500"
      />
      {hint && (
        <p className="text-[9px] text-muted-foreground/60">{hint}</p>
      )}
    </div>
  );
}
