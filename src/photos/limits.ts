export const MAX_PHOTO_BYTES = 12 * 1024 * 1024;

export function photoRejectReason(file: { type: string; size: number }): string | null {
  if (!file.type.startsWith("image/")) return "请选择图片";
  if (!Number.isFinite(file.size) || file.size < 0) return "请选择图片";
  if (file.size > MAX_PHOTO_BYTES) return "这张照片太大，请换一张小一些的";
  return null;
}
