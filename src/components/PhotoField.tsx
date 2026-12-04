import { useRef, useState } from "react";
import { compressImage } from "@/photos/compress";
import { deletePhoto, savePhoto } from "@/photos/db";
import { usePhotoUrl } from "@/state/hooks";
import { Button } from "@/components/ui/button";

export function PhotoField({
  photoId,
  onChange,
}: {
  photoId: string | null;
  onChange: (photoId: string | null) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const preview = usePhotoUrl(photoId);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onFile(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const blob = await compressImage(file);
      const id = crypto.randomUUID();
      await savePhoto(id, blob);
      if (photoId) void deletePhoto(photoId).catch(() => undefined);
      onChange(id);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "照片没有保存");
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div className="grid gap-2">
      {preview ? (
        <img src={preview} alt="物品参考照片" className="h-44 w-full rounded-xl object-cover" />
      ) : (
        <div className="flex h-28 items-center justify-center rounded-xl border border-dashed text-sm text-muted-foreground">
          还没有参考照片
        </div>
      )}
      <div className="flex gap-2">
        <Button type="button" variant="outline" className="h-10 flex-1" disabled={busy} onClick={() => inputRef.current?.click()}>
          {busy ? "正在处理…" : photoId ? "换一张照片" : "拍照或从相册选择"}
        </Button>
        {photoId ? (
          <Button
            type="button"
            variant="ghost"
            className="h-10"
            onClick={() => {
              void deletePhoto(photoId).catch(() => undefined);
              onChange(null);
            }}
          >
            移除
          </Button>
        ) : null}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(event) => void onFile(event.target.files?.[0])}
      />
      <p className="text-xs leading-relaxed text-muted-foreground">
        照片只保存在这台设备上，用来认物品。不会识别照片，也不会改到期日。
      </p>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
    </div>
  );
}
