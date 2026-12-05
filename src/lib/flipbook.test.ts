import { describe, expect, it } from "vitest";
import { bookShift, bookSize, buildLeaves, maxTurned, positionLabel, visibleFaces } from "./flipbook";

describe("buildLeaves", () => {
  it("pairs faces into leaves in spread mode, padding an odd page count", () => {
    const leaves = buildLeaves(3, "spread");
    const faces = leaves.flatMap((l) => [l.front.kind, l.back.kind]);
    expect(faces).toEqual(["cover", "inside-cover", "page", "page", "page", "blank", "inside-cover", "back-cover"]);
    expect(maxTurned(leaves, "spread")).toBe(4);
  });

  it("gives every page its own leaf in single mode, and the back cover never turns", () => {
    const leaves = buildLeaves(2, "single");
    expect(leaves.map((l) => l.front.kind)).toEqual(["cover", "page", "page", "back-cover"]);
    expect(leaves[1]!.back.kind).toBe("page-back");
    expect(maxTurned(leaves, "single")).toBe(3);
  });
});

describe("positions", () => {
  const leaves = buildLeaves(4, "spread");
  it("labels the cover, spreads and back cover", () => {
    expect(positionLabel(leaves, 0, 4)).toBe("Cover");
    expect(positionLabel(leaves, 1, 4)).toBe("Page 1 of 4");
    expect(positionLabel(leaves, 2, 4)).toBe("Pages 2 and 3 of 4");
    expect(positionLabel(leaves, leaves.length, 4)).toBe("Back cover");
  });
  it("shows nothing on the left while closed", () => {
    expect(visibleFaces(leaves, 0)[0]).toBeNull();
  });
  it("centers the closed book and keeps an open one still", () => {
    expect(bookShift(0, leaves.length, "spread")).toBe(-0.5);
    expect(bookShift(0.5, leaves.length, "spread")).toBe(-0.25);
    expect(bookShift(1, leaves.length, "spread")).toBe(0);
    expect(bookShift(leaves.length, leaves.length, "spread")).toBe(0.5);
    expect(bookShift(0, leaves.length, "single")).toBe(0);
  });
});

describe("bookSize", () => {
  it("keeps the page aspect and fits both directions", () => {
    const s = bookSize(1000, 500, 612 / 792, "spread");
    expect(s.leafH).toBeLessThanOrEqual(501);
    expect(s.leafW * 2).toBeLessThanOrEqual(1000);
    expect(Math.abs(s.paperW / s.paperH - 612 / 792)).toBeLessThan(0.01);
  });
});
