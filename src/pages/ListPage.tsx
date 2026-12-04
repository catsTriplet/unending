import { useState } from "react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { computeExpiry, expiryPhrase, formatChineseDate, matchesStatus, sortForList, stockSnapshot } from "@/domain";
import type { ItemKind, StatusFilter } from "@/domain";
import { useNow } from "@/clock";
import { useDb } from "@/state/hooks";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { KindBadge } from "@/components/KindBadge";

const KINDS: { id: "all" | ItemKind; label: string }[] = [
  { id: "all", label: "全部" },
  { id: "food", label: "食品" },
  { id: "cosmetic", label: "化妆品" },
  { id: "medicine", label: "药品" },
  { id: "appliance", label: "家电" },
];

const STATUSES: { id: StatusFilter; label: string }[] = [
  { id: "all", label: "不限" },
  { id: "overdue", label: "已过期" },
  { id: "upcoming", label: "即将到期" },
  { id: "later", label: "7天外" },
  { id: "lowStock", label: "库存不足" },
];

export function ListPage() {
  const db = useDb();
  const { today } = useNow();
  const [kind, setKind] = useState<(typeof KINDS)[number]["id"]>("all");
  const [status, setStatus] = useState<StatusFilter>("all");
  const items = sortForList(
    db.items.filter((item) => (kind === "all" || item.kind === kind) && matchesStatus(item, status, today)),
  );

  return (
    <div className="grid gap-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-lg font-semibold">全部记录</h1>
        <Button asChild className="h-10">
          <Link to="/items/new">添加</Link>
        </Button>
      </div>
      <ChipRow>
        {KINDS.map((option) => (
          <Chip key={option.id} active={kind === option.id} onClick={() => setKind(option.id)}>{option.label}</Chip>
        ))}
      </ChipRow>
      <ChipRow>
        {STATUSES.map((option) => (
          <Chip key={option.id} active={status === option.id} onClick={() => setStatus(option.id)}>{option.label}</Chip>
        ))}
      </ChipRow>
      {db.items.length === 0 ? (
        <p className="rounded-2xl border bg-card px-4 py-8 text-center text-sm leading-relaxed text-muted-foreground">
          还没有记录。点右上角的添加，写第一条。
        </p>
      ) : null}
      {db.items.length > 0 && items.length === 0 ? (
        <p className="rounded-2xl border bg-card px-4 py-8 text-center text-sm text-muted-foreground">没有符合的记录</p>
      ) : null}
      <div className="grid gap-2">
        {items.map((item) => {
          const expiry = computeExpiry(item).effective;
          const stock = item.kind === "medicine" ? stockSnapshot(item, today) : null;
          const stockHint = status === "lowStock" && stock?.tracksStock
            ? stock.lowStockBasis === "remainingTimes"
              ? `剩余 ${stock.remainingTimes} 次`
              : `剩余 ${stock.remainingDoseDays} 天`
            : null;
          return (
            <Link key={item.id} to={`/items/${item.id}`} className="flex items-center justify-between gap-3 rounded-2xl border bg-card px-4 py-3">
              <div className="min-w-0">
                <p className="truncate font-medium">{item.name}</p>
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  <KindBadge kind={item.kind} />
                  {expiry ? <span className="text-xs text-muted-foreground">{formatChineseDate(expiry)}</span> : null}
                  {stockHint ? <span className="text-xs text-muted-foreground">{stockHint}</span> : null}
                </div>
              </div>
              <p className="shrink-0 text-sm font-medium">{expiryPhrase(expiry, today)}</p>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

function ChipRow({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap gap-2">{children}</div>;
}

function Chip({ active, children, onClick }: { active: boolean; children: ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "h-9 rounded-full border px-3 text-sm",
        active ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card",
      )}
    >
      {children}
    </button>
  );
}
