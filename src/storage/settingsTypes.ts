import type { LeadDays, LowStockMode } from "@/domain";

export interface AppSettings {
  reminderLeads: LeadDays[];
  lowStockMode: LowStockMode;
  lowStockThreshold: number;
}

export const DEFAULT_SETTINGS: AppSettings = {
  reminderLeads: [3, 0],
  lowStockMode: "doseDays",
  lowStockThreshold: 3,
};
