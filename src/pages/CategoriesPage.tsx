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
      <div className="overflow-hidden rounded-xl border border-border bg-card">
        {summaries.map((summary) => (
          <Link key={summary.kind} to={`/categories/${summary.kind}`} className="flex items-center justify-between gap-4 border-b border-border px-4 py-4">
            <span>
              <span className="block text-base">{summary.label}</span>
              <span className="mt-1 block text-sm text-muted-foreground">{summary.hint}</span>
            </span>
            <span className="shrink-0 text-lg tabular-nums text-foreground">{summary.count}</span>
          </Link>
        ))}
        <Link to="/items" className="flex items-center justify-between gap-4 px-4 py-3.5 text-sm text-muted-foreground">
          <span>全部记录</span>
          <span className="tabular-nums">{db.items.length}</span>
        </Link>
      </div>
    </div>
  );
}
