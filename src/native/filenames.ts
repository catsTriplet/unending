/** ASCII file name so Android can see the extension and pick a MIME type. */
export function nativeSafeFilename(filename: string): string {
  const dot = filename.lastIndexOf(".");
  const ext = dot >= 0 ? filename.slice(dot).toLowerCase().replace(/[^.a-z0-9]/g, "") : "";
  const stem = (dot >= 0 ? filename.slice(0, dot) : filename).replace(/[^\w.-]+/g, "-").replace(/^-+|-+$/g, "");
  return `weiyang-${stem || "export"}${ext}`;
}
