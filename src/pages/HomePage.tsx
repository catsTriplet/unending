import { useState } from "react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import {
  calendarPrompt,
  expiryPhrase,
  formatDose,
  generateEvents,
  homeGroups,
  kindLabel,
  pendingEvents,
  stockSnapshot,
  toExportKey,
} from "@/domain";
import type { CalendarEvent, HomeCard, TodayDose } from "@/domain";
import { useNow } from "@/clock";
import { downloadIcs } from "@/reminders/download";
import { useDb } from "@/state/hooks";
import { markRewrite, performCheckIn, performUndo, recordWritten } from "@/storage/db";
import { Button } from "@/components/ui/button";
import { ExportDialog } from "@/components/ExportDialog";
import { KindBadge } from "@/components/KindBadge";
import { useToast } from "@/components/toast";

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

  function openExport() {
    const events = db.items.flatMap((item) => pendingEvents(generateEvents(item, today, time), db.exports));
    if (events.length === 0) {
      toast("没有新的提醒需要导出");
      return;
    }
    setQueue(events);
    setExportOpen(true);
  }

  function confirmExport() {
    try {
      downloadIcs(queue, `未央-${today}.ics`);
      recordWritten(queue.map(toExportKey), today, time);
      toast(`已下载 ${queue.length} 条日历事件`);
    } catch {
      for (const event of queue) markRewrite(event.itemId);
      toast("导出没有完成，可以再试一次");
    }
    setExportOpen(false);
  }

  return (
    <div className="grid gap-5">
      {prompt ? (
        <section className="rounded-2xl bg-primary px-4 py-4 text-primary-foreground">
          <h2 className="text-lg font-semibold">{prompt === "renew" ? "服药提醒快要写完了" : "还有提醒没写进日历"}</h2>
          <p className="mt-1 text-sm leading-relaxed text-primary-foreground/90">
            {prompt === "renew"
              ? "已写入的 14 天窗口剩余不足 3 天。续写只补还没导出过的时段。"
              : "记录已经在本机。把提醒导出成日历文件后，用系统日历打开即可。"}
            微信小程序版将支持一键写入系统日历。
          </p>
          <Button variant="secondary" className="mt-3 h-10" onClick={openExport}>
            {prompt === "renew" ? "续写日历" : "补写日历"}
          </Button>
        </section>
      ) : null}

      {!hasItems ? (
        <section className="rounded-2xl border bg-card px-4 py-8 text-center">
          <h2 className="text-lg font-semibold">还没有记录</h2>
          <p className="mx-auto mt-2 max-w-xs text-sm leading-relaxed text-muted-foreground">
            把开封的食品、化妆品、药品和家电保修记在这里。数据只留在这台设备上。
          </p>
        </section>
      ) : null}

      {hasItems && !anyGroup ? (
        <section className="rounded-2xl border bg-card px-4 py-6">
          <p className="text-sm leading-relaxed">这几天没有要处理的到期、服药或库存。</p>
        </section>
      ) : null}

      {groups.overdue.length > 0 ? (
        <Group title="已过期">
          {groups.overdue.map((card) => (
            <ItemLink key={card.item.id} card={card} today={today} emphasis="overdue" />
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
                if (!result.ok) {
                  toast("没有可撤销的记录");
                  return;
                }
                toast(result.restored > 0 ? `已撤销，库存加回 ${formatDose(result.restored)}${row.item.doseUnit ?? ""}` : "已撤销");
              }}
            />
          ))}
        </Group>
      ) : null}

      {groups.upcoming.length > 0 ? (
        <Group title="即将到期">
          {groups.upcoming.map((card) => (
            <ItemLink key={card.item.id} card={card} today={today} emphasis="soon" />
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
              <Link key={card.item.id} to={`/items/${card.item.id}`} className="block rounded-2xl border bg-card px-4 py-3">
                <div className="flex items-center justify-between gap-3">
                  <p className="font-medium">{card.item.name}</p>
                  <span className="text-sm text-amber-900">{detail}</span>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">{kindLabel(card.item.kind)}</p>
              </Link>
            );
          })}
        </Group>
      ) : null}

      <div className="grid gap-2">
        <Button asChild className="h-12 text-base">
          <Link to="/items/new">添加</Link>
        </Button>
        <Button asChild variant="outline" className="h-11">
          <Link to="/items">全部记录</Link>
        </Button>
      </div>

      <ExportDialog
        open={exportOpen}
        title={prompt === "renew" ? "续写日历" : "补写日历"}
        events={queue}
        calendarWarning={db.exports.length > 0}
        onConfirm={confirmExport}
        onSkip={() => {
          for (const event of queue) markRewrite(event.itemId);
          setExportOpen(false);
          toast("先不导出。首页会留着补写入口");
        }}
      />
    </div>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="grid gap-2">
      <h2 className="text-sm font-semibold text-muted-foreground">{title}</h2>
      {children}
    </section>
  );
}

function ItemLink({ card, today, emphasis }: { card: HomeCard; today: string; emphasis: "overdue" | "soon" }) {
  return (
    <Link to={`/items/${card.item.id}`} className="block rounded-2xl border bg-card px-4 py-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-medium">{card.item.name}</p>
          <div className="mt-1">
            <KindBadge kind={card.item.kind} />
          </div>
        </div>
        <p className={emphasis === "overdue" ? "text-sm font-medium text-destructive" : "text-sm font-medium"}>
          {expiryPhrase(card.expiry, today)}
        </p>
      </div>
    </Link>
  );
}

function DoseRow({ row, onTake, onUndo }: { row: TodayDose; onTake: () => void; onUndo: () => void }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl border bg-card px-4 py-3">
      <Link to={`/items/${row.item.id}`} className="min-w-0">
        <p className="truncate font-medium">{row.item.name}</p>
        <p className="mt-0.5 text-sm text-muted-foreground">
          {row.slot}
          {row.doseLabel ? ` · ${row.doseLabel}` : ""}
        </p>
      </Link>
      {row.checkedIn ? (
        <div className="flex items-center gap-2">
          <span className="text-sm text-primary">已记下</span>
          <Button variant="outline" className="h-10" onClick={onUndo}>撤销</Button>
        </div>
      ) : (
        <Button className="h-10 px-4" onClick={onTake}>已吃</Button>
      )}
    </div>
  );
}
