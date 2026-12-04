import { describe, expect, it } from "vitest";
import { nativeSafeFilename } from "./filenames";

describe("native file names", () => {
  it("keeps the date and extension from the Chinese download names", () => {
    expect(nativeSafeFilename("未央备份-2026-12-04.json")).toBe("weiyang-2026-12-04.json");
    expect(nativeSafeFilename("未央-2026-12-04.ics")).toBe("weiyang-2026-12-04.ics");
  });

  it("still produces a name when the input has no ascii stem", () => {
    expect(nativeSafeFilename("未央.json")).toBe("weiyang-export.json");
  });
});
