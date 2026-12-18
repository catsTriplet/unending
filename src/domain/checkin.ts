import type { CheckInRecord, Item } from "./types";
import { computeExpiry } from "./expiry";
import { roundQty } from "./stock";

export type CheckInFailure = "not-today" | "duplicate" | "unknown-slot" | "missing-dose" | "not-medicine" | "expired" | "insufficient-stock" | "archived";

export type CheckInResult =
  | { ok: true; item: Item; notice: "recorded" | "stock-empty" }
  | { ok: false; reason: CheckInFailure };

export type UndoResult =
  | { ok: true; item: Item; restored: number }
  | { ok: false; reason: "not-today" | "missing" | "not-medicine" };

export function findCheckIn(item: Pick<Item, "checkIns">, localDate: string, timeSlot: string): CheckInRecord | undefined {
  return item.checkIns.find((record) => record.localDate === localDate && record.timeSlot === timeSlot);
}

/**
 * v1 only accepts today's slots. A past slot on today can still be checked in
 * until the end of today; yesterday cannot be made up.
 */
export function checkIn(
  item: Item,
  localDate: string,
  timeSlot: string,
  today: string,
  checkedAt: string,
  confirmLowStock = false,
): CheckInResult {
  if (item.kind !== "medicine") return { ok: false, reason: "not-medicine" };
  if (localDate !== today) return { ok: false, reason: "not-today" };
  if (item.closedAt) return { ok: false, reason: "archived" };
  const expiry = computeExpiry(item).effective;
  if (expiry && expiry < today) return { ok: false, reason: "expired" };
  if (!item.timeSlots.includes(timeSlot)) return { ok: false, reason: "unknown-slot" };
  if (item.doseAmount == null || item.doseAmount <= 0 || !item.doseUnit) {
    return { ok: false, reason: "missing-dose" };
  }
  if (findCheckIn(item, localDate, timeSlot)) return { ok: false, reason: "duplicate" };

  let stock = item.stock;
  let deducted = 0;
  let notice: "recorded" | "stock-empty" = "recorded";
  if (stock != null) {
    const available = Math.max(0, stock);
    if (available < item.doseAmount) {
      if (!confirmLowStock) return { ok: false, reason: "insufficient-stock" };
      deducted = roundQty(available);
      stock = 0;
      notice = "stock-empty";
    } else {
      deducted = item.doseAmount;
      stock = roundQty(available - item.doseAmount);
      if (stock === 0) notice = "stock-empty";
    }
  }

  return {
    ok: true,
    notice,
    item: {
      ...item,
      stock,
      updatedAt: checkedAt,
      checkIns: [
        ...item.checkIns,
        { localDate, timeSlot, deductedDose: deducted, checkedAt },
      ],
    },
  };
}

export function undoCheckIn(item: Item, localDate: string, timeSlot: string, today: string, nowIso: string): UndoResult {
  if (item.kind !== "medicine") return { ok: false, reason: "not-medicine" };
  if (localDate !== today) return { ok: false, reason: "not-today" };
  const record = findCheckIn(item, localDate, timeSlot);
  if (!record) return { ok: false, reason: "missing" };
  const stock = item.stock == null ? null : roundQty(item.stock + record.deductedDose);
  return {
    ok: true,
    restored: record.deductedDose,
    item: {
      ...item,
      stock,
      updatedAt: nowIso,
      checkIns: item.checkIns.filter((entry) => entry !== record),
    },
  };
}
