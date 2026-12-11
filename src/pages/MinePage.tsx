import { useState } from "react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Archive, CalendarDays, ChevronRight, Info, SlidersHorizontal, Smartphone } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useDb } from "@/state/hooks";
import { clearRecords } from "@/storage/db";
import { resetSettings } from "@/storage/settings";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useStorageAction, useToast } from "@/components/toast";

export function MinePage() {
  const db = useDb();
  const toast = useToast();
  const storageAction = useStorageAction();
  const [confirmOpen, setConfirmOpen] = useState(false);
  return (
    <div>
      <h1 className="text-2xl font-bold tracking-tight">我的</h1>
      <Link to="/items" className="mt-4 flex min-h-[4.75rem] items-center gap-3 rounded-xl border bg-card px-3.5 py-2">
        <span className="grid size-10 shrink-0 place-items-center rounded-md bg-muted text-primary"><Smartphone aria-hidden="true" size={19}/></span>
        <span className="min-w-0 flex-1"><span className="block font-semibold">本机记录</span><span className="block text-sm text-muted-foreground">只保存在这台设备</span></span>
        <span className="shrink-0 text-sm tabular-nums text-muted-foreground">{db.items.length} 条</span>
        <ChevronRight aria-hidden="true" size={16} className="shrink-0 text-muted-foreground" />
      </Link>

      <section className="mt-6" aria-labelledby="mine-data">
        <h2 id="mine-data" className="pb-1.5 text-sm font-semibold">数据</h2>
        <div className="border-t">
          <Row to="/me/backup" icon={Archive}>备份与恢复</Row>
        </div>
      </section>
      <section className="mt-5" aria-labelledby="mine-preferences">
        <h2 id="mine-preferences" className="pb-1.5 text-sm font-semibold">偏好</h2>
        <div className="border-t">
          <Row to="/me/settings" icon={SlidersHorizontal}>设置</Row>
          <Row to="/me/calendar" icon={CalendarDays}>日历文件说明</Row>
          <Row to="/me/about" icon={Info}>关于未央</Row>
        </div>
      </section>
      <button type="button" onClick={() => setConfirmOpen(true)} className="mt-5 inline-flex min-h-11 items-center text-sm text-destructive">
        清除本机数据
      </button>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>清除这台设备上的记录？</DialogTitle>
            <DialogDescription>
              会删除本机记录和照片，并重置设置。系统日历里已导入的事件不会删除。
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-2">
            <Button
              variant="destructive"
              className="h-11"
              onClick={storageAction(async () => {
                await clearRecords();
                resetSettings();
                setConfirmOpen(false);
                toast("已清除本机数据");
              })}
            >
              清除
            </Button>
            <Button variant="outline" className="h-11" onClick={() => setConfirmOpen(false)}>留下</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function CalendarNotePage() {
  return (
    <NotePage title="日历文件说明">
      <p>未央导出的是 ICS 文件，不会直接写入系统日历。请在支持导入的日历应用中打开或导入文件。</p>
      <p>修改或删除未央记录，不会改动已经导入系统日历的事件。</p>
    </NotePage>
  );
}

export function AboutNotePage() {
  return (
    <NotePage title="关于未央">
      <p>未央把开封食品、化妆品、药品和家电保修记在这台设备上。没有账号，也不会上传。没有广告，没有会员。</p>
      <p>药品的时间和用量由你填写，按你已经在用的安排提醒。这里只帮你记住，不判断该怎么吃。</p>
    </NotePage>
  );
}

function NotePage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <Link to="/me" className="inline-flex min-h-11 items-center text-sm font-medium text-primary">返回我的</Link>
      <h1 className="mb-4 text-2xl font-bold tracking-tight">{title}</h1>
      <div className="grid gap-4 text-sm leading-relaxed text-muted-foreground">{children}</div>
    </div>
  );
}

function Row({ to, icon: Icon, children }: { to: string; icon: LucideIcon; children: string }) {
  return (
    <Link to={to} className="flex min-h-12 items-center gap-2.5 border-b py-2 text-sm">
      <Icon aria-hidden="true" size={17} className="shrink-0 text-primary" />
      <span className="min-w-0 flex-1">{children}</span>
      <ChevronRight aria-hidden="true" size={16} className="shrink-0 text-muted-foreground" />
    </Link>
  );
}
