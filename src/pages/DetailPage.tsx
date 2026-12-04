import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  computeExpiry,
  expiryPhrase,
  formatChineseDate,
  formatDose,
  generateEvents,
  pendingEvents,
  stockSnapshot,
  toExportKey,
  uniqueTimeSlots,
} from "@/domain";
import type { CalendarEvent } from "@/domain";
import { useNow } from "@/clock";
import { deletePhoto } from "@/photos/db";
import { downloadIcs } from "@/reminders/download";
import { useDb } from "@/state/hooks";
import { findCheckIn } from "@/domain";
import { markRewrite, performCheckIn, performUndo, recordWritten, removeItem } from "@/storage/db";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ExportDialog } from "@/components/ExportDialog";
import { KindBadge } from "@/components/KindBadge";
import { PhotoGallery } from "@/components/PhotoGallery";
import { useToast } from "@/components/toast";

export function DetailPage() {
  const { id } = useParams();
  const db = useDb();
  const { today, time } = useNow();
  const navigate = useNavigate();
  const toast = useToast();
  const item = db.items.find((entry) => entry.id === id);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [queue, setQueue] = useState<CalendarEvent[]>([]);

  if (!item) {
    return (
      <div className="grid gap-3">
        <p>找不到这条记录。</p>
        <Button asChild variant="outline"><Link to="/">回首页</Link></Button>
      </div>
    );
  }

  const expiry = computeExpiry(item);
  const stock = stockSnapshot(item, today);
  const exported = db.exports.filter((key) => key.itemId === item.id);
  const pending = pendingEvents(generateEvents(item, today, time), db.exports);
  const exportedStockDates = exported.filter((key) => key.kind === "stock").map((key) => key.date);
  const stockDrift = Boolean(
    stock.expectedEmptyDate &&
      exportedStockDates.length > 0 &&
      exportedStockDates.some((date) => date !== stock.expectedEmptyDate),
  );
  const leads = item.reminderLeads
    .slice()
    .sort((a, b) => b - a)
    .map((lead) => (lead === 0 ? "当天" : `提前 ${lead} 天`))
    .join("、");

  function openExport() {
    if (pending.length === 0) {
      toast("没有新的提醒需要导出");
      return;
    }
    setQueue(pending);
    setExportOpen(true);
  }

  return (
    <div className="grid gap-4">
      <div className="flex items-center justify-between">
        <Link to="/items" className="inline-flex min-h-11 items-center text-sm text-muted-foreground">返回</Link>
        <Link to={`/items/${item.id}/edit`} className="inline-flex min-h-11 items-center text-sm font-medium text-primary">编辑</Link>
      </div>
      <PhotoGallery attachments={item.attachments} />
      <div>
        <KindBadge kind={item.kind} />
        <h1 className="mt-2 text-xl leading-snug">{item.name}</h1>
      </div>
      <section className="border-y border-border/80 py-4">
        <p className="text-xs text-muted-foreground">到期日</p>
        <p className="mt-1 text-[1.75rem] font-normal">{expiry.effective ? formatChineseDate(expiry.effective) : "未设置"}</p>
        <p className="mt-1 text-sm">{expiryPhrase(expiry.effective, today)}</p>
        {expiry.overridden && expiry.computed ? (
          <p className="mt-2 text-sm text-muted-foreground">按规则原本是 {formatChineseDate(expiry.computed)}，你改成了上面的日期。</p>
        ) : null}
      </section>

      <section className="grid gap-2 rounded-xl border border-border bg-card px-4 py-4 text-sm">
        <Fact label="提醒" value={leads || "不生成到期日提醒"} />
        <Fact label="已导出" value={`${exported.length} 条`} />
        <Fact label="还未导出" value={`${pending.length} 条`} />
        {item.notes ? <Fact label="备注" value={item.notes} /> : null}
        {item.kind === "food" ? (
          <>
            <Fact label="开封日" value={showDate(item.openedDate)} />
            <Fact label="开封后天数" value={item.openedPlusDays == null ? "—" : `${item.openedPlusDays} 天`} />
            <Fact label="包装日期" value={showDate(item.packExpiryDate)} />
          </>
        ) : null}
        {item.kind === "cosmetic" ? (
          <>
            <Fact label="开封日" value={showDate(item.openedDate)} />
            <Fact label="保质月数" value={item.periodMonths == null ? "—" : `${item.periodMonths} 个月`} />
            <Fact label="未开封期限" value={showDate(item.unopenedExpiryDate)} />
          </>
        ) : null}
        {item.kind === "appliance" ? (
          <>
            <Fact label="购买日" value={showDate(item.purchaseDate)} />
            <Fact label="保修月数" value={item.warrantyMonths == null ? "—" : `${item.warrantyMonths} 个月`} />
            <Fact label="填写的截止日" value={showDate(item.warrantyEndDate)} />
          </>
        ) : null}
      </section>

      {item.kind === "medicine" ? (
        <section className="grid gap-3 rounded-xl border border-border bg-card px-4 py-4">
          <h2 className="font-semibold">库存和今天</h2>
          <Fact label="填写的到期日" value={showDate(item.typedExpiryDate)} />
          <Fact label="开封日" value={showDate(item.openedDate)} />
          <Fact label="开封后天数" value={item.openedPlusDays == null ? "—" : `${item.openedPlusDays} 天`} />
          <Fact
            label="每次"
            value={item.doseAmount != null && item.doseUnit ? `${formatDose(item.doseAmount)}${item.doseUnit}` : "未填"}
          />
          <Fact label="当前库存" value={item.stock == null ? "未追踪" : `${formatDose(item.stock)}${item.doseUnit ?? ""}`} />
          <Fact label="剩余次数" value={stock.remainingTimes == null ? "—" : `${stock.remainingTimes} 次`} />
          <Fact label="预计用完" value={stock.expectedEmptyDate ? formatChineseDate(stock.expectedEmptyDate) : "未计算"} />
          <Fact
            label="库存不足"
            value={
              stock.lowStock
                ? `已到阈值（${stock.lowStockBasis === "remainingTimes" ? "按剩余次数" : "按剩余天数"} ${stock.lowStockThreshold}）`
                : `未到阈值（${item.lowStockMode === "remainingTimes" ? "按剩余次数" : "按剩余天数"} ${item.lowStockThreshold}）`
            }
          />
          <div className="grid gap-2">
            {uniqueTimeSlots(item.timeSlots).length === 0 ? (
              <p className="text-sm text-muted-foreground">没有填写每天的时间。</p>
            ) : (
              uniqueTimeSlots(item.timeSlots).map((slot) => {
                const done = Boolean(findCheckIn(item, today, slot));
                return (
                  <div key={slot} className="flex items-center justify-between gap-3 rounded-xl bg-muted px-3 py-2">
                    <div>
                      <p className="font-medium">{slot}</p>
                      <p className="text-xs text-muted-foreground">{done ? "今天已记下" : "今天还没记"}</p>
                    </div>
                    {done ? (
                      <Button
                        variant="outline"
                        className="h-10 bg-background"
                        onClick={() => {
                          const result = performUndo(item.id, slot, today, new Date().toISOString());
                          if (!result.ok) toast("没有可撤销的记录");
                          else toast(result.restored > 0 ? `已撤销，库存加回 ${formatDose(result.restored)}${item.doseUnit ?? ""}` : "已撤销");
                        }}
                      >
                        撤销
                      </Button>
                    ) : (
                      <Button
                        className="h-10"
                        onClick={() => {
                          const result = performCheckIn(item.id, slot, today, new Date().toISOString());
                          if (!result.ok) {
                            toast(result.reason === "duplicate" ? "这个时间今天已经记过" : result.reason === "not-today" ? "只能记今天的" : "这次没记上");
                            return;
                          }
                          if (result.notice === "stock-empty") toast("已记下。库存已经是 0");
                          else if (result.item.stock == null) toast("已记下这一次");
                          else {
                            const deducted = result.item.checkIns.at(-1)?.deductedDose ?? 0;
                            toast(`已记下这一次，库存减去 ${formatDose(deducted)}${result.item.doseUnit ?? ""}`);
                          }
                        }}
                      >
                        已吃
                      </Button>
                    )}
                  </div>
                );
              })
            )}
          </div>
          <Button variant="outline" className="h-11" onClick={openExport}>续写日历</Button>
        </section>
      ) : (
        <Button variant="outline" className="h-11" onClick={openExport}>导出未写入的提醒</Button>
      )}

      {stockDrift && stock.expectedEmptyDate ? (
        <p className="rounded-xl bg-accent px-4 py-3 text-sm leading-relaxed text-accent-foreground">
          预计用完日现在是 {formatChineseDate(stock.expectedEmptyDate)}。以前导出的日历事件还停在旧日期，不会自动改期。若要更新，请在系统日历里删掉旧事件，再点续写。
        </p>
      ) : null}
      {exported.length > 0 ? (
        <p className="text-sm leading-relaxed text-muted-foreground">
          改时间、改日期或删除这条记录时，已经写入系统日历的未来事件不会自动取消，需要你在日历里手动删除。
        </p>
      ) : null}

      <Button variant="destructive" className="h-11" onClick={() => setDeleteOpen(true)}>删除</Button>

      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>删除「{item.name}」？</DialogTitle>
            <DialogDescription>
              本机记录会去掉。已经写入系统日历的未来事件不会自动取消，需要你在系统日历里手动删除。
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-2">
            <Button
              variant="destructive"
              className="h-11"
              onClick={() => {
                const photoIds = new Set(item.attachments.map((attachment) => attachment.id));
                if (item.photoId) photoIds.add(item.photoId);
                for (const photoId of photoIds) void deletePhoto(photoId).catch(() => undefined);
                removeItem(item.id);
                toast("已从本机删除");
                navigate("/items", { replace: true });
              }}
            >
              删除
            </Button>
            <Button variant="outline" className="h-11" onClick={() => setDeleteOpen(false)}>留下</Button>
          </div>
        </DialogContent>
      </Dialog>

      <ExportDialog
        open={exportOpen}
        title={item.kind === "medicine" ? "续写日历" : "导出日历"}
        events={queue}
        calendarWarning={exported.length > 0}
        onConfirm={() => {
          setExportOpen(false);
          void (async () => {
            try {
              const delivery = await downloadIcs(queue, `未央-${today}.ics`);
              if (delivery === "cancelled") {
                markRewrite(item.id);
                toast("先不导出。首页会出现补写");
                return;
              }
              recordWritten(queue.map(toExportKey), today, time);
              toast(delivery === "shared" ? `已交出 ${queue.length} 条日历事件` : `已下载 ${queue.length} 条日历事件`);
            } catch {
              markRewrite(item.id);
              toast("导出没有完成，可以再试一次");
            }
          })();
        }}
        onSkip={() => {
          markRewrite(item.id);
          setExportOpen(false);
          toast("先不导出。首页会出现补写");
        }}
      />
    </div>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right">{value}</dd>
    </div>
  );
}

function showDate(value: string | null): string {
  return value ? formatChineseDate(value) : "—";
}
