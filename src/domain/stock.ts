import { daysBetween } from "./date";
import { scheduledDoseDate } from "./doseSchedule";
import type { Item, StockSnapshot } from "./types";

export function roundQty(value: number): number {
  return Math.round(value * 10_000) / 10_000;
}

export function uniqueTimeSlots(slots: string[]): string[] {
  return [...new Set(slots)].sort();
}

export function stockSnapshot(item: Pick<
  Item,
  "kind" | "doseAmount" | "doseUnit" | "timeSlots" | "doseWeekdays" | "doseStartDate" | "doseEndDate" | "stock" | "lowStockMode" | "lowStockThreshold"
>, today: string): StockSnapshot {
  const doseAmount = item.doseAmount;
  const dosesPerDay = uniqueTimeSlots(item.timeSlots).length;
  const threshold = item.lowStockThreshold;
  const empty: StockSnapshot = {
    tracksStock: false,
    doseAmount,
    doseUnit: item.doseUnit,
    dosesPerDay,
    remainingTimes: null,
    remainingDoseDays: null,
    expectedEmptyDate: null,
    lowStock: false,
    lowStockBasis: null,
    lowStockThreshold: threshold,
  };

  if (item.kind !== "medicine" || item.stock == null || doseAmount == null || doseAmount <= 0) {
    return empty;
  }

  const stock = Math.max(0, item.stock);
  const remainingTimes = Math.floor(stock / doseAmount);
  let remainingDoseDays: number | null = null;
  let expectedEmptyDate: string | null = null;
  if (dosesPerDay > 0) {
    expectedEmptyDate = scheduledDoseDate(item, today, Math.floor(remainingTimes / dosesPerDay));
    remainingDoseDays = expectedEmptyDate ? daysBetween(today, expectedEmptyDate) : null;
  }

  const useDoseDays = dosesPerDay > 0 && item.lowStockMode === "doseDays";
  const lowStock = useDoseDays
    ? remainingDoseDays != null && remainingDoseDays <= threshold
    : remainingTimes <= threshold;

  return {
    tracksStock: true,
    doseAmount,
    doseUnit: item.doseUnit,
    dosesPerDay,
    remainingTimes,
    remainingDoseDays,
    expectedEmptyDate,
    lowStock,
    lowStockBasis: useDoseDays ? "doseDays" : "remainingTimes",
    lowStockThreshold: threshold,
  };
}
