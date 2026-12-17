import { Capacitor, registerPlugin, type PluginListenerHandle } from "@capacitor/core";
import { timeLocal, todayLocal } from "@/clock";
import { addCalendarDays, formatDose, hasDosePlan, isValidTime, scheduledDoseDate, uniqueTimeSlots } from "@/domain";
import type { Item } from "@/domain";

interface MedicinePlan {
  id: string;
  name: string;
  dose: string;
  days: number;
  times: string[];
  from: string;
  through: string;
  taken: string[];
}

export const MedicineAlarms = registerPlugin<{
  replace(options: { plans: MedicinePlan[] }): Promise<{ enabled: boolean }>;
  getLaunchTarget(): Promise<{ itemId?: string }>;
  addListener(event: "openMedicine", listener: (data: { itemId?: string }) => void): Promise<PluginListenerHandle>;
}>("MedicineAlarms");

export function usesNativeDoseReminders(item: Item): boolean {
  return Capacitor.getPlatform() === "android" && hasDosePlan(item);
}

export function medicinePlans(items: readonly Item[], now: Date): MedicinePlan[] {
  const today = todayLocal(now);
  const earliest = addCalendarDays(today, -2);
  return items.filter(hasDosePlan).map((item) => ({
    id: item.id,
    name: item.name,
    dose: `${formatDose(item.doseAmount ?? 0)}${item.doseUnit ?? ""}`,
    days: item.doseWeekdays.reduce((mask, day) => mask | (1 << (day - 1)), 0),
    times: uniqueTimeSlots(item.timeSlots).filter(isValidTime),
    from: item.doseStartDate ?? "",
    through: item.doseEndDate ?? "",
    taken: item.checkIns.filter((entry) => entry.localDate >= earliest)
      .map(({ localDate, timeSlot }) => `${localDate}T${timeSlot}`).sort(),
  }));
}

export function previewNextDoses(item: Item, now: Date) {
  if (!hasDosePlan(item)) return [];
  const slots = uniqueTimeSlots(item.timeSlots).filter(isValidTime);
  const today = todayLocal(now);
  const nowTime = timeLocal(now);
  const preview: { key: string; date: string; time: string }[] = [];
  for (let offset = 0; offset < 4 && preview.length < 3; offset++) {
    const date = scheduledDoseDate(item, today, offset);
    if (!date) break;
    for (const time of slots) {
      if (date === today && time <= nowTime) continue;
      if (item.checkIns.some((entry) => entry.localDate === date && entry.timeSlot === time)) continue;
      preview.push({ key: `${item.id}:${date}:${time}`, date, time });
      if (preview.length === 3) break;
    }
  }
  return preview;
}
