import type { CalendarEvent } from "@/domain";
import { deliverTextFile } from "@/native/deliverFile";
import type { FileDelivery } from "@/native/deliverFile";
import { eventsToIcs } from "./ics";

export function downloadIcs(events: readonly CalendarEvent[], filename: string): Promise<FileDelivery> {
  return deliverTextFile(filename, eventsToIcs(events), "text/calendar;charset=utf-8");
}
