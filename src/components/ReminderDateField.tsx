import { useState } from "react";
import { addCalendarDays, formatChineseDate } from "@/domain";
import { DatePicker } from "./DatePicker";
import { Button } from "./ui/button";
import { Dialog, DialogTrigger } from "./ui/dialog";

export function ReminderDateField({ label, today, value, onChange }: {
  label: string;
  today: string;
  value: string | null;
  onChange: (value: string | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const tomorrow = addCalendarDays(today, 1);
  const custom = Boolean(value && value !== today && value !== tomorrow);

  return (
    <fieldset className="grid gap-2">
      <legend className="pb-1.5 font-hand text-sm font-medium">{label}</legend>
      <div className="grid grid-cols-3 gap-2">
        <Button type="button" className="h-11" variant={value === today ? "default" : "outline"}
          aria-pressed={value === today} onClick={() => onChange(today)}>今天</Button>
        <Button type="button" className="h-11" variant={value === tomorrow ? "default" : "outline"}
          aria-pressed={value === tomorrow} onClick={() => onChange(tomorrow)}>明天</Button>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button type="button" className="h-11" variant={custom ? "default" : "outline"}
              aria-pressed={custom}>自定义</Button>
          </DialogTrigger>
          {open && <DatePicker label={label} value={value} canClear={value !== null} onChoose={(date) => {
            onChange(date);
            setOpen(false);
          }} />}
        </Dialog>
      </div>
      {custom && value && <p className="text-sm tabular-nums text-muted-foreground">{formatChineseDate(value)}</p>}
    </fieldset>
  );
}
