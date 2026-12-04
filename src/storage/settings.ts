import { normalizeSettings } from "./settingsModel";
import { DEFAULT_SETTINGS } from "./settingsTypes";
import type { AppSettings } from "./settingsTypes";

const KEY = "weiyang:settings";

export type { AppSettings } from "./settingsTypes";
export { DEFAULT_SETTINGS } from "./settingsTypes";

const listeners = new Set<() => void>();
let settings: AppSettings = load();

function load(): AppSettings {
  try {
    return normalizeSettings(JSON.parse(localStorage.getItem(KEY) ?? "null") as unknown);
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
  emit(normalizeSettings(next));
}

export function resetSettings() {
  emit({ ...DEFAULT_SETTINGS, reminderLeads: [...DEFAULT_SETTINGS.reminderLeads] });
}
