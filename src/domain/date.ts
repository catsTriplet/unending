export interface DateParts {
  year: number;
  month: number;
  day: number;
}

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_RE = /^(\d{2}):(\d{2})$/;

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function isValidDate(year: number, month: number, day: number): boolean {
  if (month < 1 || month > 12 || day < 1) return false;
  return day <= daysInMonth(year, month);
}

export function parseDate(value: string): DateParts {
  const match = DATE_RE.exec(value);
  if (!match) throw new Error(`Invalid date: ${value}`);
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (!isValidDate(year, month, day)) throw new Error(`Invalid date: ${value}`);
  return { year, month, day };
}

export function formatDate(parts: DateParts): string {
  const month = String(parts.month).padStart(2, "0");
  const day = String(parts.day).padStart(2, "0");
  return `${parts.year}-${month}-${day}`;
}

export function isDateString(value: string): boolean {
  const match = DATE_RE.exec(value);
  if (!match) return false;
  return isValidDate(Number(match[1]), Number(match[2]), Number(match[3]));
}

export type DatePartState = "empty" | "partial" | "invalid" | "ok";

export interface DatePartResult {
  state: DatePartState;
  iso: string | null;
}

/** Year, then month, then day. Incomplete input does not invent a date. */
export function dateFromParts(year: string, month: string, day: string): DatePartResult {
  const y = year.trim();
  const m = month.trim();
  const d = day.trim();
  if (y === "" && m === "" && d === "") return { state: "empty", iso: null };
  if (y === "" || m === "" || d === "") return { state: "partial", iso: null };
  if (!/^\d{4}$/.test(y) || !/^\d{1,2}$/.test(m) || !/^\d{1,2}$/.test(d)) return { state: "invalid", iso: null };
  const parts = { year: Number(y), month: Number(m), day: Number(d) };
  if (!isValidDate(parts.year, parts.month, parts.day)) return { state: "invalid", iso: null };
  return { state: "ok", iso: formatDate(parts) };
}

export function splitDateParts(value: string | null): [string, string, string] {
  if (!value || !isDateString(value)) return ["", "", ""];
  const parts = parseDate(value);
  return [String(parts.year), String(parts.month), String(parts.day)];
}

/** Add N calendar days. Jan 1 + 7 days = Jan 8. */
export function addCalendarDays(date: string, days: number): string {
  const parts = parseDate(date);
  const utc = new Date(Date.UTC(parts.year, parts.month - 1, parts.day + days));
  return formatDate({
    year: utc.getUTCFullYear(),
    month: utc.getUTCMonth() + 1,
    day: utc.getUTCDate(),
  });
}

/**
 * Add N calendar months. If the target month has no same day, use its last day.
 * Jan 31 + 1 month = Feb 28 or Feb 29.
 */
export function addCalendarMonths(date: string, months: number): string {
  const parts = parseDate(date);
  const monthIndex = parts.month - 1 + months;
  const year = parts.year + Math.floor(monthIndex / 12);
  const monthZero = ((monthIndex % 12) + 12) % 12;
  const lastDay = daysInMonth(year, monthZero + 1);
  return formatDate({
    year,
    month: monthZero + 1,
    day: Math.min(parts.day, lastDay),
  });
}

export function daysBetween(from: string, to: string): number {
  const start = parseDate(from);
  const end = parseDate(to);
  const utcStart = Date.UTC(start.year, start.month - 1, start.day);
  const utcEnd = Date.UTC(end.year, end.month - 1, end.day);
  return Math.round((utcEnd - utcStart) / 86_400_000);
}

export function earlierDate(a: string | null, b: string | null): string | null {
  if (a && b) return a <= b ? a : b;
  return a ?? b;
}

export function isValidTime(value: string): boolean {
  const match = TIME_RE.exec(value);
  if (!match) return false;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  return hour >= 0 && hour <= 23 && minute >= 0 && minute <= 59;
}

export function formatChineseDate(iso: string): string {
  const parts = parseDate(iso);
  return `${parts.year}年${parts.month}月${parts.day}日`;
}

export function addMinutes(
  date: string,
  time: string,
  minutes: number,
): { date: string; time: string } {
  if (!isValidTime(time)) throw new Error(`Invalid time: ${time}`);
  const [hour, minute] = time.split(":").map(Number);
  const total = hour * 60 + minute + minutes;
  const dayShift = Math.floor(total / (24 * 60));
  const rest = ((total % (24 * 60)) + 24 * 60) % (24 * 60);
  const nextHour = String(Math.floor(rest / 60)).padStart(2, "0");
  const nextMinute = String(rest % 60).padStart(2, "0");
  return {
    date: addCalendarDays(date, dayShift),
    time: `${nextHour}:${nextMinute}`,
  };
}
