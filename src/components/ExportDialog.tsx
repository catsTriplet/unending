import { useEffect, useRef } from "react";
import { exportNeedsSlowWarning } from "@/domain";
import type { CalendarEvent } from "@/domain";
import { isNativeApp } from "@/native/platform";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export function ExportDialog({
  open,
  title,
  events,
  calendarWarning,
  onConfirm,
  onSkip,
}: {
  open: boolean;
  title: string;
  events: CalendarEvent[];
  calendarWarning: boolean;
  onConfirm: () => void;
  onSkip: () => void;
}) {
  const count = events.length;
  const slow = exportNeedsSlowWarning(count);
  const native = isNativeApp();
  const handled = useRef(false);
  useEffect(() => {
    if (open) handled.current = false;
  }, [open]);

  function finish(kind: "confirm" | "skip") {
    if (handled.current) return;
    handled.current = true;
    if (kind === "confirm") onConfirm();
    else onSkip();
  }

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) finish("skip"); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            将导出 {count} 条提醒。
            {slow ? "超过 60 条，导入手机日历时可能比较慢，仍可以继续。" : ""}
          </DialogDescription>
        </DialogHeader>
        <p className="text-sm leading-relaxed text-muted-foreground">
          {native
            ? "会打开系统分享，把 ICS 日历文件交给日历或文件应用。这里不能直接写入日历。"
            : "当前是浏览器原型：会下载一份 ICS 日历文件，用系统日历打开即可。这里不能直接写入日历。微信小程序版将支持一键写入系统日历。"}
        </p>
        {calendarWarning ? (
          <p className="rounded-xl bg-accent px-3 py-2 text-sm leading-relaxed text-accent-foreground">
            已经写入系统日历的旧事件不会自动取消或改期，需要你在日历里手动删除。
          </p>
        ) : null}
        <div className="grid gap-2">
          <Button className="h-11 text-base" onClick={() => finish("confirm")}>
            {native ? "交给日历或文件" : "下载日历文件"}
          </Button>
          <Button variant="outline" className="h-11 text-base" onClick={() => finish("skip")}>
            先不导出
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
