import { useState } from "react";
import { Link } from "react-router-dom";
import {
  addCalendarDays,
  calendarPrompt,
  computeExpiry,
  expiryPhrase,
  generateEvents,
  homeGroups,
  kindShortLabel,
  pendingEvents,
  stockSnapshot,
  toExportKey,
} from "@/domain";
import type { CalendarEvent, HomeCard, TodayDose } from "@/domain";
import { useNow } from "@/clock";
import { downloadIcs } from "@/reminders/download";
import { useDb } from "@/state/hooks";
import { PhotoThumb } from "@/components/PhotoThumb";
import { markRewrite, performCheckIn, performUndo, recordWritten, setReminderClosed } from "@/storage/db";
import { ExportDialog } from "@/components/ExportDialog";
import { useStorageAction, useToast } from "@/components/toast";
import { cn } from "@/lib/utils";

type Filter = "all" | "overdue" | "soon" | "done";

const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "全部" },
  { id: "overdue", label: "已过期" },
  { id: "soon", label: "即将到来" },
  { id: "done", label: "已完成" },
];

export function ReminderPage() {
  const db = useDb();
  const { today, time } = useNow();
  const toast = useToast();
  const storageAction = useStorageAction();
  const [filter, setFilter] = useState<Filter>("all");
  const [queue, setQueue] = useState<CalendarEvent[]>([]);
  const [exportOpen, setExportOpen] = useState(false);
  const groups = homeGroups(db.items, today);
  const soonEnd = addCalendarDays(today, 7);
  const prompt = calendarPrompt(db.items, db.exports, today, time, db.rewriteIds);
  const plain = db.items
    .filter((item) => item.kind === "reminder" && !item.closedAt)
    .map((item) => ({ item, expiry: computeExpiry(item).effective }))
    .filter((row) => row.expiry && row.expiry >= today)
    .sort((a, b) => (a.expiry ?? "").localeCompare(b.expiry ?? ""));
  const closed = db.items.filter((item) => item.kind === "reminder" && item.closedAt);
  const doneDoses = groups.todayDoses.filter((row) => row.checkedIn);
  const openDoses = groups.todayDoses.filter((row) => !row.checkedIn);
  const upcomingItems = groups.upcoming.filter((card) => card.item.kind !== "reminder");
  const soonPlain = plain.filter((row) => row.expiry && row.expiry <= soonEnd);

  const showOverdue = filter === "all" || filter === "overdue";
  const showDoses = filter === "all" || filter === "soon";
  const showUpcoming = filter === "all" || filter === "soon";
  const showPlain = filter === "all" || filter === "soon";
  const showStock = filter === "all";
  const showDone = filter === "done";
  const plainRows = filter === "soon" ? soonPlain : plain;
  const doseRows = filter === "soon" ? openDoses : groups.todayDoses;

  const visible =
    (showOverdue ? groups.overdue.length : 0) +
    (showDoses ? doseRows.length : 0) +
    (showUpcoming ? upcomingItems.length : 0) +
    (showPlain ? plainRows.length : 0) +
    (showStock ? groups.lowStock.length : 0) +
    (showDone ? closed.length + doneDoses.length : 0);

  function openExport() {
    const events = db.items.flatMap((item) => pendingEvents(generateEvents(item, today, time), db.exports));
    if (events.length === 0) {
      toast("没有新的提醒需要导出");
      return;
    }
    setQueue(events);
    setExportOpen(true);
  }

  return (
    <div>
      <header className="mb-4 flex items-start justify-between gap-3">
        <div><h1 className="text-2xl font-bold tracking-tight">提醒</h1><p className="mt-1 text-sm text-muted-foreground">到期、服药和普通提醒。</p></div>
        <Link to="/items/new?kind=reminder" className="inline-flex min-h-11 shrink-0 items-center text-sm font-medium text-primary">新建提醒</Link>
      </header>
      <button type="button" onClick={openExport} className="mb-6 flex w-full items-center justify-between rounded-xl border border-border bg-card px-4 py-3.5 text-left">
        <span className="text-sm">{prompt === "renew" ? "服药提醒的 14 天快写完了" : prompt === "rewrite" ? "还有提醒没写进日历" : "导出日历文件"}</span>
        <span className="text-sm font-medium text-primary">{prompt === "renew" ? "续写" : "补写"}</span>
      </button>

      <p className="-mt-3 mb-3 text-xs text-muted-foreground">本版通过日历文件导出，不会直接发送系统通知。</p>
      <div className="mb-5 flex gap-4 overflow-x-auto text-sm">
        {FILTERS.map((option) => (
          <button
            key={option.id}
            type="button"
            onClick={() => setFilter(option.id)}
            className={cn("no-ink inline-flex h-11 shrink-0 items-center", filter === option.id ? "font-medium text-foreground" : "text-muted-foreground")}
          >
            {option.label}
          </button>
        ))}
      </div>

      {visible === 0 ? (
        <p className="pt-4 text-sm leading-relaxed text-muted-foreground">
          {filter === "done" ? "还没有完成或关闭的提醒。" : "这里还没有要处理的提醒。"}
        </p>
      ) : null}

      {showOverdue && groups.overdue.length > 0 ? (
        <Group title="已过期">
          {groups.overdue.map((card) => (
            <ItemCard key={card.item.id} card={card} today={today} tone="overdue" />
          ))}
        </Group>
      ) : null}

      {showDoses && doseRows.length > 0 ? (
        <Group title="今日要吃">
          {doseRows.map((row) => (
            <DoseCard
              key={`${row.item.id}-${row.slot}`}
              row={row}
              onTake={storageAction(async () => {
                const result = await performCheckIn(row.item.id, row.slot, today, new Date().toISOString());
                if (!result.ok) toast(result.reason === "duplicate" ? "这个时间今天已经记过" : "这次没记上");
                else if (result.notice === "stock-empty") toast("已记下。库存已经是 0");
                else toast("已记下这一次");
              })}
              onUndo={storageAction(async () => {
                const result = await performUndo(row.item.id, row.slot, today, new Date().toISOString());
                if (!result.ok) toast("没有可撤销的记录");
                else toast("已撤销");
              })}
            />
          ))}
        </Group>
      ) : null}

      {showUpcoming && upcomingItems.length > 0 ? (
        <Group title="即将到期">
          {upcomingItems.map((card) => (
            <ItemCard key={card.item.id} card={card} today={today} tone="soon" />
          ))}
        </Group>
      ) : null}

      {showPlain && plainRows.length > 0 ? (
        <Group title="普通提醒">
          {plainRows.map((row) => (
            <div key={row.item.id} className="flex items-center gap-3 bg-card px-4 py-3.5">
              <PhotoThumb photoId={row.item.photoId} />
              <Link to={`/items/${row.item.id}`} className="min-w-0 flex-1">
                <p className="truncate font-hand">{row.item.name}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {row.expiry ? expiryPhrase(row.expiry, today) : "未设日期"}
                  {row.item.reminderTime ? ` · ${row.item.reminderTime}` : ""}
                </p>
              </Link>
              <button
                type="button"
                className="inline-flex h-10 shrink-0 items-center rounded-full px-3 text-sm text-primary"
                onClick={storageAction(() => setReminderClosed(row.item.id, true, new Date().toISOString()))}
              >
                完成
              </button>
            </div>
          ))}
        </Group>
      ) : null}

      {showStock && groups.lowStock.length > 0 ? (
        <Group title="库存不足">
          {groups.lowStock.map((card) => {
            const stock = stockSnapshot(card.item, today);
            const detail = stock.lowStockBasis === "remainingTimes" ? `剩余 ${stock.remainingTimes ?? 0} 次` : `剩余 ${stock.remainingDoseDays ?? 0} 天`;
            return (
              <Link key={card.item.id} to={`/items/${card.item.id}`} className="flex items-center gap-3 bg-card px-4 py-3.5">
                <PhotoThumb photoId={card.item.photoId} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-hand">{card.item.name}</span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">{kindShortLabel(card.item.kind)}</span>
                </span>
                <span className="shrink-0 text-sm text-primary">{detail}</span>
              </Link>
            );
          })}
        </Group>
      ) : null}

      {showDone && (closed.length > 0 || doneDoses.length > 0) ? (
        <Group title="已完成">
          {closed.map((item) => (
            <div key={item.id} className="flex items-center gap-3 bg-card px-4 py-3.5">
              <PhotoThumb photoId={item.photoId} />
              <Link to={`/items/${item.id}`} className="min-w-0 flex-1 text-muted-foreground">
                <p className="truncate font-hand">{item.name}</p>
                <p className="mt-0.5 text-xs">{item.reminderDate ? expiryPhrase(item.reminderDate, today) : "已关闭"}</p>
              </Link>
              <button type="button" className="inline-flex h-10 items-center px-2 text-sm text-muted-foreground" onClick={storageAction(() => setReminderClosed(item.id, false, new Date().toISOString()))}>
                重新打开
              </button>
            </div>
          ))}
          {doneDoses.map((row) => (
            <DoseCard key={`${row.item.id}-${row.slot}`} row={row} onTake={() => undefined} onUndo={storageAction(async () => {
              const result = await performUndo(row.item.id, row.slot, today, new Date().toISOString());
              if (!result.ok) toast("没有可撤销的记录");
              else toast("已撤销");
            })} />
          ))}
        </Group>
      ) : null}

      <ExportDialog
        open={exportOpen}
        title={prompt === "renew" ? "续写日历" : "补写日历"}
        events={queue}
        calendarWarning={db.exports.length > 0}
        onConfirm={() => {
          setExportOpen(false);
          void (async () => {
            try {
              const delivery = await downloadIcs(queue, `未央-${today}.ics`);
              if (delivery === "cancelled") {
                await Promise.all([...new Set(queue.map((event) => event.itemId))].map((id) => markRewrite(id)));
                toast("先不导出");
                return;
              }
              await recordWritten(queue.map(toExportKey), today, time);
              toast(delivery === "shared" ? `已交出 ${queue.length} 条日历事件` : `已下载 ${queue.length} 条日历事件`);
            } catch {
              try { await Promise.all([...new Set(queue.map((event) => event.itemId))].map((id) => markRewrite(id))); } catch { toast("没能保存日历状态，请重试。"); return; }
              toast("导出没有完成，可以再试一次");
            }
          })();
        }}
        onSkip={async () => {
          try { await Promise.all([...new Set(queue.map((event) => event.itemId))].map((id) => markRewrite(id))); } catch { toast("没能保存日历状态，请重试。"); return; }
          setExportOpen(false);
          toast("先不导出");
        }}
      />
    </div>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mb-8">
      <h2 className="mb-2 px-1 text-[13px] font-medium text-muted-foreground">{title}</h2>
      <div className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">{children}</div>
    </section>
  );
}

function ItemCard({ card, today, tone }: { card: HomeCard; today: string; tone: "overdue" | "soon" }) {
  return (
    <Link to={`/items/${card.item.id}`} className="flex items-center gap-3 bg-card px-4 py-3.5">
      <PhotoThumb photoId={card.item.photoId} />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-hand">{card.item.name}</span>
        <span className="mt-0.5 block text-xs text-muted-foreground">{kindShortLabel(card.item.kind)}</span>
      </span>
      <span className={tone === "overdue" ? "shrink-0 text-sm text-destructive" : "shrink-0 text-sm"}>{expiryPhrase(card.expiry, today)}</span>
    </Link>
  );
}

function DoseCard({ row, onTake, onUndo }: { row: TodayDose; onTake: () => void; onUndo: () => void }) {
  return (
    <div className="flex items-center justify-between gap-3 bg-card px-4 py-3">
      <Link to={`/items/${row.item.id}`} className="min-w-0">
        <p className="truncate font-hand">{row.item.name}</p>
        <p className="mt-0.5 text-xs text-muted-foreground">{row.slot}{row.doseLabel ? ` · ${row.doseLabel}` : ""}</p>
      </Link>
      {row.checkedIn ? (
        <button type="button" onClick={onUndo} className="inline-flex h-10 items-center rounded-full px-3 text-sm text-muted-foreground">撤销</button>
      ) : (
        <button type="button" onClick={onTake} className="inline-flex h-10 items-center rounded-full bg-primary px-3.5 text-sm text-primary-foreground">已吃</button>
      )}
    </div>
  );
}
