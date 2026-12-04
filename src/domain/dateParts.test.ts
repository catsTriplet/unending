import { describe, expect, it } from "vitest";
import { dateFromParts, splitDateParts } from "./date";

describe("year-month-day parts", () => {
  it("builds an ISO date in year, month, day order", () => {
    expect(dateFromParts("2026", "6", "1")).toEqual({ state: "ok", iso: "2026-06-01" });
    expect(dateFromParts("2026", "06", "01")).toEqual({ state: "ok", iso: "2026-06-01" });
    expect(splitDateParts("2026-06-01")).toEqual(["2026", "6", "1"]);
  });

  it("does not treat a short year as a month-first date", () => {
    expect(dateFromParts("12", "4", "2026").state).toBe("invalid");
    expect(dateFromParts("26", "6", "1").state).toBe("invalid");
  });

  it("keeps incomplete input empty and rejects days that do not exist", () => {
    expect(dateFromParts("", "", "")).toEqual({ state: "empty", iso: null });
    expect(dateFromParts("2026", "6", "")).toEqual({ state: "partial", iso: null });
    expect(dateFromParts("2026", "2", "31")).toEqual({ state: "invalid", iso: null });
    expect(dateFromParts("2024", "2", "29")).toEqual({ state: "ok", iso: "2024-02-29" });
    expect(splitDateParts(null)).toEqual(["", "", ""]);
    expect(splitDateParts("02/31/2026")).toEqual(["", "", ""]);
  });
});
