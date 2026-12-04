import { Link } from "react-router-dom";
import { useNow } from "@/clock";
import { useDb } from "@/state/hooks";
import { ITEM_CATEGORIES, summarizeCategory } from "./categorySummary";

export function CategoriesPage() {
  const db = useDb();
  const { today } = useNow();
  const summaries = ITEM_CATEGORIES.map((kind) => summarizeCategory(db.items, kind, today));

  return (
    <div>
      <header className="mb-4 flex items-center justify-between gap-3">
        <h1 className="text-sm text-muted-foreground">分类</h1>
        <Link to="/items/new" className="inline-flex h-10 shrink-0 items-center rounded-full border border-primary/40 px-3.5 text-sm text-primary">
          记一笔
        </Link>
      </header>
      <div className="grid gap-2.5">
        {summaries.map((summary) => (
          <Link key={summary.kind} to={`/categories/${summary.kind}`} className="flex items-center justify-between gap-4 rounded-2xl bg-card px-4 py-4">
            <span>
              <span className="block text-base">{summary.label}</span>
              <span className="mt-1 block text-sm text-muted-foreground">{summary.hint}</span>
            </span>
            <span className="shrink-0 text-lg tabular-nums text-primary">{summary.count}</span>
          </Link>
        ))}
        <Link to="/items" className="flex items-center justify-between gap-4 rounded-2xl px-4 py-3 text-sm text-muted-foreground">
          <span>全部记录</span>
          <span className="tabular-nums">{db.items.length}</span>
        </Link>
      </div>
    </div>
  );
}
