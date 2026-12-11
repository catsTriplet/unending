import type { CalendarPrompt, HomeGroups } from "@/domain";

// The landing page focuses on the same seven-day expiry window as the app.
// Reminder management still uses the existing domain groups and reminder page.
export function buildHomeDashboard(groups: HomeGroups, calendar: CalendarPrompt) {
  const isItem = (card: HomeGroups["upcoming"][number]) => card.item.kind !== "reminder";
  const near = groups.upcoming.filter(isItem);
  return {
    attention: [...groups.overdue.filter(isItem), ...near.filter((card) => card.daysUntilExpiry === 0)],
    next: near.filter((card) => (card.daysUntilExpiry ?? 0) > 0),
    reminders: [
      groups.todayDoses.some((dose) => !dose.checkedIn) ? "待服药" : null,
      groups.lowStock.length ? "库存不足" : null,
      [...groups.overdue, ...groups.upcoming].some((card) => !isItem(card)) ? "普通提醒" : null,
      calendar === "renew" ? "日历待续写" : calendar === "rewrite" ? "日历待导出" : null,
    ].filter((label): label is string => label !== null),
  };
}
