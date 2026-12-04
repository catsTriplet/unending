import { eventEnd, eventKey } from "@/domain";
import type { CalendarEvent } from "@/domain";

function escapeText(value: string): string {
  return value
    .replaceAll("\\", "\\\\")
    .replaceAll(";", "\\;")
    .replaceAll(",", "\\,")
    .replaceAll("\r\n", "\\n")
    .replaceAll("\n", "\\n");
}

function fold(line: string): string {
  const bytes = new TextEncoder().encode(line);
  if (bytes.length <= 75) return line;
  const parts: string[] = [];
  let start = 0;
  let budget = 75;
  const decoder = new TextDecoder();
  while (start < bytes.length) {
    let end = Math.min(start + budget, bytes.length);
    while (end > start && (bytes[end]! & 0b1100_0000) === 0b1000_0000) end -= 1;
    if (end === start) end = Math.min(start + budget, bytes.length);
    parts.push(decoder.decode(bytes.slice(start, end)));
    start = end;
    budget = 74;
  }
  return parts.map((part, index) => (index === 0 ? part : ` ${part}`)).join("\r\n");
}

function utcStamp(now: Date): string {
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, "0");
  const day = String(now.getUTCDate()).padStart(2, "0");
  const hour = String(now.getUTCHours()).padStart(2, "0");
  const minute = String(now.getUTCMinutes()).padStart(2, "0");
  const second = String(now.getUTCSeconds()).padStart(2, "0");
  return `${year}${month}${day}T${hour}${minute}${second}Z`;
}

function localStamp(date: string, time: string): string {
  return `${date.replaceAll("-", "")}T${time.replaceAll(":", "")}00`;
}

export function eventsToIcs(events: readonly CalendarEvent[], now = new Date()): string {
  const stamp = utcStamp(now);
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//未央//CN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "X-WR-CALNAME:未央",
  ];

  for (const event of events) {
    const end = eventEnd(event);
    lines.push("BEGIN:VEVENT");
    lines.push(`UID:${eventKey(event)}@weiyang`);
    lines.push(`DTSTAMP:${stamp}`);
    lines.push(`DTSTART:${localStamp(event.date, event.time)}`);
    lines.push(`DTEND:${localStamp(end.date, end.time)}`);
    lines.push(`SUMMARY:${escapeText(event.title)}`);
    lines.push(`DESCRIPTION:${escapeText(event.description)}`);
    if (event.alarm) {
      lines.push("BEGIN:VALARM");
      lines.push(`TRIGGER:PT${Math.max(0, event.alarmOffsetMinutes)}S`);
      lines.push("ACTION:DISPLAY");
      lines.push(`DESCRIPTION:${escapeText(event.title)}`);
      lines.push("END:VALARM");
    }
    lines.push("END:VEVENT");
  }

  lines.push("END:VCALENDAR");
  return `${lines.map(fold).join("\r\n")}\r\n`;
}
