import { describe, expect, it } from "vitest";
import {
  addElement,
  addPage,
  arrangePage,
  createJournal,
  duplicateElement,
  keepOnPage,
  migrateBoardV2,
  moveElementToPage,
  movePage,
  newItemElement,
  newTextElement,
  normalizeAngle,
  pageChunks,
  photoBox,
  placedItemIds,
  removeItemEverywhere,
  removePage,
  reorderElement,
  resizeJournal,
  setBackground,
  todoLines,
  updateElement,
} from "./journal";
import { pageDims } from "./layout";
import type { BasketItem, Board, ImageItem, ItemElement } from "./types";

let n = 0;
const id = () => `id${n++}`;

const photo = (i: number, w = 1200, h = 800): ImageItem => ({
  id: `p${i}`,
  projectId: "proj",
  kind: "image",
  themeIds: [],
  caption: "",
  order: i,
  createdAt: 0,
  fileName: `p${i}.jpg`,
  mimeType: "image/jpeg",
  byteSize: 1,
  width: w,
  height: h,
  hash: `h${i}`,
});
const basket = (count: number): BasketItem[] =>
  Array.from({ length: count }, (_, i) => photo(i, i % 2 ? 800 : 1200, 1000));

const journal = (count: number, title = "My 2027"): Board =>
  createJournal({
    id: "b",
    projectId: "proj",
    title,
    items: basket(count),
    pageSize: "letter",
    orientation: "portrait",
    makeId: id,
    now: 1,
  });

describe("createJournal", () => {
  it("puts a small basket on one page with the title on top", () => {
    const b = journal(6);
    expect(b.pages).toHaveLength(1);
    const els = b.pages[0]!.elements;
    expect(els.filter((e) => e.kind === "item")).toHaveLength(6);
    expect(els.at(-1)).toMatchObject({ kind: "text", style: "heading", text: "My 2027" });
  });

  it("spreads a big basket across pages and places every item once", () => {
    const b = journal(40);
    expect(b.pages.length).toBeGreaterThan(1);
    expect(placedItemIds(b).size).toBe(40);
    const counts = b.pages.map((p) => p.elements.filter((e) => e.kind === "item").length);
    expect(Math.max(...counts) - Math.min(...counts)).toBeLessThanOrEqual(1);
  });

  it("tilts items gently and keeps them on the page", () => {
    for (const el of journal(9).pages[0]!.elements) {
      expect(Math.abs(el.rotation)).toBeLessThanOrEqual(4);
      expect(el.x).toBeGreaterThanOrEqual(0);
      expect(el.y).toBeGreaterThanOrEqual(0);
      expect(el.x + el.w).toBeLessThanOrEqual(1);
      expect(el.y + el.h).toBeLessThanOrEqual(1);
    }
  });

  it("is deterministic apart from ids", () => {
    const strip = (b: Board) => b.pages.map((p) => p.elements.map(({ id: _id, ...rest }) => rest));
    expect(strip(journal(12))).toEqual(strip(journal(12)));
  });

  it("makes one empty page for an empty basket", () => {
    const b = journal(0, "");
    expect(b.pages).toHaveLength(1);
    expect(b.pages[0]!.elements).toEqual([]);
  });
});

describe("pageChunks", () => {
  it("keeps up to a dozen items together and splits evenly after that", () => {
    expect(pageChunks([...Array(12).keys()])).toHaveLength(1);
    expect(pageChunks([...Array(13).keys()]).map((c) => c.length)).toEqual([7, 6]);
    expect(pageChunks([...Array(30).keys()]).flat()).toHaveLength(30);
  });
});

describe("editing", () => {
  const base = () => {
    const b = journal(3);
    const pageId = b.pages[0]!.id;
    return { b, pageId, ids: b.pages[0]!.elements.map((e) => e.id) };
  };

  it("updates one element and clamps it so its center stays on the page", () => {
    const { b, pageId, ids } = base();
    const next = updateElement(b, pageId, ids[0]!, { x: 5, y: -5, rotation: 370 });
    const el = next.pages[0]!.elements[0]!;
    expect(el.x + el.w / 2).toBeLessThanOrEqual(1);
    expect(el.y + el.h / 2).toBeGreaterThanOrEqual(0);
    expect(el.rotation).toBe(10);
    expect(b.pages[0]!.elements[0]!.x).not.toBe(el.x); // original untouched
  });

  it("reorders layers", () => {
    const { b, pageId, ids } = base();
    const order = (x: Board) => x.pages[0]!.elements.map((e) => e.id);
    expect(order(reorderElement(b, pageId, ids[0]!, "front")).at(-1)).toBe(ids[0]);
    expect(order(reorderElement(b, pageId, ids.at(-1)!, "back"))[0]).toBe(ids.at(-1));
    expect(order(reorderElement(b, pageId, ids[0]!, "forward"))[1]).toBe(ids[0]);
    expect(order(reorderElement(b, pageId, ids[0]!, "backward"))[0]).toBe(ids[0]);
  });

  it("adds, moves between and removes pages, always keeping one", () => {
    const { b, pageId, ids } = base();
    const two = addPage(b, id);
    expect(two.pages).toHaveLength(2);
    const moved = moveElementToPage(two, pageId, ids[0]!, two.pages[1]!.id);
    expect(moved.pages[0]!.elements.map((e) => e.id)).not.toContain(ids[0]);
    expect(moved.pages[1]!.elements.map((e) => e.id)).toEqual([ids[0]]);
    expect(movePage(moved, moved.pages[1]!.id, -1).pages[0]!.id).toBe(moved.pages[1]!.id);
    const one = removePage(moved, moved.pages[1]!.id);
    expect(removePage(one, one.pages[0]!.id).pages).toHaveLength(1);
  });

  it("duplicates with a new id and a small offset", () => {
    const { b, pageId, ids } = base();
    const next = duplicateElement(b, pageId, ids[0]!, () => "copy");
    const copy = next.pages[0]!.elements.at(-1)!;
    expect(copy.id).toBe("copy");
    expect(copy.x).toBeCloseTo(b.pages[0]!.elements[0]!.x + 0.03);
  });

  it("removes a deleted basket item from every page", () => {
    const { b, pageId } = base();
    const two = addPage(b, id);
    const withCopy = addElement(two, two.pages[1]!.id, newItemElement(photo(0), id, "letter", "portrait"));
    const gone = removeItemEverywhere(withCopy, "p0");
    expect(placedItemIds(gone).has("p0")).toBe(false);
    expect(gone.pages.find((p) => p.id === pageId)!.elements.length).toBe(b.pages[0]!.elements.length - 1);
  });

  it("re-arranges photos on a page but leaves text alone", () => {
    const { b, pageId } = base();
    const note = newTextElement("note", id, { x: 0.2, y: 0.8 });
    const withNote = addElement(b, pageId, note);
    const byId = new Map(basket(3).map((i) => [i.id, i]));
    const next = arrangePage(withNote, pageId, "grid", false, byId, id);
    const els = next.pages[0]!.elements;
    expect(els.filter((e) => e.kind === "item").every((e) => e.rotation === 0)).toBe(true);
    expect(els.find((e) => e.id === note.id)).toEqual(withNote.pages[0]!.elements.find((e) => e.id === note.id));
  });
});

describe("resizeJournal", () => {
  it("keeps every element's real shape when the direction changes", () => {
    const b = journal(5);
    const from = pageDims("letter", "portrait");
    const to = pageDims("letter", "landscape");
    const next = resizeJournal(b, "letter", "landscape");
    b.pages[0]!.elements.forEach((e, i) => {
      const f = next.pages[0]!.elements[i]!;
      expect((f.w * to.w) / (f.h * to.h)).toBeCloseTo((e.w * from.w) / (e.h * from.h), 6);
    });
  });
});

describe("helpers", () => {
  it("normalizes angles", () => {
    expect(normalizeAngle(190)).toBe(-170);
    expect(normalizeAngle(-180)).toBe(-180);
    expect(normalizeAngle(-0)).toBe(0);
  });
  it("keeps tiny elements at a usable size", () => {
    const el = keepOnPage({ ...newTextElement("label", id), w: 0, h: 0 });
    expect(el.w).toBeGreaterThan(0);
  });
  it("reads to-do lines", () => {
    expect(todoLines("Book flights\nx Save $500\n\n[ ] Learn Spanish\n[x] Run 5k")).toEqual([
      { text: "Book flights", done: false },
      { text: "Save $500", done: true },
      { text: "Learn Spanish", done: false },
      { text: "Run 5k", done: true },
    ]);
  });
  it("gives polaroids a deeper bottom border", () => {
    const b = photoBox("polaroid", 200, 240);
    expect(b.x).toBeGreaterThan(0);
    expect(240 - b.y - b.h).toBeGreaterThan(b.y * 2);
    expect(photoBox("none", 200, 240)).toEqual({ x: 0, y: 0, w: 200, h: 240 });
  });
  it("sizes a new photo by its shape", () => {
    const el = newItemElement(photo(1, 2000, 1000), id, "a4", "portrait") as ItemElement;
    const page = pageDims("a4", "portrait");
    expect((el.w * page.w) / (el.h * page.h)).toBeCloseTo(2, 6);
  });
});

describe("migrateBoardV2", () => {
  it("turns filled slots into items and the title into a heading", () => {
    const b = migrateBoardV2(
      {
        id: "b",
        projectId: "proj",
        title: "Old board",
        templateId: "collage",
        pageSize: "letter",
        orientation: "landscape",
        updatedAt: 5,
        slots: [
          { id: "s1", x: 0.1, y: 0.2, w: 0.3, h: 0.3, itemId: "p1" },
          { id: "s2", x: 0.5, y: 0.2, w: 0.3, h: 0.3, itemId: null },
        ],
      },
      id,
    );
    expect(b.pages).toHaveLength(1);
    expect(b.orientation).toBe("landscape");
    expect(b.pages[0]!.elements).toHaveLength(2);
    expect(b.pages[0]!.elements[0]).toMatchObject({ kind: "item", itemId: "p1", x: 0.1, y: 0.2, rotation: 0 });
    expect(b.pages[0]!.elements[1]).toMatchObject({ kind: "text", style: "heading", text: "Old board" });
  });
});

describe("page backgrounds", () => {
  const mesh = { kind: "mesh" as const, colors: ["#ffffff", "#eeeeee", "#dddddd", "#cccccc", "#bbbbbb"], seed: 3 };
  it("sets one page or every page, and new pages inherit it", () => {
    const b = addPage(journal(1), id);
    const one = setBackground(b, b.pages[0]!.id, mesh);
    expect(one.pages.map((p) => p.background)).toEqual([mesh, null]);
    const all = setBackground(one, null, mesh);
    expect(all.pages.every((p) => p.background === mesh)).toBe(true);
    expect(addPage(one, id, 0).pages[1]!.background).toEqual(mesh);
  });
});
