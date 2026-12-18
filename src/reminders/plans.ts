import { computeExpiry, formatDose, generateEvents, isDateString, isValidTime, uniqueTimeSlots } from "@/domain";
import type { Item } from "@/domain";

export interface AlarmPlan {
  id: string;
  kind: "expiry" | "stock" | "dose";
  title: string;
  body: string;
  time: string;
  date?: string;
  through?: string;
  taken?: string;
}

export function alarmPlans(items: readonly Item[], today: string, now: string): AlarmPlan[] {
  const plans: AlarmPlan[] = [];
  for (const item of items) {
    if (item.closedAt) continue;
    const expiry = computeExpiry(item).effective;
    if (expiry && !isDateString(expiry)) continue;
    for (const { kind, date, time } of generateEvents(item, today, now)) {
      if (kind === "dose" || !isValidTime(time) || !isDateString(date)) continue;
      const label = item.kind === "appliance" ? "保修截止" : item.kind === "reminder" ? "提醒" : "到期";
      const body = kind === "stock" ? "库存预计用完，请核对余量"
        : expiry === date ? (item.kind === "reminder" ? "到提醒时间了" : "今天" + label)
        : label + "日期 · " + expiry;
      plans.push({ id: item.id, kind, title: item.name, body, date, time });
    }
    if (item.kind !== "medicine" || !item.doseAmount || item.doseAmount <= 0 || !item.doseUnit ||
        (expiry && expiry < today)) continue;
    const short = item.stock != null && item.stock < item.doseAmount;
    for (const time of uniqueTimeSlots(item.timeSlots).filter(isValidTime)) {
      const taken = item.checkIns.some(mark => mark.localDate === today && mark.timeSlot === time);
      if (expiry === today && (taken || time <= now)) continue;
      plans.push({
        id: item.id, kind: "dose", time, title: short ? "请核对药品库存" : "服药提醒",
        body: short ? item.name + " · 库存不足一次用量" : item.name + " · " + formatDose(item.doseAmount) + item.doseUnit,
        through: expiry ?? undefined, taken: taken ? today : undefined,
      });
    }
  }
  return plans;
}
