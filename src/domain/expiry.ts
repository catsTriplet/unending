import { addCalendarDays, addCalendarMonths, earlierDate } from "./date";
import type { ExpiryBreakdown, Item } from "./types";

function finish(
  computed: string | null,
  override: string | null,
  periodExpiry: string | null,
  printedExpiry: string | null,
): ExpiryBreakdown {
  return {
    computed,
    effective: override ?? computed,
    overridden: override != null,
    periodExpiry,
    printedExpiry,
  };
}

export function computeExpiry(item: Pick<
  Item,
  | "kind"
  | "expiryOverride"
  | "openedDate"
  | "openedPlusDays"
  | "packExpiryDate"
  | "periodMonths"
  | "unopenedExpiryDate"
  | "typedExpiryDate"
  | "purchaseDate"
  | "warrantyMonths"
  | "warrantyEndDate"
  | "reminderDate"
>): ExpiryBreakdown {
  switch (item.kind) {
    case "food": {
      const period =
        item.openedDate && item.openedPlusDays != null
          ? addCalendarDays(item.openedDate, item.openedPlusDays)
          : null;
      return finish(earlierDate(period, item.packExpiryDate), item.expiryOverride, period, item.packExpiryDate);
    }
    case "cosmetic": {
      const period =
        item.openedDate && item.periodMonths != null
          ? addCalendarMonths(item.openedDate, item.periodMonths)
          : null;
      return finish(
        earlierDate(period, item.unopenedExpiryDate),
        item.expiryOverride,
        period,
        item.unopenedExpiryDate,
      );
    }
    case "medicine": {
      const period =
        item.openedDate && item.openedPlusDays != null
          ? addCalendarDays(item.openedDate, item.openedPlusDays)
          : null;
      return finish(earlierDate(period, item.typedExpiryDate), item.expiryOverride, period, item.typedExpiryDate);
    }
    case "appliance": {
      const period =
        item.purchaseDate && item.warrantyMonths != null
          ? addCalendarMonths(item.purchaseDate, item.warrantyMonths)
          : null;
      return finish(earlierDate(period, item.warrantyEndDate), item.expiryOverride, period, item.warrantyEndDate);
    }
    case "reminder":
      return finish(item.reminderDate, item.expiryOverride, null, item.reminderDate);
  }
}
