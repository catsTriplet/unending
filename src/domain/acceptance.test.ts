import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { checkIn, undoCheckIn } from "./checkin";
import { addCalendarDays, addCalendarMonths } from "./date";
import { computeExpiry } from "./expiry";
import {
  eventKey,
  exportNeedsSlowWarning,
  generateEvents,
  mergeWrittenKeys,
  pendingEvents,
  reconcileExportedKeys,
  toExportKey,
} from "./events";
import { calendarPrompt, homeGroups } from "./home";
import { createEmptyItem } from "./item";
import { stockSnapshot } from "./stock";
import { validateItem } from "./validate";
import type { Item, ItemKind } from "./types";

const TODAY = "2026-06-01";

function item(kind: ItemKind, patch: Partial<Item> = {}): Item {
  return {
    ...createEmptyItem(kind, patch.id ?? "item-1", "2026-06-01T00:00:00.000Z"),
    name: patch.name ?? "测试",
    ...patch,
  };
}

describe("calendar day and month addition", () => {
  it("opened Jan 1 plus 7 natural days expires Jan 8", () => {
    expect(addCalendarDays("2026-01-01", 7)).toBe("2026-01-08");
    const food = item("food", { openedDate: "2026-01-01", openedPlusDays: 7 });
    expect(computeExpiry(food).effective).toBe("2026-01-08");
  });

  it("uses the last day when the target month has no same day", () => {
    expect(addCalendarMonths("2025-01-31", 1)).toBe("2025-02-28");
    expect(addCalendarMonths("2024-01-31", 1)).toBe("2024-02-29");
    expect(addCalendarMonths("2023-08-31", 6)).toBe("2024-02-29");
    expect(addCalendarMonths("2024-08-31", 6)).toBe("2025-02-28");
  });

  it("applies the month rule to cosmetics periods and appliance warranties", () => {
    const cosmetic = item("cosmetic", { openedDate: "2025-01-31", periodMonths: 6 });
    expect(computeExpiry(cosmetic).effective).toBe("2025-07-31");
    expect(computeExpiry({ ...cosmetic, periodMonths: 12 }).effective).toBe("2026-01-31");
    expect(computeExpiry({ ...cosmetic, openedDate: "2025-01-31", periodMonths: 1 }).effective).toBe("2025-02-28");

    const appliance = item("appliance", { purchaseDate: "2024-01-31", warrantyMonths: 12 });
    expect(computeExpiry(appliance).effective).toBe("2025-01-31");
    expect(computeExpiry({ ...appliance, warrantyMonths: 24 }).effective).toBe("2026-01-31");
    expect(computeExpiry({ ...appliance, warrantyMonths: 36 }).effective).toBe("2027-01-31");
    expect(computeExpiry({ ...appliance, purchaseDate: "2025-01-31", warrantyMonths: 1 }).effective).toBe("2025-02-28");
    expect(computeExpiry({ ...appliance, purchaseDate: "2024-01-31", warrantyMonths: 1 }).effective).toBe("2024-02-29");
  });

  it("uses the earlier date when an open period and a printed date are both set", () => {
    const food = item("food", {
      openedDate: "2026-01-01",
      openedPlusDays: 7,
      packExpiryDate: "2026-01-05",
    });
    expect(computeExpiry(food).periodExpiry).toBe("2026-01-08");
    expect(computeExpiry(food).effective).toBe("2026-01-05");
    expect(computeExpiry({ ...food, packExpiryDate: "2026-02-01" }).effective).toBe("2026-01-08");

    const cosmetic = item("cosmetic", {
      openedDate: "2026-01-15",
      periodMonths: 6,
      unopenedExpiryDate: "2026-03-01",
    });
    expect(computeExpiry(cosmetic).effective).toBe("2026-03-01");

    const medicine = item("medicine", {
      openedDate: "2026-01-01",
      openedPlusDays: 10,
      typedExpiryDate: "2026-03-01",
    });
    expect(computeExpiry(medicine).effective).toBe("2026-01-11");

    const appliance = item("appliance", {
      purchaseDate: "2026-01-31",
      warrantyMonths: 12,
      warrantyEndDate: "2026-06-01",
    });
    expect(computeExpiry(appliance).effective).toBe("2026-06-01");
  });

  it("lets the user override the computed expiry", () => {
    const food = item("food", {
      openedDate: "2026-01-01",
      openedPlusDays: 7,
      expiryOverride: "2026-01-10",
    });
    const breakdown = computeExpiry(food);
    expect(breakdown.computed).toBe("2026-01-08");
    expect(breakdown.effective).toBe("2026-01-10");
  });

  it("does not change expiry when photos are attached", () => {
    const food = item("food", { openedDate: "2026-01-01", openedPlusDays: 7, photoId: null, attachments: [] });
    const withPhoto = {
      ...food,
      photoId: "photo-1",
      attachments: [{ id: "photo-1", createdAt: food.createdAt, name: "包装.jpg" }],
    };
    expect(computeExpiry(withPhoto).effective).toBe(computeExpiry(food).effective);
    const reminder = item("reminder", {
      reminderDate: "2026-06-10",
      photoId: "photo-1",
      attachments: withPhoto.attachments,
    });
    expect(computeExpiry(reminder).effective).toBe("2026-06-10");
  });
});

describe("expiry reminder events", () => {
  it("defaults to 3 days before and the expiry day", () => {
    const food = item("food", { name: "牛奶", openedDate: "2026-01-01", openedPlusDays: 30 });
    const events = generateEvents(food, "2026-01-01", "08:00").filter((event) => event.kind === "expiry");
    expect(events.map((event) => event.date)).toEqual(["2026-01-28", "2026-01-31"]);
    expect(events.every((event) => event.time === "09:00" && event.durationMinutes === 30)).toBe(true);
    expect(events.every((event) => event.alarm && event.alarmOffsetMinutes === 0)).toBe(true);
    expect(events[0]?.title).toBe("未央：牛奶 到期");
  });

  it("keeps only the expiry day when 3 days before is unchecked", () => {
    const food = item("food", {
      openedDate: "2026-01-01",
      openedPlusDays: 30,
      reminderLeads: [0],
    });
    const events = generateEvents(food, "2026-01-01", "08:00").filter((event) => event.kind === "expiry");
    expect(events.map((event) => event.date)).toEqual(["2026-01-31"]);
  });

  it("does not generate a 7-days-before event when that date is already past", () => {
    const food = item("food", {
      packExpiryDate: "2026-06-03",
      reminderLeads: [7, 3, 0],
    });
    const events = generateEvents(food, TODAY, "10:00").filter((event) => event.kind === "expiry");
    expect(events.map((event) => event.date)).toEqual(["2026-06-03"]);
    expect(events.some((event) => event.date === "2026-05-27")).toBe(false);
  });
});

describe("medicine stock, check-in, and low stock", () => {
  const medicine = () =>
    item("medicine", {
      name: "维生素C",
      doseAmount: 1,
      doseUnit: "片",
      timeSlots: ["08:00", "20:00"],
      stock: 10,
      lowStockMode: "doseDays",
      lowStockThreshold: 3,
    });

  it("computes remaining times and expected-empty, then moves it after one check-in", () => {
    const before = stockSnapshot(medicine(), TODAY);
    expect(before.remainingTimes).toBe(10);
    expect(before.expectedEmptyDate).toBe(addCalendarDays(TODAY, 5));

    const taken = checkIn(medicine(), TODAY, "08:00", TODAY, "2026-06-01T08:01:00.000Z");
    expect(taken.ok).toBe(true);
    if (!taken.ok) return;
    expect(taken.item.stock).toBe(9);
    const after = stockSnapshot(taken.item, TODAY);
    expect(after.remainingTimes).toBe(9);
    expect(after.expectedEmptyDate).toBe(addCalendarDays(TODAY, 4));
  });

  it("rejects a second check-in, restores stock on same-day undo, and refuses yesterday", () => {
    const first = checkIn(medicine(), TODAY, "08:00", TODAY, "2026-06-01T15:00:00.000Z");
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    const second = checkIn(first.item, TODAY, "08:00", TODAY, "2026-06-01T15:05:00.000Z");
    expect(second).toEqual({ ok: false, reason: "duplicate" });
    expect(first.item.stock).toBe(9);

    const undone = undoCheckIn(first.item, TODAY, "08:00", TODAY, "2026-06-01T15:06:00.000Z");
    expect(undone.ok).toBe(true);
    if (!undone.ok) return;
    expect(undone.item.stock).toBe(10);
    expect(undone.restored).toBe(1);

    const yesterday = checkIn(medicine(), "2026-05-31", "08:00", TODAY, "2026-06-01T15:00:00.000Z");
    expect(yesterday).toEqual({ ok: false, reason: "not-today" });
    const undoYesterday = undoCheckIn(first.item, "2026-05-31", "08:00", TODAY, "2026-06-01T15:00:00.000Z");
    expect(undoYesterday).toEqual({ ok: false, reason: "not-today" });
  });

  it("allows check-in when stock is below one dose and clamps stock to zero", () => {
    const scarce = medicine();
    scarce.stock = 0.4;
    const taken = checkIn(scarce, TODAY, "20:00", TODAY, "2026-06-01T20:00:00.000Z");
    expect(taken.ok).toBe(true);
    if (!taken.ok) return;
    expect(taken.notice).toBe("stock-empty");
    expect(taken.item.stock).toBe(0);
    expect(taken.item.checkIns[0]?.deductedDose).toBe(0.4);
  });

  it("lists remaining dose-days at or under 3, and uses the times threshold after switching mode", () => {
    const low = medicine();
    low.stock = 6;
    expect(stockSnapshot(low, TODAY).remainingDoseDays).toBe(3);
    expect(stockSnapshot(low, TODAY).lowStock).toBe(true);
    expect(homeGroups([low], TODAY).lowStock.map((card) => card.item.id)).toEqual([low.id]);

    const enough = medicine();
    enough.stock = 8;
    expect(stockSnapshot(enough, TODAY).remainingDoseDays).toBe(4);
    expect(stockSnapshot(enough, TODAY).lowStock).toBe(false);
    expect(homeGroups([enough], TODAY).lowStock).toHaveLength(0);

    const byTimes = { ...enough, lowStockMode: "remainingTimes" as const, lowStockThreshold: 8 };
    expect(stockSnapshot(byTimes, TODAY).lowStockBasis).toBe("remainingTimes");
    expect(stockSnapshot(byTimes, TODAY).lowStock).toBe(true);
    expect(homeGroups([byTimes], TODAY).lowStock).toHaveLength(1);

    const higher = { ...byTimes, lowStockThreshold: 7 };
    expect(stockSnapshot(higher, TODAY).remainingTimes).toBe(8);
    expect(stockSnapshot(higher, TODAY).lowStock).toBe(false);
  });

  it("does not invent an expected-empty date when there are no time slots", () => {
    const loose = medicine();
    loose.timeSlots = [];
    loose.stock = 2;
    loose.lowStockMode = "doseDays";
    loose.lowStockThreshold = 3;
    const snap = stockSnapshot(loose, TODAY);
    expect(snap.expectedEmptyDate).toBeNull();
    expect(snap.lowStockBasis).toBe("remainingTimes");
    expect(snap.lowStock).toBe(true);
  });
});

describe("dose calendar window", () => {
  const medicine = () =>
    item("medicine", {
      name: "维生素C",
      doseAmount: 1,
      doseUnit: "片",
      timeSlots: ["08:00", "12:00", "20:00"],
      stock: 40,
    });

  it("covers today through today+13 and omits today's slots that have already passed", () => {
    const events = generateEvents(medicine(), TODAY, "15:00").filter((event) => event.kind === "dose");
    const dates = [...new Set(events.map((event) => event.date))];
    expect(dates[0]).toBe(TODAY);
    expect(dates.at(-1)).toBe("2026-06-14");
    expect(dates).not.toContain("2026-06-15");
    expect(dates).toHaveLength(14);
    const todaySlots = events.filter((event) => event.date === TODAY).map((event) => event.time);
    expect(todaySlots).toEqual(["20:00"]);
    expect(events.filter((event) => event.date === "2026-06-02").map((event) => event.time)).toEqual([
      "08:00",
      "12:00",
      "20:00",
    ]);
    expect(events.every((event) => event.durationMinutes === 15 && event.alarmOffsetMinutes === 0)).toBe(true);
    expect(events[0]?.title).toBe("未央：维生素C 服药 1片");
  });

  it("does not duplicate slots that were already recorded as written", () => {
    const first = generateEvents(medicine(), TODAY, "07:00");
    const exported = first.map(toExportKey);
    expect(pendingEvents(first, exported)).toHaveLength(0);

    const later = generateEvents(medicine(), "2026-06-12", "07:00");
    const pending = pendingEvents(later, exported).filter((event) => event.kind === "dose");
    expect(pending.some((event) => event.date <= "2026-06-14")).toBe(false);
    expect(pending[0]?.date).toBe("2026-06-15");
    expect(pending.at(-1)?.date).toBe("2026-06-25");
    expect(calendarPrompt([medicine()], exported, "2026-06-12", "07:00")).toBe("renew");
    expect(calendarPrompt([medicine()], exported, "2026-06-11", "07:00")).not.toBe("renew");
  });

  it("keeps a partial write and retries only the remainder", () => {
    const events = generateEvents(medicine(), TODAY, "07:00");
    const written = events.slice(0, 10).map(toExportKey);
    const failed = events.slice(10);
    const stored = mergeWrittenKeys([], written);
    const retry = pendingEvents(events, stored);
    expect(retry.map(eventKey)).toEqual(failed.map(eventKey));
    expect(mergeWrittenKeys(stored, retry.map(toExportKey))).toHaveLength(events.length);
  });

  it("still returns every event when the count is over 60, and flags the slow warning", () => {
    const busy = medicine();
    busy.timeSlots = ["08:00", "10:00", "12:00", "14:00", "16:00", "18:00"];
    const events = generateEvents(busy, TODAY, "07:00").filter((event) => event.kind === "dose");
    expect(events.length).toBe(84);
    expect(exportNeedsSlowWarning(60)).toBe(false);
    expect(exportNeedsSlowWarning(61)).toBe(true);
    expect(exportNeedsSlowWarning(events.length)).toBe(true);
  });

  it("skips expiry events when a medicine has no expiry, but still builds dose events", () => {
    const med = medicine();
    const events = generateEvents(med, TODAY, "07:00");
    expect(events.some((event) => event.kind === "expiry")).toBe(false);
    expect(events.some((event) => event.kind === "dose")).toBe(true);
  });

  it("does not drop dose events after check-in, and moves only the computed stock event", () => {
    const before = generateEvents(medicine(), TODAY, "07:00");
    const taken = checkIn(medicine(), TODAY, "08:00", TODAY, "2026-06-01T08:00:00.000Z");
    if (!taken.ok) throw new Error("check-in failed");
    const after = generateEvents(taken.item, TODAY, "07:00");
    expect(after.filter((event) => event.kind === "dose").map(eventKey)).toEqual(
      before.filter((event) => event.kind === "dose").map(eventKey),
    );
    expect(before.find((event) => event.kind === "stock")?.date).toBe(addCalendarDays(TODAY, 13));
    expect(after.find((event) => event.kind === "stock")?.date).toBe(addCalendarDays(TODAY, 13));
  });

  it("moves the stock event date after a check-in changes the expected-empty day", () => {
    const med = medicine();
    med.stock = 10;
    med.timeSlots = ["08:00", "20:00"];
    const before = generateEvents(med, TODAY, "07:00");
    const taken = checkIn(med, TODAY, "08:00", TODAY, "2026-06-01T08:00:00.000Z");
    if (!taken.ok) throw new Error("check-in failed");
    const after = generateEvents(taken.item, TODAY, "07:00");
    expect(before.find((event) => event.kind === "stock")?.date).toBe(addCalendarDays(TODAY, 5));
    expect(after.find((event) => event.kind === "stock")?.date).toBe(addCalendarDays(TODAY, 4));
    expect(after.find((event) => event.kind === "stock")?.title).toBe("未央：维生素C 库存预计用完");
  });
});

describe("home groups and calendar prompt", () => {
  it("hides empty groups and classifies overdue, today, and the next 7 days", () => {
    expect(homeGroups([], TODAY)).toEqual({ overdue: [], todayDoses: [], upcoming: [], lowStock: [] });

    const later = item("food", { id: "later", packExpiryDate: "2026-06-20" });
    const quiet = homeGroups([later], TODAY);
    expect(quiet.overdue).toHaveLength(0);
    expect(quiet.upcoming).toHaveLength(0);
    expect(quiet.todayDoses).toHaveLength(0);
    expect(quiet.lowStock).toHaveLength(0);

    const overdue = item("food", { id: "over", packExpiryDate: "2026-05-30" });
    const dueToday = item("cosmetic", { id: "today", unopenedExpiryDate: TODAY });
    const dueIn7 = item("appliance", { id: "soon", warrantyEndDate: "2026-06-08" });
    const dueIn8 = item("food", { id: "eight", packExpiryDate: "2026-06-09" });
    const med = item("medicine", {
      id: "med",
      name: "钙片",
      doseAmount: 1,
      doseUnit: "片",
      timeSlots: ["08:00", "20:00"],
      typedExpiryDate: "2026-05-01",
      stock: 2,
      lowStockMode: "doseDays",
      lowStockThreshold: 3,
      checkIns: [
        { localDate: TODAY, timeSlot: "08:00", deductedDose: 1, checkedAt: "2026-06-01T08:00:00.000Z" },
      ],
    });
    const groups = homeGroups([overdue, dueToday, dueIn7, dueIn8, med], TODAY);
    expect(groups.overdue.map((card) => card.item.id).sort()).toEqual(["med", "over"]);
    expect(groups.upcoming.map((card) => card.item.id)).toEqual(["today", "soon"]);
    expect(groups.todayDoses.map((row) => `${row.slot}:${row.checkedIn}`)).toEqual(["08:00:true", "20:00:false"]);
    expect(groups.lowStock.map((card) => card.item.id)).toEqual(["med"]);
  });

  it("asks to backfill when nothing was written, and to renew only inside the last 3 days", () => {
    const food = item("food", { id: "milk", name: "牛奶", packExpiryDate: "2026-06-20" });
    expect(calendarPrompt([food], [], TODAY, "09:00")).toBe("rewrite");
    const exported = generateEvents(food, TODAY, "09:00").map(toExportKey);
    expect(calendarPrompt([food], exported, TODAY, "09:00")).toBeNull();

    const med = item("medicine", {
      id: "med",
      name: "维生素C",
      doseAmount: 1,
      doseUnit: "片",
      timeSlots: ["08:00"],
      stock: null,
    });
    const written = generateEvents(med, TODAY, "07:00").map(toExportKey);
    expect(calendarPrompt([med], written, TODAY, "07:00")).toBeNull();
    expect(calendarPrompt([med], written, "2026-06-11", "07:00")).toBeNull();
    expect(calendarPrompt([med], written, "2026-06-12", "07:00")).toBe("renew");
    expect(calendarPrompt([med], [], TODAY, "07:00")).toBe("rewrite");
    expect(calendarPrompt([med], written, TODAY, "07:00", ["med"])).toBeNull();
  });

  it("forgets export keys that no longer match an edited item", () => {
    const med = item("medicine", {
      id: "med",
      name: "维生素C",
      doseAmount: 1,
      doseUnit: "片",
      timeSlots: ["08:00", "20:00"],
      typedExpiryDate: "2026-06-20",
    });
    const exported = generateEvents(med, TODAY, "07:00").map(toExportKey);
    const renamed = reconcileExportedKeys(med, { ...med, name: "维生素" }, exported, TODAY, "07:00");
    expect(renamed.filter((key) => key.itemId === "med")).toHaveLength(0);

    const droppedMorning = reconcileExportedKeys(
      med,
      { ...med, timeSlots: ["20:00"] },
      exported,
      TODAY,
      "07:00",
    );
    expect(droppedMorning.some((key) => key.kind === "dose" && key.time === "08:00")).toBe(false);
    expect(droppedMorning.some((key) => key.kind === "dose" && key.time === "20:00")).toBe(true);
  });
});

describe("plain reminders", () => {
  it("uses the chosen date, and the chosen time only on the day itself", () => {
    const note = item("reminder", {
      name: "交电费",
      reminderDate: "2026-06-10",
      reminderTime: "18:30",
      reminderLeads: [3, 0],
    });
    expect(computeExpiry(note).effective).toBe("2026-06-10");
    const events = generateEvents(note, "2026-06-01", "08:00").filter((event) => event.kind === "expiry");
    expect(events.map((event) => `${event.date} ${event.time}`)).toEqual(["2026-06-07 09:00", "2026-06-10 18:30"]);
    expect(events[1]?.title).toBe("未央：交电费 提醒");
  });

  it.each([null, "25:00"])("saves reminders with time %s and uses the default", (reminderTime) => {
    const note = item("reminder", { reminderDate: "2026-06-10", reminderTime, reminderLeads: [0] });
    expect(validateItem(note)).toBeNull();
    expect(generateEvents(note, TODAY, "08:00")[0]?.time).toBe("09:00");
  });

  it("drops a closed reminder from home groups and from new calendar events", () => {
    const note = item("reminder", {
      name: "交电费",
      reminderDate: "2026-06-03",
      closedAt: "2026-06-01T00:00:00.000Z",
    });
    const groups = homeGroups([note], "2026-06-01");
    expect(groups.upcoming).toHaveLength(0);
    expect(groups.overdue).toHaveLength(0);
    expect(generateEvents(note, "2026-06-01", "08:00")).toHaveLength(0);
  });

  it("puts an overdue plain reminder with the other overdue items", () => {
    const note = item("reminder", { name: "回电话", reminderDate: "2026-05-01" });
    expect(homeGroups([note], TODAY).overdue.map((card) => card.item.id)).toEqual([note.id]);
  });
});

describe("domain boundaries", () => {
  it("does not depend on WeChat, storage, or browser calendar APIs", () => {
    const dir = dirname(fileURLToPath(import.meta.url));
    const sources = readdirSync(dir)
      .filter((name) => name.endsWith(".ts") && !name.endsWith(".test.ts"))
      .map((name) => readFileSync(join(dir, name), "utf8"))
      .join("\n");
    expect(sources).not.toMatch(/addPhoneCalendar|wx\.|localStorage|indexedDB|document\.|HTMLElement|navigator|XMLHttpRequest/);
  });
});
