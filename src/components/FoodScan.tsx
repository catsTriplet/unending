import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { readAiConfig } from "@/ai/config";
import { readFoodPhotos, type FoodCandidates } from "@/ai/foodDate";
import { DateCropDialog } from "@/components/DateCropDialog";
import { Button } from "@/components/ui/button";
import { attachmentName, type Attachment } from "@/domain";
import { pickNativePhotos, nativePhotoError } from "@/native/photos";
import { compressImage, SCAN_EDGE } from "@/photos/compress";
import { cropScanImage, type CropRect } from "@/photos/crop";
import { savePhoto, deletePhoto } from "@/photos/db";

type ScanPhoto = { id: string; name: string; blob: Blob; source: Blob; url: string };

export function FoodScan({ room, onApply }: {
  room: number;
  onApply: (attachments: Attachment[], date: string | null) => void;
}) {
  const [photos, setPhotos] = useState<ScanPhoto[]>([]);
  const [result, setResult] = useState<FoodCandidates | null>(null);
  const [cropPhoto, setCropPhoto] = useState<ScanPhoto | null>(null);
  const [cropPreview, setCropPreview] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [checkedDate, setCheckedDate] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const urls = useRef(new Set<string>());
  const request = useRef<AbortController | null>(null);
  const active = useRef(true);
  const limit = Math.min(3, room);

  useEffect(() => {
    active.current = true;
    const current = urls.current;
    return () => {
      active.current = false;
      request.current?.abort();
      for (const url of current) URL.revokeObjectURL(url);
      current.clear();
    };
  }, []);

  function resetResult() {
    setResult(null);
    setSelectedDate(null);
    setCheckedDate(false);
    if (cropPreview) {
      URL.revokeObjectURL(cropPreview);
      urls.current.delete(cropPreview);
      setCropPreview(null);
    }
  }

  function remove(photo: ScanPhoto) {
    URL.revokeObjectURL(photo.url);
    urls.current.delete(photo.url);
    setPhotos((current) => current.filter(({ id }) => id !== photo.id));
    resetResult();
    setMessage("");
  }

  async function pick() {
    setBusy(true);
    setMessage("");
    try {
      const files = await pickNativePhotos(limit - photos.length);
      const picked: ScanPhoto[] = [];
      for (const file of files) {
        const source = await compressImage(file, SCAN_EDGE);
        const blob = await compressImage(source);
        if (!active.current) return;
        const url = URL.createObjectURL(source);
        urls.current.add(url);
        picked.push({ id: crypto.randomUUID(), name: attachmentName(file.name), blob, source, url });
      }
      if (picked.length) {
        setPhotos((current) => [...current, ...picked]);
        resetResult();
      }
    } catch (error) {
      const description = nativePhotoError(error);
      if (description && active.current) setMessage(description);
    } finally {
      if (active.current) setBusy(false);
    }
  }

  async function recognize(useModel: boolean, selection?: { photo: ScanPhoto; rect: CropRect }) {
    setBusy(true);
    resetResult();
    setMessage("");
    setCropPhoto(null);
    const controller = new AbortController();
    request.current = controller;
    try {
      let inputs = photos.map((photo) => photo.blob);
      if (selection) {
        const { preview, enhanced } = await cropScanImage(selection.photo.source, selection.rect, !useModel);
        if (controller.signal.aborted) return;
        const url = URL.createObjectURL(preview);
        urls.current.add(url);
        setCropPreview(url);
        inputs = enhanced ? [preview, enhanced] : [preview];
      }
      const found = await readFoodPhotos(inputs, useModel, controller.signal);
      if (controller.signal.aborted) return;
      setResult(found);
      if (!found?.expiry && !found?.candidates.length) {
        setMessage("没找到可用日期。可以重新框选、补拍，或保留照片后手填。");
      }
    } catch (error) {
      if (!controller.signal.aborted) setMessage(error instanceof Error ? error.message : "识别失败，请手动填入日期。");
    } finally {
      if (request.current === controller) request.current = null;
      if (active.current) setBusy(false);
    }
  }

  async function apply(date: string | null) {
    setBusy(true);
    setMessage("");
    const saved: string[] = [];
    try {
      const attachments: Attachment[] = [];
      for (const photo of photos.slice(0, room)) {
        await savePhoto(photo.id, photo.blob);
        saved.push(photo.id);
        if (!active.current) {
          await Promise.allSettled(saved.map(deletePhoto));
          return;
        }
        attachments.push({ id: photo.id, name: photo.name, createdAt: new Date().toISOString() });
      }
      onApply(attachments, date);
      for (const photo of photos) URL.revokeObjectURL(photo.url);
      urls.current.clear();
      setPhotos([]);
      resetResult();
      setMessage(date ? "已填入包装日期。请核对后保存。" : "已保留照片。请在表单填入包装日期。");
    } catch {
      await Promise.allSettled(saved.map(deletePhoto));
      if (active.current) setMessage("照片未保存，请重试。");
    } finally {
      if (active.current) setBusy(false);
    }
  }

  return (
    <section className="grid gap-3 rounded-xl border border-border bg-card p-4">
      <h2 className="journal-section-title justify-self-start text-lg">拍照识别食品日期</h2>
      {photos.length ? (
        <div className="grid gap-2">
          {photos.map((photo, index) => (
            <figure key={photo.id} className="grid gap-1">
              <img className="max-h-56 w-full rounded-lg object-contain" src={photo.url} alt={`待识别包装照片 ${index + 1}`} />
              <div className="flex flex-wrap justify-center gap-1">
                <Button type="button" variant="outline" disabled={busy} onClick={() => setCropPhoto(photo)}>框选日期 {index + 1}</Button>
                <Button type="button" variant="ghost" disabled={busy} onClick={() => remove(photo)}>移除照片 {index + 1}</Button>
              </div>
            </figure>
          ))}
        </div>
      ) : null}
      <Button type="button" variant="outline" className="h-11" disabled={busy || photos.length >= limit} onClick={() => void pick()}>
        {photos.length ? "再加一张" : "拍照或选包装照"}
      </Button>
      {photos.length ? (
        <div className="grid gap-2">
          <Button type="button" className="h-11" disabled={busy} onClick={() => void recognize(false)}>本机识别日期</Button>
          {readAiConfig() ? (
            <Button type="button" variant="outline" className="h-11" disabled={busy} onClick={() => void recognize(true)}>发送所选照片给 AI 识别</Button>
          ) : (
            <Link to="/me/ai" className="text-sm text-primary">配置可识别图片的 AI 模型</Link>
          )}
          {cropPreview ? <img className="max-h-48 w-full rounded-lg object-contain" src={cropPreview} alt="本次识别的日期局部原图" /> : null}
          {result && (result.expiry || result.candidates.length) ? (
            <fieldset className="grid gap-2 rounded-lg bg-muted p-3">
              <legend className="px-1 font-medium">核对候选日期</legend>
              <p className="text-sm text-muted-foreground">和原图逐位对照。只有确认它是到期日，才选用；否则请手填。</p>
              {[...(result.expiry ? [result.expiry] : []), ...result.candidates].map((candidate) => (
                <label key={candidate.date} className="flex items-start gap-2 rounded-md border border-border bg-card p-2">
                  <input type="radio" name="food-expiry-candidate" className="mt-1" disabled={busy}
                    checked={selectedDate === candidate.date} onChange={() => { setSelectedDate(candidate.date); setCheckedDate(false); }} />
                  <span className="min-w-0">
                    <span className="block">{candidate.date} · {result.expiry?.date === candidate.date ? "疑似到期日" : "需要核对日期含义"}</span>
                    <span className="block break-words text-xs text-muted-foreground">{candidate.evidence}</span>
                  </span>
                </label>
              ))}
              {selectedDate ? (
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" disabled={busy} checked={checkedDate} onChange={(event) => setCheckedDate(event.target.checked)} />
                  我已核对原图，确认这是到期日
                </label>
              ) : null}
              <Button type="button" disabled={busy || !selectedDate || !checkedDate || photos.length > room}
                onClick={() => { if (selectedDate && checkedDate) void apply(selectedDate); }}>填入确认的到期日</Button>
            </fieldset>
          ) : null}
          <Button type="button" variant="ghost" disabled={busy || photos.length > room} onClick={() => void apply(null)}>保留照片并手填</Button>
        </div>
      ) : null}
      {cropPhoto ? (
        <DateCropDialog source={cropPhoto.url} onClose={() => setCropPhoto(null)}
          onRecognize={(rect) => void recognize(false, { photo: cropPhoto, rect })}
          onAiRecognize={readAiConfig() ? (rect) => void recognize(true, { photo: cropPhoto, rect }) : undefined} />
      ) : null}
      {busy || message ? <p role="status" className="text-sm">{busy ? "正在处理…" : message}</p> : null}
    </section>
  );
}
