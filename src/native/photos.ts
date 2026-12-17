import { ActionSheet, ActionSheetButtonStyle } from "@capacitor/action-sheet";
import { Camera, EncodingType } from "@capacitor/camera";
import type { MediaResult } from "@capacitor/camera";
import { Capacitor } from "@capacitor/core";

const CANCEL_INDEX = 2;

export async function pickNativePhotos(room: number): Promise<File[]> {
  if (room <= 0) return [];
  const choice = await ActionSheet.showActions({
    title: "添加照片",
    cancelable: true,
    options: [
      { title: "拍照" },
      { title: "从相册选择" },
      { title: "取消", style: ActionSheetButtonStyle.Cancel },
    ],
  });
  if (choice.canceled || choice.index < 0 || choice.index === CANCEL_INDEX) return [];
  if (choice.index === 0) {
    try {
      const photo = await Camera.takePhoto({
        quality: 100,
        correctOrientation: true,
        encodingType: EncodingType.JPEG,
        saveToGallery: false,
        editable: "no",
      });
      return [await fileFromMedia(photo)];
    } catch (error) {
      if (isCancel(error)) return [];
      throw error;
    }
  }
  try {
    const picked = await Camera.chooseFromGallery({
      allowMultipleSelection: room > 1,
      limit: room,
      quality: 100,
      correctOrientation: true,
      editable: "no",
    });
    const files: File[] = [];
    for (const media of picked.results) files.push(await fileFromMedia(media));
    return files;
  } catch (error) {
    if (isCancel(error)) return [];
    throw error;
  }
}

// The scan flow goes straight to the camera instead of showing the attachment menu.
export async function takePhotoForScan(): Promise<{ file: File; uri: string | null } | null> {
  try {
    const photo = await Camera.takePhoto({
      quality: 100,
      correctOrientation: true,
      encodingType: EncodingType.JPEG,
      saveToGallery: false,
      editable: "no",
    });
    return { file: await fileFromMedia(photo), uri: photo.uri ?? null };
  } catch (error) {
    if (isCancel(error)) return null;
    throw error;
  }
}

export async function choosePhotoForScan(): Promise<{ file: File; uri: string | null } | null> {
  try {
    const picked = await Camera.chooseFromGallery({
      allowMultipleSelection: false,
      limit: 1,
      quality: 100,
      correctOrientation: true,
      editable: "no",
    });
    const photo = picked.results[0];
    return photo ? { file: await fileFromMedia(photo), uri: photo.uri ?? null } : null;
  } catch (error) {
    if (isCancel(error)) return null;
    throw error;
  }
}

export function nativePhotoError(error: unknown): string | null {
  const message = error instanceof Error ? error.message : "";
  if (isCancel(error)) return null;
  if (/denied access to camera/i.test(message)) return "需要相机权限才能拍照";
  if (/doesn't have a camera|Unable to resolve camera/i.test(message)) return "这台设备打不开相机，请从相册选择";
  if (/out of memory/i.test(message)) return "这张照片太大，请换一张小一些的";
  if (message.startsWith("请") || message.startsWith("这张") || message.startsWith("无法")) return message;
  return "照片没有打开";
}

async function fileFromMedia(media: MediaResult): Promise<File> {
  const path = media.webPath ?? (media.uri ? Capacitor.convertFileSrc(media.uri) : "");
  if (!path) throw new Error("这张照片没法打开");
  const response = await fetch(path);
  if (!response.ok) throw new Error("这张照片没法打开");
  const blob = await response.blob();
  const type = imageType(media, blob.type);
  const ext = type === "image/png" ? "png" : type === "image/webp" ? "webp" : "jpg";
  return new File([blob], `photo.${ext}`, { type });
}

function imageType(media: MediaResult, blobType: string): string {
  if (blobType.startsWith("image/")) return blobType;
  const format = media.metadata?.format?.toLowerCase();
  if (format === "png") return "image/png";
  if (format === "webp") return "image/webp";
  if (format === "gif") return "image/gif";
  if (format === "heic" || format === "heif") return "image/heic";
  return "image/jpeg";
}

function isCancel(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error ?? "");
  return /cancel/i.test(message);
}
