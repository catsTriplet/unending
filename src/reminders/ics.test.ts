import { describe, expect, it } from "vitest";
import { createEmptyItem, generateEvents, toExportKey } from "@/domain";
import type { CalendarEvent } from "@/domain";
import { eventsToIcs } from "./ics";
import type { ReminderPort } from "./port";

describe("ICS reminder port", () => {
  it("writes one VEVENT per computed event, with local times and a zero-offset alarm", () => {
    const food = {
      ...createEmptyItem("food", "milk", "2026-01-01T00:00:00.000Z"),
      name: "牛奶",
      packExpiryDate: "2026-06-10",
      reminderLeads: [3, 0] as const,
    };
    const events = generateEvents({ ...food, reminderLeads: [3, 0] }, "2026-06-01", "08:00");
    const ics = eventsToIcs(events, new Date("2026-06-01T01:02:03Z"));
    const blocks = ics.split("BEGIN:VEVENT").slice(1);
    expect(blocks).toHaveLength(events.length);
    expect(ics).toContain("SUMMARY:未央：牛奶 到期");
    expect(ics).toContain("DTSTART:20260607T090000");
    expect(ics).toContain("DTEND:20260607T093000");
    expect(ics).toContain("DTSTART:20260610T090000");
    expect(ics).toContain("TRIGGER:PT0S");
    expect(ics.replaceAll("\r\n ", "")).toContain("已经写入系统日历的旧事件不会自动取消");
    expect(ics.startsWith("BEGIN:VCALENDAR")).toBe(true);
    expect(ics.trimEnd().endsWith("END:VCALENDAR")).toBe(true);
  });

  it("can record a partial batch and leave the rest for another write", async () => {
    const events: CalendarEvent[] = [
      {
        itemId: "a",
        kind: "dose",
        date: "2026-06-01",
        time: "08:00",
        title: "未央：维生素C 服药 1片",
        description: "由「未央」创建。",
        durationMinutes: 15,
        alarm: true,
        alarmOffsetMinutes: 0,
      },
      {
        itemId: "a",
        kind: "dose",
        date: "2026-06-01",
        time: "20:00",
        title: "未央：维生素C 服药 1片",
        description: "由「未央」创建。",
        durationMinutes: 15,
        alarm: true,
        alarmOffsetMinutes: 0,
      },
    ];
    const partial: ReminderPort = {
      async write(batch) {
        const [first, ...rest] = batch;
        return {
          written: first ? [toExportKey(first)] : [],
          failed: rest.map(toExportKey),
        };
      },
    };
    const firstPass = await partial.write(events);
    expect(firstPass.written).toHaveLength(1);
    expect(firstPass.failed).toHaveLength(1);
    const ics = eventsToIcs(events.slice(1));
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(1);
    expect(ics).toContain("DTSTART:20260601T200000");
    expect(ics).toContain("DTEND:20260601T201500");
  });
});
