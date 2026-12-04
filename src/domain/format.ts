import { daysBetween, formatChineseDate } from "./date";
import { computeExpiry } from "./expiry";
import { stockSnapshot } from "./stock";
import type { Item } from "./types";

export function formatDose(amount: number): string {
  if (!Number.isFinite(amount)) return "";
  if (Number.isInteger(amount)) return String(amount);
  return String(Math.round(amount * 10_000) / 10_000);
}

export function expiryPhrase(expiry: string | null, today: string): string {
  if (!expiry) return "未设置到期日";
  const days = daysBetween(today, expiry);
  if (days === 0) return "今天到期";
  if (days > 0) return `还有 ${days} 天`;
  return `已过期 ${-days} 天`;
}

export function explainExpiry(item: Item): string {
  if (item.kind === "reminder") {
    const when = computeExpiry(item).effective;
    if (!when) return "填一个日期，到那天会提醒你。";
    const clock = item.reminderTime ? ` ${item.reminderTime}` : "";
    return `提醒日是 ${formatChineseDate(when)}${clock}。`;
  }
  const breakdown = computeExpiry(item);
  if (!breakdown.computed && !breakdown.effective) return "还没有算出到期日。填开封时间或包装上的日期后，这里会显示具体哪一天。";
  const pieces: string[] = [];
  if (breakdown.periodExpiry) {
    const label =
      item.kind === "appliance" ? "按购买日加保修月数" : item.kind === "cosmetic" ? "按开封日加保质月数" : "按开封日加天数";
    pieces.push(`${label}是 ${formatChineseDate(breakdown.periodExpiry)}`);
  }
  if (breakdown.printedExpiry) {
    const label = item.kind === "appliance" ? "填写的保修截止日" : "包装或填写的日期";
    pieces.push(`${label}是 ${formatChineseDate(breakdown.printedExpiry)}`);
  }
  if (breakdown.periodExpiry && breakdown.printedExpiry) pieces.push("提醒采用较早的那一天");
  if (breakdown.overridden && breakdown.effective) {
    const base = pieces.length > 0 ? `${pieces.join("，")}。` : "";
    return `${base}你改成了 ${formatChineseDate(breakdown.effective)}。`;
  }
  if (breakdown.effective) {
    const base = pieces.length > 0 ? `${pieces.join("，")}。` : "";
    return `${base}到期日是 ${formatChineseDate(breakdown.effective)}。`;
  }
  return "还没有算出到期日。";
}

export function explainStock(item: Item, today: string): string | null {
  if (item.kind !== "medicine") return null;
  const snap = stockSnapshot(item, today);
  if (!snap.tracksStock || snap.remainingTimes == null) {
    if (item.timeSlots.length > 0 && item.doseAmount && item.doseUnit) {
      return `每天 ${snap.dosesPerDay} 次，每次 ${formatDose(item.doseAmount)}${item.doseUnit}。未填库存，所以不估算用完日。`;
    }
    return null;
  }
  const unit = item.doseUnit ?? "";
  const dose = item.doseAmount ?? 0;
  const head = `库存 ${formatDose(item.stock ?? 0)}${unit}，每次 ${formatDose(dose)}${unit}，剩余 ${snap.remainingTimes} 次。不足一次的零头不算。`;
  if (snap.expectedEmptyDate && snap.remainingDoseDays != null) {
    return `${head}每天 ${snap.dosesPerDay} 次，预计用完日是 ${formatChineseDate(snap.expectedEmptyDate)}（今天加 ${snap.remainingDoseDays} 天）。`;
  }
  return `${head}没有填写每天的时间，所以不算预计用完日，库存不足按剩余次数判断。`;
}
