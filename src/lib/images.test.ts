import { describe, expect, it } from "vitest";
import { ACCEPT_ATTR, isHeicLike, validateFile } from "./images";

describe("HEIC detection", () => {
  it("spots iPhone photos by type or by extension", () => {
    expect(isHeicLike({ name: "IMG_1.HEIC", type: "" })).toBe(true);
    expect(isHeicLike({ name: "photo", type: "image/heif" })).toBe(true);
    expect(isHeicLike({ name: "IMG_1.heic", type: "image/heic" })).toBe(true);
    expect(isHeicLike({ name: "IMG_1.jpg", type: "image/jpeg" })).toBe(false);
  });

  it("lets HEIC files through validation even when the browser gives no type", () => {
    expect(validateFile({ name: "IMG_2.HEIC", type: "", size: 2_000_000 }).ok).toBe(true);
    expect(validateFile({ name: "notes.txt", type: "", size: 20 }).ok).toBe(false);
  });

  it("still applies the size limit to HEIC files", () => {
    const r = validateFile({ name: "big.heic", type: "image/heic", size: 12 * 1024 * 1024 });
    expect(r.ok).toBe(false);
  });

  it("offers HEIC in the file picker", () => {
    expect(ACCEPT_ATTR).toContain(".heic");
  });
});
