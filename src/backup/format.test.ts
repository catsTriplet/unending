import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { createEmptyItem } from "@/domain";
import type { Item } from "@/domain";
import { normalizeItem } from "@/storage/model";
import { DEFAULT_SETTINGS } from "@/storage/settingsTypes";
import { BACKUP_VERSION, buildBackup, parseBackup } from "./format";

const NOW = "2026-06-01T08:00:00.000Z";

function medicine(): Item {
  return {
    ...createEmptyItem("medicine", "med-1", NOW),
    name: "维生素C",
    doseAmount: 1,
    doseUnit: "片",
    timeSlots: ["08:00", "20:00"],
    stock: 9,
    typedExpiryDate: "2026-12-01",
    checkIns: [
      { localDate: "2026-06-01", timeSlot: "08:00", deductedDose: 1, checkedAt: "2026-06-01T08:01:00.000Z" },
    ],
    attachments: [{ id: "photo-med", createdAt: NOW, name: "药盒.jpg" }],
    photoId: "photo-med",
    updatedAt: NOW,
  };
}

describe("backup format", () => {
  it("round-trips items, dose marks, stock, settings, and attachment metadata without image bytes", () => {
    const reminder = {
      ...createEmptyItem("reminder", "rem-1", NOW),
      name: "交电费",
      reminderDate: "2026-06-10",
      reminderTime: "18:30",
      attachments: [{ id: "photo-bill", createdAt: NOW, name: "账单.jpg" }],
      photoId: "photo-bill",
    };
    const file = buildBackup({
      items: [medicine(), reminder],
      exports: [{ itemId: "med-1", kind: "dose", date: "2026-06-01", time: "20:00" }],
      rewriteIds: ["rem-1"],
      settings: { visibleCategories: [], reminderLeads: [7], lowStockMode: "remainingTimes", lowStockThreshold: 2 },
      exportedAt: NOW,
    });
    expect(file.format).toBe("weiyang-backup");
    expect(file.version).toBe(BACKUP_VERSION);
    const json = JSON.stringify(file);
    expect(json).not.toMatch(/data:image|base64|"bytes"|"blob"/);
    expect(file.attachments).toEqual([
      { id: "photo-med", itemId: "med-1", createdAt: NOW, name: "药盒.jpg", mediaType: "image/jpeg" },
      { id: "photo-bill", itemId: "rem-1", createdAt: NOW, name: "账单.jpg", mediaType: "image/jpeg" },
    ]);
    for (const attachment of file.attachments) {
      expect(Object.keys(attachment).sort()).toEqual(["createdAt", "id", "itemId", "mediaType", "name"]);
    }

    const parsed = parseBackup(JSON.parse(json) as unknown);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const med = parsed.backup.items.find((item) => item.id === "med-1");
    expect(med?.stock).toBe(9);
    expect(med?.checkIns).toEqual(medicine().checkIns);
    expect(med?.attachments).toEqual(medicine().attachments);
    expect(med?.photoId).toBe("photo-med");
    expect(parsed.backup.items.find((item) => item.kind === "reminder")?.reminderDate).toBe("2026-06-10");
    expect(parsed.backup.settings).toEqual({ visibleCategories: [], reminderLeads: [7], lowStockMode: "remainingTimes", lowStockThreshold: 2 });
    expect(parsed.backup.exports).toEqual([{ itemId: "med-1", kind: "dose", date: "2026-06-01", time: "20:00" }]);
    expect(parsed.backup.rewriteIds).toEqual(["rem-1"]);
    expect(parsed.backup.attachmentCount).toBe(2);
  });

  it("migrates an older record that only stored photoId", () => {
    const legacy = {
      id: "food-1",
      name: "牛奶",
      kind: "food",
      photoId: "photo-1",
      openedDate: "2026-01-01",
      openedPlusDays: 7,
      createdAt: NOW,
      updatedAt: "2026-06-02T00:00:00.000Z",
    };
    const migrated = normalizeItem(legacy);
    expect(migrated?.photoId).toBe("photo-1");
    expect(migrated?.attachments).toEqual([
      { id: "photo-1", createdAt: "2026-06-02T00:00:00.000Z", name: "" },
    ]);

    const parsed = parseBackup({
      format: "weiyang-backup",
      version: 1,
      exportedAt: NOW,
      items: [legacy],
      settings: DEFAULT_SETTINGS,
      attachments: [{ id: "photo-1", itemId: "food-1", createdAt: NOW, name: "包装.jpg", mediaType: "image/jpeg" }],
    });
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.backup.items[0]?.attachments[0]).toMatchObject({ id: "photo-1", name: "包装.jpg" });
    expect(parsed.backup.items[0]?.openedPlusDays).toBe(7);
  });

  it("rejects a newer or foreign file instead of replacing data", () => {
    expect(parseBackup({ format: "weiyang-backup", version: 2, items: [] }).ok).toBe(false);
    expect(parseBackup({ format: "other", version: 1, items: [] }).ok).toBe(false);
    expect(parseBackup({ format: "weiyang-backup", version: 1, items: [{ name: "缺字段" }] }).ok).toBe(false);
    const empty = parseBackup({
      format: "weiyang-backup",
      version: 1,
      items: [],
      settings: { reminderLeads: [0], lowStockMode: "doseDays", lowStockThreshold: 3 },
    });
    expect(empty.ok).toBe(true);
    if (!empty.ok) return;
    expect(empty.backup.items).toEqual([]);
    expect(empty.backup.settings.visibleCategories).toEqual(DEFAULT_SETTINGS.visibleCategories);
    expect(empty.backup.settings.reminderLeads).toEqual([0]);
  });
});

describe("date controls stay year-month-day", () => {
  it("does not use a browser date input", () => {
    const root = dirname(fileURLToPath(import.meta.url));
    const form = readFileSync(join(root, "../components/ItemForm.tsx"), "utf8");
    const field = readFileSync(join(root, "../components/DateField.tsx"), "utf8");
    expect(form).not.toContain('type="date"');
    expect(field).not.toContain('type="date"');
    expect(field.indexOf("年")).toBeLessThan(field.indexOf("月"));
    expect(field.indexOf("月")).toBeLessThan(field.indexOf("日"));
    expect(form).toContain("PhotoField");
    expect(form).not.toContain('kind === "reminder" ? null');
  });
});
