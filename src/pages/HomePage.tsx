import { useState } from "react";
import { Link } from "react-router-dom";
import { homeGroups } from "@/domain";
import { useNow } from "@/clock";
import { useDb, useSettings } from "@/state/hooks";
import { SketchIcon } from "@/components/Sketch";
import { TodayTasks } from "@/components/TodayTasks";
import { summarizeCategory } from "./categorySummary";

export function HomePage() {
  const { items } = useDb();
  const { visibleCategories } = useSettings();
  const { today } = useNow();
  const [all, setAll] = useState(false);
  const groups = homeGroups(items, today);
  const upcoming = groups.upcoming.filter(card => card.daysUntilExpiry !== 0 && card.item.kind !== "reminder");
  const [year, month, day] = today.split("-").map(Number);
  const weekday = "日一二三四五六"[new Date(year, month - 1, day).getDay()];

  return <div>
    <h1 className="mb-3 text-base text-muted-foreground">{month}月{day}日 · 周{weekday}</h1>
    <TodayTasks items={items} today={today} />
    <section className="mb-6">
      <div className="flex items-center justify-between">
        <h2 className="journal-section-title text-lg">{visibleCategories.length ? "分类" : "记录"}</h2>
        <Link to="/items" className="inline-flex min-h-11 items-center text-sm text-primary">全部记录 ›</Link>
      </div>
      {visibleCategories.length > 0 && <nav aria-label="记录分类" className="category-strip">
        {visibleCategories.map(kind => {
          const { short, count } = summarizeCategory(items, kind);
          const to = kind === "reminder" ? "/reminders" : kind === "medicine" ? "/medicine#inventory" : `/categories/${kind}`;
          return <Link key={kind} to={to}><SketchIcon name={kind === "reminder" ? "bell" : kind} className="size-5" />
            <span>{short}</span><small>{count}</small></Link>;
        })}
      </nav>}
    </section>
    <section>
      <h2 className="journal-section-title mb-2 text-lg">即将到期</h2>
      {upcoming.length === 0 && <p className="py-2 text-sm text-muted-foreground">未来 7 天没有物品到期</p>}
      {(all ? upcoming : upcoming.slice(0, 3)).map(card =>
        <Link key={card.item.id} className="task-row" to={`/items/${card.item.id}`}>
          <SketchIcon name={card.item.kind} className="size-5 shrink-0" />
          <span className="min-w-0 flex-1 truncate">{card.item.name}</span>
          <span className="text-sm text-amber-800">{card.daysUntilExpiry === 1 ? "明天到期" : `还剩 ${card.daysUntilExpiry} 天`}</span>
        </Link>)}
      {upcoming.length > 3 && <button className="min-h-11 text-sm text-primary" onClick={() => setAll(!all)}>{all ? "收起" : `查看全部 ${upcoming.length} 项`}</button>}
      {groups.overdue.length > 0 && <Link to="/reminders" className="mt-4 inline-flex min-h-11 items-center text-sm text-destructive">已过期 · {groups.overdue.length} 项 ›</Link>}
    </section>
  </div>;
}
