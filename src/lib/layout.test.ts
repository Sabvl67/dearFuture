import { describe, expect, it } from "vitest";
import {
  isTemplateId,
  layoutBoard,
  orderItemsForBoard,
  pageFrame,
  suggestTemplate,
  TEMPLATES,
  type LayoutItem,
} from "./layout";
import type { BasketItem, Rect } from "./types";

let n = 0;
const id = () => `s${n++}`;
const overlaps = (a: Rect, b: Rect) =>
  a.x < b.x + b.w - 1e-9 && b.x < a.x + a.w - 1e-9 && a.y < b.y + b.h - 1e-9 && b.y < a.y + a.h - 1e-9;

// A mix of wide, tall and square photos, like a real camera roll.
const ASPECTS = [1.5, 0.75, 1, 1.78, 0.56, 1.33, 0.8, 1];
const items = (count: number): LayoutItem[] =>
  Array.from({ length: count }, (_, i) => ({ id: `item${i}`, aspect: ASPECTS[i % ASPECTS.length]! }));

describe("layoutBoard", () => {
  for (const { id: template } of TEMPLATES) {
    for (const orientation of ["portrait", "landscape"] as const) {
      for (const size of ["letter", "a4"] as const) {
        for (const count of [1, 2, 3, 4, 5, 7, 10, 24, 60, 200]) {
          it(`${template} ${size} ${orientation} ${count}: every item placed, inside the content area, no overlaps`, () => {
            const list = items(count);
            const slots = layoutBoard(template, list, size, orientation, id);
            const { content } = pageFrame(size, orientation, template);
            expect(slots).toHaveLength(count);
            expect(slots.map((s) => s.itemId)).toEqual(list.map((i) => i.id));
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
  }

  it("returns nothing for an empty basket", () => {
    for (const t of TEMPLATES) expect(layoutBoard(t.id, [], "a4", "portrait", id)).toEqual([]);
  });

  it("collage, magazine and centerpiece feature the first item", () => {
    for (const t of ["collage", "editorial", "centerpiece"] as const) {
      const slots = layoutBoard(t, items(7), "letter", "portrait", id);
      const area = (s: Rect) => s.w * s.h;
      for (const s of slots.slice(1)) expect(area(slots[0]!)).toBeGreaterThan(area(s) * 2);
    }
  });

  it("mosaic gives a wide photo a shorter slot than a tall one in the same column", () => {
    const list: LayoutItem[] = [
      { id: "wide", aspect: 2 },
      { id: "tall", aspect: 0.5 },
    ];
    // One column on a narrow request: force it by using a single column count via 2 items on portrait.
    const slots = layoutBoard("mosaic", list, "letter", "portrait", id);
    if (slots[0]!.x === slots[1]!.x) expect(slots[0]!.h).toBeLessThan(slots[1]!.h);
    else expect(slots[0]!.w).toBeCloseTo(slots[1]!.w, 9);
  });

  it("minimal leaves more white space than the grid", () => {
    const grid = pageFrame("letter", "portrait", "grid");
    const minimal = pageFrame("letter", "portrait", "minimal");
    expect(minimal.content.w * minimal.content.h).toBeLessThan(grid.content.w * grid.content.h);
    expect(minimal.gapX).toBeGreaterThan(grid.gapX);
  });
});

describe("page coverage", () => {
  // Every template should fill its content area: no stray empty band at the bottom or right.
  for (const { id: template } of TEMPLATES)
    for (const count of [3, 5, 7, 10, 11, 24]) {
      it(`${template} ${count}: reaches the right and bottom edges`, () => {
        const slots = layoutBoard(template, items(count), "letter", "portrait", id);
        const { content } = pageFrame("letter", "portrait", template);
        const right = Math.max(...slots.map((s) => s.x + s.w));
        const bottom = Math.max(...slots.map((s) => s.y + s.h));
        expect(right).toBeCloseTo(content.x + content.w, 6);
        expect(bottom).toBeCloseTo(content.y + content.h, 6);
        // The bottom-most row reaches the right edge too.
        const lastRight = Math.max(...slots.filter((s) => s.y + s.h >= bottom - 1e-6).map((s) => s.x + s.w));
        expect(lastRight).toBeCloseTo(content.x + content.w, 6);
      });
    }
});

describe("suggestTemplate", () => {
  it("is deterministic and always returns a real template", () => {
    for (const count of [0, 1, 3, 8, 20, 50]) {
      const a = suggestTemplate(items(count));
      expect(isTemplateId(a)).toBe(true);
      expect(suggestTemplate(items(count))).toBe(a);
    }
  });
  it("suggests the mosaic for mixed photo shapes and the grid for big baskets", () => {
    expect(suggestTemplate(items(12))).toBe("mosaic");
    expect(suggestTemplate(items(40))).toBe("grid");
    expect(suggestTemplate(Array.from({ length: 12 }, (_, i) => ({ id: `${i}`, aspect: 1 })))).toBe("collage");
  });
});

describe("isTemplateId", () => {
  it("accepts known ids only", () => {
    expect(isTemplateId("mosaic")).toBe(true);
    expect(isTemplateId("polka")).toBe(false);
    expect(isTemplateId(3)).toBe(false);
  });
});

describe("orderItemsForBoard", () => {
  const base = { projectId: "p", caption: "", createdAt: 0, kind: "note" as const, text: "x" };
  it("orders by theme, then basket order, with unthemed last", () => {
    const list: BasketItem[] = [
      { ...base, id: "u", themeIds: [], order: 1 },
      { ...base, id: "b2", themeIds: ["B"], order: 2 },
      { ...base, id: "a", themeIds: ["A"], order: 5 },
      { ...base, id: "b1", themeIds: ["B"], order: 0 },
    ];
    const themes = [
      { id: "A", projectId: "p", name: "A", order: 1 },
      { id: "B", projectId: "p", name: "B", order: 2 },
    ];
    expect(orderItemsForBoard(list, themes).map((i) => i.id)).toEqual(["a", "b1", "b2", "u"]);
  });
});
