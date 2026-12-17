import { describe, expect, it } from "vitest";
import { collectFoodCandidates, findFoodDate } from "./foodDate";

describe("食品包装日期", () => {
  it("按标签区分有效期、生产日期和批号", () => {
    expect(findFoodDate("生产日期：2026.12.01\n有效期至\n2027.01.18\n批号 20280225"))
      .toEqual({ date: "2027-01-18", evidence: "有效期至 2027.01.18" });
    expect(findFoodDate("MFG: 20261201\nEXP: 20270118")?.date).toBe("2027-01-18");
  });

  it("只按明确的生产日期和保质单位推算", () => {
    expect(findFoodDate("生产日期：2024-01-31\n保质期：1个月")?.date).toBe("2024-02-29");
    expect(findFoodDate("生产日期：2026-12-01\n保质期：7天")?.date).toBe("2026-12-08");
    expect(findFoodDate("保质期：12个月\n开封后：3天")).toBeNull();
  });

  it("日期有歧义、冲突、缺失或无效时不填", () => {
    for (const text of [
      "EXP: 03/04/27",
      "批号：20261204\n生产日期：2026-12-03",
      "有效期至：2026-02-30",
      "有效期至：2027-01-08\nBEST BEFORE: 2027-02-08",
      "有效期至：•••\n生产日期：2026-12-01\n保质期：12个月",
    ]) expect(findFoodDate(text)).toBeNull();
  });
});

describe("待核对日期", () => {
  it("保留可读日期当候选，排除生产日期、批号和无日的日期", () => {
    const result = collectFoodCandidates(["生产日期 2026/09/26\n喷码 2027/03/23\n批号 2027/05/06\n2028.01"]);
    expect(result).toEqual({ expiry: null, candidates: [{ date: "2027-03-23", evidence: "喷码 2027/03/23" }] });
  });

  it("不同识别结果给出两个候选，保留原文供用户核对", () => {
    const result = collectFoodCandidates(["有效期至 2027/03/23", "有效期至 2027/03/25", "有效期至 2027-03-25"]);
    expect(result.expiry).toBeNull();
    expect(result.candidates.map(({ date }) => date)).toEqual(["2027-03-23", "2027-03-25"]);
  });

  it("不会把另一张图的无标签日期接到上一张图的到期标签", () => {
    const result = collectFoodCandidates(["有效期至", "2027/03/25"]);
    expect(result.expiry).toBeNull();
    expect(result.candidates.map(({ date }) => date)).toEqual(["2027-03-25"]);
  });

  it("同一行的优先级受标签顺序约束，批号不会冒充到期日", () => {
    expect(collectFoodCandidates(["EXP: 2027/03/25 MFG: 2026/09/26 LOT: 20280304"]))
      .toMatchObject({ expiry: { date: "2027-03-25" }, candidates: [] });
  });
});
