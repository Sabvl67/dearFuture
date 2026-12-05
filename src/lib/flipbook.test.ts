import { describe, expect, it } from "vitest";
import { bookShift, bookSize, buildLeaves, maxTurned, positionLabel, tapDirection, visibleFaces } from "./flipbook";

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

describe("tapDirection", () => {
  const spread = buildLeaves(4, "spread");
  const single = buildLeaves(4, "single");

  it("opens a closed book wherever it is tapped", () => {
    expect(tapDirection(spread, 0, "spread", 0.1)).toBe("next");
    expect(tapDirection(single, 0, "single", 0.1)).toBe("next");
  });

  it("closes from the back cover wherever it is tapped", () => {
    expect(tapDirection(spread, maxTurned(spread, "spread"), "spread", 0.9)).toBe("prev");
    expect(tapDirection(single, maxTurned(single, "single"), "single", 0.9)).toBe("prev");
  });

  it("goes back on the left page and forward on the right page of a spread", () => {
    expect(tapDirection(spread, 2, "spread", 0.3)).toBe("prev");
    expect(tapDirection(spread, 2, "spread", 0.7)).toBe("next");
  });

  it("uses the left third to go back on a phone", () => {
    expect(tapDirection(single, 2, "single", 0.25)).toBe("prev");
    expect(tapDirection(single, 2, "single", 0.4)).toBe("next");
  });
});
