import { describe, expect, it } from "vitest";
import { checkIn, createEmptyItem, generateEvents, homeGroups, undoCheckIn, type Item } from "@/domain";
import { agenda } from "@/pages/homeDashboard";
import { alarmPlans } from "./plans";

const today = "2026-12-18";
const tomorrow = "2026-12-19";
const stamp = today + "T08:00:00Z";
const med: Item = {
  ...createEmptyItem("medicine", "med", stamp), name: "示例药品", typedExpiryDate: tomorrow,
  doseUnit: "片", doseAmount: 1, timeSlots: ["08:00", "20:00"], stock: 10,
};
const reminder: Item = {
  ...createEmptyItem("reminder", "rem", stamp), name: "取件", reminderDate: today, reminderTime: "15:00",
};
const expired = { ...med, typedExpiryDate: "2026-12-17" };

describe("Preview 3 reminders", () => {
  it("schedules the enabled leads at 09:00 and the ordinary reminder at its chosen time", () => {
    const future = { ...reminder, reminderDate: "2026-12-21" };
    expect(alarmPlans([future], today, "08:59").map(p => [p.date, p.time]))
      .toEqual([[today, "09:00"], ["2026-12-21", "15:00"]]);
    expect(alarmPlans([future], today, "09:00")).toHaveLength(1);
    expect(alarmPlans([reminder], today, "15:00")).toEqual([]);
    expect(alarmPlans([{ ...reminder, reminderDate: null }], today, "08:00")).toEqual([]);
    expect(alarmPlans([{ ...reminder, closedAt: stamp }, { ...med, closedAt: stamp }], today, "07:00")).toEqual([]);
  });

  it("schedules all four physical categories and respects the earlier opening deadline", () => {
    const items = [
      { ...createEmptyItem("food", "a", stamp), packExpiryDate: tomorrow, openedDate: today, openedPlusDays: 0 },
      { ...createEmptyItem("cosmetic", "b", stamp), unopenedExpiryDate: tomorrow },
      { ...createEmptyItem("appliance", "c", stamp), warrantyEndDate: tomorrow }, med,
    ];
    expect(alarmPlans(items, today, "08:30").filter(p => p.kind === "expiry").map(p => p.date))
      .toEqual([today, tomorrow, tomorrow, tomorrow]);
  });

  it("does not generate past stock reminders or alerts after expiry", () => {
    const low = { ...med, stock: 0 };
    expect(alarmPlans([low], today, "08:59").some(p => p.kind === "stock")).toBe(true);
    expect(alarmPlans([low], today, "09:00").some(p => p.kind === "stock")).toBe(false);
    expect(alarmPlans([expired], today, "07:00")).toEqual([]);
    expect(checkIn(expired, today, "08:00", today, stamp, true)).toEqual({ ok: false, reason: "expired" });
    expect(generateEvents(med, today, "08:00").filter(e => e.kind === "dose").map(e => e.date))
      .toEqual([today, tomorrow, tomorrow]);
    expect(alarmPlans([med], today, "10:00").filter(p => p.kind === "dose").map(p => p.through))
      .toEqual([tomorrow, tomorrow]);
  });

  it("skips today's checked slot and restores it after undo without changing future doses", () => {
    const result = checkIn(med, today, "20:00", today, stamp);
    if (!result.ok) throw new Error("check-in failed");
    const planned = (item: Item) => alarmPlans([item], today, "14:00").find(p => p.time === "20:00");
    expect(planned(result.item)?.taken).toBe(today);
    const undone = undoCheckIn(result.item, today, "20:00", today, stamp);
    if (!undone.ok) throw new Error("undo failed");
    expect(planned(undone.item)?.taken).toBeUndefined();
    expect(undone.item.stock).toBe(10);
  });

  it("requires an explicit choice at zero stock and never fabricates inventory on undo", () => {
    const empty = { ...med, stock: 0 };
    expect(checkIn(empty, today, "08:00", today, stamp)).toEqual({ ok: false, reason: "insufficient-stock" });
    const result = checkIn(empty, today, "08:00", today, stamp, true);
    if (!result.ok) throw new Error("confirmation failed");
    expect(undoCheckIn(result.item, today, "08:00", today, stamp)).toMatchObject({ restored: 0, item: { stock: 0 } });
  });

  it("lists overdue tasks first, skips undated tasks and keeps completed entries separate", () => {
    const items = [med, reminder, { ...reminder, id: "early", reminderDate: "2026-12-16" },
      { ...reminder, id: "done", closedAt: stamp }, { ...reminder, id: "later", reminderDate: tomorrow },
      { ...reminder, id: "none", reminderDate: null }, { ...expired, id: "expired" }];
    expect(agenda(items, homeGroups(items, today), today).map(t => t.item.id))
      .toEqual(["early", "med", "rem", "med", "done"]);
  });
});
