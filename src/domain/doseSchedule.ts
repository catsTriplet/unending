import { addCalendarDays, isDateString, parseDate } from "./date";
import type { DoseWeekday, Item } from "./types";

export const DOSE_WEEKDAYS = [1, 2, 3, 4, 5, 6, 7] as const;
export const DOSE_WEEKDAY_NAMES: Record<DoseWeekday, string> = { 1: "一", 2: "二", 3: "三", 4: "四", 5: "五", 6: "六", 7: "日" };

type DoseDates = Pick<Item, "doseWeekdays" | "doseStartDate" | "doseEndDate">;
type DosePlan = DoseDates & Pick<Item, "kind" | "closedAt" | "timeSlots" | "doseAmount" | "doseUnit">;

export function normalizeDoseWeekdays(value: unknown): DoseWeekday[] {
  return Array.isArray(value) ? DOSE_WEEKDAYS.filter((day) => value.includes(day)) : [...DOSE_WEEKDAYS];
}

export function hasDosePlan(item: DosePlan): boolean {
  return item.kind === "medicine" && !item.closedAt && item.timeSlots.length > 0
    && item.doseAmount != null && item.doseAmount > 0 && Boolean(item.doseUnit)
    && item.doseWeekdays.length > 0;
}

export function doseScheduledOn(item: DoseDates, date: string): boolean {
  if ((item.doseStartDate && date < item.doseStartDate) || (item.doseEndDate && date > item.doseEndDate)) return false;
  const { year, month, day } = parseDate(date);
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay() || 7;
  return item.doseWeekdays.some((entry) => entry === weekday);
}

/** Select a scheduled date starting from `from`, with index 0 meaning the first one. */
export function scheduledDoseDate(item: DoseDates, from: string, index = 0): string | null {
  const count = item.doseWeekdays.length;
  if (count === 0 || !Number.isSafeInteger(index) || index < 0 || index > 500_000) return null;
  const start = item.doseStartDate && item.doseStartDate > from ? item.doseStartDate : from;
  const weeks = Math.floor(index / count);
  let remaining = index % count;
  const base = addCalendarDays(start, weeks * 7);
  if (!isDateString(base)) return null;
  for (let offset = 0; offset < 7; offset++) {
    const date = addCalendarDays(base, offset);
    if (!isDateString(date) || (item.doseEndDate && date > item.doseEndDate)) return null;
    if (doseScheduledOn(item, date) && remaining-- === 0) return date;
  }
  return null;
}

export function doseScheduleLabel(item: DoseDates): string {
  return item.doseWeekdays.length === 7 ? "每天" : item.doseWeekdays.map((day) => `周${DOSE_WEEKDAY_NAMES[day]}`).join("、");
}
