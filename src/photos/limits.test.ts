import { describe, expect, it } from "vitest";
import { MAX_PHOTO_BYTES, photoRejectReason } from "./limits";

describe("photo size limit", () => {
  it("accepts an image under the limit and rejects other files", () => {
    expect(photoRejectReason({ type: "image/jpeg", size: 20_000 })).toBeNull();
    expect(photoRejectReason({ type: "image/png", size: MAX_PHOTO_BYTES })).toBeNull();
    expect(photoRejectReason({ type: "application/pdf", size: 100 })).toBe("请选择图片");
    expect(photoRejectReason({ type: "image/jpeg", size: MAX_PHOTO_BYTES + 1 })).toBe("这张照片太大，请换一张小一些的");
  });
});
