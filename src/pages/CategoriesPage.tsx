import { Link } from "react-router-dom";
import { useNow } from "@/clock";
import { useDb } from "@/state/hooks";
import { CATEGORY_ORDER, summarizeCategory } from "./categorySummary";

export function CategoriesPage() {
  const db = useDb();
  const { today } = useNow();
  const summaries = CATEGORY_ORDER.map((kind) => summarizeCategory(db.items, kind, today));

  return (
    <div>
      <header className="mb-8 flex items-end justify-between">
        <h1 className="text-[2rem] leading-none font-normal tracking-tight">分类</h1>
        <Link to="/items/new" className="inline-flex h-11 items-center px-1 text-sm">
          记一笔
        </Link>
      </header>
      <div>
        {summaries.map((summary) => (
          <Link key={summary.kind} to={`/categories/${summary.kind}`} className="flex items-baseline justify-between gap-4 border-b border-border/70 py-4">
            <span>
              <span className="block text-base">{summary.label}</span>
              <span className="mt-1 block text-sm text-muted-foreground">{summary.hint}</span>
            </span>
            <span className="shrink-0 text-sm tabular-nums text-muted-foreground">{summary.count}</span>
          </Link>
        ))}
        <Link to="/items" className="flex items-baseline justify-between gap-4 py-4 text-sm text-muted-foreground">
          <span>全部记录</span>
          <span>{db.items.length}</span>
        </Link>
      </div>
    </div>
  );
}
