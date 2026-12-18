import { addCalendarDays, daysBetween } from "./date";
import { computeExpiry } from "./expiry";
import { generateEvents, pendingEvents, writtenDoseHorizonDays } from "./events";
import { findCheckIn } from "./checkin";
import { formatDose } from "./format";
import { stockSnapshot, uniqueTimeSlots } from "./stock";
import type { ExportKey, Item } from "./types";

export interface HomeCard {
  item: Item;
  expiry: string | null;
  daysUntilExpiry: number | null;
  remainingTimes: number | null;
  remainingDoseDays: number | null;
}

export interface TodayDose {
  item: Item;
  slot: string;
  doseLabel: string;
  checkedIn: boolean;
}

export interface HomeGroups {
  overdue: HomeCard[];
  todayDoses: TodayDose[];
  upcoming: HomeCard[];
  lowStock: HomeCard[];
}

export type CalendarPrompt = "rewrite" | "renew" | null;

function card(item: Item, today: string): HomeCard {
  const expiry = computeExpiry(item).effective;
  const stock = stockSnapshot(item, today);
  return {
    item,
    expiry,
    daysUntilExpiry: expiry ? daysBetween(today, expiry) : null,
    remainingTimes: stock.remainingTimes,
    remainingDoseDays: stock.remainingDoseDays,
  };
}

export function homeGroups(items: readonly Item[], today: string): HomeGroups {
  const overdue: HomeCard[] = [];
  const upcoming: HomeCard[] = [];
  const lowStock: HomeCard[] = [];
  const todayDoses: TodayDose[] = [];
  const upcomingEnd = addCalendarDays(today, 7);

  for (const item of items) {
    if (item.closedAt) continue;
    const expiry = computeExpiry(item).effective;
    const built = card(item, today);
    if (expiry && expiry < today) overdue.push(built);
    else if (expiry && expiry >= today && expiry <= upcomingEnd) upcoming.push(built);

    if (item.kind === "medicine") {
      if (expiry && expiry < today) continue;
      const stock = stockSnapshot(item, today);
      if (stock.lowStock) lowStock.push(built);
      const doseLabel =
        item.doseAmount != null && item.doseUnit
          ? `${formatDose(item.doseAmount)}${item.doseUnit}`
          : "";
      for (const slot of uniqueTimeSlots(item.timeSlots)) {
        todayDoses.push({
          item,
          slot,
          doseLabel,
          checkedIn: Boolean(findCheckIn(item, today, slot)),
        });
      }
    }
  }

  overdue.sort((a, b) => (a.expiry ?? "").localeCompare(b.expiry ?? ""));
  upcoming.sort((a, b) => (a.expiry ?? "").localeCompare(b.expiry ?? ""));
  lowStock.sort((a, b) => {
    const left = a.remainingDoseDays ?? a.remainingTimes ?? 0;
    const right = b.remainingDoseDays ?? b.remainingTimes ?? 0;
    return left - right;
  });
  todayDoses.sort((a, b) => a.slot.localeCompare(b.slot) || a.item.name.localeCompare(b.item.name, "zh"));

  return { overdue, todayDoses, upcoming, lowStock };
}

export type StatusFilter = "all" | "overdue" | "upcoming" | "later" | "lowStock";

export function matchesStatus(item: Item, filter: StatusFilter, today: string): boolean {
  if (filter === "all") return true;
  const expiry = computeExpiry(item).effective;
  const upcomingEnd = addCalendarDays(today, 7);
  if (filter === "overdue") return Boolean(expiry && expiry < today);
  if (filter === "upcoming") return Boolean(expiry && expiry >= today && expiry <= upcomingEnd);
  if (filter === "later") return Boolean(expiry && expiry > upcomingEnd);
  return item.kind === "medicine" && stockSnapshot(item, today).lowStock;
}

export function sortForList(items: readonly Item[]): Item[] {
  return [...items].sort((a, b) => {
    const left = computeExpiry(a).effective;
    const right = computeExpiry(b).effective;
    if (left && right && left !== right) return left < right ? -1 : 1;
    if (left && !right) return -1;
    if (!left && right) return 1;
    return a.name.localeCompare(b.name, "zh");
  });
}

function dosePlan(item: Item): boolean {
  return item.kind === "medicine" && item.timeSlots.length > 0 && item.doseAmount != null && item.doseAmount > 0 && Boolean(item.doseUnit);
}

/**
 * 补写: reminders were never written, an export was skipped or only partly written.
 * 续写: a dose window was written and fewer than 3 days of it remain.
 * A healthy written window does not nag about days that slide in later.
 */
export function calendarPrompt(
  items: readonly Item[],
  exported: readonly ExportKey[],
  today: string,
  nowTime: string,
  rewriteItemIds: readonly string[] = [],
): CalendarPrompt {
  let rewrite = false;
  let renew = false;

  for (const item of items) {
    if (item.closedAt) continue;
    const events = generateEvents(item, today, nowTime);
    const pending = pendingEvents(events, exported);
    if (pending.some((event) => event.kind === "expiry")) rewrite = true;
    const stockPending = pending.some((event) => event.kind === "stock");
    const stockExported = exported.some((key) => key.itemId === item.id && key.kind === "stock");
    if (stockPending && !stockExported) rewrite = true;

    if (!dosePlan(item) || !events.some(event => event.kind === "dose")) {
      if (rewriteItemIds.includes(item.id) && pending.length > 0) rewrite = true;
      continue;
    }

    const horizon = writtenDoseHorizonDays(exported, item.id, today);
    if (horizon === null) {
      if (pending.some((event) => event.kind === "dose")) rewrite = true;
    } else if (horizon < 3 && events.some(event => event.kind === "dose" && event.date > addCalendarDays(today, horizon))) {
      renew = true;
    } else {
      const coveredThrough = addCalendarDays(today, horizon);
      if (pending.some((event) => event.kind === "dose" && event.date <= coveredThrough)) rewrite = true;
      if (rewriteItemIds.includes(item.id) && pending.length > 0) rewrite = true;
    }
  }

  if (renew) return "renew";
  if (rewrite) return "rewrite";
  return null;
}
