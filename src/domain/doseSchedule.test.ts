import { describe, expect, it } from "vitest";
import { normalizeItem } from "@/storage/model";
import { medicinePlans, previewNextDoses } from "@/reminders/medicineNative";
import { checkIn, createEmptyItem, generateEvents, homeGroups, scheduledDoseDate, stockSnapshot, validateItem } from ".";

const med = {
  ...createEmptyItem("medicine", "med", "2026-12-01T00:00:00Z"),
  name: "测试药品",
  doseAmount: 1,
  doseUnit: "片",
  timeSlots: ["08:00", "20:00"],
  doseWeekdays: [1, 3, 5] as const,
  doseStartDate: "2026-12-08",
  doseEndDate: "2026-12-11",
  stock: 4,
};

function item() { return { ...med, doseWeekdays: [...med.doseWeekdays] }; }

describe("服药日期", () => {
  it("按指定星期和起止日排程，包含结束日期", () => {
    expect(scheduledDoseDate(item(), "2026-12-05")).toBe("2026-12-09");
    expect(scheduledDoseDate(item(), "2026-12-05", 1)).toBe("2026-12-11");
    expect(scheduledDoseDate(item(), "2026-12-05", 2)).toBeNull();
    expect(generateEvents(item(), "2026-12-05", "08:00").filter((event) => event.kind === "dose").map((event) => event.date))
      .toEqual(["2026-12-09", "2026-12-09", "2026-12-11", "2026-12-11"]);
  });

  it("不在服药日显示或接受打卡，仍可还原以前的记录", () => {
    expect(homeGroups([item()], "2026-12-10").todayDoses).toEqual([]);
    expect(checkIn(item(), "2026-12-10", "08:00", "2026-12-10", "2026-12-10T00:00:00Z"))
      .toEqual({ ok: false, reason: "outside-schedule" });
    expect(homeGroups([item()], "2026-12-11").todayDoses).toHaveLength(2);
  });

  it("按实际服药日算库存，旧药品仍默认为每天", () => {
    expect(stockSnapshot({ ...item(), stock: 2 }, "2026-12-08").expectedEmptyDate).toBe("2026-12-11");
    expect(stockSnapshot(item(), "2026-12-08").expectedEmptyDate).toBeNull();
    expect(normalizeItem({ id: "old", kind: "medicine", name: "旧药品", timeSlots: ["08:00"] })?.doseWeekdays)
      .toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it("预览及本机计划扣除已打卡的时段，提供给 Android 的星期掩码正确", () => {
    const today = new Date(2026, 11, 9, 7);
    const taken = checkIn(item(), "2026-12-09", "08:00", "2026-12-09", "2026-12-09T00:00:00Z");
    expect(taken.ok).toBe(true);
    if (!taken.ok) return;
    expect(previewNextDoses(taken.item, today).map(({ date, time }) => `${date} ${time}`))
      .toEqual(["2026-12-09 20:00", "2026-12-11 08:00", "2026-12-11 20:00"]);
    expect(medicinePlans([taken.item], today)[0]).toMatchObject({
      days: 21, from: "2026-12-08", through: "2026-12-11", taken: ["2026-12-09T08:00"],
    });
    expect(validateItem({ ...item(), doseWeekdays: [] })).toBe("请至少选择一个服药星期");
    expect(validateItem({ ...item(), doseEndDate: "2026-12-07" })).toBe("服药结束日期不能早于开始日期");
  });
});
