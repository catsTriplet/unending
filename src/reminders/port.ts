import type { CalendarEvent, ExportKey } from "@/domain";

export interface WriteResult {
  written: ExportKey[];
  failed: ExportKey[];
}

/** A reminder port only receives events the domain already computed. */
export interface ReminderPort {
  write(events: readonly CalendarEvent[]): Promise<WriteResult>;
}
