import { IDBFactory } from "fake-indexeddb";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { buildBackup, parseBackup } from "@/backup/format";
import { createEmptyItem } from "@/domain";

const memory = new Map<string, string>();
const localStorageMock = {
  getItem: (key: string) => memory.get(key) ?? null,
  setItem: (key: string, value: string) => {
    memory.set(key, value);
  },
  removeItem: (key: string) => {
    memory.delete(key);
  },
  clear: () => {
    memory.clear();
  },
  key: (index: number) => [...memory.keys()][index] ?? null,
  get length() {
    return memory.size;
  },
};

beforeEach(() => {
  memory.clear();
  vi.stubGlobal("localStorage", localStorageMock);
  vi.stubGlobal("indexedDB", new IDBFactory());
  vi.resetModules();
});

describe("local restore", () => {
  it("loads an older photoId and replaces records only through restoreSnapshot", async () => {
    memory.set(
      "weiyang:items",
      JSON.stringify([
        {
          id: "food-1",
          name: "牛奶",
          kind: "food",
          photoId: "old-photo",
          packExpiryDate: "2026-07-01",
          createdAt: "2026-06-01T00:00:00.000Z",
          updatedAt: "2026-06-01T00:00:00.000Z",
        },
      ]),
    );
    const db = await import("./db");
    await db.initializeStorage();
    expect(db.getSnapshot().items[0]?.attachments[0]?.id).toBe("old-photo");
    expect(db.getSnapshot().items[0]?.photoId).toBe("old-photo");

    const incoming = {
      ...createEmptyItem("appliance", "fan-1", "2026-06-02T00:00:00.000Z"),
      name: "电扇",
      purchaseDate: "2026-01-01",
      warrantyMonths: 12,
      attachments: [{ id: "receipt", createdAt: "2026-06-02T00:00:00.000Z", name: "收据.jpg" }],
      photoId: "receipt",
    };
    const file = buildBackup({
      items: [incoming],
      exports: [],
      rewriteIds: [],
      settings: { reminderLeads: [7, 0], lowStockMode: "doseDays", lowStockThreshold: 5 },
      exportedAt: "2026-06-02T00:00:00.000Z",
    });
    const parsed = parseBackup(file);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(db.getSnapshot().items.map((item) => item.id)).toEqual(["food-1"]);
    await db.restoreSnapshot({
      items: parsed.backup.items,
      exports: parsed.backup.exports,
      rewriteIds: parsed.backup.rewriteIds,
    });
    const settings = await import("./settings");
    settings.saveSettings(parsed.backup.settings);
    expect(db.getSnapshot().items.map((item) => item.name)).toEqual(["电扇"]);
    expect(db.getSnapshot().items[0]?.attachments[0]?.name).toBe("收据.jpg");
    expect(settings.getSettings().reminderLeads).toEqual([7, 0]);
    expect(settings.getSettings().lowStockThreshold).toBe(5);
    vi.resetModules();
    const reopened = await import("./db");
    await reopened.initializeStorage();
    expect(reopened.getSnapshot().items[0]?.name).toBe("电扇");
    expect(JSON.parse(memory.get("weiyang:items") ?? "[]")[0].name).toBe("牛奶");
  });
});
