import { describe, expect, it } from "vitest";
import { layoutBoard, orderItemsForBoard, pageFrame } from "./layout";
import type { BasketItem, TemplateId } from "./types";

let n = 0;
const id = () => `s${n++}`;
const overlaps = (a: { x: number; y: number; w: number; h: number }, b: typeof a) =>
  a.x < b.x + b.w - 1e-9 && b.x < a.x + a.w - 1e-9 && a.y < b.y + b.h - 1e-9 && b.y < a.y + a.h - 1e-9;

describe("layoutBoard", () => {
  for (const template of ["grid", "collage"] as TemplateId[]) {
    for (const orientation of ["portrait", "landscape"] as const) {
      for (const count of [1, 2, 3, 5, 7, 10, 24, 60]) {
        it(`${template} ${orientation} ${count}: every item placed, inside the content area, no overlaps`, () => {
          const ids = Array.from({ length: count }, (_, i) => `item${i}`);
          const slots = layoutBoard(template, ids, "letter", orientation, id);
          const { content } = pageFrame("letter", orientation);
          expect(slots).toHaveLength(count);
          expect(slots.map((s) => s.itemId)).toEqual(ids);
          for (const s of slots) {
            expect(s.w).toBeGreaterThan(0);
            expect(s.h).toBeGreaterThan(0);
            expect(s.x).toBeGreaterThanOrEqual(content.x - 1e-9);
            expect(s.y).toBeGreaterThanOrEqual(content.y - 1e-9);
            expect(s.x + s.w).toBeLessThanOrEqual(content.x + content.w + 1e-9);
            expect(s.y + s.h).toBeLessThanOrEqual(content.y + content.h + 1e-9);
          }
          for (let i = 0; i < slots.length; i++)
            for (let j = i + 1; j < slots.length; j++) expect(overlaps(slots[i]!, slots[j]!)).toBe(false);
        });
      }
    }
  }

  it("returns nothing for an empty basket", () => {
    expect(layoutBoard("grid", [], "a4", "portrait", id)).toEqual([]);
  });

  it("collage features the first item larger than the rest", () => {
    const slots = layoutBoard("collage", ["a", "b", "c", "d", "e"], "letter", "portrait", id);
    expect(slots[0]!.w * slots[0]!.h).toBeGreaterThan(slots[1]!.w * slots[1]!.h * 3);
  });
});

describe("orderItemsForBoard", () => {
  const base = { projectId: "p", caption: "", createdAt: 0, kind: "note" as const, text: "x" };
  it("orders by theme, then basket order, with unthemed last", () => {
    const items: BasketItem[] = [
      { ...base, id: "u", themeIds: [], order: 1 },
      { ...base, id: "b2", themeIds: ["B"], order: 2 },
      { ...base, id: "a", themeIds: ["A"], order: 5 },
      { ...base, id: "b1", themeIds: ["B"], order: 0 },
    ];
    const themes = [
      { id: "A", projectId: "p", name: "A", order: 1 },
      { id: "B", projectId: "p", name: "B", order: 2 },
    ];
    expect(orderItemsForBoard(items, themes).map((i) => i.id)).toEqual(["a", "b1", "b2", "u"]);
  });
});

describe("no gap at the end of the page", () => {
  it("last row reaches the right edge", () => {
    for (const t of ["grid", "collage"] as TemplateId[])
      for (const count of [5, 7, 10, 11]) {
        const slots = layoutBoard(t, Array.from({ length: count }, (_, i) => `i${i}`), "letter", "portrait", id);
        const { content } = pageFrame("letter", "portrait");
        const maxY = Math.max(...slots.map((s) => s.y));
        const right = Math.max(...slots.filter((s) => Math.abs(s.y - maxY) < 1e-9).map((s) => s.x + s.w));
        expect(right).toBeCloseTo(content.x + content.w, 6);
      }
  });
});
