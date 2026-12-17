import type { AppSettings } from "@/storage/settingsTypes";
import { normalizeSettings } from "@/storage/settingsModel";
import { normalizeExportKey, normalizeIdList, normalizeItem } from "@/storage/model";
import type { ExportKey, Item } from "@/domain";

export const BACKUP_FORMAT = "weiyang-backup";
export const BACKUP_VERSION = 1;

export interface BackupAttachment {
  id: string;
  itemId: string;
  createdAt: string;
  name: string;
  mediaType: "image/jpeg";
}

export interface BackupFile {
  format: typeof BACKUP_FORMAT;
  version: typeof BACKUP_VERSION;
  exportedAt: string;
  items: Item[];
  exports: ExportKey[];
  rewriteIds: string[];
  settings: AppSettings;
  attachments: BackupAttachment[];
}

export interface RestoredBackup {
  items: Item[];
  exports: ExportKey[];
  rewriteIds: string[];
  settings: AppSettings;
  attachmentCount: number;
}

export type ParseBackupResult =
  | { ok: true; backup: RestoredBackup }
  | { ok: false; message: string };

export function buildBackup(input: {
  items: readonly Item[];
  exports: readonly ExportKey[];
  rewriteIds: readonly string[];
  settings: AppSettings;
  exportedAt: string;
}): BackupFile {
  const items = input.items.flatMap((item) => {
    const normalized = normalizeItem(item);
    return normalized ? [normalized] : [];
  });
  const exports = input.exports.flatMap((key) => {
    const normalized = normalizeExportKey(key);
    return normalized ? [normalized] : [];
  });
  const attachments: BackupAttachment[] = items.flatMap((item) =>
    item.attachments.map((attachment) => ({
      id: attachment.id,
      itemId: item.id,
      createdAt: attachment.createdAt,
      name: attachment.name,
      mediaType: "image/jpeg" as const,
    })),
  );
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: input.exportedAt,
    items,
    exports,
    rewriteIds: input.rewriteIds.filter((id) => typeof id === "string"),
    settings: normalizeSettings(input.settings),
    attachments,
  };
}

export function parseBackup(raw: unknown): ParseBackupResult {
  if (!raw || typeof raw !== "object") return { ok: false, message: "这不是未央的备份文件" };
  const value = raw as Record<string, unknown>;
  if (value.format !== BACKUP_FORMAT) return { ok: false, message: "这不是未央的备份文件" };
  if (value.version !== BACKUP_VERSION) {
    if (typeof value.version === "number" && value.version > BACKUP_VERSION) {
      return { ok: false, message: "这份备份来自较新的未央，请先更新后再导入" };
    }
    return { ok: false, message: "这份备份的版本无法读取" };
  }
  if (!Array.isArray(value.items)) return { ok: false, message: "这份备份里没有记录" };

  const meta = attachmentMetaByItem(value.attachments);
  const items = value.items.flatMap((item) => {
    const normalized = normalizeItem(attachMeta(item, meta));
    return normalized ? [normalized] : [];
  });
  if (items.length !== value.items.length || new Set(items.map(item => item.id)).size !== items.length) {
    return { ok: false, message: "这份备份里的记录无法读取" };
  }
  const exports = Array.isArray(value.exports)
    ? value.exports.flatMap((key) => {
        const normalized = normalizeExportKey(key);
        return normalized ? [normalized] : [];
      })
    : [];
  return {
    ok: true,
    backup: {
      items,
      exports,
      rewriteIds: normalizeIdList(value.rewriteIds),
      settings: normalizeSettings(value.settings),
      attachmentCount: items.reduce((count, item) => count + item.attachments.length, 0),
    },
  };
}

function attachmentMetaByItem(raw: unknown): Map<string, { id: string; createdAt: string; name: string }[]> {
  const map = new Map<string, { id: string; createdAt: string; name: string }[]>();
  if (!Array.isArray(raw)) return map;
  for (const entry of raw) {
    if (!entry || typeof entry !== "object") continue;
    const value = entry as Partial<BackupAttachment>;
    if (typeof value.itemId !== "string" || typeof value.id !== "string") continue;
    const list = map.get(value.itemId) ?? [];
    list.push({
      id: value.id,
      createdAt: typeof value.createdAt === "string" ? value.createdAt : "",
      name: typeof value.name === "string" ? value.name : "",
    });
    map.set(value.itemId, list);
  }
  return map;
}

function attachMeta(raw: unknown, meta: Map<string, { id: string; createdAt: string; name: string }[]>): unknown {
  if (!raw || typeof raw !== "object") return raw;
  const item = raw as Record<string, unknown>;
  if (Array.isArray(item.attachments) && item.attachments.length > 0) return item;
  if (typeof item.id !== "string") return item;
  const extra = meta.get(item.id);
  if (!extra?.length) return item;
  return {
    ...item,
    attachments: extra.map((attachment) => ({
      id: attachment.id,
      createdAt: attachment.createdAt,
      name: attachment.name,
    })),
  };
}
