import { describe, expect, it } from "vitest";
import { dropInterval, paperSpot } from "./jar";

describe("paperSpot", () => {
  it("keeps every paper inside the jar body for any batch size", () => {
    for (const total of [1, 3, 12, 50, 200]) {
      for (let i = 0; i < total; i++) {
        const s = paperSpot(i, total);
        expect(s.left).toBeGreaterThanOrEqual(18);
        expect(s.left + s.width).toBeLessThanOrEqual(82);
        expect(s.top).toBeGreaterThanOrEqual(38);
        expect(s.top + s.height).toBeLessThanOrEqual(91);
      }
    }
  });

  it("is stable for the same input", () => {
    expect(paperSpot(7, 20)).toEqual(paperSpot(7, 20));
  });

  it("starts each fall over the jar mouth", () => {
    for (let i = 0; i < 40; i++) {
      const s = paperSpot(i, 40);
      const startCenter = s.left + s.width / 2 + s.dx;
      expect(startCenter).toBeGreaterThan(40);
      expect(startCenter).toBeLessThan(60);
    }
  });
});

describe("dropInterval", () => {
  it("speeds up for big batches but stays readable", () => {
    expect(dropInterval(1)).toBe(320);
    expect(dropInterval(200)).toBe(70);
    expect(dropInterval(20)).toBeLessThan(dropInterval(5));
  });
});
