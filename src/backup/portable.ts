import { parseBackup, type BackupFile, type RestoredBackup } from "./format";
import { MAX_PHOTO_BYTES } from "@/photos/limits";
import { loadPhoto, addPhotos, deletePhoto } from "@/photos/db";

export const MAX_BACKUP_BYTES = 24 * 1024 * 1024;
export type PendingBackup = RestoredBackup & { photos: Map<string, Blob> };

async function digest(text: string) {
  if (!crypto.subtle) throw new Error("照片备份需要在应用、HTTPS 或 localhost 中打开");
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(hash), n => n.toString(16).padStart(2, "0")).join("");
}

async function encode(blob: Blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  if (bytes[0] !== 255 || bytes[1] !== 216 || bytes[2] !== 255) throw new Error("照片格式异常");
  let binary = "";
  for (let i = 0; i < bytes.length; i += 8192) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  }
  return btoa(binary);
}

function checkSize(size: number) {
  if (size > MAX_BACKUP_BYTES) throw new Error("备份超过 24 MB，请选择不含照片的备份");
}

export async function includePhotos(file: BackupFile) {
  const photos: { id: string; data: string }[] = [];
  let size = new Blob([JSON.stringify(file)]).size;
  for (const id of new Set(file.attachments.map(a => a.id))) {
    const blob = await loadPhoto(id);
    if (!blob) throw new Error("本机有照片缺失。请补齐照片，或关闭「包含照片」后导出");
    if (blob.size > MAX_PHOTO_BYTES) throw new Error("单张照片超过 12 MB");
    size += 4 * Math.ceil(blob.size / 3);
    checkSize(size);
    photos.push({ id, data: await encode(blob) });
  }
  const payload = { ...file, version: 2, photos };
  const json = JSON.stringify(payload);
  checkSize(new Blob([json]).size + 80);
  return { ...payload, sha256: await digest(json) };
}

export async function prepareBackup(raw: unknown): Promise<PendingBackup> {
  const photos = new Map<string, Blob>();
  let entries: unknown = null;
  if (raw && typeof raw === "object" && "version" in raw && raw.version === 1 &&
      ("sha256" in raw || "photos" in raw)) throw new Error("备份版本与内容不符");
  if (raw && typeof raw === "object" && "version" in raw && raw.version === 2) {
    const { sha256, ...payload } = raw as Record<string, unknown>;
    if (typeof sha256 !== "string" || sha256 !== await digest(JSON.stringify(payload))) {
      throw new Error("备份校验失败，文件可能已损坏");
    }
    if (!Array.isArray(payload.photos)) throw new Error("备份中缺少照片列表");
    entries = payload.photos;
    raw = { ...payload, version: 1 };
  }
  const result = parseBackup(raw);
  if (!result.ok) throw new Error(result.message);
  if (Array.isArray(entries)) {
    const missing = new Set(result.backup.items.flatMap(item => item.attachments.map(a => a.id)));
    for (const entry of entries) {
      if (!entry || !missing.delete(entry.id) || typeof entry.data !== "string" ||
          entry.data.length > MAX_PHOTO_BYTES * 4 / 3 || !entry.data.startsWith("/9j/")) {
        throw new Error("照片内容或归属异常");
      }
      try {
        const bytes = Uint8Array.from(atob(entry.data), c => c.charCodeAt(0));
        const blob = new Blob([bytes], { type: "image/jpeg" });
        const bitmap = await createImageBitmap(blob);
        bitmap.close();
        photos.set(entry.id, blob);
      } catch {
        throw new Error("备份中的照片无法读取");
      }
    }
    if (missing.size) throw new Error("备份中的照片不完整");
  }
  return { ...result.backup, photos };
}

// Never overwrite an existing photo. Re-importing the same backup reuses matching bytes.
export async function restoreBackup(backup: PendingBackup, commit: () => void) {
  const additions = new Map<string, Blob>();
  for (const [id, blob] of backup.photos) {
    const current = await loadPhoto(id);
    if (!current) additions.set(id, blob);
    else if (current.size !== blob.size || await encode(current) !== await encode(blob)) {
      throw new Error("照片与本机文件冲突，未替换记录");
    }
  }
  if (additions.size) await addPhotos(additions);
  try {
    commit();
  } catch {
    await Promise.allSettled([...additions.keys()].map(id => deletePhoto(id)));
    throw new Error("无法保存备份，请检查设备剩余空间");
  }
}
