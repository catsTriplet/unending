import { useRef, useState } from "react";
import { buildBackup, parseBackup } from "@/backup/format";
import type { RestoredBackup } from "@/backup/format";
import { downloadJson, readJsonFile } from "@/backup/download";
import { isNativeApp } from "@/native/platform";
import { useNow } from "@/clock";
import { useDb, useSettings } from "@/state/hooks";
import { restoreSnapshot } from "@/storage/db";
import { saveSettings } from "@/storage/settings";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useStorageAction, useToast } from "@/components/toast";

export function BackupPanel() {
  const db = useDb();
  const settings = useSettings();
  const { today } = useNow();
  const toast = useToast();
  const storageAction = useStorageAction();
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<RestoredBackup | null>(null);
  const [fileName, setFileName] = useState("");

  async function exportBackup() {
    try {
      const file = buildBackup({
        items: db.items,
        exports: db.exports,
        rewriteIds: db.rewriteIds,
        settings,
        exportedAt: new Date().toISOString(),
      });
      const delivery = await downloadJson(`未央备份-${today}.json`, file);
      setError(null);
      if (delivery === "cancelled") return;
      toast(delivery === "shared" ? "已交出备份文件" : "已下载备份");
    } catch {
      setError("备份没有下载");
    }
  }

  async function onFile(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const raw = await readJsonFile(file);
      const parsed = parseBackup(raw);
      if (!parsed.ok) {
        setError(parsed.message);
        return;
      }
      setFileName(file.name);
      setPending(parsed.backup);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "无法读取这份备份");
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  function closePending() {
    setPending(null);
    setFileName("");
  }

  const reminders = pending?.items.filter((item) => item.kind === "reminder").length ?? 0;
  const doses = pending?.items.reduce((count, item) => count + item.checkIns.length, 0) ?? 0;

  return (
    <section className="rounded-xl border border-border bg-card px-4 py-4">
      <h2 className="text-xs text-muted-foreground">备份</h2>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        导出一份 JSON 到这台设备。里面有条目、提醒、服药记录、库存和设置，以及每张照片属于哪条记录。照片文件仍留在本机，不会上传。
        {isNativeApp() ? "在手机上会打开系统分享，选择文件或云盘即可保存。" : ""}
      </p>
      <div className="mt-3 grid gap-2">
        <Button type="button" variant="outline" className="h-11" onClick={() => void exportBackup()}>导出备份</Button>
        <Button type="button" variant="outline" className="h-11" disabled={busy} onClick={() => inputRef.current?.click()}>
          {busy ? "正在读取…" : "从备份导入"}
        </Button>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept={isNativeApp() ? ".json,application/json,application/octet-stream,text/plain" : "application/json,.json"}
        className="pointer-events-none absolute h-px w-px opacity-0"
        aria-label="选择备份文件"
        onChange={(event) => void onFile(event.target.files?.[0])}
      />
      {error ? <p className="mt-2 text-sm text-destructive">{error}</p> : null}

      <Dialog open={pending != null} onOpenChange={(open) => { if (!open) closePending(); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>用这份备份替换本机记录？</DialogTitle>
            <DialogDescription>
              {db.items.length > 0
                ? `会换掉现在的 ${db.items.length} 条记录。`
                : "这台设备上还没有记录。"}
              {pending
                ? `备份里有 ${pending.items.length} 条（其中 ${reminders} 条提醒）、${doses} 条服药记录、${pending.attachmentCount} 张照片的归属。设置，以及哪些提醒已经导出过，也会按备份换掉。已经写进系统日历的事件不会改。照片文件如果还在这台设备上，会按归属重新对上。`
                : ""}
            </DialogDescription>
          </DialogHeader>
          {fileName ? <p className="truncate text-xs text-muted-foreground">{fileName}</p> : null}
          <div className="grid gap-2">
            <Button
              variant="destructive"
              className="h-11"
              onClick={storageAction(async () => {
                if (!pending) return;
                await restoreSnapshot({
                  items: pending.items,
                  exports: pending.exports,
                  rewriteIds: pending.rewriteIds,
                });
                saveSettings(pending.settings);
                closePending();
                toast("已用备份替换本机记录");
              })}
            >
              替换本机数据
            </Button>
            <Button variant="outline" className="h-11" onClick={closePending}>留下</Button>
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}
