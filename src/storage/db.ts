import {
  checkIn,
  generateEvents,
  mergeWrittenKeys,
  pendingEvents,
  reconcileExportedKeys,
  undoCheckIn,
} from "@/domain";
import type { CheckInResult, ExportKey, Item, UndoResult } from "@/domain";
import { normalizeExportKey, normalizeIdList, normalizeItem } from "./model";
import { saveSettings, type AppSettings } from "./settings";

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

function emit(next: Snapshot, preferences?: AppSettings) {
  const changes = [
    [ITEMS_KEY, JSON.stringify(next.items)],
    [EXPORTS_KEY, JSON.stringify(next.exports)],
    [REWRITE_KEY, JSON.stringify(next.rewriteIds)],
  ];
  const undo: [string, string | null][] = [];
  try {
    for (const [key, value] of changes) {
      const previous = localStorage.getItem(key);
      if (previous === value) continue;
      localStorage.setItem(key, value);
      undo.push([key, previous]);
    }
    if (preferences) saveSettings(preferences);
  } catch (error) {
    for (const [key, previous] of undo.reverse()) {
      if (previous === null) localStorage.removeItem(key);
      else localStorage.setItem(key, previous);
    }
    throw error;
  }
  snapshot = next;
  listeners.forEach((listener) => listener());
}

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getSnapshot(): Snapshot {
  return snapshot;
}

function snapshotFromRaw(items: unknown, exports: unknown, rewriteIds: unknown): Snapshot {
  return {
    items: Array.isArray(items)
      ? items.flatMap((item) => {
          const normalized = normalizeItem(item);
          return normalized ? [normalized] : [];
        })
      : [],
    exports: Array.isArray(exports)
      ? exports.flatMap((key) => {
          const normalized = normalizeExportKey(key);
          return normalized ? [normalized] : [];
        })
      : [],
    rewriteIds: normalizeIdList(rewriteIds),
  };
}

function load(): Snapshot {
  try {
    return snapshotFromRaw(
      JSON.parse(localStorage.getItem(ITEMS_KEY) ?? "[]") as unknown,
      JSON.parse(localStorage.getItem(EXPORTS_KEY) ?? "[]") as unknown,
      JSON.parse(localStorage.getItem(REWRITE_KEY) ?? "[]") as unknown,
    );
  } catch {
    return { items: [], exports: [], rewriteIds: [] };
  }
}

export function saveItem(item: Item, today: string, nowTime: string, needsRewrite: boolean) {
  const stored = normalizeItem(item) ?? item;
  const previous = snapshot.items.find((entry) => entry.id === stored.id);
  const exports = previous
    ? reconcileExportedKeys(previous, stored, snapshot.exports, today, nowTime)
    : snapshot.exports;
  const items = previous
    ? snapshot.items.map((entry) => (entry.id === stored.id ? stored : entry))
    : [stored, ...snapshot.items];
  const rewriteIds = needsRewrite
    ? snapshot.rewriteIds.includes(stored.id) ? snapshot.rewriteIds : [...snapshot.rewriteIds, stored.id]
    : snapshot.rewriteIds.filter((id) => id !== stored.id);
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
  if (!current || (current.kind !== "reminder" && current.kind !== "food")) return;
  const next = { ...current, closedAt: closed ? nowIso : null, updatedAt: nowIso };
  emit({
    ...snapshot,
    items: snapshot.items.map((item) => (item.id === id ? next : item)),
  });
}

export function clearRecords() {
  emit({ items: [], exports: [], rewriteIds: [] });
}

export function restoreSnapshot(next: Snapshot, preferences?: AppSettings) {
  emit(snapshotFromRaw(next.items, next.exports, next.rewriteIds), preferences);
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
