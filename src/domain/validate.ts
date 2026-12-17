import { isDateString, isValidTime } from "./date";
import { normalizeDoseWeekdays } from "./doseSchedule";
import { uniqueTimeSlots } from "./stock";
import type { Item } from "./types";

function badNumber(value: number | null, label: string, integer = false): string | null {
  if (value == null) return null;
  if (!Number.isFinite(value) || value < 0) return `${label}需要是大于或等于 0 的数字`;
  if (integer && !Number.isInteger(value)) return `${label}需要是整数`;
  return null;
}

function badDate(value: string | null, label: string): string | null {
  if (!value) return null;
  if (!isDateString(value)) return `${label}不是有效日期`;
  return null;
}

export function validateItem(item: Item): string | null {
  if (!item.name.trim()) return item.kind === "reminder" ? "请填写标题" : "请填写名称";
  const dateError =
    badDate(item.openedDate, "开封日") ||
    badDate(item.packExpiryDate, "包装日期") ||
    badDate(item.unopenedExpiryDate, "未开封期限") ||
    badDate(item.typedExpiryDate, "到期日") ||
    badDate(item.purchaseDate, "购买日") ||
    badDate(item.warrantyEndDate, "保修截止日") ||
    badDate(item.expiryOverride, "自定到期日") ||
    badDate(item.reminderDate, "提醒日期");
  if (dateError) return dateError;
  if (item.kind === "reminder" && !item.reminderDate) return "请填写日期";

  const daysError = badNumber(item.openedPlusDays, "开封后天数", true);
  if (daysError) return daysError;
  if (item.periodMonths != null) {
    if (!Number.isInteger(item.periodMonths) || item.periodMonths < 1) return "保质月数需要是大于 0 的整数";
  }
  if (item.warrantyMonths != null) {
    if (!Number.isInteger(item.warrantyMonths) || item.warrantyMonths < 1) return "保修月数需要是大于 0 的整数";
  }
  if (item.doseAmount != null && (!Number.isFinite(item.doseAmount) || item.doseAmount <= 0)) {
    return "每次用量需要大于 0";
  }
  const stockError = badNumber(item.stock, "当前库存");
  if (stockError) return stockError;
  if (!Number.isFinite(item.lowStockThreshold) || item.lowStockThreshold < 0 || !Number.isInteger(item.lowStockThreshold)) {
    return "库存提醒阈值需要是大于或等于 0 的整数";
  }

  const slots = item.timeSlots;
  if (uniqueTimeSlots(slots).length !== slots.length) return "服药时间不能重复";
  for (const slot of slots) {
    if (!isValidTime(slot)) return "时间格式应为 08:00";
  }

  if (item.kind === "medicine") {
    const scheduleError = badDate(item.doseStartDate, "服药开始日期") || badDate(item.doseEndDate, "服药结束日期");
    if (scheduleError) return scheduleError;
    if (item.doseStartDate && item.doseEndDate && item.doseStartDate > item.doseEndDate) return "服药结束日期不能早于开始日期";
    if (slots.length && normalizeDoseWeekdays(item.doseWeekdays).length === 0) return "请至少选择一个服药星期";
  }

  const doseFeatures = item.kind === "medicine" && (slots.length > 0 || item.stock != null);
  if (doseFeatures) {
    if (item.doseAmount == null || item.doseAmount <= 0) return "记录服药时间或库存时，需要填写每次用量";
    if (!item.doseUnit?.trim()) return "记录服药时间或库存时，需要填写单位";
  }
  return null;
}
