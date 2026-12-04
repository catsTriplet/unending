import { useRef, useState } from "react";
import { MAX_ATTACHMENTS, attachmentName } from "@/domain";
import type { Attachment } from "@/domain";
import { compressImage } from "@/photos/compress";
import { deletePhoto, savePhoto } from "@/photos/db";
import { isNativeApp } from "@/native/platform";
import { Button } from "@/components/ui/button";
import { PhotoGallery } from "./PhotoGallery";

export function PhotoField({
  attachments,
  onChange,
}: {
  attachments: readonly Attachment[];
  onChange: (attachments: Attachment[]) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const full = attachments.length >= MAX_ATTACHMENTS;

  async function onFiles(files: readonly File[]) {
    if (files.length === 0) return;
    const room = MAX_ATTACHMENTS - attachments.length;
    if (room <= 0) {
      setError(`最多 ${MAX_ATTACHMENTS} 张照片`);
      return;
    }
    const selected = files.slice(0, room);
    setBusy(true);
    setError(files.length > room ? `最多 ${MAX_ATTACHMENTS} 张，多出来的没有加入` : null);
    let next = attachments.slice();
    let failed: string | null = null;
    try {
      for (const file of selected) {
        try {
          const blob = await compressImage(file);
          const id = crypto.randomUUID();
          await savePhoto(id, blob);
          next = [...next, { id, createdAt: new Date().toISOString(), name: attachmentName(file.name) }];
        } catch (caught) {
          failed = caught instanceof Error ? caught.message : "照片没有保存";
        }
      }
      if (next.length !== attachments.length) onChange(next);
      if (failed) setError(failed);
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  async function addPhotos() {
    if (!isNativeApp()) {
      inputRef.current?.click();
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const { pickNativePhotos } = await import("@/native/photos");
      const files = await pickNativePhotos(MAX_ATTACHMENTS - attachments.length);
      await onFiles(files);
    } catch (caught) {
      const { nativePhotoError } = await import("@/native/photos");
      const message = nativePhotoError(caught);
      if (message) setError(message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="relative grid gap-2">
      {attachments.length === 0 ? (
        <div className="flex h-24 items-center justify-center rounded-xl border border-dashed text-sm text-muted-foreground">
          还没有照片
        </div>
      ) : (
        <PhotoGallery
          attachments={attachments}
          onRemove={(id) => {
            void deletePhoto(id).catch(() => undefined);
            onChange(attachments.filter((attachment) => attachment.id !== id));
          }}
        />
      )}
      <Button type="button" variant="outline" className="h-10" disabled={busy || full} onClick={() => void addPhotos()}>
        {busy ? "正在处理…" : attachments.length > 0 ? "再加照片" : "拍照或从相册选择"}
      </Button>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        className="pointer-events-none absolute h-px w-px opacity-0"
        onChange={(event) => void onFiles([...(event.target.files ?? [])])}
      />
      <p className="text-xs leading-relaxed text-muted-foreground">
        照片只保存在这台设备上，可以是收据、说明书或包装。不会识别照片，也不会改到期日。最多 {MAX_ATTACHMENTS} 张。
      </p>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
    </div>
  );
}
