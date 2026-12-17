import { useRef, useState } from "react";
import { buildBackup } from "@/backup/format";
import { includePhotos, prepareBackup, restoreBackup, type PendingBackup } from "@/backup/portable";
import { downloadJson, readJsonFile } from "@/backup/download";
import { isNativeApp } from "@/native/platform";
import { useNow } from "@/clock";
import { useDb, useSettings } from "@/state/hooks";
import { restoreSnapshot } from "@/storage/db";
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
  const [busy, setBusy] = useState("");
  const [withPhotos, setWithPhotos] = useState(false);
  const count = db.items.reduce((sum, item) => sum + item.attachments.length, 0);
  const [pending, setPending] = useState<PendingBackup | null>(null);
  const [fileName, setFileName] = useState("");

  async function exportBackup() {
    setBusy("正在导出…");
    setError(null);
    try {
      const file = buildBackup({
        items: db.items,
        exports: db.exports,
        rewriteIds: db.rewriteIds,
        settings,
        exportedAt: new Date().toISOString(),
      });
      const portable = withPhotos && count > 0;
      const delivery = await downloadJson(
        `未央备份-${today}${portable ? "-photos" : ""}.json`,
        portable ? await includePhotos(file) : file,
      );
      setError(null);
      if (delivery === "cancelled") return;
      toast(delivery === "shared" ? "已交出备份文件" : "已下载备份");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "备份没有下载");
    } finally {
      setBusy("");
    }
  }

  async function onFile(file: File | undefined) {
    if (!file) return;
    setBusy("正在校验…");
    setError(null);
    try {
      const raw = await readJsonFile(file);
      setPending(await prepareBackup(raw));
      setFileName(file.name);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "无法读取这份备份");
    } finally {
      setBusy("");
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  function closePending() {
    setPending(null);
    setFileName("");
  }

  async function confirmRestore() {
    if (!pending || busy) return;
    setBusy("正在恢复…");
    try {
      await restoreBackup(pending, () => restoreSnapshot(pending, pending.settings));
      toast("已用备份替换本机记录");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "备份恢复失败");
    } finally {
      setBusy("");
      closePending();
    }
  }

  const reminders = pending?.items.filter((item) => item.kind === "reminder").length ?? 0;
  const doses = pending?.items.reduce((count, item) => count + item.checkIns.length, 0) ?? 0;

  return (
    <section className="rounded-xl border border-border bg-card px-4 py-4">
      <h2 className="text-xs text-muted-foreground">备份</h2>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        记录、提醒和设置会保存到 JSON 文件。聊天和密钥不导出。
      </p>
      {count > 0 && <label className="mt-3 flex min-h-11 items-center gap-2 text-sm">
        <input type="checkbox" checked={withPhotos} disabled={!!busy}
          onChange={event => setWithPhotos(event.target.checked)} />
        包含照片（{count} 张）
      </label>}
      {count > 0 && <p className="text-xs text-muted-foreground">
        {withPhotos ? "含应用内保存的照片，文件未加密，最大 24 MB。" : "仅保存照片索引，换机请勾选「包含照片」。"}
      </p>}
      <div className="mt-3 grid gap-2">
        <Button type="button" variant="outline" className="h-11" disabled={!!busy} onClick={() => void exportBackup()}>导出备份</Button>
        <Button type="button" variant="outline" className="h-11" disabled={!!busy} onClick={() => inputRef.current?.click()}>
          从备份导入
        </Button>
      </div>
      {busy && <p role="status" className="mt-2 text-sm">{busy}</p>}
      <input
        ref={inputRef}
        type="file"
        accept={isNativeApp() ? ".json,application/json,application/octet-stream,text/plain" : "application/json,.json"}
        className="pointer-events-none absolute h-px w-px opacity-0"
        aria-label="选择备份文件"
        onChange={(event) => void onFile(event.target.files?.[0])}
      />
      {error ? <p className="mt-2 text-sm text-destructive">{error}</p> : null}

      <Dialog open={pending != null} onOpenChange={(open) => { if (!open && !busy) closePending(); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>用这份备份替换本机记录？</DialogTitle>
            <DialogDescription>
              {db.items.length > 0
                ? `会换掉现在的 ${db.items.length} 条记录。`
                : "这台设备上还没有记录。"}
              {pending
                ? `备份里有 ${pending.items.length} 条（其中 ${reminders} 条提醒）、${doses} 条服药记录。${pending.photos.size ? `含 ${pending.photos.size} 张照片。` : pending.attachmentCount ? "仅有照片索引，无法恢复丢失的图片。" : ""}设置和导出记录也会替换，系统日历不变。`
                : ""}
            </DialogDescription>
          </DialogHeader>
          {fileName ? <p className="truncate text-xs text-muted-foreground">{fileName}</p> : null}
          <div className="grid gap-2">
            <Button
              variant="destructive"
              className="h-11"
              disabled={!!busy}
              onClick={() => void confirmRestore()}
            >
              {busy || "替换本机数据"}
            </Button>
            <Button variant="outline" className="h-11" disabled={!!busy} onClick={closePending}>取消</Button>
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}
