import { describe, expect, it } from "vitest";
import { cropPixels, rectFromPoints } from "./crop";

describe("照片框选", () => {
  it("把反向拖动换算成原图像素", () => {
    const rect = rectFromPoints({ x: 0.75, y: 0.5 }, { x: 0.25, y: 0.25 });
    expect(cropPixels(rect, 1800, 2400)).toEqual({ x: 450, y: 600, width: 900, height: 600 });
  });

  it("限制在原图范围内", () => {
    const rect = rectFromPoints({ x: -0.5, y: 0 }, { x: 1.2, y: 1.1 });
    expect(cropPixels(rect, 101, 203)).toEqual({ x: 0, y: 0, width: 101, height: 203 });
  });
});
