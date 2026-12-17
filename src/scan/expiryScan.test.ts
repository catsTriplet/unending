import { describe, expect, it } from "vitest";
import { scanExpiry } from "./expiryScan";

describe("expiry photo candidates", () => {
  it("prefills a single explicitly labeled expiry but not a production date", () => {
    const scan = scanExpiry("生产日期：2026.12.03 批号：123456\n有效期至：２０２６－１２－１８");
    expect(scan.selected).toBe("2026-12-18");
    expect(scan.candidates.map(({ date }) => date)).toEqual(["2026-12-18"]);
  });
  it("retains an immediately preceding expiry label", () => {
    expect(scanExpiry("EXP:\n20261218").selected).toBe("2026-12-18");
  });
  it("does not infer expiry from production and shelf life", () => {
    expect(scanExpiry("生产日期\n2026年12月3日\n保质期15天").candidates).toEqual([]);
  });
  it("does not select unlabeled dates, best-before, or competing candidates", () => {
    expect(scanExpiry("2026/12/18").selected).toBeNull();
    expect(scanExpiry("最佳食用日期 2026/12/18").candidates[0]?.kind).toBe("bestBefore");
    expect(scanExpiry("最佳食用日期 2026/12/18").selected).toBeNull();
    expect(scanExpiry("有效期至 2026/12/18\n2026/12/19").selected).toBeNull();
  });
  it("requires the expiry label to be immediately attached to the date", () => {
    expect(scanExpiry("有效期见瓶底 2027-08-22").selected).toBeNull();
    expect(scanExpiry("保质期至：2027年8月22日").selected).toBe("2027-08-22");
  });
  it("handles a closing label bracket read by Android OCR without using the production date", () => {
    const scan = scanExpiry("生产日期】20251202\n有效期至20271201");
    expect(scan.selected).toBe("2027-12-01");
    expect(scan.candidates.map(({ date }) => date)).toEqual(["2027-12-01"]);
    expect(scanExpiry("生产日期】20251202").candidates).toEqual([]);
  });
  it("reads the full explicit Chinese date labels", () => {
    expect(scanExpiry("到期日期：\n2027年8月22日").selected).toBe("2027-08-22");
    expect(scanExpiry("失效日期：2027年8月22日").selected).toBe("2027-08-22");
  });
  it("does not accept impossible dates or part of a batch number", () => {
    expect(scanExpiry("有效期至 2026-02-30\n批号 A2026121800").candidates).toEqual([]);
  });
});
