import type { LeadDays } from "@/domain";
import type { AppSettings } from "./settingsTypes";
import { CATEGORY_ORDER, DEFAULT_SETTINGS } from "./settingsTypes";

function isLead(value: unknown): value is LeadDays {
  return value === 0 || value === 3 || value === 7;
}

export function normalizeSettings(raw: unknown): AppSettings {
  if (!raw || typeof raw !== "object") {
    return { ...DEFAULT_SETTINGS, reminderLeads: [...DEFAULT_SETTINGS.reminderLeads] };
  }
  const value = raw as Partial<AppSettings>;
  const categories = value.visibleCategories;
  const leads = Array.isArray(value.reminderLeads)
    ? value.reminderLeads.filter(isLead)
    : [...DEFAULT_SETTINGS.reminderLeads];
  const threshold = typeof value.lowStockThreshold === "number" && Number.isInteger(value.lowStockThreshold) && value.lowStockThreshold >= 0
    ? value.lowStockThreshold
    : DEFAULT_SETTINGS.lowStockThreshold;
  return {
    visibleCategories: Array.isArray(categories)
      ? CATEGORY_ORDER.filter(kind => categories.includes(kind))
      : CATEGORY_ORDER,
    reminderLeads: leads,
    lowStockMode: value.lowStockMode === "remainingTimes" ? "remainingTimes" : "doseDays",
    lowStockThreshold: threshold,
  };
}
