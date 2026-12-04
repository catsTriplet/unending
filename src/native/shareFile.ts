import { Directory, Encoding, Filesystem } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";
import type { FileDelivery } from "./deliverFile";
import { nativeSafeFilename } from "./filenames";

export async function shareNativeTextFile(filename: string, contents: string): Promise<FileDelivery> {
  const written = await Filesystem.writeFile({
    path: nativeSafeFilename(filename),
    data: contents,
    directory: Directory.Cache,
    encoding: Encoding.UTF8,
  });
  if (!written.uri.startsWith("file:")) throw new Error("无法准备要分享的文件");
  try {
    await Share.share({
      title: filename,
      files: [written.uri],
      dialogTitle: "保存或打开",
    });
    return "shared";
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (/cancel/i.test(message)) return "cancelled";
    throw error instanceof Error ? error : new Error("文件没有交出去");
  }
}
