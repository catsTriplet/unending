import { describe, expect, it } from "vitest";
import { createEmptyItem, generateEvents, validateItem } from "@/domain";

const today = "2026-12-11";
const base = { ...createEmptyItem("reminder", "reminder-1", today + "T12:00:00Z"), name: "取快递", reminderLeads: [0] as [0] };

describe("optional ordinary reminder date", () => {
  it("accepts a title without a date and produces no calendar events", () => {
    expect(validateItem(base)).toBeNull();
    expect(generateEvents(base, today, "12:00")).toEqual([]);
  });
  it("stores past dates without scheduling old events, and still uses valid future dates", () => {
    const past = { ...base, reminderDate: "2026-12-10" };
    expect(validateItem(past)).toBeNull();
    expect(generateEvents(past, today, "12:00")).toEqual([]);
    const future = { ...base, reminderDate: "2026-12-12" };
    expect(generateEvents(future, today, "12:00").map((e) => e.date)).toEqual(["2026-12-12"]);
  });
  it("still requires a title", () => {
    expect(validateItem({ ...base, name: "" })).toBe("请填写标题");
  });
});
