import { describe, expect, it } from "vitest";
import { decideBackAction, nextExitArm, nextHistoryDepth } from "./backPolicy";

describe("Android back policy", () => {
  it("closes a dialog before leaving the page", () => {
    expect(decideBackAction({ dialogOpen: true, historyDepth: 2 })).toBe("dismiss");
  });

  it("returns through in-app history", () => {
    expect(decideBackAction({ dialogOpen: false, historyDepth: 1 })).toBe("back");
  });

  it("exits only from the root", () => {
    expect(decideBackAction({ dialogOpen: false, historyDepth: 0 })).toBe("exit");
  });

  it("tracks pushes and pops without going negative", () => {
    expect(nextHistoryDepth(0, "PUSH")).toBe(1);
    expect(nextHistoryDepth(1, "REPLACE")).toBe(1);
    expect(nextHistoryDepth(1, "POP")).toBe(0);
    expect(nextHistoryDepth(0, "POP")).toBe(0);
  });

  it("asks for a second back press before exiting", () => {
    const first = nextExitArm(1_000, 0);
    expect(first.exit).toBe(false);
    expect(nextExitArm(2_500, first.armedAt).exit).toBe(true);
    expect(nextExitArm(4_000, first.armedAt).exit).toBe(false);
  });
});
