import { useState } from "react";
import { Link } from "react-router-dom";
import {
  calendarPrompt,
  expiryPhrase,
  formatDose,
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
import { markRewrite, performCheckIn, performUndo, recordWritten } from "@/storage/db";
import { ExportDialog } from "@/components/ExportDialog";
import { useToast } from "@/components/toast";
import { CATEGORY_ORDER, summarizeCategory } from "./categorySummary";

export function HomePage() {
  const db = useDb();
  const { today, time } = useNow();
  const toast = useToast();
  const groups = homeGroups(db.items, today);
  const prompt = calendarPrompt(db.items, db.exports, today, time, db.rewriteIds);
  const [queue, setQueue] = useState<CalendarEvent[]>([]);
  const [exportOpen, setExportOpen] = useState(false);
  const hasItems = db.items.length > 0;
  const anyGroup = groups.overdue.length + groups.todayDoses.length + groups.upcoming.length + groups.lowStock.length > 0;
  const summaries = CATEGORY_ORDER.map((kind) => summarizeCategory(db.items, kind, today));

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
      <header className="mb-7 flex items-end justify-between">
        <div>
          <p className="text-xs text-muted-foreground">记在这台设备上</p>
          <h1 className="font-display mt-1 text-[2.65rem] leading-none">未央</h1>
        </div>
        <Link to="/items/new" className="inline-flex h-10 items-center rounded-full border border-primary/40 px-3.5 text-sm text-primary">
          记一笔
        </Link>
      </header>

      {!hasItems ? (
        <section className="rounded-3xl bg-card px-5 py-8">
          <p className="font-display text-xl">还没有记下任何东西</p>
          <p className="mt-3 max-w-xs text-sm leading-relaxed text-muted-foreground">
            开封的食品、化妆品、药品和家电保修，写在这里就好。数据只留在这台设备上。
          </p>
          <Link to="/items/new" className="mt-6 inline-flex h-11 items-center rounded-full bg-primary px-5 text-sm text-primary-foreground">
            记第一笔
          </Link>
        </section>
      ) : (
        <>
          <div className="mb-6 grid grid-cols-4 gap-2">
            {summaries.map((summary) => (
              <Link key={summary.kind} to={`/categories/${summary.kind}`} className="rounded-2xl bg-card px-2 py-3 text-center">
                <p className="text-lg tabular-nums leading-none text-primary">{summary.count}</p>
                <p className="mt-1.5 text-[11px] text-muted-foreground">{summary.short}</p>
              </Link>
            ))}
          </div>

          {prompt ? (
            <button type="button" onClick={openExport} className="mb-6 flex w-full items-center justify-between gap-4 rounded-2xl bg-card px-4 py-3.5 text-left">
              <span className="text-sm">
                {prompt === "renew" ? "服药提醒的 14 天快写完了" : "还有提醒没写进日历"}
              </span>
              <span className="shrink-0 text-sm text-primary">{prompt === "renew" ? "续写" : "补写"}</span>
            </button>
          ) : null}

          {!anyGroup ? <p className="text-sm leading-relaxed text-muted-foreground">这几天没有要处理的到期、服药或库存。</p> : null}

          {groups.overdue.length > 0 ? (
            <Group title="已过期">
              {groups.overdue.map((card) => (
                <ItemLink key={card.item.id} card={card} today={today} tone="overdue" />
              ))}
            </Group>
          ) : null}
          {groups.todayDoses.length > 0 ? (
            <Group title="今日要吃">
              {groups.todayDoses.map((row) => (
                <DoseRow
                  key={`${row.item.id}-${row.slot}`}
                  row={row}
                  onTake={() => {
                    const result = performCheckIn(row.item.id, row.slot, today, new Date().toISOString());
                    if (!result.ok) {
                      toast(result.reason === "duplicate" ? "这个时间今天已经记过" : "这次没记上");
                      return;
                    }
                    if (result.notice === "stock-empty") toast("已记下。库存已经是 0");
                    else if (result.item.stock == null) toast("已记下这一次");
                    else {
                      const deducted = result.item.checkIns.at(-1)?.deductedDose ?? 0;
                      toast(`已记下这一次，库存减去 ${formatDose(deducted)}${result.item.doseUnit ?? ""}`);
                    }
                  }}
                  onUndo={() => {
                    const result = performUndo(row.item.id, row.slot, today, new Date().toISOString());
                    if (!result.ok) toast("没有可撤销的记录");
                    else toast(result.restored > 0 ? `已撤销，库存加回 ${formatDose(result.restored)}${row.item.doseUnit ?? ""}` : "已撤销");
                  }}
                />
              ))}
            </Group>
          ) : null}
          {groups.upcoming.length > 0 ? (
            <Group title="即将到期">
              {groups.upcoming.map((card) => (
                <ItemLink key={card.item.id} card={card} today={today} tone="soon" />
              ))}
            </Group>
          ) : null}
          {groups.lowStock.length > 0 ? (
            <Group title="库存不足">
              {groups.lowStock.map((card) => {
                const stock = stockSnapshot(card.item, today);
                const detail = stock.lowStockBasis === "remainingTimes"
                  ? `剩余 ${stock.remainingTimes ?? 0} 次`
                  : `剩余 ${stock.remainingDoseDays ?? 0} 天`;
                return (
                  <Link key={card.item.id} to={`/items/${card.item.id}`} className="flex items-center justify-between gap-4 rounded-2xl bg-card px-4 py-3.5">
                    <span className="min-w-0">
                      <span className="block truncate">{card.item.name}</span>
                      <span className="mt-0.5 block text-xs text-muted-foreground">{kindShortLabel(card.item.kind)}</span>
                    </span>
                    <span className="shrink-0 text-sm text-primary">{detail}</span>
                  </Link>
                );
              })}
            </Group>
          ) : null}
        </>
      )}

      <ExportDialog
        open={exportOpen}
        title={prompt === "renew" ? "续写日历" : "补写日历"}
        events={queue}
        calendarWarning={db.exports.length > 0}
        onConfirm={() => {
          try {
            downloadIcs(queue, `未央-${today}.ics`);
            recordWritten(queue.map(toExportKey), today, time);
            toast(`已下载 ${queue.length} 条日历事件`);
          } catch {
            for (const event of queue) markRewrite(event.itemId);
            toast("导出没有完成，可以再试一次");
          }
          setExportOpen(false);
        }}
        onSkip={() => {
          for (const event of queue) markRewrite(event.itemId);
          setExportOpen(false);
          toast("先不导出。首页会留着补写");
        }}
      />
    </div>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mb-6">
      <h2 className="mb-2.5 px-1 text-xs text-muted-foreground">{title}</h2>
      <div className="grid gap-2.5">{children}</div>
    </section>
  );
}

function ItemLink({ card, today, tone }: { card: HomeCard; today: string; tone: "overdue" | "soon" }) {
  return (
    <Link to={`/items/${card.item.id}`} className="flex items-center justify-between gap-4 rounded-2xl bg-card px-4 py-3.5">
      <span className="min-w-0">
        <span className="block truncate">{card.item.name}</span>
        <span className="mt-0.5 block text-xs text-muted-foreground">{kindShortLabel(card.item.kind)}</span>
      </span>
      <span className={tone === "overdue" ? "shrink-0 text-sm text-destructive" : "shrink-0 text-sm text-foreground"}>
        {expiryPhrase(card.expiry, today)}
      </span>
    </Link>
  );
}

function DoseRow({ row, onTake, onUndo }: { row: TodayDose; onTake: () => void; onUndo: () => void }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl bg-card px-4 py-3">
      <Link to={`/items/${row.item.id}`} className="min-w-0 py-1">
        <p className="truncate">{row.item.name}</p>
        <p className="mt-0.5 text-xs text-primary/90">
          {row.slot}
          {row.doseLabel ? ` · ${row.doseLabel}` : ""}
        </p>
      </Link>
      {row.checkedIn ? (
        <button type="button" onClick={onUndo} className="inline-flex h-10 items-center rounded-full px-3 text-sm text-muted-foreground">
          撤销
        </button>
      ) : (
        <button type="button" onClick={onTake} className="inline-flex h-10 items-center rounded-full bg-primary px-3.5 text-sm text-primary-foreground">
          已吃
        </button>
      )}
    </div>
  );
}
