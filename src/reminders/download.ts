import { eventsToIcs } from "./ics";
import type { CalendarEvent } from "@/domain";

export function downloadIcs(events: readonly CalendarEvent[], filename: string) {
  const ics = eventsToIcs(events);
  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}
