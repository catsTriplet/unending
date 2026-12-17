import { Capacitor } from "@capacitor/core";
import { LocalNotifications } from "@capacitor/local-notifications";
import { previewNativeReminders, syncNativeReminders, usesNativeReminders } from "@/reminders/native";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  computeExpiry,
  doseScheduledOn,
  doseScheduleLabel,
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
import { markRewrite, performCheckIn, performUndo, recordWritten, removeItem, setReminderClosed } from "@/storage/db";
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
  const nativePlan = usesNativeReminders(item) ? previewNativeReminders(item, new Date()) : null;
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
        <Fact label="提醒" value={item.kind === "food" && item.closedAt ? "已用完" : leads || "不生成到期日提醒"} />
        {nativePlan?.length ? (
          <>
            <Fact label={item.kind === "medicine" ? "接下来的服药提醒" : "计划时间"} value={nativePlan.map((plan) => `${plan.date} ${plan.time}`).join("、")} />
            <Button variant="outline" onClick={() => {
              void syncNativeReminders(true, item.kind === "medicine").then((status) => toast(status === "ready" ? "本机提醒已安排"
                : status === "inexact" ? "提醒已安排，系统可能延后发送" : "请在系统设置允许未央发送通知"))
                .catch(() => toast("提醒安排失败，请重试"));
            }}>重新安排本机提醒</Button>
            {Capacitor.getPlatform() === "android" && (
              <Button variant="ghost" onClick={() => {
                void LocalNotifications.changeExactNotificationSetting().catch(() => toast("请在系统设置检查闹钟和提醒权限"));
              }}>设置准点提醒权限</Button>
            )}
          </>
        ) : null}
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
          <h2 className="font-semibold">服药和库存</h2>
          {item.timeSlots.length ? (
            <>
              <Fact label="服药日期" value={doseScheduleLabel(item) || "未选择星期"} />
              <Fact label="开始日期" value={item.doseStartDate ? showDate(item.doseStartDate) : "未限定"} />
              <Fact label="结束日期" value={item.doseEndDate ? showDate(item.doseEndDate) : "未限定"} />
            </>
          ) : null}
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
              <p className="text-sm text-muted-foreground">没有填写服药时间。</p>
            ) : !doseScheduledOn(item, today) || item.closedAt ? (
              <p className="text-sm text-muted-foreground">今天没有安排服药。</p>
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
          <Button variant="outline" className="h-11" onClick={openExport}>导出日历文件</Button>
        </section>
      ) : (
        <Button variant="outline" className="h-11" onClick={openExport}>导出未写入的提醒</Button>
      )}

      {stockDrift && stock.expectedEmptyDate ? (
        <p className="rounded-xl bg-accent px-4 py-3 text-sm leading-relaxed text-accent-foreground">
          预计用完日现在是 {formatChineseDate(stock.expectedEmptyDate)}。以前导出的日历事件还停在旧日期，不会自动改期。若要更新，请在系统日历里删掉旧事件，再点续写。
        </p>
      ) : null}
      {item.kind === "medicine" && nativePlan && exported.some((entry) => entry.kind === "dose") ? (
        <p className="text-sm text-muted-foreground">如果之前已经把服药提醒导入系统日历，可以在日历里删除旧事件，避免同时收到两份提醒。</p>
      ) : null}
      {exported.length > 0 ? (
        <p className="text-sm leading-relaxed text-muted-foreground">
          改时间、改日期或删除这条记录时，已经写入系统日历的未来事件不会自动取消，需要你在日历里手动删除。
        </p>
      ) : null}

      {item.kind === "food" ? (
        <Button variant="outline" className="h-11" onClick={() => {
          setReminderClosed(item.id, !item.closedAt, new Date().toISOString());
          if (!usesNativeReminders(item)) {
            toast(item.closedAt ? "已恢复" : "已标记用完");
            return;
          }
          void syncNativeReminders().then(() => toast(item.closedAt ? "已恢复" : "已用完，本机提醒已取消"))
            .catch(() => toast("记录已更新，本机提醒同步失败"));
        }}>{item.closedAt ? "恢复这条记录" : "标记用完"}</Button>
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
                if (usesNativeReminders(item)) {
                  void syncNativeReminders().then(() => toast("已删除并取消本机提醒"))
                    .catch(() => toast("记录已删除，本机提醒同步失败"));
                } else toast("已从本机删除");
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
