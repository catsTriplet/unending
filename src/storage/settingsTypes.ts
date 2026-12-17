import type { ItemKind, LeadDays, LowStockMode } from "@/domain";

export const CATEGORY_ORDER: readonly ItemKind[] = ["food", "cosmetic", "medicine", "appliance", "reminder"];

export interface AppSettings {
  visibleCategories: readonly ItemKind[];
  reminderLeads: LeadDays[];
  lowStockMode: LowStockMode;
  lowStockThreshold: number;
}

export const DEFAULT_SETTINGS: AppSettings = {
  visibleCategories: CATEGORY_ORDER,
  reminderLeads: [3, 0],
  lowStockMode: "doseDays",
  lowStockThreshold: 3,
};
