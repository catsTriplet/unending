import { IDBFactory } from "fake-indexeddb";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createEmptyItem } from "@/domain";

const today = "2026-12-11";
const timestamp = today + "T08:00:00Z";
const itemWithPhoto = (id: string, photoId: string) => ({
  ...createEmptyItem("food", id, timestamp),
  name: "牛奶",
  packExpiryDate: "2027-12-01",
  photoId,
  attachments: [{ id: photoId, name: "包装.jpg", createdAt: timestamp }],
});

beforeEach(() => {
  vi.stubGlobal("indexedDB", new IDBFactory());
  vi.stubGlobal("localStorage", { getItem: () => null, removeItem: () => undefined });
  vi.resetModules();
});

describe("record and photo transaction", () => {
  it("reopens the saved date and photo from storage, not prior in-memory state", async () => {
    const db = await import("./db");
    const blob = new Blob(["test photo"], { type: "image/jpeg" });
    await db.saveItem(itemWithPhoto("item", "photo"), today, "08:00", true, { id: "photo", blob });
    vi.resetModules();
    const reopened = await import("./db");
    expect(reopened.getSnapshot().items).toHaveLength(0);
    await reopened.initializeStorage();
    expect(reopened.getSnapshot().items[0]).toMatchObject({ id: "item", packExpiryDate: "2027-12-01", photoId: "photo" });
    expect(reopened.getSnapshot().rewriteIds).toEqual(["item"]);
    const { loadPhoto } = await import("@/photos/db");
    expect(await (await loadPhoto("photo"))?.text()).toBe("test photo");
  });

  it("upgrades the version-1 photo store without dropping existing photo bytes", async () => {
    const legacy = itemWithPhoto("legacy", "legacy-photo");
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => key === "weiyang:items" ? JSON.stringify([legacy]) : null,
    });
    await new Promise<void>((resolve, reject) => {
      const open = indexedDB.open("weiyang", 1);
      open.onupgradeneeded = () => {
        open.result.createObjectStore("photos").add(new Blob(["old JPEG"]), "legacy-photo");
      };
      open.onerror = () => reject(open.error);
      open.onsuccess = () => { open.result.close(); resolve(); };
    });
    const db = await import("./db");
    await db.initializeStorage();
    expect(db.getSnapshot().items[0]?.photoId).toBe("legacy-photo");
    const { loadPhoto } = await import("@/photos/db");
    expect(await (await loadPhoto("legacy-photo"))?.text()).toBe("old JPEG");
  });

  it("archives and restores an item without dropping its photo or changing its date", async () => {
    const db = await import("./db");
    const { loadPhoto } = await import("@/photos/db");
    const item = itemWithPhoto("archive-item", "archive-photo");
    await db.saveItem(item, today, "08:00", true, { id: "archive-photo", blob: new Blob(["retained"]) });
    await db.setItemArchived(item.id, true, timestamp);
    vi.resetModules();
    const reopened = await import("./db");
    await reopened.initializeStorage();
    expect(reopened.getSnapshot().items[0]).toMatchObject({ closedAt: timestamp, packExpiryDate: "2027-12-01" });
    expect(await (await loadPhoto("archive-photo"))?.text()).toBe("retained");
    await reopened.setItemArchived(item.id, false, timestamp);
    expect(reopened.getSnapshot().items[0]).toMatchObject({ closedAt: null, photoId: "archive-photo" });
  });

  it("rolls back the record if the photo write fails after the record write has been queued", async () => {
    const db = await import("./db");
    const { loadPhoto, savePhoto } = await import("@/photos/db");
    await savePhoto("exists", new Blob(["original"]));
    const onChange = vi.fn();
    db.subscribe(onChange);
    await expect(db.saveItem(itemWithPhoto("failed", "exists"), today, "08:00", true,
      { id: "exists", blob: new Blob(["replacement"]) })).rejects.toMatchObject({ name: "ConstraintError" });
    expect(onChange).not.toHaveBeenCalled();
    expect(db.getSnapshot().items).toHaveLength(0);
    vi.resetModules();
    const reopened = await import("./db");
    await reopened.initializeStorage();
    expect(reopened.getSnapshot()).toEqual({ items: [], exports: [], rewriteIds: [] });
    expect(await (await loadPhoto("exists"))?.text()).toBe("original");
  });

  it("preserves both consecutive saves and runs after a failed write", async () => {
    const db = await import("./db");
    const blob = new Blob(["test"]);
    const outcomes = await Promise.allSettled([
      db.saveItem(itemWithPhoto("a", "a"), today, "08:00", true, { id: "a", blob }),
      db.saveItem(itemWithPhoto("failed", "a"), today, "08:00", true, { id: "a", blob }),
      db.saveItem(itemWithPhoto("b", "b"), today, "08:00", true, { id: "b", blob }),
    ]);
    expect(outcomes.map(({ status }) => status)).toEqual(["fulfilled", "rejected", "fulfilled"]);
    expect(db.getSnapshot().items.map(({ id }) => id)).toEqual(["b", "a"]);
    await db.removeItem("a");
    const { loadPhoto } = await import("@/photos/db");
    expect(await loadPhoto("a")).toBeNull();
    expect(await loadPhoto("b")).not.toBeNull();
    await db.clearRecords();
    expect(await loadPhoto("b")).toBeNull();
  });
});
