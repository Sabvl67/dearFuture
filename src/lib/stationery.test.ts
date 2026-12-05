import { describe, expect, it } from "vitest";
import {
  cardAlt,
  cardSvg,
  checkCard,
  clampLines,
  escapeXml,
  estimateMeasure,
  newCard,
  svgDataUrl,
  VARIANTS,
  wrap,
  type CardKind,
} from "./stationery";
import { ENTRY_BY_ID, pinterestUrl, placeEntry, TRAY } from "./tray";

const kinds = Object.keys(VARIANTS) as CardKind[];
const measure = estimateMeasure;

describe("wrap", () => {
  it("keeps lines within the width and splits very long words", () => {
    const font = "400 10px system-ui";
    const lines = wrap("hello there https://example.com/a-very-long-path-that-never-ends", 60, font, measure);
    expect(lines.length).toBeGreaterThan(2);
    for (const l of lines) expect(measure(l, font)).toBeLessThanOrEqual(60);
  });

  it("keeps blank lines between paragraphs", () => {
    expect(wrap("a\n\nb", 100, "10px x", measure)).toEqual(["a", "", "b"]);
  });

  it("adds an ellipsis when cutting lines", () => {
    expect(clampLines(["one", "two", "three"], 2)).toEqual(["one", "two…"]);
  });
});

describe("cardSvg", () => {
  it.each(kinds.flatMap((k) => VARIANTS[k].map((v) => [k, v.id] as const)))(
    "draws %s / %s as a self-contained SVG",
    (kind, variant) => {
      const svg = cardSvg(newCard(kind, variant), 200, 160, { measure });
      expect(svg.startsWith("<svg xmlns='http://www.w3.org/2000/svg'")).toBe(true);
      expect(svg).not.toMatch(/href|<script|<foreignObject|url\(/i);
    },
  );

  it("escapes user text so it can't inject markup", () => {
    const card = newCard("sticky");
    card.data.text = `<script>alert(1)</script> & "quotes"`;
    const svg = cardSvg(card, 140, 140, { measure });
    expect(svg).not.toContain("<script>");
    expect(svg).toContain("&lt;script&gt;");
  });

  it("encodes as base64 and keeps non-Latin text", () => {
    const card = newCard("sticky");
    card.data.text = "夢 ✨ café";
    const url = svgDataUrl(cardSvg(card, 140, 140, { measure }));
    expect(url.startsWith("data:image/svg+xml;base64,")).toBe(true);
    const bin = atob(url.split(",")[1]!);
    const text = new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
    expect(text).toContain("夢 ✨ café");
  });

  it("strips control characters that would break XML", () => {
    expect(escapeXml("a\u0001b")).toBe("ab");
  });

  it("draws a tick for done to-do items", () => {
    const card = newCard("todo");
    card.data.items[0] = { id: "x", text: "Book flights", done: true };
    const svg = cardSvg(card, 170, 210, { measure });
    expect(svg).toContain("Book flights");
    expect(svg).toContain("<path d='M");
  });

  it("draws one box per habit day", () => {
    const card = newCard("habit");
    card.data.done = Array(30).fill(false);
    const svg = cardSvg(card, 200, 110, { measure });
    expect(svg.match(/<rect /g)?.length).toBe(30 + 2); // days + shadow + paper
  });
});

describe("checkCard", () => {
  it("returns null for unknown kinds", () => {
    expect(checkCard({ card: "banner" })).toBeNull();
    expect(checkCard("nope")).toBeNull();
  });

  it("repairs bad variants, clamps text and fixes habit lengths", () => {
    const c = checkCard({
      card: "habit",
      variant: "neon",
      data: { habit: "x".repeat(500), done: [true, "yes", false] },
    });
    expect(c?.variant).toBe("dots");
    if (c?.card !== "habit") throw new Error("wrong kind");
    expect(c.data.habit.length).toBe(120);
    expect(c.data.done).toEqual([true, false, false, false, false, false, false]);
  });

  it("keeps valid to-do items and drops junk", () => {
    const c = checkCard({
      card: "todo",
      variant: "grid",
      data: { title: "Week", items: [{ id: "a", text: "Run", done: true }, 4, null] },
    });
    expect(c).toEqual({
      card: "todo",
      variant: "grid",
      data: { title: "Week", items: [{ id: "a", text: "Run", done: true }] },
    });
  });

  it("round-trips every default card", () => {
    for (const k of kinds) {
      const card = newCard(k);
      expect(checkCard(JSON.parse(JSON.stringify(card)))).toEqual(card);
    }
  });
});

describe("cardAlt", () => {
  it("describes the card and what it says", () => {
    const card = newCard("todo");
    card.data.items = [{ id: "1", text: "Stretch", done: true }];
    expect(cardAlt(card)).toBe("To-do list: To do: Stretch (done)");
  });
});

describe("tray", () => {
  it("has unique entry ids and sticker files for every sticker", async () => {
    const all = TRAY.flatMap((s) => s.entries);
    expect(new Set(all.map((e) => e.id)).size).toBe(all.length);
    const { existsSync } = await import("node:fs");
    const path = await import("node:path");
    for (const e of all) {
      if (e.type === "sticker") expect(existsSync(path.join("public", e.src))).toBe(true);
    }
    expect(ENTRY_BY_ID.get("sticky-butter")?.type).toBe("card");
  });

  it("builds encoded Pinterest search links", () => {
    expect(pinterestUrl("vision board stickers")).toBe(
      "https://www.pinterest.com/search/pins/?q=vision%20board%20stickers",
    );
  });

  it("places new elements inside the page", () => {
    const page = { w: 612, h: 792 };
    const p = placeEntry({ w: 1000, h: 100 }, page, { x: 0.99, y: 0.01 });
    expect(p.w).toBeLessThanOrEqual(0.6 + 1e-9);
    expect(p.x + p.w).toBeLessThanOrEqual(1);
    expect(p.y).toBeGreaterThanOrEqual(0);
  });
});
