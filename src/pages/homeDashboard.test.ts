import { describe, expect, it } from "vitest";
import { createEmptyItem, homeGroups } from "@/domain";
import { buildHomeDashboard } from "./homeDashboard";

const today = "2026-12-11";
const timestamp = today + "T00:00:00Z";
const item = (id: string, expiry: string) => ({
  ...createEmptyItem("food", id, timestamp),
  packExpiryDate: expiry,
});

describe("home expiry dashboard", () => {
  it("shows expired before today, then sorts the next seven days without repeats", () => {
    const result = buildHomeDashboard(homeGroups([
      item("later", "2026-12-19"),
      item("boundary", "2026-12-18"),
      item("today", today),
      item("t-minus-1", "2026-12-10"),
      item("tomorrow", "2026-12-12"),
      item("oldest", "2026-11-30"),
    ], today), null);
    expect(result.attention.map((card) => card.item.id)).toEqual(["oldest", "t-minus-1", "today"]);
    expect(result.next.map((card) => card.item.id)).toEqual(["tomorrow", "boundary"]);
    expect(result.reminders).toEqual([]);
  });

  it("keeps reminders out of the expiry lists and still points to reminder and stock work", () => {
    const plain = { ...createEmptyItem("reminder", "task", timestamp), reminderDate: today };
    const med = {
      ...createEmptyItem("medicine", "med", timestamp),
      doseAmount: 1,
      doseUnit: "片",
      stock: 1,
      timeSlots: ["08:00"],
      lowStockMode: "doseDays" as const,
      lowStockThreshold: 3,
    };
    const result = buildHomeDashboard(homeGroups([plain, med], today), "rewrite");
    expect(result.attention).toEqual([]);
    expect(result.next).toEqual([]);
    expect(result.reminders).toEqual(["待服药", "库存不足", "普通提醒", "日历待导出"]);
  });
});
