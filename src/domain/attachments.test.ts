import { describe, expect, it } from "vitest";
import { createEmptyItem } from "./item";
import { MAX_ATTACHMENTS, attachmentName, normalizeAttachments, withAttachments } from "./attachments";

describe("photo attachment metadata", () => {
  it("turns a single older photo id into one attachment", () => {
    const list = normalizeAttachments(undefined, "photo-1", "2026-06-01T00:00:00.000Z");
    expect(list).toEqual([{ id: "photo-1", createdAt: "2026-06-01T00:00:00.000Z", name: "" }]);
  });

  it("keeps an existing name and drops duplicates past the cap", () => {
    const raw = Array.from({ length: MAX_ATTACHMENTS + 2 }, (_, index) => ({
      id: `p-${index}`,
      createdAt: "2026-06-01T00:00:00.000Z",
      name: `包装 ${index}.jpg`,
    }));
    raw.push({ id: "p-0", createdAt: "2026-06-02T00:00:00.000Z", name: "重复.jpg" });
    const list = normalizeAttachments(raw, "photo-legacy", "2026-06-03T00:00:00.000Z");
    expect(list).toHaveLength(MAX_ATTACHMENTS);
    expect(list[0]?.id).toBe("photo-legacy");
    expect(list.filter((attachment) => attachment.id === "p-0")).toHaveLength(1);
    expect(list.some((attachment) => attachment.id === "p-7")).toBe(false);
    expect(list.filter((attachment) => attachment.id === "p-1")).toHaveLength(1);
  });

  it("syncs the cover id and cleans file names", () => {
    const item = createEmptyItem("appliance", "a1", "2026-06-01T00:00:00.000Z");
    const next = withAttachments(item, [
      { id: "receipt", createdAt: item.createdAt, name: "收据.jpg" },
      { id: "manual", createdAt: item.createdAt, name: "说明书.jpg" },
    ]);
    expect(next.photoId).toBe("receipt");
    expect(next.attachments.map((attachment) => attachment.id)).toEqual(["receipt", "manual"]);
    expect(attachmentName("C:\\Users\\me\\保修单.jpg")).toBe("保修单.jpg");
    expect(attachmentName("a".repeat(120))).toHaveLength(80);
  });
});
