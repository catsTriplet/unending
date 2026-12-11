import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowDownToLine, Upload } from "lucide-react";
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
import { useToast } from "@/components/toast";

export function BackupPanel() {
  const db = useDb();
  const settings = useSettings();
  const { today } = useNow();
  const toast = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"read" | "export" | "restore" | null>(null);
  const busyRef = useRef(false);
  const [pending, setPending] = useState<RestoredBackup | null>(null);
  const [fileName, setFileName] = useState("");

  async function exportBackup() {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy("export");
    setError(null);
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
      setError("没能导出备份，请重试。");
    } finally {
      busyRef.current = false;
      setBusy(null);
    }
  }

  async function onFile(file: File | undefined) {
    if (!file || busyRef.current) return;
    busyRef.current = true;
    setBusy("read");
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
      busyRef.current = false;
      setBusy(null);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  function closePending() {
    setPending(null);
    setFileName("");
  }

  async function restore() {
    if (!pending || busyRef.current) return;
    busyRef.current = true;
    setBusy("restore");
    try {
      await restoreSnapshot({ items: pending.items, exports: pending.exports, rewriteIds: pending.rewriteIds });
      try {
        saveSettings(pending.settings);
        toast("已恢复本机数据");
      } catch {
        toast("记录已恢复，设置没能恢复");
      }
      closePending();
    } catch {
      toast("没能恢复记录，请重试");
    } finally {
      busyRef.current = false;
      setBusy(null);
    }
  }

  return (
    <div>
      <Link to="/me" className="inline-flex min-h-11 items-center text-sm font-medium text-primary">返回我的</Link>
      <h1 className="text-2xl font-bold tracking-tight">备份与恢复</h1>
      <p className="mt-2 text-sm text-muted-foreground">备份包含记录和设置，<strong className="font-semibold text-foreground">不含照片原件。</strong></p>
      <div className="mt-5 grid gap-2.5">
        <Button type="button" className="min-h-12 justify-start gap-2 px-3.5 text-[15px]" disabled={busy !== null} onClick={() => void exportBackup()}>
          <ArrowDownToLine aria-hidden="true" size={18} />{busy === "export" ? "正在导出…" : "导出备份"}
        </Button>
        <Button type="button" variant="outline" className="min-h-12 justify-start gap-2 px-3.5 text-[15px]" disabled={busy !== null} onClick={() => inputRef.current?.click()}>
          <Upload aria-hidden="true" size={18} />{busy === "read" ? "正在读取…" : "从备份恢复"}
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
      {error ? <p role="alert" className="mt-3 text-sm text-destructive">{error}</p> : null}

      <Dialog open={pending != null} onOpenChange={(open) => { if (!open && busy !== "restore") closePending(); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>替换本机数据？</DialogTitle>
            <DialogDescription>
              将用备份中的 {pending?.items.length ?? 0} 条记录替换本机的 {db.items.length} 条记录和设置。
              照片原件和系统日历里的事件不变。
            </DialogDescription>
          </DialogHeader>
          {fileName ? <p className="truncate text-xs text-muted-foreground">{fileName}</p> : null}
          <div className="grid gap-2">
            <Button
              variant="destructive"
              className="h-11"
              disabled={busy === "restore"}
              onClick={() => void restore()}
            >
              {busy === "restore" ? "正在恢复…" : "替换本机数据"}
            </Button>
            <Button variant="outline" className="h-11" disabled={busy === "restore"} onClick={closePending}>取消</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
