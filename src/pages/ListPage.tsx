import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { computeExpiry, expiryPhrase, formatChineseDate, kindLabel, matchesStatus, sortForList, stockSnapshot } from "@/domain";
import type { ItemKind, StatusFilter } from "@/domain";
import { useNow } from "@/clock";
import { useDb } from "@/state/hooks";
import { cn } from "@/lib/utils";

const STATUSES: { id: StatusFilter; label: string }[] = [
  { id: "all", label: "全部" },
  { id: "overdue", label: "已过期" },
  { id: "upcoming", label: "即将到期" },
  { id: "later", label: "7天外" },
  { id: "lowStock", label: "库存不足" },
];

const KINDS = new Set<ItemKind>(["food", "cosmetic", "medicine", "appliance"]);

export function ListPage({ scope }: { scope: "all" | "category" }) {
  const params = useParams();
  const kind = scope === "category" && params.kind && KINDS.has(params.kind as ItemKind) ? (params.kind as ItemKind) : null;
  const db = useDb();
  const { today } = useNow();
  const [status, setStatus] = useState<StatusFilter>("all");

  if (scope === "category" && !kind) {
    return (
      <div>
        <Link to="/categories" className="inline-flex h-11 items-center text-sm text-muted-foreground">返回分类</Link>
        <p className="mt-6 text-sm">没有这个分类。</p>
      </div>
    );
  }

  const pool = db.items.filter((item) => (kind ? item.kind === kind : true));
  const items = sortForList(pool.filter((item) => matchesStatus(item, status, today)));
  const title = kind ? kindLabel(kind) : "全部记录";

  return (
    <div>
      <header className="mb-4 flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Link to="/categories" className="inline-flex h-11 shrink-0 items-center text-sm text-muted-foreground">返回</Link>
          <h1 className="truncate text-base">{title}</h1>
        </div>
        <Link to="/items/new" className="inline-flex h-10 shrink-0 items-center rounded-full border border-primary/40 px-3.5 text-sm text-primary">记一笔</Link>
      </header>
      <div className="mb-4 flex gap-4 overflow-x-auto pb-1 text-sm">
        {STATUSES.map((option) => (
          <button
            key={option.id}
            type="button"
            onClick={() => setStatus(option.id)}
            className={cn(
              "inline-flex h-11 shrink-0 items-center",
              status === option.id ? "border-b border-primary text-primary" : "text-muted-foreground",
            )}
          >
            {option.label}
          </button>
        ))}
      </div>
      {pool.length === 0 ? (
        <p className="pt-6 text-sm leading-relaxed text-muted-foreground">这里还是空的。</p>
      ) : null}
      {pool.length > 0 && items.length === 0 ? (
        <p className="pt-6 text-sm text-muted-foreground">没有符合的记录</p>
      ) : null}
      <div>
        {items.map((item) => {
          const expiry = computeExpiry(item).effective;
          const stock = item.kind === "medicine" ? stockSnapshot(item, today) : null;
          const stockHint = status === "lowStock" && stock?.tracksStock
            ? stock.lowStockBasis === "remainingTimes"
              ? `剩余 ${stock.remainingTimes} 次`
              : `剩余 ${stock.remainingDoseDays} 天`
            : null;
          const meta = [kind ? null : kindLabel(item.kind), expiry ? formatChineseDate(expiry) : null, stockHint].filter(Boolean).join(" · ");
          return (
            <Link key={item.id} to={`/items/${item.id}`} className="mb-2.5 flex items-center justify-between gap-4 rounded-2xl bg-card px-4 py-3.5">
              <span className="min-w-0">
                <span className="block truncate">{item.name}</span>
                {meta ? <span className="mt-0.5 block text-xs text-muted-foreground">{meta}</span> : null}
              </span>
              <span className="shrink-0 text-sm">{expiryPhrase(expiry, today)}</span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
