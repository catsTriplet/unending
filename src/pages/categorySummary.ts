import { computeExpiry, formatChineseDate, homeGroups, kindLabel, kindShortLabel } from "@/domain";
import type { Item, ItemKind } from "@/domain";

export const ITEM_CATEGORIES: ItemKind[] = ["food", "cosmetic", "medicine", "appliance"];
export const CATEGORY_ORDER: ItemKind[] = [...ITEM_CATEGORIES, "reminder"];

export function summarizeCategory(items: readonly Item[], kind: ItemKind, today: string) {
  const own = items.filter((item) => item.kind === kind);
  const groups = homeGroups(own, today);
  const attention = new Set<string>([
    ...groups.overdue.map((card) => card.item.id),
    ...groups.upcoming.map((card) => card.item.id),
    ...groups.lowStock.map((card) => card.item.id),
    ...groups.todayDoses.map((row) => row.item.id),
  ]);
  const nearest = own
    .map((item) => computeExpiry(item).effective)
    .filter((value): value is string => Boolean(value))
    .sort()[0];
  let hint = "还没有记下";
  if (own.length > 0) {
    if (attention.size > 0) hint = `${attention.size} 条需要看`;
    else if (nearest) hint = `最近 ${formatChineseDate(nearest)}`;
    else hint = "未设到期日";
  }
  return {
    kind,
    label: kindLabel(kind),
    short: kindShortLabel(kind),
    count: own.length,
    hint,
    attention: attention.size,
  };
}
