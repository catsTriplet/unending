import { Capacitor, registerPlugin } from "@capacitor/core";
import { photoRejectReason } from "./limits";

const MAX_EDGE = 1280;
export const SCAN_EDGE = 3072;
const decoder = registerPlugin<{ jpeg(options: { image: string; maxEdge: number }): Promise<{ image: string }> }>("PhotoDecode");

async function decodeNative(file: Blob, maxEdge: number): Promise<Blob> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("无法读取照片"));
    reader.onerror = () => reject(new Error("无法读取照片"));
    reader.readAsDataURL(file);
  });
  try {
    const { image } = await decoder.jpeg({ image: dataUrl.slice(dataUrl.indexOf(",") + 1), maxEdge });
    const binary = atob(image);
    const buffer = Uint8Array.from(binary, (character) => character.charCodeAt(0));
    return new Blob([buffer], { type: "image/jpeg" });
  } catch {
    throw new Error("这张照片无法在设备上解码，请换一张 JPG 或 PNG");
  }
}

export async function compressImage(file: Blob, maxEdge = MAX_EDGE): Promise<Blob> {
  const reason = photoRejectReason({ type: file.type, size: file.size });
  if (reason) throw new Error(reason);
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    if (Capacitor.isNativePlatform()) return decodeNative(file, maxEdge);
    throw new Error("这张照片没法在浏览器里打开，请换一张 JPG 或 PNG");
  }
  try {
    const longEdge = Math.max(bitmap.width, bitmap.height);
    const scale = longEdge > maxEdge ? maxEdge / longEdge : 1;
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
