import { Label } from "@/components/ui/label";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";

const EMPTY_SENTINEL = "__empty__";

export function FormSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
}) {
  // Radix Select doesn't support empty string values, use sentinel
  const safeValue = value === "" ? EMPTY_SENTINEL : value;
  const safeOptions = options.map((o) => ({
    ...o,
    value: o.value === "" ? EMPTY_SENTINEL : o.value,
  }));

  const handleChange = (v: string) => {
    onChange(v === EMPTY_SENTINEL ? "" : v);
  };

  const selectedOption = safeOptions.find((o) => o.value === safeValue);

  return (
    <div className="space-y-1">
      <Label className="text-[11px] text-muted-foreground font-medium">
        {label}
      </Label>
      <Select value={safeValue} onValueChange={handleChange}>
        <SelectTrigger className="bg-slate-800 border-slate-700 text-slate-200 focus:border-slate-500 focus:ring-slate-500/20 cursor-pointer">
          <SelectValue>
            {selectedOption?.label || "Select..."}
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          {safeOptions.map((opt) => (
            <SelectItem key={opt.value} value={opt.value}>
              {opt.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
