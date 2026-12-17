import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createEmptyItem } from "@/domain";
import { DEFAULT_SETTINGS } from "@/storage/settingsTypes";
import { addPhotos, deletePhoto, loadPhoto } from "@/photos/db";
import { buildBackup } from "./format";
import { includePhotos, prepareBackup, restoreBackup } from "./portable";

vi.mock("@/photos/db", () => ({
  loadPhoto: vi.fn(), addPhotos: vi.fn(), deletePhoto: vi.fn(),
}));

const now = "2026-12-17T00:00:00Z";
const photo = new Blob([new Uint8Array([255, 216, 255, 1])], { type: "image/jpeg" });
const file = buildBackup({
  items: [{ ...createEmptyItem("food", "item", now), name: "牛奶", photoId: "p" }],
  exports: [], rewriteIds: [], settings: DEFAULT_SETTINGS, exportedAt: now,
});

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal("createImageBitmap", vi.fn().mockResolvedValue({ close: vi.fn() }));
  vi.mocked(loadPhoto).mockResolvedValue(photo);
});
afterEach(() => vi.unstubAllGlobals());

it("keeps legacy imports metadata-only and rejects partial or duplicate records", async () => {
  expect((await prepareBackup(file)).photos.size).toBe(0);
  for (const bad of [null, file.items[0]]) {
    await expect(prepareBackup({ ...file, items: [...file.items, bad] })).rejects.toThrow();
  }
});

it("checks the whole portable backup before decoding images", async () => {
  const data = await includePhotos(file);
  await expect(prepareBackup({ ...data, version: 1 })).rejects.toThrow("版本");
  await expect(prepareBackup({ ...data, items: [] })).rejects.toThrow("校验");
  await expect(prepareBackup({ ...data, photos: [] })).rejects.toThrow("校验");
  expect(createImageBitmap).not.toHaveBeenCalled();
  const pending = await prepareBackup(JSON.parse(JSON.stringify(data)));
  expect(await pending.photos.get("p")?.arrayBuffer()).toEqual(await photo.arrayBuffer());
});

it("stops if source bytes are missing or a photo cannot be decoded", async () => {
  vi.mocked(loadPhoto).mockResolvedValueOnce(null);
  await expect(includePhotos(file)).rejects.toThrow("缺失");
  vi.mocked(createImageBitmap).mockRejectedValueOnce(new Error());
  await expect(prepareBackup(await includePhotos(file))).rejects.toThrow("无法读取");
});

it("does not overwrite existing photos or commit after a storage failure", async () => {
  const backup = await prepareBackup(await includePhotos(file));
  const commit = vi.fn();
  vi.mocked(loadPhoto).mockResolvedValueOnce(new Blob(["bad"]));
  await expect(restoreBackup(backup, commit)).rejects.toThrow("冲突");
  expect(addPhotos).not.toHaveBeenCalled();
  vi.mocked(loadPhoto).mockResolvedValueOnce(null);
  vi.mocked(addPhotos).mockRejectedValueOnce(new Error("quota"));
  await expect(restoreBackup(backup, commit)).rejects.toThrow("quota");
  expect(commit).not.toHaveBeenCalled();
  await restoreBackup(backup, commit);
  expect(commit).toHaveBeenCalledOnce();
  expect(addPhotos).toHaveBeenCalledOnce();
});

it("removes only newly written photos if records cannot be saved", async () => {
  const backup = await prepareBackup(await includePhotos(file));
  vi.mocked(loadPhoto).mockResolvedValueOnce(null);
  await expect(restoreBackup(backup, () => { throw new Error(); })).rejects.toThrow("空间");
  expect(deletePhoto).toHaveBeenCalledWith("p");
});
