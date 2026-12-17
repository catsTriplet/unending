export type ItemKind = "food" | "cosmetic" | "medicine" | "appliance" | "reminder";

/** Days before expiry. 0 means the expiry day itself. */
export type LeadDays = 0 | 3 | 7;

export type DoseWeekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export type LowStockMode = "doseDays" | "remainingTimes";

export type EventKind = "expiry" | "dose" | "stock";

export interface CheckInRecord {
  localDate: string;
  timeSlot: string;
  deductedDose: number;
  checkedAt: string;
}

/** Metadata for a photo stored on this device. The image bytes live in the photo store, not on the item. */
export interface Attachment {
  id: string;
  createdAt: string;
  name: string;
}

export interface Item {
  id: string;
  name: string;
  kind: ItemKind;
  notes: string;
  photoId: string | null;
  attachments: Attachment[];
  reminderLeads: LeadDays[];
  /** When set, reminders use this date instead of the computed one. */
  expiryOverride: string | null;
  openedDate: string | null;
  openedPlusDays: number | null;
  packExpiryDate: string | null;
  periodMonths: number | null;
  unopenedExpiryDate: string | null;
  typedExpiryDate: string | null;
  purchaseDate: string | null;
  warrantyMonths: number | null;
  warrantyEndDate: string | null;
  /** Plain reminder due date. */
  reminderDate: string | null;
  /** Optional clock time for a plain reminder, HH:mm. */
  reminderTime: string | null;
  /** Set when a plain reminder is marked done or closed. */
  closedAt: string | null;
  doseAmount: number | null;
  doseUnit: string | null;
  timeSlots: string[];
  doseWeekdays: DoseWeekday[];
  doseStartDate: string | null;
  doseEndDate: string | null;
  /** Null means stock is not tracked. */
  stock: number | null;
  lowStockMode: LowStockMode;
  lowStockThreshold: number;
  checkIns: CheckInRecord[];
  createdAt: string;
  updatedAt: string;
}

export interface ExportKey {
  itemId: string;
  kind: EventKind;
  date: string;
  time: string;
}

export interface CalendarEvent {
  itemId: string;
  kind: EventKind;
  date: string;
  time: string;
  title: string;
  description: string;
  durationMinutes: number;
  alarm: boolean;
  alarmOffsetMinutes: number;
}

export interface ExpiryBreakdown {
  computed: string | null;
  effective: string | null;
  overridden: boolean;
  periodExpiry: string | null;
  printedExpiry: string | null;
}

export interface StockSnapshot {
  tracksStock: boolean;
  doseAmount: number | null;
  doseUnit: string | null;
  dosesPerDay: number;
  remainingTimes: number | null;
  remainingDoseDays: number | null;
  expectedEmptyDate: string | null;
  lowStock: boolean;
  lowStockBasis: "doseDays" | "remainingTimes" | null;
  lowStockThreshold: number;
}
