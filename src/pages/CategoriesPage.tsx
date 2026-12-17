import { SpecimenHeading } from "@/components/SpecimenPage";
import { Link } from "react-router-dom";
import { useNow } from "@/clock";
import { useDb } from "@/state/hooks";
import { Bell, Droplets, Milk, NotebookTabs, Package, Pill } from "lucide-react";
import { ITEM_CATEGORIES, summarizeCategory } from "./categorySummary";

const icons = { food: Milk, cosmetic: Droplets, medicine: Pill, appliance: Package, reminder: Bell };

export function CategoriesPage() {
  const db = useDb();
  const { today } = useNow();
  const summaries = ITEM_CATEGORIES.map((kind) => summarizeCategory(db.items, kind, today));

  return (
    <div>
      <SpecimenHeading title="分类" context="标本册" back={{ to: "/items", label: "返回标本册" }} />
      <div>
        {summaries.map((summary) => { const Icon = icons[summary.kind]; return (
          <Link key={summary.kind} to={`/categories/${summary.kind}`} className="flex items-center justify-between gap-4 border-b border-border py-3">
            <span className="flex items-center gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-md bg-muted text-primary"><Icon size={18} aria-hidden="true" /></span>
              <span>
                <span className="block font-medium text-base">{summary.label}</span>
                <span className="mt-1 block text-sm text-muted-foreground">{summary.hint}</span>
              </span>
            </span>
            <span className="shrink-0 text-lg tabular-nums text-foreground">{summary.count}</span>
          </Link>
        ); })}
        <Link to="/items" className="flex items-center justify-between gap-4 py-3.5 text-sm text-muted-foreground">
          <span className="inline-flex items-center gap-3 font-medium">
            <NotebookTabs aria-hidden="true" className="size-5 text-primary" />
            全部记录
          </span>
          <span className="tabular-nums">{db.items.length}</span>
        </Link>
      </div>
    </div>
  );
}
