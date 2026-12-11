import { useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { ChevronRight, Package, Search } from "lucide-react";
import { computeExpiry, expiryPhrase, formatChineseDate, kindLabel, kindShortLabel, matchesStatus, sortForList, stockSnapshot } from "@/domain";
import type { ItemKind, StatusFilter } from "@/domain";
import { useNow } from "@/clock";
import { useDb } from "@/state/hooks";
import { PhotoThumb } from "@/components/PhotoThumb";
import { cn } from "@/lib/utils";

const STATUSES: { id: StatusFilter; label: string }[] = [
  { id: "all", label: "所有日期" }, { id: "overdue", label: "已过期" }, { id: "upcoming", label: "即将到期" },
  { id: "later", label: "7天外" }, { id: "lowStock", label: "库存不足" },
];
const KINDS: ItemKind[] = ["food", "cosmetic", "medicine", "appliance", "reminder"];
type Folder = "all" | "archive" | ItemKind;

export function ListPage({ scope }: { scope: "all" | "category" }) {
  const params = useParams();
  const mappedKind = scope === "category" && KINDS.includes(params.kind as ItemKind) ? params.kind as ItemKind : null;
  const db = useDb();
  const { today } = useNow();
  const [search] = useSearchParams();
  const [status, setStatus] = useState<StatusFilter>(() => search.get("status") === "upcoming" ? "upcoming" : "all");
  const [folder, setFolder] = useState<Folder>("all");
  const [query, setQuery] = useState("");

  if (scope === "category" && !mappedKind) {
    return <div><Link to="/items" className="inline-flex h-11 items-center text-sm text-primary">返回标本册</Link><p className="mt-6 text-sm">没有这个分类。</p></div>;
  }

  const inFolder = mappedKind ?? folder;
  const pool = db.items.filter((item) => inFolder === "archive" ? Boolean(item.closedAt) : !item.closedAt && (inFolder === "all" || item.kind === inFolder));
  const phrase = query.trim().toLocaleLowerCase();
  const items = sortForList(pool.filter((item) => (inFolder === "archive" || matchesStatus(item, status, today)) && (!phrase || [item.name, item.notes, kindLabel(item.kind)].some((value) => value.toLocaleLowerCase().includes(phrase)))));
  const folders: Folder[] = ["all", ...KINDS, "archive"];
  return (
    <div>
      <header className="flex min-h-11 items-center justify-between gap-3">
        {mappedKind ? <Link to="/items" className="min-h-11 content-center text-sm font-medium text-primary">返回标本册</Link> : <span className="text-sm text-muted-foreground">未央</span>}
        <Link to="/items/new" className="min-h-11 content-center text-sm font-semibold text-primary">手动添加</Link>
      </header>
      <h1 className="text-2xl font-bold tracking-tight">{mappedKind ? kindLabel(mappedKind) : "标本册"}</h1>
      <p className="mt-1 text-sm text-muted-foreground">所有物品都收在这里。</p>
      <label className="relative mt-4 block">
        <span className="sr-only">搜索记录</span>
        <Search size={17} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <input className="h-11 w-full rounded-lg border border-input bg-card pl-10 pr-3 text-base" type="search" placeholder="输入品名或备注" value={query} onChange={(event) => setQuery(event.target.value)} />
      </label>
      {!mappedKind ? (
        <div className="mt-2 flex gap-1 overflow-x-auto" aria-label="记录分类">
          {folders.map((value) => <button key={value} type="button" aria-pressed={inFolder === value} onClick={() => setFolder(value)}
            className={cn("min-h-11 shrink-0 rounded-md px-2.5 text-sm text-muted-foreground", inFolder === value && "bg-accent font-semibold text-primary")}>
            {value === "all" ? "全部" : value === "archive" ? "已归档" : kindShortLabel(value)}
          </button>)}
        </div>
      ) : null}
      {inFolder !== "archive" ? <label className="flex min-h-11 items-center justify-between gap-3 text-sm">
        <span className="text-muted-foreground">按日期筛选</span>
        <select className="h-10 rounded-md border border-input bg-card px-2.5" value={status} onChange={(event) => setStatus(event.target.value as StatusFilter)}>
          {STATUSES.map(({id,label}) => <option key={id} value={id}>{label}</option>)}
        </select>
      </label> : null}
      {!items.length ? <p className="border-t pt-4 text-sm text-muted-foreground">{pool.length ? "没有符合的记录。" : inFolder === "archive" ? "还没有归档记录。" : "这里还没有记录。"}</p> : (
        <ul className="border-t">
          {items.map((item) => {
            const expiry = computeExpiry(item).effective;
            const stock = item.kind === "medicine" && status === "lowStock" ? stockSnapshot(item, today) : null;
            const hint = stock?.tracksStock ? stock.lowStockBasis === "remainingTimes" ? `剩余 ${stock.remainingTimes ?? 0} 次` : `剩余 ${stock.remainingDoseDays ?? 0} 天` : null;
            return <li key={item.id} className="border-b">
              <Link to={`/items/${item.id}`} className="flex min-h-[3.8rem] items-center gap-2.5 py-2">
                <span className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-md bg-muted text-primary">{item.photoId ? <PhotoThumb photoId={item.photoId} /> : <Package size={17} aria-hidden="true" />}</span>
                <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{item.name}</span><span className="block text-xs text-muted-foreground">{[kindShortLabel(item.kind), hint].filter(Boolean).join(" · ")}</span></span>
                <span className="shrink-0 text-right"><span className="block text-sm font-medium">{item.closedAt ? "已归档" : expiryPhrase(expiry, today)}</span>{expiry ? <span className="block text-xs text-muted-foreground">{formatChineseDate(expiry)}</span> : null}</span>
                <ChevronRight size={15} aria-hidden="true" className="shrink-0 text-muted-foreground" />
              </Link>
            </li>;
          })}
        </ul>
      )}
    </div>
  );
}
