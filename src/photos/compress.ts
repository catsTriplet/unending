import { photoRejectReason } from "./limits";

const MAX_EDGE = 1280;

export async function compressImage(file: File): Promise<Blob> {
  const reason = photoRejectReason({ type: file.type, size: file.size });
  if (reason) throw new Error(reason);
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("这张照片没法在浏览器里打开，请换一张 JPG 或 PNG");
  }
  try {
    const longEdge = Math.max(bitmap.width, bitmap.height);
    const scale = longEdge > MAX_EDGE ? MAX_EDGE / longEdge : 1;
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("无法处理这张照片");
    context.drawImage(bitmap, 0, 0, width, height);
    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((result) => resolve(result), "image/jpeg", 0.85);
    });
    if (!blob) throw new Error("无法处理这张照片");
    return blob;
  } finally {
    bitmap.close();
  }
}
