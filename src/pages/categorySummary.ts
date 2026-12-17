import { kindLabel, kindShortLabel } from "@/domain";
import type { Item, ItemKind } from "@/domain";

export function summarizeCategory(items: readonly Item[], kind: ItemKind) {
  return {
    kind,
    label: kindLabel(kind),
    short: kindShortLabel(kind),
    count: items.filter((item) => item.kind === kind).length,
  };
}
