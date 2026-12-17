import { addCalendarDays, computeExpiry, daysBetween } from "@/domain";
import type { CalendarPrompt, HomeGroups, Item } from "@/domain";

export type ExpiryEntry = { item: Item; date: string };

export function expiryCalendar(items: readonly Item[]) {
  const byDate = new Map<string, ExpiryEntry[]>();
  for (const item of items) {
    if (item.kind === "reminder" || item.closedAt) continue;
    const date = computeExpiry(item).effective;
    if (!date) continue;
    const list = byDate.get(date) ?? [];
    list.push({ item, date });
    byDate.set(date, list);
  }
  const dates = [...byDate.keys()].sort();
  return { byDate, dates };
}

// Each strip starts from today's date or a whole seven-day step away.
// Date math is calendar-based, so the strip doesn't skip a day at DST changes.
export function dateStrip(today: string, selected: string) {
  const offset = Math.floor(daysBetween(today, selected) / 7) * 7;
  return Array.from({ length: 7 }, (_, i) => addCalendarDays(today, offset + i));
}

export function reminderHints(groups: HomeGroups, calendar: CalendarPrompt) {
  return [
    groups.todayDoses.some((dose) => !dose.checkedIn) ? "待服药" : null,
    groups.lowStock.length ? "库存不足" : null,
    [...groups.overdue, ...groups.upcoming].some(({ item }) => item.kind === "reminder") ? "普通提醒" : null,
    calendar === "renew" ? "日历待续写" : calendar === "rewrite" ? "日历待导出" : null,
  ].filter((label): label is string => label !== null);
}
