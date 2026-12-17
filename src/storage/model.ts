import { createEmptyItem, isDateString, isValidTime, normalizeAttachments, normalizeDoseWeekdays } from "@/domain";
import type { ExportKey, Item, ItemKind, LeadDays } from "@/domain";

function isKind(value: unknown): value is ItemKind {
  return value === "food" || value === "cosmetic" || value === "medicine" || value === "appliance" || value === "reminder";
}

function isLead(value: unknown): value is LeadDays {
  return value === 0 || value === 3 || value === 7;
}

function isCheckIn(value: unknown): value is Item["checkIns"][number] {
  if (!value || typeof value !== "object") return false;
  const record = value as Item["checkIns"][number];
  return typeof record.localDate === "string" && typeof record.timeSlot === "string" && typeof record.deductedDose === "number" && typeof record.checkedAt === "string";
}

export function normalizeExportKey(value: unknown): ExportKey | null {
  if (!value || typeof value !== "object") return null;
  const key = value as ExportKey;
  if (
    typeof key.itemId !== "string" ||
    (key.kind !== "expiry" && key.kind !== "dose" && key.kind !== "stock") ||
    typeof key.date !== "string" ||
    typeof key.time !== "string"
  ) {
    return null;
  }
  return { itemId: key.itemId, kind: key.kind, date: key.date, time: key.time };
}

export function normalizeItem(raw: unknown): Item | null {
  if (!raw || typeof raw !== "object") return null;
  const value = raw as Partial<Item>;
  if (!isKind(value.kind) || typeof value.id !== "string" || typeof value.name !== "string") return null;
  const createdAt = typeof value.createdAt === "string" && value.createdAt ? value.createdAt : new Date().toISOString();
  const updatedAt = typeof value.updatedAt === "string" && value.updatedAt ? value.updatedAt : createdAt;
  const blank = createEmptyItem(value.kind, value.id, createdAt);
  const leads = Array.isArray(value.reminderLeads) ? value.reminderLeads.filter(isLead) : blank.reminderLeads;
  const attachments = normalizeAttachments(value.attachments, value.photoId, updatedAt);
  return {
    ...blank,
    ...value,
    kind: value.kind,
    name: value.name,
    notes: typeof value.notes === "string" ? value.notes : "",
    attachments,
    photoId: attachments[0]?.id ?? null,
    reminderLeads: Array.isArray(value.reminderLeads) ? leads : blank.reminderLeads,
    timeSlots: Array.isArray(value.timeSlots) ? value.timeSlots.filter((slot) => typeof slot === "string") : [],
    doseWeekdays: normalizeDoseWeekdays(value.doseWeekdays),
    doseStartDate: typeof value.doseStartDate === "string" && isDateString(value.doseStartDate) ? value.doseStartDate : null,
    doseEndDate: typeof value.doseEndDate === "string" && isDateString(value.doseEndDate) ? value.doseEndDate : null,
    checkIns: Array.isArray(value.checkIns) ? value.checkIns.filter(isCheckIn) : [],
    lowStockMode: value.lowStockMode === "remainingTimes" ? "remainingTimes" : "doseDays",
    lowStockThreshold: typeof value.lowStockThreshold === "number" ? value.lowStockThreshold : 3,
    reminderDate: typeof value.reminderDate === "string" ? value.reminderDate : null,
    reminderTime: typeof value.reminderTime === "string" && isValidTime(value.reminderTime) ? value.reminderTime : null,
    closedAt: typeof value.closedAt === "string" ? value.closedAt : null,
    createdAt,
    updatedAt,
  };
}

export function normalizeIdList(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((id) => typeof id === "string");
}
