import { useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { computeExpiry, expiryPhrase, formatChineseDate, kindLabel, matchesStatus, sortForList, stockSnapshot } from "@/domain";
import type { ItemKind, StatusFilter } from "@/domain";
import { useNow } from "@/clock";
import { useDb } from "@/state/hooks";
import { PhotoThumb } from "@/components/PhotoThumb";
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
  const [search] = useSearchParams();
  const [status, setStatus] = useState<StatusFilter>(() => search.get("status") === "upcoming" ? "upcoming" : "all");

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
      <div className="mb-3 flex h-11 items-center gap-3">
        <Link to="/categories" className="inline-flex h-11 shrink-0 items-center text-sm text-muted-foreground">返回</Link>
        <span className="truncate text-sm text-muted-foreground">{title}</span>
      </div>
      <div className="mb-4 flex gap-4 overflow-x-auto pb-1 text-sm">
        {STATUSES.map((option) => (
          <button
            key={option.id}
            type="button"
            onClick={() => setStatus(option.id)}
            className={cn(
              "no-ink inline-flex h-11 shrink-0 items-center",
              status === option.id ? "font-medium text-foreground" : "text-muted-foreground",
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
      {items.length > 0 ? (
      <div className="overflow-hidden rounded-xl border border-border bg-card">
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
            <Link key={item.id} to={`/items/${item.id}`} className="flex items-center gap-3 border-b border-border bg-card px-4 py-3.5 last:border-b-0">
              <PhotoThumb photoId={item.photoId} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-hand">{item.name}</span>
                {meta ? <span className="mt-0.5 block text-xs text-muted-foreground">{meta}</span> : null}
              </span>
              <span className="shrink-0 text-sm">{expiryPhrase(expiry, today)}</span>
            </Link>
          );
        })}
      </div>
      ) : null}
    </div>
  );
}
