import { Capacitor } from "@capacitor/core";
import { LocalNotifications, type LocalNotificationSchema } from "@capacitor/local-notifications";
import { timeLocal, todayLocal } from "@/clock";
import { addCalendarDays, computeExpiry, doseScheduledOn, formatDose, generateEvents, hasDosePlan, isValidTime, uniqueTimeSlots } from "@/domain";
import type { Item } from "@/domain";
import { getSnapshot } from "@/storage/db";
import { MedicineAlarms, medicinePlans, previewNextDoses, usesNativeDoseReminders } from "./medicineNative";

const OWNER = "weiyang-expiry";
export const IOS_DOSE_WINDOW_DAYS = 28;
const IOS_PENDING_BUDGET = 60;
type NativePlan = { key: string; date: string; time: string; at: Date; dose?: true };
let tail: Promise<unknown> = Promise.resolve();

export function usesNativeReminders(item: Item) {
  return (Capacitor.isNativePlatform() && supportsNativeReminder(item))
    || usesNativeDoseReminders(item)
    || (Capacitor.getPlatform() === "ios" && hasDosePlan(item));
}

function supportsNativeReminder(item: Item) {
  return item.kind === "food" || item.kind === "reminder";
}

export function planNativeReminders(item: Item, now: Date): NativePlan[] {
  if (!supportsNativeReminder(item)) return [];
  const today = todayLocal(now);
  return generateEvents(item, today, timeLocal(now)).flatMap((event) => {
    if (event.kind !== "expiry") return [];
    const at = new Date(`${event.date}T${event.time}:00`);
    if (at <= now) return [];
    return [{ key: `${item.id}:${event.date}:${event.time}`, date: event.date, time: event.time, at }];
  });
}

export function planIosDoses(item: Item, now: Date): NativePlan[] {
  if (!hasDosePlan(item)) return [];
  const today = todayLocal(now);
  const slots = uniqueTimeSlots(item.timeSlots).filter(isValidTime);
  const taken = new Set(item.checkIns.map(({ localDate, timeSlot }) => `${localDate}T${timeSlot}`));
  const plans: NativePlan[] = [];
  for (let offset = 0; offset < IOS_DOSE_WINDOW_DAYS; offset++) {
    const date = addCalendarDays(today, offset);
    if (!doseScheduledOn(item, date)) continue;
    for (const time of slots) {
      const at = new Date(`${date}T${time}:00`);
      if (at <= now || taken.has(`${date}T${time}`)) continue;
      plans.push({ key: `dose:${item.id}:${date}:${time}`, date, time, at, dose: true });
    }
  }
  return plans;
}

export function previewNativeReminders(item: Item, now: Date) {
  if (item.kind !== "medicine") return planNativeReminders(item, now);
  return Capacitor.getPlatform() === "ios" ? planIosDoses(item, now).slice(0, 3) : previewNextDoses(item, now);
}

function allocateId(key: string, reserved: Set<number>) {
  let hash = 0;
  for (const character of key) hash = Math.imul(31, hash) + character.charCodeAt(0) | 0;
  let id = (hash & 0x7fffffff) || 1;
  while (reserved.has(id)) id = id === 0x7fffffff ? 1 : id + 1;
  reserved.add(id);
  return id;
}

export function syncNativeReminders(requestPermission = false, dose = false) {
  const current = tail.then(() => reconcile(requestPermission, dose));
  tail = current.catch(() => undefined);
  return current;
}

async function reconcile(requestPermission: boolean, dose: boolean): Promise<"off" | "inexact" | "ready"> {
  if (!Capacitor.isNativePlatform()) return "off";
  const android = Capacitor.getPlatform() === "android";
  let { display } = await LocalNotifications.checkPermissions();
  if (requestPermission && display !== "granted") {
    ({ display } = await LocalNotifications.requestPermissions());
  }
  const enabled = display === "granted" && (await LocalNotifications.areEnabled()).value;
  const exact = enabled && (!android || (await LocalNotifications.checkExactNotificationSetting()).exact_alarm === "granted");
  const now = new Date();
  const medicine = android ? await MedicineAlarms.replace({ plans: medicinePlans(getSnapshot().items, now) }) : null;
  const { notifications } = await LocalNotifications.getPending();
  const reserved = new Set(notifications.map((entry) => entry.id));
  const plans = getSnapshot().items.flatMap(item => {
    const entries = android ? planNativeReminders(item, now) : [...planNativeReminders(item, now), ...planIosDoses(item, now)];
    return entries.map(plan => ({ plan, item }));
  });
  const otherPending = notifications.filter(entry => entry.extra?.owner !== OWNER).length;
  const available = Math.max(0, IOS_PENDING_BUDGET - otherPending);
  const selected = android ? plans : plans.sort((a, b) => a.plan.at.getTime() - b.plan.at.getTime()).slice(0, available);
  const wanted = new Map(selected.map(entry => [entry.plan.key, entry]));
  const cancel: { id: number }[] = [];
  for (const entry of notifications) {
    if (entry.extra?.owner !== OWNER) continue;
    const desired = wanted.get(entry.extra.key);
    if (enabled && desired && entry.title === desired.item.name && entry.body === notificationBody(desired.item, desired.plan) && entry.extra.exact === exact && entry.extra.at === desired.plan.at.getTime()) {
      wanted.delete(entry.extra.key);
    } else {
      cancel.push({ id: entry.id });
    }
  }
  if (cancel.length) await LocalNotifications.cancel({ notifications: cancel });
  if (!enabled) return "off";

  const schedule: LocalNotificationSchema[] = [...wanted.values()].map(({ plan, item }) => ({
    id: allocateId(plan.key, reserved),
    title: item.name,
    body: notificationBody(item, plan),
    extra: { owner: OWNER, key: plan.key, itemId: item.id, exact, at: plan.at.getTime() },
    schedule: { at: plan.at, allowWhileIdle: true },
    isExactNotification: exact,
  }));
  if (schedule.length) {
    const result = await LocalNotifications.schedule({ notifications: schedule });
    if (result.notifications.length !== schedule.length) throw new Error("系统没有安排全部提醒。");
    if (result.warning && !(dose && medicine?.enabled === false)) return "inexact";
  }
  if (dose && medicine?.enabled === false) return "off";
  return exact ? "ready" : "inexact";
}

function notificationBody(item: Item, plan: NativePlan) {
  if (plan.dose) return `服药提醒 · ${formatDose(item.doseAmount ?? 0)}${item.doseUnit ?? ""}`;
  return item.kind === "reminder" ? "到提醒时间了" : `食品到期日：${computeExpiry(item).effective}`;
}

export function openNotificationTarget(extra: unknown): string | null {
  const value = extra as { owner?: string; itemId?: string } | null;
  return value?.owner === OWNER ? itemNotificationTarget(value.itemId) : null;
}

export function itemNotificationTarget(id?: string): string | null {
  if (!id || !getSnapshot().items.some((item) => item.id === id)) return null;
  return `/items/${encodeURIComponent(id)}`;
}
