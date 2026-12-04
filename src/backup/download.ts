import { deliverTextFile } from "@/native/deliverFile";
import type { FileDelivery } from "@/native/deliverFile";

const MAX_BACKUP_BYTES = 1_500_000;

export type { FileDelivery };

export function downloadJson(filename: string, data: unknown): Promise<FileDelivery> {
  const json = JSON.stringify(data, null, 2);
  return deliverTextFile(filename, json, "application/json;charset=utf-8");
}

export async function readJsonFile(file: File): Promise<unknown> {
  if (file.size > MAX_BACKUP_BYTES) throw new Error("这份备份文件太大");
  const text = await file.text();
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new Error("这个文件不是 JSON");
  }
}
