import type { Attachment, Item } from "./types";

export const MAX_ATTACHMENTS = 8;

function cleanId(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const id = value.trim();
  if (!id || id.length > 80 || /[\s/\\]/.test(id)) return null;
  return id;
}

function withoutControls(value: string): string {
  let out = "";
  for (const char of value) out += char.charCodeAt(0) < 32 ? " " : char;
  return out;
}

export function attachmentName(name: string): string {
  const base = name.split(/[/\\]/).pop() ?? "";
  return withoutControls(base).replace(/\s+/g, " ").trim().slice(0, 80);
}

function attachmentFromUnknown(raw: unknown, fallbackCreatedAt: string): Attachment | null {
  if (!raw || typeof raw !== "object") return null;
  const value = raw as Partial<Attachment>;
  const id = cleanId(value.id);
  if (!id) return null;
  const createdAt = typeof value.createdAt === "string" && value.createdAt.trim()
    ? value.createdAt.trim().slice(0, 40)
    : fallbackCreatedAt;
  const name = typeof value.name === "string" ? attachmentName(value.name) : "";
  return { id, createdAt, name };
}

/**
 * Turn stored photo metadata into a short list.
 * A record that only has the older single photoId becomes one attachment.
 */
export function normalizeAttachments(rawList: unknown, legacyPhotoId: unknown, fallbackCreatedAt: string): Attachment[] {
  const list: Attachment[] = [];
  const seen = new Set<string>();
  const push = (attachment: Attachment) => {
    if (seen.has(attachment.id) || list.length >= MAX_ATTACHMENTS) return;
    seen.add(attachment.id);
    list.push(attachment);
  };
  if (Array.isArray(rawList)) {
    for (const raw of rawList) {
      const attachment = attachmentFromUnknown(raw, fallbackCreatedAt);
      if (attachment) push(attachment);
    }
  }
  const legacy = cleanId(legacyPhotoId);
  if (legacy && !seen.has(legacy)) {
    list.unshift({ id: legacy, createdAt: fallbackCreatedAt, name: "" });
    if (list.length > MAX_ATTACHMENTS) list.pop();
  }
  return list;
}

export function withAttachments(item: Item, attachments: readonly Attachment[]): Item {
  const next = normalizeAttachments(attachments, null, item.updatedAt);
  return { ...item, attachments: next, photoId: next[0]?.id ?? null };
}
