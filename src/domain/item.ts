import type { Item, ItemKind, LeadDays } from "./types";
import { DOSE_WEEKDAYS } from "./doseSchedule";

export const DEFAULT_LEADS: LeadDays[] = [3, 0];

export const PRESET_DOSE_UNITS = ["片", "粒", "毫升", "袋", "勺"] as const;

export function createEmptyItem(kind: ItemKind, id: string, nowIso: string): Item {
  return {
    id,
    name: "",
    kind,
    notes: "",
    photoId: null,
    attachments: [],
    reminderLeads: [...DEFAULT_LEADS],
    expiryOverride: null,
    openedDate: null,
    openedPlusDays: null,
    packExpiryDate: null,
    periodMonths: null,
    unopenedExpiryDate: null,
    typedExpiryDate: null,
    purchaseDate: null,
    warrantyMonths: null,
    warrantyEndDate: null,
    reminderDate: null,
    reminderTime: null,
    closedAt: null,
    doseAmount: null,
    doseUnit: null,
    timeSlots: [],
    doseWeekdays: [...DOSE_WEEKDAYS],
    doseStartDate: null,
    doseEndDate: null,
    stock: null,
    lowStockMode: "doseDays",
    lowStockThreshold: 3,
    checkIns: [],
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

export function kindLabel(kind: ItemKind): string {
  switch (kind) {
    case "food":
      return "食品开封";
    case "cosmetic":
      return "化妆品";
    case "medicine":
      return "药品";
    case "appliance":
      return "家电保修";
    case "reminder":
      return "提醒";
  }
}

export function kindShortLabel(kind: ItemKind): string {
  switch (kind) {
    case "food":
      return "食品";
    case "cosmetic":
      return "化妆品";
    case "medicine":
      return "药品";
    case "appliance":
      return "家电";
    case "reminder":
      return "提醒";
  }
}
