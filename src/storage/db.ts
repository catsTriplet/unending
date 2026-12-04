import {
  checkIn,
  createEmptyItem,
  generateEvents,
  mergeWrittenKeys,
  pendingEvents,
  reconcileExportedKeys,
  undoCheckIn,
} from "@/domain";
import type { CheckInResult, ExportKey, Item, ItemKind, LeadDays, UndoResult } from "@/domain";

const ITEMS_KEY = "weiyang:items";
const EXPORTS_KEY = "weiyang:exports";
const REWRITE_KEY = "weiyang:rewrite";

export interface Snapshot {
  items: Item[];
  exports: ExportKey[];
  rewriteIds: string[];
}

const listeners = new Set<() => void>();
let snapshot: Snapshot = load();

function emit(next: Snapshot) {
  snapshot = next;
  localStorage.setItem(ITEMS_KEY, JSON.stringify(next.items));
  localStorage.setItem(EXPORTS_KEY, JSON.stringify(next.exports));
  localStorage.setItem(REWRITE_KEY, JSON.stringify(next.rewriteIds));
  listeners.forEach((listener) => listener());
}

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getSnapshot(): Snapshot {
  return snapshot;
}

function isKind(value: unknown): value is ItemKind {
  return value === "food" || value === "cosmetic" || value === "medicine" || value === "appliance" || value === "reminder";
}

function isLead(value: unknown): value is LeadDays {
  return value === 0 || value === 3 || value === 7;
}

function normalizeItem(raw: unknown): Item | null {
  if (!raw || typeof raw !== "object") return null;
  const value = raw as Partial<Item>;
  if (!isKind(value.kind) || typeof value.id !== "string" || typeof value.name !== "string") return null;
  const blank = createEmptyItem(value.kind, value.id, value.createdAt ?? new Date().toISOString());
  const leads = Array.isArray(value.reminderLeads) ? value.reminderLeads.filter(isLead) : blank.reminderLeads;
  return {
    ...blank,
    ...value,
    kind: value.kind,
    name: value.name,
    notes: typeof value.notes === "string" ? value.notes : "",
    photoId: typeof value.photoId === "string" ? value.photoId : null,
    reminderLeads: Array.isArray(value.reminderLeads) ? leads : blank.reminderLeads,
    timeSlots: Array.isArray(value.timeSlots) ? value.timeSlots.filter((slot) => typeof slot === "string") : [],
    checkIns: Array.isArray(value.checkIns) ? value.checkIns.filter(isCheckIn) : [],
    lowStockMode: value.lowStockMode === "remainingTimes" ? "remainingTimes" : "doseDays",
    lowStockThreshold: typeof value.lowStockThreshold === "number" ? value.lowStockThreshold : 3,
    reminderDate: typeof value.reminderDate === "string" ? value.reminderDate : null,
    reminderTime: typeof value.reminderTime === "string" ? value.reminderTime : null,
    closedAt: typeof value.closedAt === "string" ? value.closedAt : null,
  };
}

function isCheckIn(value: unknown): value is Item["checkIns"][number] {
  if (!value || typeof value !== "object") return false;
  const record = value as Item["checkIns"][number];
  return typeof record.localDate === "string" && typeof record.timeSlot === "string" && typeof record.deductedDose === "number" && typeof record.checkedAt === "string";
}

function isExport(value: unknown): value is ExportKey {
  if (!value || typeof value !== "object") return false;
  const key = value as ExportKey;
  return (
    typeof key.itemId === "string" &&
    (key.kind === "expiry" || key.kind === "dose" || key.kind === "stock") &&
    typeof key.date === "string" &&
    typeof key.time === "string"
  );
}

function load(): Snapshot {
  try {
    const items = JSON.parse(localStorage.getItem(ITEMS_KEY) ?? "[]") as unknown;
    const exports = JSON.parse(localStorage.getItem(EXPORTS_KEY) ?? "[]") as unknown;
    const rewriteIds = JSON.parse(localStorage.getItem(REWRITE_KEY) ?? "[]") as unknown;
    return {
      items: Array.isArray(items) ? items.flatMap((item) => {
        const normalized = normalizeItem(item);
        return normalized ? [normalized] : [];
      }) : [],
      exports: Array.isArray(exports) ? exports.filter(isExport) : [],
      rewriteIds: Array.isArray(rewriteIds) ? rewriteIds.filter((id) => typeof id === "string") : [],
    };
  } catch {
    return { items: [], exports: [], rewriteIds: [] };
  }
}

export function saveItem(item: Item, today: string, nowTime: string, needsRewrite: boolean) {
  const previous = snapshot.items.find((entry) => entry.id === item.id);
  const exports = previous
    ? reconcileExportedKeys(previous, item, snapshot.exports, today, nowTime)
    : snapshot.exports;
  const items = previous
    ? snapshot.items.map((entry) => (entry.id === item.id ? item : entry))
    : [item, ...snapshot.items];
  const rewriteIds = needsRewrite
    ? snapshot.rewriteIds.includes(item.id) ? snapshot.rewriteIds : [...snapshot.rewriteIds, item.id]
    : snapshot.rewriteIds.filter((id) => id !== item.id);
  emit({ items, exports, rewriteIds });
}

export function removeItem(id: string) {
  emit({
    items: snapshot.items.filter((item) => item.id !== id),
    exports: snapshot.exports.filter((key) => key.itemId !== id),
    rewriteIds: snapshot.rewriteIds.filter((entry) => entry !== id),
  });
}

export function recordWritten(written: readonly ExportKey[], today: string, nowTime: string) {
  const exports = mergeWrittenKeys(snapshot.exports, written);
  const rewriteIds = snapshot.rewriteIds.filter((id) => {
    const item = snapshot.items.find((entry) => entry.id === id);
    if (!item) return false;
    return pendingEvents(generateEvents(item, today, nowTime), exports).length > 0;
  });
  emit({ ...snapshot, exports, rewriteIds });
}

export function markRewrite(id: string) {
  if (snapshot.rewriteIds.includes(id)) return;
  emit({ ...snapshot, rewriteIds: [...snapshot.rewriteIds, id] });
}

export function performCheckIn(id: string, slot: string, today: string, nowIso: string): CheckInResult | { ok: false; reason: "missing" } {
  const current = snapshot.items.find((item) => item.id === id);
  if (!current) return { ok: false, reason: "missing" };
  const result = checkIn(current, today, slot, today, nowIso);
  if (result.ok) {
    emit({
      ...snapshot,
      items: snapshot.items.map((item) => (item.id === id ? result.item : item)),
    });
  }
  return result;
}

export function setReminderClosed(id: string, closed: boolean, nowIso: string) {
  const current = snapshot.items.find((item) => item.id === id);
  if (!current || current.kind !== "reminder") return;
  const next = { ...current, closedAt: closed ? nowIso : null, updatedAt: nowIso };
  emit({
    ...snapshot,
    items: snapshot.items.map((item) => (item.id === id ? next : item)),
  });
}

export function clearRecords() {
  emit({ items: [], exports: [], rewriteIds: [] });
}

export function performUndo(id: string, slot: string, today: string, nowIso: string): UndoResult | { ok: false; reason: "missing" } {
  const current = snapshot.items.find((item) => item.id === id);
  if (!current) return { ok: false, reason: "missing" };
  const result = undoCheckIn(current, today, slot, today, nowIso);
  if (result.ok) {
    emit({
      ...snapshot,
      items: snapshot.items.map((item) => (item.id === id ? result.item : item)),
    });
  }
  return result;
}
