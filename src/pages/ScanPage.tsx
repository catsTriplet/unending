import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useNavigationType } from "react-router-dom";
import { useNow } from "@/clock";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/toast";
import { attachmentName, createEmptyItem, generateEvents, kindLabel, isDateString, validateItem } from "@/domain";
import type { ItemKind } from "@/domain";
import { isNativeApp } from "@/native/platform";
import { photoRejectReason } from "@/photos/limits";
import { compressImage } from "@/photos/compress";
import { scanExpiry } from "@/scan/expiryScan";
import type { DateCandidate } from "@/scan/expiryScan";
import { saveItem } from "@/storage/db";
import { getSettings } from "@/storage/settings";

const SCAN_KINDS = ["food", "cosmetic", "medicine", "appliance"] as const;
type ScanKind = (typeof SCAN_KINDS)[number];
const dateKey = {
  food: "packExpiryDate",
  cosmetic: "unopenedExpiryDate",
  medicine: "typedExpiryDate",
  appliance: "warrantyEndDate",
} as const satisfies Partial<Record<ItemKind, string>>;

const candidateLabel: Record<DateCandidate["kind"], string> = {
  expiry: "有效期", bestBefore: "最佳食用期", unknown: "日期用途不明",
};

export function ScanPage() {
  const now = useNow();
  const navigate = useNavigate();
  const location = useLocation();
  const navigationType = useNavigationType();
  const toast = useToast();
  const fileInput = useRef<HTMLInputElement>(null);
  const saving = useRef(false);
  const mounted = useRef(true);
  const scanning = useRef(false);
  const launchedFromHome = useRef(false);
  const [image, setImage] = useState<{ photo: File; preview: string } | null>(null);
  const photo = image?.photo;
  const preview = image?.preview;
  const [busy, setBusy] = useState<"camera" | "gallery" | "scan" | "save" | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [name, setName] = useState("");
  const [notes, setNotes] = useState("");
  const [kind, setKind] = useState<ScanKind>("food");
  const [date, setDate] = useState<string | null>(null);
  const [candidates, setCandidates] = useState<DateCandidate[]>([]);
  const native = isNativeApp();

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  useEffect(() => {
    if (preview) return () => URL.revokeObjectURL(preview);
  }, [preview]);

  const preparePhoto = useCallback(async (file: File, uri: string | null) => {
    const reason = photoRejectReason(file);
    if (reason) { setError(reason); return; }
    setImage({ photo: file, preview: URL.createObjectURL(file) });
    setDate(null);
    setCandidates([]);
    if (!uri) {
      setNotice(native ? "这张照片无法自动识别，请选日期。" : "网页预览不识别照片，请选日期。");
      return;
    }
    setBusy("scan");
    try {
      const { recognizePhoto } = await import("@/scan/nativeRecognition");
      const result = scanExpiry(await recognizePhoto(uri));
      if (!mounted.current) return;
      setCandidates(result.candidates);
      setDate(result.selected);
      setNotice(result.selected ? "识别到有效期，请核对后保存。"
        : result.candidates.length ? "请选择正确的日期，或用日期选择器。"
        : "没读到有效期，照片已保留，请选日期。");
    } catch {
      if (mounted.current) setNotice("识别没有完成，照片已保留，请选日期。");
    }
  }, [native]);

  const takePhoto = useCallback(async (returnHomeOnCancel = false, source: "camera" | "gallery" = "camera") => {
    if (!native) { fileInput.current?.click(); return; }
    if (scanning.current) return;
    scanning.current = true;
    setBusy(source);
    setError("");
    try {
      const { takePhotoForScan, choosePhotoForScan } = await import("@/native/photos");
      if (!mounted.current) return;
      const capture = await (source === "camera" ? takePhotoForScan() : choosePhotoForScan());
      if (!mounted.current) return;
      if (capture) await preparePhoto(capture.file, capture.uri);
      else if (returnHomeOnCancel) void navigate(-1);
    } catch (failure) {
      const { nativePhotoError } = await import("@/native/photos");
      if (mounted.current) setError(nativePhotoError(failure) ?? "");
    } finally {
      scanning.current = false;
      if (mounted.current) setBusy(null);
    }
  }, [native, navigate, preparePhoto]);

  useEffect(() => {
    // Only a fresh tap on the camera shortcut opens the camera. Back/forward/reload must
    // never reopen it, and React StrictMode must not invoke it twice.
    if (!native || navigationType !== "PUSH" || location.state?.openCamera !== true || launchedFromHome.current) return;
    launchedFromHome.current = true;
    void takePhoto(true);
  }, [location.state, native, navigationType, takePhoto]);

  const dateLabel = kind === "appliance" ? "保修截止日" : "到期日";

  async function save() {
    if (!photo || !date || scanning.current || saving.current) return;
    const settings = getSettings();
    const timestamp = new Date().toISOString();
    const item = {
      ...createEmptyItem(kind, crypto.randomUUID(), timestamp),
      name: name.trim() || "未命名物品",
      notes: notes.trim(),
      reminderLeads: [...settings.reminderLeads],
      lowStockMode: settings.lowStockMode,
      lowStockThreshold: settings.lowStockThreshold,
      [dateKey[kind]]: date,
    };
    const message = validateItem(item);
    if (message) { setError(message); return; }
    saving.current = true;
    setError("");
    setBusy("save");
    const photoId = crypto.randomUUID();
    try {
      const blob = await compressImage(photo);
      item.attachments = [{ id: photoId, createdAt: timestamp, name: attachmentName(photo.name) }];
      item.photoId = photoId;
      await saveItem(item, now.today, now.time, generateEvents(item, now.today, now.time).length > 0, { id: photoId, blob });
      if (mounted.current) {
        toast("已记下 · 保存在这台设备上");
        navigate(`/items/${item.id}`, { replace: true });
      }
    } catch {
      if (mounted.current) setError("没有保存成功。照片还在这页，请稍后重试。");
    } finally {
      saving.current = false;
      if (mounted.current) setBusy(null);
    }
  }

  return (
    <div className="mx-auto grid max-w-sm gap-4 pt-3">
      <header>
        <Link to="/" className="inline-flex min-h-11 items-center text-sm font-medium text-primary">返回首页</Link>
        <h1 className="text-2xl font-bold tracking-tight">{photo ? "核对日期" : "拍照添加"}</h1>
        {!photo ? <p className="mt-1 text-sm text-muted-foreground">把包装上的日期拍清楚。照片只留在这台设备上。</p> : null}
      </header>
      <input
        ref={fileInput}
        type="file"
        accept="image/*"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) { setError(""); void preparePhoto(file, null); }
        }}
      />
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" className="h-11" variant={photo ? "outline" : "default"} disabled={busy !== null} onClick={() => void takePhoto()}>
          {busy === "camera" ? "正在打开相机…" : busy === "scan" ? "正在读日期…" : photo ? (native ? "重拍" : "换一张") : (native ? "打开相机" : "选择照片")}
        </Button>
        {native ? <Button type="button" className="h-11" variant="outline" disabled={busy !== null} onClick={() => void takePhoto(false, "gallery")}>从相册选</Button> : null}
        {busy !== "save" && !photo ? <Link to="/items/new" className="py-2 text-sm text-primary">手动添加</Link> : null}
      </div>
      {photo ? (
        <section aria-label="确认记录" className="grid gap-3 border-t pt-3">
          {preview ? <img src={preview} alt="此次拍摄的包装" className="h-40 w-full rounded-lg bg-muted object-contain" /> : null}
          <p className="rounded-md border-l-2 border-primary/65 bg-muted px-3 py-2 text-sm text-muted-foreground" aria-live="polite">{busy === "scan" ? "正在读日期…" : notice}</p>
          <label className="grid min-w-0 gap-1 text-sm font-medium">
            {date ? dateLabel : `选择${dateLabel}`}
            <Input
              type="date"
              aria-label={dateLabel}
              className="h-12 w-full min-w-0 text-base"
              value={date ?? ""}
              disabled={busy !== null}
              onChange={(event) => {
                const value = event.currentTarget.value;
                setDate(isDateString(value) && event.currentTarget.validity.valid ? value : null);
              }}
            />
          </label>
          {candidates.length > 1 || (candidates.length === 1 && candidates[0].kind !== "expiry") ? (
            <div className="grid gap-1.5">
              {candidates.map((candidate) => (
                <button
                  key={candidate.date}
                  type="button"
                  disabled={busy !== null}
                  aria-pressed={candidate.date === date}
                  className="rounded-md border border-border px-3 py-2 text-left text-sm aria-pressed:border-primary"
                  onClick={() => setDate(candidate.date)}
                >
                  {candidate.date} · {candidateLabel[candidate.kind]}
                  <span className="block break-words text-xs text-muted-foreground">{candidate.source}</span>
                </button>
              ))}
            </div>
          ) : null}
          <fieldset disabled={busy !== null} className="grid min-w-0 gap-3">
            <legend className="sr-only">可修改的记录内容</legend>
            <label className="grid gap-1 text-sm">
              品名（可选）
              <Input value={name} placeholder="未命名物品" onChange={(event) => setName(event.target.value)} />
            </label>
            <label className="grid gap-1 text-sm">
              分类
              <select className="h-10 rounded-md border border-input bg-background px-3" value={kind}
                onChange={(event) => setKind(event.target.value as ScanKind)}>
                {SCAN_KINDS.map((entry) => <option key={entry} value={entry}>{kindLabel(entry)}</option>)}
              </select>
            </label>
            <label className="grid gap-1 text-sm">
              备注（可选）
              <textarea className="min-h-14 resize-y rounded-md border border-input bg-card p-2 text-base" value={notes} onChange={(event) => setNotes(event.target.value)} />
            </label>
          </fieldset>
          <Button type="button" className="h-11" disabled={!date || busy !== null} onClick={() => void save()}>
            {busy === "save" ? "正在保存…" : "保存"}
          </Button>
        </section>
      ) : null}
      {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
    </div>
  );
}
