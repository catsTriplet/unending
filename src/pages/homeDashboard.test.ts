import { describe, expect, it } from "vitest";
import { createEmptyItem, homeGroups } from "@/domain";
import { dateStrip, expiryCalendar, reminderHints } from "./homeDashboard";

const today = "2026-12-11";
const now = today + "T00:00:00Z";
const food = (id: string, date: string) => ({ ...createEmptyItem("food", id, now), packExpiryDate: date });

describe("home calendar", () => {
  it("indexes saved items by actual expiry, including later months, but keeps reminders and closed items out", () => {
    const calendar = expiryCalendar([
      food("future", "2027-01-08"), food("today", today), food("late", "2026-12-09"), food("two", today),
      { ...food("closed", today), closedAt: now },
      { ...createEmptyItem("reminder", "reminder", now), reminderDate: today },
    ]);
    expect(calendar.dates).toEqual(["2026-12-09", today, "2027-01-08"]);
    expect(calendar.byDate.get(today)?.map((entry) => entry.item.id)).toEqual(["today", "two"]);
    expect(calendar.byDate.get("2027-01-08")?.[0].item.id).toBe("future");
  });

  it("uses a stable seven-day strip across month and year transitions", () => {
    expect(dateStrip("2026-12-30", "2027-01-02")).toEqual([
      "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03", "2027-01-04", "2027-01-05",
    ]);
    expect(dateStrip("2026-12-30", "2027-01-06")[0]).toBe("2027-01-06");
    expect(dateStrip("2026-12-30", "2026-12-29")[0]).toBe("2026-12-23");
  });

  it("preserves a route to reminder and stock work", () => {
    const plain = { ...createEmptyItem("reminder", "task", now), reminderDate: today };
    const med = {
      ...createEmptyItem("medicine", "med", now),
      doseAmount: 1, doseUnit: "片", stock: 1, timeSlots: ["08:00"],
      lowStockMode: "doseDays" as const, lowStockThreshold: 3,
    };
    expect(reminderHints(homeGroups([plain, med], today), "rewrite")).toEqual(["待服药", "库存不足", "普通提醒", "日历待导出"]);
  });
});
