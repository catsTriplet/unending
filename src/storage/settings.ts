import type { LeadDays, LowStockMode } from "@/domain";

const KEY = "weiyang:settings";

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

const listeners = new Set<() => void>();
let settings: AppSettings = load();

function isLead(value: unknown): value is LeadDays {
  return value === 0 || value === 3 || value === 7;
}

function load(): AppSettings {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<AppSettings> | null;
    if (!raw || typeof raw !== "object") return { ...DEFAULT_SETTINGS, reminderLeads: [...DEFAULT_SETTINGS.reminderLeads] };
    const leads = Array.isArray(raw.reminderLeads) ? raw.reminderLeads.filter(isLead) : [...DEFAULT_SETTINGS.reminderLeads];
    const threshold = typeof raw.lowStockThreshold === "number" && Number.isInteger(raw.lowStockThreshold) && raw.lowStockThreshold >= 0
      ? raw.lowStockThreshold
      : DEFAULT_SETTINGS.lowStockThreshold;
    return {
      reminderLeads: leads,
      lowStockMode: raw.lowStockMode === "remainingTimes" ? "remainingTimes" : "doseDays",
      lowStockThreshold: threshold,
    };
  } catch {
    return { ...DEFAULT_SETTINGS, reminderLeads: [...DEFAULT_SETTINGS.reminderLeads] };
  }
}

function emit(next: AppSettings) {
  settings = next;
  localStorage.setItem(KEY, JSON.stringify(next));
  listeners.forEach((listener) => listener());
}

export function subscribeSettings(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getSettings(): AppSettings {
  return settings;
}

export function saveSettings(next: AppSettings) {
  emit({
    reminderLeads: next.reminderLeads.filter(isLead),
    lowStockMode: next.lowStockMode === "remainingTimes" ? "remainingTimes" : "doseDays",
    lowStockThreshold: Number.isInteger(next.lowStockThreshold) && next.lowStockThreshold >= 0 ? next.lowStockThreshold : 0,
  });
}

export function resetSettings() {
  emit({ ...DEFAULT_SETTINGS, reminderLeads: [...DEFAULT_SETTINGS.reminderLeads] });
}
