import { useState } from "react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { homeGroups } from "@/domain";
import { useNow } from "@/clock";
import { deleteAllPhotos } from "@/photos/db";
import { useDb, useSettings } from "@/state/hooks";
import { clearRecords } from "@/storage/db";
import { resetSettings } from "@/storage/settings";
import { clearAiConfig } from "@/ai/config";
import { clearChatHistory } from "@/ai/history";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { BackupPanel } from "@/components/BackupPanel";
import { useToast } from "@/components/toast";
import { summarizeCategory } from "./categorySummary";

export function MinePage() {
  const db = useDb();
  const { visibleCategories } = useSettings();
  const { today } = useNow();
  const toast = useToast();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const groups = homeGroups(db.items, today);
  const summaries = visibleCategories.map((kind) => summarizeCategory(db.items, kind));
  const pending = [
    { label: "已过期", count: groups.overdue.length },
    { label: "即将到期", count: groups.upcoming.length },
    { label: "库存不足", count: groups.lowStock.length },
  ];

  return (
    <div>
      <section className="mb-4 rounded-xl border border-border bg-card px-4 py-4">
        <p className="font-hand text-xs text-muted-foreground">记录</p>
        <p className="mt-1 text-4xl font-medium tracking-tight tabular-nums text-foreground">{db.items.length}</p>
        <div className="mt-4 grid grid-cols-2 gap-x-4">
          {summaries.map((summary) => (
            <div key={summary.kind} className="flex items-baseline justify-between border-t border-border/60 py-2.5 text-sm">
              <span>{summary.label}</span>
              <span className="tabular-nums text-muted-foreground">{summary.count}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="mb-6 rounded-xl border border-border bg-card px-4 py-3">
        <h2 className="px-0 py-1 text-xs text-muted-foreground">待处理</h2>
        {pending.map((row) => (
          <div key={row.label} className="flex items-baseline justify-between border-t border-border py-2.5 text-sm">
            <span>{row.label}</span>
            <span className={row.label === "已过期" ? "tabular-nums text-destructive" : "tabular-nums text-foreground"}>{row.count}</span>
          </div>
        ))}
      </section>

      <nav className="overflow-hidden rounded-xl border border-border bg-card">
        <Row to="/me/settings">设置</Row>
        <Row to="/me/ai">AI 设置</Row>
        <Row to="/me/backup">备份</Row>
        <Row to="/me/about">关于未央</Row>
      </nav>
      <button type="button" onClick={() => setConfirmOpen(true)} className="mt-3 flex h-12 w-full items-center px-4 text-left text-sm text-destructive">
        清除本机数据
      </button>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>清除这台设备上的记录？</DialogTitle>
            <DialogDescription>
              条目、照片、导出记录、聊天记录和 AI 配置都会去掉，提醒默认也会回到最初。已经写入系统日历的事件不会自动取消。
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-2">
            <Button
              variant="destructive"
              className="h-11"
              onClick={async () => {
                try {
                  await clearAiConfig();
                  await clearChatHistory();
                } catch {
                  toast("无法清除 AI 配置或聊天记录，请重试");
                  return;
                }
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

export function BackupPage() {
  return <div>
    <Link to="/me" className="mb-4 inline-flex h-11 items-center text-sm text-muted-foreground">返回</Link>
    <BackupPanel />
  </div>;
}

export function AboutNotePage() {
  return (
    <NotePage>
      <p>未央把开封食品、化妆品、药品和家电保修记在这台设备上。AI 聊天会将你输入的消息发送给你配置的服务。没有广告，没有会员。</p>
      <p>药品的时间和用量由你填写，按你已经在用的安排提醒。这里只帮你记住，不判断该怎么吃。</p>
    </NotePage>
  );
}

function NotePage({ children }: { children: ReactNode }) {
  return (
    <div>
      <Link to="/me" className="mb-4 inline-flex h-11 items-center text-sm text-muted-foreground">返回</Link>
      <div className="grid gap-4 text-sm leading-relaxed text-muted-foreground">{children}</div>
    </div>
  );
}

function Row({ to, children }: { to: string; children: string }) {
  return (
    <Link to={to} className="flex h-12 items-center border-b border-border px-4 text-sm last:border-b-0">
      {children}
    </Link>
  );
}
