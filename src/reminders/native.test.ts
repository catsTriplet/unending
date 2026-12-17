import { describe, expect, it } from "vitest";
import { createEmptyItem } from "@/domain";
import type { Item } from "@/domain";
import { planIosDoses, planNativeReminders } from "./native";

const now = new Date(2026, 11, 5, 10);
const food = {
  ...createEmptyItem("food", "food", now.toISOString()),
  packExpiryDate: "2026-12-09",
  reminderLeads: [7, 3, 0] as (0 | 3 | 7)[],
};

describe("本机到期与普通提醒计划", () => {
  it("只保留未来、按条目和日期区分的提醒", () => {
    expect(planNativeReminders(food, now).map(({ key }) => key))
      .toEqual(["food:2026-12-06:09:00", "food:2026-12-09:09:00"]);
    expect(planNativeReminders({ ...food, packExpiryDate: "2026-12-10" }, now).map(({ date }) => date))
      .toEqual(["2026-12-07", "2026-12-10"]);
  });

  it("跳过已用完、已过期或时间已过的食品", () => {
    expect(planNativeReminders({ ...food, closedAt: now.toISOString() }, now)).toEqual([]);
    expect(planNativeReminders({ ...food, packExpiryDate: "2026-12-04" }, now)).toEqual([]);
    expect(planNativeReminders({ ...food, packExpiryDate: "2026-12-05" }, now)).toEqual([]);
  });

  it("普通提醒使用手填的当天时刻", () => {
    const item = {
      ...createEmptyItem("reminder", "reminder", now.toISOString()),
      reminderDate: "2026-12-05",
      reminderTime: "10:05",
      reminderLeads: [0] as 0[],
    };
    expect(planNativeReminders(item, now).map(({ time }) => time)).toEqual(["10:05"]);
    expect(planNativeReminders({ ...item, reminderTime: "09:00" }, now)).toEqual([]);
  });
});


describe("iOS 服药提醒计划", () => {
  it("按星期和起止日期安排，并跳过已吃和已过去的时段", () => {
    const medicine: Item = {
      ...createEmptyItem("medicine", "medicine", now.toISOString()),
      name: "示例药品",
      doseAmount: 1,
      doseUnit: "片",
      timeSlots: ["08:00", "12:00", "20:00"],
      doseWeekdays: [6],
      doseStartDate: "2026-12-05",
      doseEndDate: "2026-12-12",
      checkIns: [{ localDate: "2026-12-05", timeSlot: "12:00", deductedDose: 0, checkedAt: now.toISOString() }],
    };
    expect(planIosDoses(medicine, now).map(({ date, time }) => `${date} ${time}`)).toEqual([
      "2026-12-05 20:00",
      "2026-12-12 08:00",
      "2026-12-12 12:00",
      "2026-12-12 20:00",
    ]);
  });
});
