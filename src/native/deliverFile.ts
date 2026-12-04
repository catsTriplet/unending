import { isNativeApp } from "./platform";

export type FileDelivery = "downloaded" | "shared" | "cancelled";

export async function deliverTextFile(filename: string, contents: string, mime: string): Promise<FileDelivery> {
  if (!isNativeApp()) {
    downloadBlob(filename, new Blob([contents], { type: mime }));
    return "downloaded";
  }
  const { shareNativeTextFile } = await import("./shareFile");
  return shareNativeTextFile(filename, contents);
}

function downloadBlob(filename: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}
