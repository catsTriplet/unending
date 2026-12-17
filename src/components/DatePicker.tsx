import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { todayLocal } from "@/clock";
import { dateFromParts, formatChineseDate, parseDate } from "@/domain";
import { daysInMonth } from "@/domain/date";
import { Button } from "./ui/button";
import { DialogContent, DialogDescription, DialogHeader, DialogTitle } from "./ui/dialog";

const WEEKDAYS = ["一", "二", "三", "四", "五", "六", "日"];
const MONTHS = Array.from({ length: 12 }, (_, index) => index + 1);
const MIN_YEAR = 1000;
const MAX_YEAR = 9999;

export function DatePicker({ label, value, canClear, onChoose }: {
  label: string;
  value: string | null;
  canClear: boolean;
  onChoose: (iso: string | null) => void;
}) {
  const today = todayLocal();
  const initial = parseDate(value || today);
  const [view, setView] = useState(() => ({
    year: initial.year >= MIN_YEAR ? initial.year : parseDate(today).year,
    month: initial.month,
  }));
  const [yearText, setYearText] = useState(String(view.year));
  const { year, month } = view;
  const offset = (new Date(Date.UTC(year, month - 1, 1)).getUTCDay() + 6) % 7;
  const count = daysInMonth(year, month);
  const canGoBack = year > MIN_YEAR || month > 1;
  const canGoForward = year < MAX_YEAR || month < 12;

  function step(delta: number) {
    if ((delta < 0 && !canGoBack) || (delta > 0 && !canGoForward)) return;
    const nextIndex = year * 12 + month - 1 + delta;
    const next = { year: Math.floor(nextIndex / 12), month: (nextIndex % 12) + 1 };
    setView(next);
    setYearText(String(next.year));
  }

  function changeYear(raw: string) {
    const digits = raw.replace(/\D/g, "").slice(0, 4);
    setYearText(digits);
    const nextYear = Number(digits);
    if (nextYear >= MIN_YEAR && nextYear <= MAX_YEAR) setView({ year: nextYear, month });
  }

  return (
    <DialogContent className="date-picker max-h-[90dvh] overflow-y-auto">
      <DialogHeader>
        <DialogTitle>选择{label}</DialogTitle>
        <DialogDescription className="sr-only">切换年月，然后点选一天。</DialogDescription>
      </DialogHeader>
      <div className="date-picker-heading">
        <Button type="button" variant="ghost" size="icon-lg" aria-label="上个月" disabled={!canGoBack} onClick={() => step(-1)}>
          <ChevronLeft />
        </Button>
        <div className="date-picker-month">
          <label>
            <span className="sr-only">日历年份</span>
            <input value={yearText} inputMode="numeric" onChange={(event) => changeYear(event.target.value)}
              onBlur={() => setYearText(String(year))} onKeyDown={(event) => { if (event.key === "Enter") event.preventDefault(); }} />
          </label>
          <span aria-hidden="true">年</span>
          <select aria-label="日历月份" value={month} onChange={(event) => setView({ year, month: Number(event.target.value) })}>
            {MONTHS.map((number) => <option key={number} value={number}>{number}月</option>)}
          </select>
        </div>
        <Button type="button" variant="ghost" size="icon-lg" aria-label="下个月" disabled={!canGoForward} onClick={() => step(1)}>
          <ChevronRight />
        </Button>
      </div>
      <div className="date-picker-grid" aria-label={`${year}年${month}月`}>
        {WEEKDAYS.map((day) => <span key={day} className="date-picker-weekday" aria-hidden="true">{day}</span>)}
        {Array.from({ length: offset }, (_, index) => <span key={`blank-${index}`} aria-hidden="true" />)}
        {Array.from({ length: count }, (_, index) => {
          const day = index + 1;
          const iso = dateFromParts(String(year), String(month), String(day)).iso!;
          return (
            <button key={day} type="button" className="date-picker-day"
              aria-label={formatChineseDate(iso)} aria-pressed={iso === value}
              aria-current={iso === today ? "date" : undefined} onClick={() => onChoose(iso)}>
              {day}
            </button>
          );
        })}
      </div>
      <div className="flex justify-between gap-2 border-t pt-3">
        <Button type="button" variant="ghost" disabled={!canClear} onClick={() => onChoose(null)}>清除</Button>
        <Button type="button" variant="outline" onClick={() => onChoose(today)}>选今天</Button>
      </div>
    </DialogContent>
  );
}
