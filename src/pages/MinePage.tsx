import { useState } from "react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { homeGroups } from "@/domain";
import { useNow } from "@/clock";
import { deleteAllPhotos } from "@/photos/db";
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
import { useToast } from "@/components/toast";
import { CATEGORY_ORDER, summarizeCategory } from "./categorySummary";

export function MinePage() {
  const db = useDb();
  const { today } = useNow();
  const toast = useToast();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const groups = homeGroups(db.items, today);
  const summaries = CATEGORY_ORDER.map((kind) => summarizeCategory(db.items, kind, today));
  const pending = [
    { label: "已过期", count: groups.overdue.length },
    { label: "即将到期", count: groups.upcoming.length },
    { label: "库存不足", count: groups.lowStock.length },
  ];

  return (
    <div>
      <header className="mb-4">
        <h1 className="text-sm leading-none text-muted-foreground">我的</h1>
        <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">数据只留在这台设备上，不用账号。</p>
      </header>

      <section className="mb-4 rounded-3xl bg-card px-4 py-4">
        <p className="text-xs text-muted-foreground">记录</p>
        <p className="mt-1 text-4xl font-normal tabular-nums text-primary">{db.items.length}</p>
        <div className="mt-4 grid grid-cols-2 gap-x-4">
          {summaries.map((summary) => (
            <div key={summary.kind} className="flex items-baseline justify-between border-t border-border/60 py-2.5 text-sm">
              <span>{summary.label}</span>
              <span className="tabular-nums text-muted-foreground">{summary.count}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="mb-6 rounded-3xl bg-card px-4 py-3">
        <h2 className="px-0 py-1 text-xs text-muted-foreground">待处理</h2>
        {pending.map((row) => (
          <div key={row.label} className="flex items-baseline justify-between border-t border-border/60 py-2.5 text-sm">
            <span>{row.label}</span>
            <span className="tabular-nums text-primary">{row.count}</span>
          </div>
        ))}
      </section>

      <nav>
        <Row to="/me/settings">设置</Row>
        <Row to="/me/calendar">日历与提醒说明</Row>
        <Row to="/me/about">关于未央</Row>
        <button type="button" onClick={() => setConfirmOpen(true)} className="flex h-12 w-full items-center rounded-2xl bg-card px-4 text-left text-sm text-destructive">
          清除本机数据
        </button>
      </nav>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>清除这台设备上的记录？</DialogTitle>
            <DialogDescription>
              条目、照片和导出记录都会去掉，提醒默认也会回到最初。已经写入系统日历的事件不会自动取消。
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-2">
            <Button
              variant="destructive"
              className="h-11"
              onClick={() => {
                clearRecords();
                resetSettings();
                void deleteAllPhotos().catch(() => undefined);
                setConfirmOpen(false);
                toast("已清除本机数据");
              }}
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
    <NotePage title="日历与提醒">
      <p>
        保存并导出时，未央会下载一份 ICS 日历文件。用手机或电脑的日历打开它，才会真正提醒。这个浏览器版本不能直接写入系统日历。
      </p>
      <p>
        微信小程序版将支持一键写入系统日历。改过或删掉记录之后，已经写进日历的旧事件不会自动取消，需要你在日历里手动删除。
      </p>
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
      <header className="mb-5 flex items-center justify-between gap-3">
        <h1 className="text-base">{title}</h1>
        <Link to="/me" className="inline-flex h-11 shrink-0 items-center text-sm text-muted-foreground">返回</Link>
      </header>
      <div className="grid gap-4 text-sm leading-relaxed text-muted-foreground">{children}</div>
    </div>
  );
}

function Row({ to, children }: { to: string; children: string }) {
  return (
    <Link to={to} className="mb-2 flex h-12 items-center rounded-2xl bg-card px-4 text-sm">
      {children}
    </Link>
  );
}
