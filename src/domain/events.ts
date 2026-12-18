import { addCalendarDays, addMinutes, daysBetween } from "./date";
import { findCheckIn } from "./checkin";
import { computeExpiry } from "./expiry";
import { formatDose } from "./format";
import { stockSnapshot, uniqueTimeSlots } from "./stock";
import type { CalendarEvent, ExportKey, Item, LeadDays } from "./types";

export const CALENDAR_DESCRIPTION =
  "由「未央」创建。修改或删除记录后，已经写入系统日历的旧事件不会自动取消，需要你在日历里手动删除。";

export const DOSE_WINDOW_DAYS = 14;
export const EXPIRY_EVENT_TIME = "09:00";
export const STOCK_EVENT_TIME = "09:00";

const LEAD_SET = new Set<LeadDays>([0, 3, 7]);

export function eventKey(key: Pick<ExportKey, "itemId" | "kind" | "date" | "time">): string {
  return `${key.itemId}|${key.kind}|${key.date}|${key.time}`;
}

export function toExportKey(event: CalendarEvent): ExportKey {
  return {
    itemId: event.itemId,
    kind: event.kind,
    date: event.date,
    time: event.time,
  };
}

export function normalizeLeads(leads: readonly LeadDays[]): LeadDays[] {
  const unique = leads.filter((lead): lead is LeadDays => LEAD_SET.has(lead));
  return [...new Set(unique)].sort((a, b) => b - a);
}

export function eventTitle(item: Pick<Item, "name" | "kind" | "doseAmount" | "doseUnit">, kind: CalendarEvent["kind"]): string {
  if (kind === "expiry" && item.kind === "reminder") return `未央：${item.name} 提醒`;
  if (kind === "expiry") return `未央：${item.name} 到期`;
  if (kind === "stock") return `未央：${item.name} 库存预计用完`;
  return `未央：${item.name} 服药 ${formatDose(item.doseAmount ?? 0)}${item.doseUnit ?? ""}`;
}

function makeEvent(
  item: Item,
  kind: CalendarEvent["kind"],
  date: string,
  time: string,
  durationMinutes: number,
): CalendarEvent {
  return {
    itemId: item.id,
    kind,
    date,
    time,
    title: eventTitle(item, kind),
    description: CALENDAR_DESCRIPTION,
    durationMinutes,
    alarm: true,
    alarmOffsetMinutes: 0,
  };
}

/**
 * Events the reminder port should write. Already-exported keys are not removed here;
 * call pendingEvents to skip them. Today's dose slots at or before nowTime are omitted.
 * Lead dates before today are omitted. Dose window is today through today+13.
 */
export function generateEvents(item: Item, today: string, nowTime: string): CalendarEvent[] {
  if (item.closedAt) return [];
  const events: CalendarEvent[] = [];
  const expiry = computeExpiry(item).effective;
  if (expiry) {
    for (const lead of normalizeLeads(item.reminderLeads)) {
      const date = addCalendarDays(expiry, -lead);
      if (date < today) continue;
      const time = item.kind === "reminder" && lead === 0 && item.reminderTime ? item.reminderTime : EXPIRY_EVENT_TIME;
      if (date === today && time <= nowTime) continue;
      events.push(makeEvent(item, "expiry", date, time, 30));
    }
  }

  const canDose =
    item.kind === "medicine" &&
    item.doseAmount != null &&
    item.doseAmount > 0 &&
    Boolean(item.doseUnit) &&
    item.timeSlots.length > 0;

  if (canDose) {
    for (let offset = 0; offset < DOSE_WINDOW_DAYS; offset += 1) {
      const date = addCalendarDays(today, offset);
      if (expiry && date > expiry) break;
      for (const slot of uniqueTimeSlots(item.timeSlots)) {
        if (findCheckIn(item, date, slot)) continue;
        if (date === today && slot <= nowTime) continue;
        events.push(makeEvent(item, "dose", date, slot, 15));
      }
    }
  }

  const stock = stockSnapshot(item, today);
  if (stock.expectedEmptyDate && (!expiry || stock.expectedEmptyDate <= expiry) &&
      (stock.expectedEmptyDate > today || (stock.expectedEmptyDate === today && STOCK_EVENT_TIME > nowTime))) {
    events.push(makeEvent(item, "stock", stock.expectedEmptyDate, STOCK_EVENT_TIME, 30));
  }

  return events;
}

export function pendingEvents(events: CalendarEvent[], exported: readonly ExportKey[]): CalendarEvent[] {
  const seen = new Set(exported.map(eventKey));
  return events.filter((event) => !seen.has(eventKey(event)));
}

export function mergeWrittenKeys(existing: readonly ExportKey[], written: readonly ExportKey[]): ExportKey[] {
  const map = new Map(existing.map((key) => [eventKey(key), key]));
  for (const key of written) map.set(eventKey(key), key);
  return [...map.values()];
}

export function dropItemExports(existing: readonly ExportKey[], itemId: string): ExportKey[] {
  return existing.filter((key) => key.itemId !== itemId);
}

/** True when there are more events than a phone calendar comfortably imports at once. */
export function exportNeedsSlowWarning(count: number): boolean {
  return count > 60;
}

export function calendarFingerprint(item: Item, today: string): string {
  const expiry = computeExpiry(item).effective;
  const stock = stockSnapshot(item, today);
  return JSON.stringify({
    name: item.name.trim(),
    expiry,
    leads: normalizeLeads(item.reminderLeads),
    doseAmount: item.doseAmount,
    doseUnit: item.doseUnit,
    slots: uniqueTimeSlots(item.timeSlots),
    expectedEmpty: stock.expectedEmptyDate,
    reminderDate: item.reminderDate,
    reminderTime: item.reminderTime,
    closed: Boolean(item.closedAt),
  });
}

export function editAffectsExportedCalendar(
  before: Item,
  after: Item,
  exported: readonly ExportKey[],
  today: string,
): boolean {
  if (!exported.some((key) => key.itemId === before.id)) return false;
  return calendarFingerprint(before, today) !== calendarFingerprint(after, today);
}

/**
 * Drop local export keys that no longer match the item, so the next export can
 * write the new events. This does not delete anything already stored in a calendar.
 */
export function reconcileExportedKeys(
  before: Item,
  after: Item,
  exported: readonly ExportKey[],
  today: string,
  nowTime: string,
): ExportKey[] {
  const nameChanged = before.name.trim() !== after.name.trim();
  const doseChanged = before.doseAmount !== after.doseAmount || (before.doseUnit ?? "") !== (after.doseUnit ?? "");
  const slots = new Set(uniqueTimeSlots(after.timeSlots));
  const stillGenerated = new Set(generateEvents(after, today, nowTime).map(eventKey));
  return exported.filter((key) => {
    if (key.itemId !== after.id) return true;
    if (nameChanged) return false;
    if (key.kind === "dose") return !doseChanged && slots.has(key.time);
    return stillGenerated.has(eventKey(key));
  });
}

export function eventEnd(event: Pick<CalendarEvent, "date" | "time" | "durationMinutes">): { date: string; time: string } {
  return addMinutes(event.date, event.time, event.durationMinutes);
}

/**
 * How many days from today until the latest exported dose date for this item.
 * Null when no dose event was ever exported. 0 when only past doses were exported.
 * A 续写 prompt is due when this is under 3.
 */
export function writtenDoseHorizonDays(
  exported: readonly ExportKey[],
  itemId: string,
  today: string,
): number | null {
  const doses = exported.filter((key) => key.itemId === itemId && key.kind === "dose");
  if (doses.length === 0) return null;
  const future = doses.filter((key) => key.date >= today).map((key) => key.date);
  if (future.length === 0) return 0;
  const last = future.sort().at(-1) ?? today;
  return daysBetween(today, last);
}
