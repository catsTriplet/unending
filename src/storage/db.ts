import {
  checkIn,
  generateEvents,
  mergeWrittenKeys,
  pendingEvents,
  reconcileExportedKeys,
  undoCheckIn,
} from "@/domain";
import type { CheckInResult, ExportKey, Item, UndoResult } from "@/domain";
import { PHOTOS, RECORDS, SNAPSHOT, transaction } from "./indexed";
import { normalizeExportKey, normalizeIdList, normalizeItem } from "./model";

const ITEMS_KEY = "weiyang:items";
const EXPORTS_KEY = "weiyang:exports";
const REWRITE_KEY = "weiyang:rewrite";

export interface Snapshot {
  items: Item[];
  exports: ExportKey[];
  rewriteIds: string[];
}

const listeners = new Set<() => void>();
const empty = (): Snapshot => ({ items: [], exports: [], rewriteIds: [] });
let snapshot: Snapshot = empty();

type PhotoChange = { id: string; blob: Blob } | "clear";
type Update<T> = { next?: Snapshot; value: T; discard?: readonly string[] };
let writes: Promise<unknown> = Promise.resolve();

function commit<T>(update: (current: Snapshot) => Update<T>, photos?: PhotoChange): Promise<T> {
  const pending = writes.then(() => transaction<{ snapshot: Snapshot; value: T }>(
    [RECORDS, PHOTOS], "readwrite", (tx, result, abort) => {
      const records = tx.objectStore(RECORDS);
      const read = records.get(SNAPSHOT);
      read.onsuccess = () => {
        try {
          const existing = read.result as Snapshot | undefined;
          const current = existing ?? loadLegacy();
          const { next, value, discard } = update(current);
          if (next || !existing) records.put(next ?? current, SNAPSHOT);
          if (photos === "clear") tx.objectStore(PHOTOS).clear();
          else if (photos) tx.objectStore(PHOTOS).add(photos.blob, photos.id);
          if (discard?.length && next) {
            const retained = new Set(next.items.flatMap((item) => item.attachments.map(({ id }) => id)));
            for (const id of discard) if (!retained.has(id)) tx.objectStore(PHOTOS).delete(id);
          }
          result({ snapshot: next ?? current, value });
        } catch (error) {
          abort(error);
        }
      };
    },
  )).then((committed) => {
    snapshot = committed.snapshot;
    listeners.forEach((listener) => listener());
    return committed.value;
  });
  writes = pending.catch(() => undefined);
  return pending;
}

export function initializeStorage() {
  return commit(() => ({ value: undefined }));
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

function loadLegacy(): Snapshot {
  // Keep legacy keys and existing photo blobs intact. The IndexedDB snapshot
  // becomes authoritative only when its first transaction completes.
  return snapshotFromRaw(
    JSON.parse(localStorage.getItem(ITEMS_KEY) ?? "[]") as unknown,
    JSON.parse(localStorage.getItem(EXPORTS_KEY) ?? "[]") as unknown,
    JSON.parse(localStorage.getItem(REWRITE_KEY) ?? "[]") as unknown,
  );
}

export function saveItem(
  item: Item, today: string, nowTime: string, needsRewrite: boolean,
  photo?: { id: string; blob: Blob },
) {
  return commit((current) => {
    const stored = normalizeItem(item) ?? item;
    if (photo && !stored.attachments.some((attachment) => attachment.id === photo.id)) {
      throw new Error("照片没有关联到记录");
    }
    const previous = current.items.find((entry) => entry.id === stored.id);
    const exports = previous
      ? reconcileExportedKeys(previous, stored, current.exports, today, nowTime)
      : current.exports;
    const items = previous
      ? current.items.map((entry) => (entry.id === stored.id ? stored : entry))
      : [stored, ...current.items];
    const rewriteIds = needsRewrite
      ? current.rewriteIds.includes(stored.id) ? current.rewriteIds : [...current.rewriteIds, stored.id]
      : current.rewriteIds.filter((id) => id !== stored.id);
    return { next: { items, exports, rewriteIds }, value: undefined, discard: previous?.attachments.map(({ id }) => id) };
  }, photo);
}

export function removeItem(id: string) {
  return commit((current) => ({
    next: {
      items: current.items.filter((item) => item.id !== id),
      exports: current.exports.filter((key) => key.itemId !== id),
      rewriteIds: current.rewriteIds.filter((entry) => entry !== id),
    },
    value: undefined,
    discard: current.items.find((item) => item.id === id)?.attachments.map((a) => a.id),
  }));
}

export function recordWritten(written: readonly ExportKey[], today: string, nowTime: string) {
  return commit((current) => {
    const exports = mergeWrittenKeys(current.exports, written);
    const rewriteIds = current.rewriteIds.filter((id) => {
      const item = current.items.find((entry) => entry.id === id);
      if (!item) return false;
      return pendingEvents(generateEvents(item, today, nowTime), exports).length > 0;
    });
    return { next: { ...current, exports, rewriteIds }, value: undefined };
  });
}

export function markRewrite(id: string) {
  return commit((current) => ({
    next: current.rewriteIds.includes(id) ? undefined : { ...current, rewriteIds: [...current.rewriteIds, id] },
    value: undefined,
  }));
}

export function performCheckIn(id: string, slot: string, today: string, nowIso: string, confirmLowStock = false) {
  return commit<CheckInResult | { ok: false; reason: "missing" }>((current) => {
    const item = current.items.find((entry) => entry.id === id);
    if (!item) return { value: { ok: false, reason: "missing" } };
    const value = checkIn(item, today, slot, today, nowIso, confirmLowStock);
    return {
      next: value.ok ? { ...current, items: current.items.map((entry) => (entry.id === id ? value.item : entry)) } : undefined,
      value,
    };
  });
}

export function setReminderClosed(id: string, closed: boolean, nowIso: string) {
  return commit((current) => {
    const item = current.items.find((entry) => entry.id === id);
    if (!item || item.kind !== "reminder") return { value: undefined };
    const next = { ...item, closedAt: closed ? nowIso : null, updatedAt: nowIso };
    return {
      next: { ...current, items: current.items.map((entry) => (entry.id === id ? next : entry)) },
      value: undefined,
    };
  });
}

export function setItemArchived(id: string, archived: boolean, nowIso: string) {
  return commit((current) => {
    const item = current.items.find((entry) => entry.id === id);
    if (!item || item.kind === "reminder") return { value: undefined };
    const next = { ...item, closedAt: archived ? nowIso : null, updatedAt: nowIso };
    return {
      next: { ...current, items: current.items.map((entry) => (entry.id === id ? next : entry)) },
      value: undefined,
    };
  });
}

export async function clearRecords() {
  // Once migrated, these keys are not read again; clear them as part of the user's reset.
  for (const key of [ITEMS_KEY, EXPORTS_KEY, REWRITE_KEY]) localStorage.removeItem(key);
  await commit(() => ({ next: empty(), value: undefined }), "clear");
}

export function restoreSnapshot(next: Snapshot) {
  return commit(() => ({ next: snapshotFromRaw(next.items, next.exports, next.rewriteIds), value: undefined }));
}

export function performUndo(id: string, slot: string, today: string, nowIso: string) {
  return commit<UndoResult | { ok: false; reason: "missing" }>((current) => {
    const item = current.items.find((entry) => entry.id === id);
    if (!item) return { value: { ok: false, reason: "missing" } };
    const value = undoCheckIn(item, today, slot, today, nowIso);
    return {
      next: value.ok ? { ...current, items: current.items.map((entry) => (entry.id === id ? value.item : entry)) } : undefined,
      value,
    };
  });
}
