import { useEffect, useRef, useState } from "react";
import { dateFromParts, splitDateParts } from "@/domain";
import { CalendarDays } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogTrigger } from "@/components/ui/dialog";
import { DatePicker } from "./DatePicker";
import { Input } from "@/components/ui/input";

const inputClass = "h-11 bg-background px-1 text-center text-base tabular-nums";

export function DateField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string | null;
  onChange: (value: string | null) => void;
}) {
  const [parts, setParts] = useState(() => splitDateParts(value));
  const [invalid, setInvalid] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const emitted = useRef(value);

  useEffect(() => {
    if (value === emitted.current) return;
    emitted.current = value;
    setParts(splitDateParts(value));
    setInvalid(false);
  }, [value]);

  function edit(index: 0 | 1 | 2, raw: string) {
    const cleaned = raw.replace(/\D/g, "").slice(0, index === 0 ? 4 : 2);
    const next: [string, string, string] = [parts[0], parts[1], parts[2]];
    next[index] = cleaned;
    setParts(next);
    const result = dateFromParts(next[0], next[1], next[2]);
    setInvalid(result.state === "invalid");
    if (result.state === "ok" && result.iso) {
      if (emitted.current !== result.iso) {
        emitted.current = result.iso;
        onChange(result.iso);
      }
      return;
    }
    if (emitted.current !== null) {
      emitted.current = null;
      onChange(null);
    }
  }

  function choose(next: string | null) {
    setParts(splitDateParts(next));
    setInvalid(false);
    if (emitted.current !== next) {
      emitted.current = next;
      onChange(next);
    }
    setPickerOpen(false);
  }

  return (
    <div className="grid gap-1.5">
      <div className="date-field-row">
        <Input
          className={`${inputClass} w-full`}
          inputMode="numeric"
          autoComplete="off"
          aria-label={`${label}的年`}
          value={parts[0]}
          onChange={(event) => edit(0, event.target.value)}
        />
        <span className="shrink-0 text-sm text-muted-foreground">年</span>
        <Input
          className={`${inputClass} w-full`}
          inputMode="numeric"
          autoComplete="off"
          aria-label={`${label}的月`}
          value={parts[1]}
          onChange={(event) => edit(1, event.target.value)}
        />
        <span className="shrink-0 text-sm text-muted-foreground">月</span>
        <Input
          className={`${inputClass} w-full`}
          inputMode="numeric"
          autoComplete="off"
          aria-label={`${label}的日`}
          value={parts[2]}
          onChange={(event) => edit(2, event.target.value)}
        />
        <span className="shrink-0 text-sm text-muted-foreground">日</span>
        <Dialog open={pickerOpen} onOpenChange={setPickerOpen}>
          <DialogTrigger asChild>
            <Button type="button" variant="outline" className="date-field-trigger" aria-label={`选择${label}`}>
              <CalendarDays aria-hidden="true" />
            </Button>
          </DialogTrigger>
          {pickerOpen ? <DatePicker label={label} value={value} canClear={parts.some(Boolean)} onChoose={choose} /> : null}
        </Dialog>
      </div>
      {invalid ? <p className="text-xs text-destructive">这一天不存在</p> : null}
    </div>
  );
}
