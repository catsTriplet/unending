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
    groups.lowStock.length ? "库存不足" : null,
    groups.upcoming.some(({ item, daysUntilExpiry }) => item.kind === "reminder" && daysUntilExpiry) ? "近期提醒" : null,
    calendar === "renew" ? "日历待续写" : calendar === "rewrite" ? "日历待导出" : null,
  ].filter((label): label is string => label !== null);
}

export function agenda(items: readonly Item[], groups: HomeGroups, today: string) {
  const tasks = groups.todayDoses.map(dose => ({
    item: dose.item, date: today, time: dose.slot, done: dose.checkedIn, detail: dose.doseLabel,
  }));
  for (const item of items) {
    if (item.kind !== "reminder") continue;
    const date = computeExpiry(item).effective;
    if (!date || date > today || (item.closedAt && date !== today)) continue;
    tasks.push({
      item, date, time: item.reminderTime || "09:00", done: Boolean(item.closedAt),
      detail: date < today ? `逾期 · ${date.slice(5)}` : "提醒",
    });
  }
  return tasks.sort((a, b) => Number(a.done) - Number(b.done) ||
    a.date.localeCompare(b.date) || a.time.localeCompare(b.time));
}
