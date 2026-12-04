// Deterministic layout engine. No AI: given ordered items and a template, return slot rectangles.
// All rects are fractions of the full page, so the same numbers drive the screen preview and the PDF.
import type { BasketItem, BoardSlot, Orientation, PageSize, Rect, TemplateId, Theme } from "./types";

/** Page sizes in PDF points (1/72 inch). */
const PAGE_POINTS: Record<PageSize, { w: number; h: number }> = {
  letter: { w: 612, h: 792 },
  a4: { w: 595.28, h: 841.89 },
};

export function pageDims(size: PageSize, orientation: Orientation) {
  const p = PAGE_POINTS[size];
  return orientation === "portrait" ? { w: p.w, h: p.h } : { w: p.h, h: p.w };
}

// ---------------------------------------------------------------------------
// Templates

export interface TemplateStyle {
  /** Page background. */
  background: string;
  /** Background behind notes. */
  noteBackground: string;
  ink: string;
  titleFont: "serif" | "sans";
  titleAlign: "center" | "left";
  titleUppercase: boolean;
  /** Largest title size in points. */
  titleSizePt: number;
}

export interface TemplateSpec {
  id: TemplateId;
  label: string;
  hint: string;
  marginPt: number;
  titlePt: number;
  gapPt: number;
  style: TemplateStyle;
}

const INK = "#1f2421";
const IVORY = "#fbf9f4";
const SAND = "#f1ece2";
const SAGE_TINT = "#eef1ec";
const NOTE = "#f4f3ee";

export const TEMPLATES: TemplateSpec[] = [
  {
    id: "collage",
    label: "Feature collage",
    hint: "One large photo up top, the rest fill in around it.",
    marginPt: 36,
    titlePt: 54,
    gapPt: 8,
    style: {
      background: "#ffffff",
      noteBackground: NOTE,
      ink: INK,
      titleFont: "serif",
      titleAlign: "center",
      titleUppercase: false,
      titleSizePt: 26,
    },
  },
  {
    id: "grid",
    label: "Even grid",
    hint: "Every item gets the same space. Tidy and balanced.",
    marginPt: 36,
    titlePt: 54,
    gapPt: 8,
    style: {
      background: "#ffffff",
      noteBackground: NOTE,
      ink: INK,
      titleFont: "serif",
      titleAlign: "center",
      titleUppercase: false,
      titleSizePt: 26,
    },
  },
  {
    id: "editorial",
    label: "Magazine",
    hint: "A wide cover photo with a bold heading, like a magazine spread.",
    marginPt: 32,
    titlePt: 64,
    gapPt: 10,
    style: {
      background: "#ffffff",
      noteBackground: SAND,
      ink: INK,
      titleFont: "sans",
      titleAlign: "left",
      titleUppercase: true,
      titleSizePt: 30,
    },
  },
  {
    id: "mosaic",
    label: "Mosaic",
    hint: "Columns that follow each photo's shape, so less gets cropped.",
    marginPt: 28,
    titlePt: 50,
    gapPt: 5,
    style: {
      background: SAND,
      noteBackground: "#ffffff",
      ink: INK,
      titleFont: "serif",
      titleAlign: "center",
      titleUppercase: false,
      titleSizePt: 24,
    },
  },
  {
    id: "centerpiece",
    label: "Centerpiece",
    hint: "Your main goal in the middle, framed by the rest above and below.",
    marginPt: 36,
    titlePt: 54,
    gapPt: 8,
    style: {
      background: SAGE_TINT,
      noteBackground: "#ffffff",
      ink: INK,
      titleFont: "serif",
      titleAlign: "center",
      titleUppercase: false,
      titleSizePt: 26,
    },
  },
  {
    id: "minimal",
    label: "Minimal",
    hint: "Wide margins and plenty of white space. Calm and quiet.",
    marginPt: 64,
    titlePt: 70,
    gapPt: 20,
    style: {
      background: IVORY,
      noteBackground: NOTE,
      ink: INK,
      titleFont: "serif",
      titleAlign: "center",
      titleUppercase: false,
      titleSizePt: 22,
    },
  },
];

export const TEMPLATE_IDS = TEMPLATES.map((t) => t.id);

export function getTemplate(id: TemplateId): TemplateSpec {
  return TEMPLATES.find((t) => t.id === id) ?? TEMPLATES[0]!;
}

export function isTemplateId(v: unknown): v is TemplateId {
  return typeof v === "string" && (TEMPLATE_IDS as string[]).includes(v);
}

// ---------------------------------------------------------------------------
// Page frame

export interface PageFrame {
  page: { w: number; h: number };
  title: Rect;
  content: Rect;
  gapX: number;
  gapY: number;
}

export function pageFrame(size: PageSize, orientation: Orientation, templateId: TemplateId = "grid"): PageFrame {
  const t = getTemplate(templateId);
  const page = pageDims(size, orientation);
  // Landscape pages are short, so trim the margin a little to keep room for photos.
  const margin = orientation === "landscape" ? t.marginPt * 0.8 : t.marginPt;
  const mx = margin / page.w;
  const my = margin / page.h;
  const titleH = t.titlePt / page.h;
  return {
    page,
    title: { x: mx, y: my, w: 1 - 2 * mx, h: titleH },
    content: { x: mx, y: my + titleH, w: 1 - 2 * mx, h: 1 - 2 * my - titleH },
    gapX: t.gapPt / page.w,
    gapY: t.gapPt / page.h,
  };
}

/** Theme order first, then basket order. Items with no theme go last. */
export function orderItemsForBoard(items: BasketItem[], themes: Theme[]): BasketItem[] {
  const themeRank = new Map(themes.map((t) => [t.id, t.order]));
  const rank = (i: BasketItem) => {
    const ranks = i.themeIds.map((id) => themeRank.get(id)).filter((r): r is number => r !== undefined);
    return ranks.length ? Math.min(...ranks) : Number.POSITIVE_INFINITY;
  };
  return [...items].sort((a, b) => rank(a) - rank(b) || a.order - b.order);
}

// ---------------------------------------------------------------------------
// Layout helpers

export interface LayoutItem {
  id: string;
  /** Width divided by height. Notes count as square. */
  aspect: number;
}

export function toLayoutItems(items: BasketItem[]): LayoutItem[] {
  return items.map((i) => ({
    id: i.id,
    aspect: i.kind === "image" && i.height > 0 ? i.width / i.height : 1,
  }));
}

interface Ctx {
  frame: PageFrame;
}

/** Ratio of a rect's real width to height (rects are page fractions, so pages scale them). */
function realAspect(r: Rect, { frame }: Ctx) {
  return (r.w * frame.page.w) / (r.h * frame.page.h);
}

/** Pick a column count that keeps cells close to square in this area. */
function bestCols(n: number, area: Rect, ctx: Ctx): number {
  return Math.max(1, Math.min(n, Math.round(Math.sqrt(n * realAspect(area, ctx))) || 1));
}

/**
 * n equal cells in rows, filling `area`. A partly filled last row is stretched across
 * the full width so the page never ends with an empty gap at the bottom right.
 */
function gridIn(n: number, area: Rect, ctx: Ctx, cols = bestCols(n, area, ctx)): Rect[] {
  if (n <= 0) return [];
  const { gapX, gapY } = ctx.frame;
  const rows = Math.ceil(n / cols);
  const cellH = (area.h - gapY * (rows - 1)) / rows;
  const rects: Rect[] = [];
  for (let r = 0; r < rows; r++) {
    const inRow = Math.min(cols, n - r * cols);
    const cellW = (area.w - gapX * (inRow - 1)) / inRow;
    for (let c = 0; c < inRow; c++) {
      rects.push({ x: area.x + c * (cellW + gapX), y: area.y + r * (cellH + gapY), w: cellW, h: cellH });
    }
  }
  return rects;
}

/** Split an area into a top part of fraction `f` and the rest, with a gap between. */
function splitY(area: Rect, f: number, gap: number): [Rect, Rect] {
  const h1 = (area.h - gap) * f;
  return [
    { ...area, h: h1 },
    { ...area, y: area.y + h1 + gap, h: area.h - h1 - gap },
  ];
}

function splitX(area: Rect, f: number, gap: number): [Rect, Rect] {
  const w1 = (area.w - gap) * f;
  return [
    { ...area, w: w1 },
    { ...area, x: area.x + w1 + gap, w: area.w - w1 - gap },
  ];
}

// ---------------------------------------------------------------------------
// Templates

/** First item is featured at 2x2 cells, the rest fill the remaining cells in reading order. */
function collage(items: LayoutItem[], area: Rect, ctx: Ctx): Rect[] {
  const n = items.length;
  if (n <= 2) return gridIn(n, area, ctx);
  const { gapX, gapY } = ctx.frame;
  const cols = n <= 5 ? 3 : n <= 12 ? 4 : 5;
  const rows = Math.max(2, Math.ceil((n - 1 + 4) / cols));
  const cellW = (area.w - gapX * (cols - 1)) / cols;
  const cellH = (area.h - gapY * (rows - 1)) / rows;
  const cell = (col: number, row: number, cw = 1, ch = 1): Rect => ({
    x: area.x + col * (cellW + gapX),
    y: area.y + row * (cellH + gapY),
    w: cw * cellW + (cw - 1) * gapX,
    h: ch * cellH + (ch - 1) * gapY,
  });
  const rects: Rect[] = [cell(0, 0, 2, 2)];
  // Cells beside the feature in rows 0 and 1.
  for (let r = 0; r < 2 && rects.length < n; r++)
    for (let c = 2; c < cols && rects.length < n; c++) rects.push(cell(c, r));
  // Everything else goes in full rows below, stretched to fill.
  const rest = n - rects.length;
  if (rest > 0) {
    const top = area.y + 2 * (cellH + gapY);
    const below: Rect = { x: area.x, y: top, w: area.w, h: area.y + area.h - top };
    rects.push(...gridIn(rest, below, ctx, cols));
  }
  return rects;
}

/** A wide cover photo, then the rest in a grid. Landscape pages put the cover on the left. */
function editorial(items: LayoutItem[], area: Rect, ctx: Ctx): Rect[] {
  const n = items.length;
  if (n === 1) return [area];
  const { gapX, gapY } = ctx.frame;
  const landscape = ctx.frame.page.w > ctx.frame.page.h;
  const share = n <= 3 ? 0.6 : n <= 9 ? 0.52 : 0.42;
  const [hero, rest] = landscape ? splitX(area, share, gapX) : splitY(area, share, gapY);
  return [hero, ...gridIn(n - 1, rest, ctx)];
}

/**
 * Masonry columns. Each item goes in the currently shortest column, sized by its own shape,
 * then every column is scaled to the full height so the page edges stay straight.
 */
function mosaic(items: LayoutItem[], area: Rect, ctx: Ctx): Rect[] {
  const n = items.length;
  const { gapX, gapY, page } = ctx.frame;
  const cols = Math.max(1, Math.min(n, Math.round(Math.sqrt(n * realAspect(area, ctx) * 0.8)) || 1));
  const colW = (area.w - gapX * (cols - 1)) / cols;
  const colWReal = colW * page.w;
  const heights = new Array<number>(cols).fill(0);
  const members: number[][] = Array.from({ length: cols }, () => []);
  items.forEach((item, i) => {
    // Clamp extreme panoramas and tall screenshots so nothing becomes a sliver.
    const aspect = Math.min(2, Math.max(0.5, item.aspect || 1));
    let c = 0;
    for (let k = 1; k < cols; k++) if (heights[k]! < heights[c]! - 1e-9) c = k;
    members[c]!.push(i);
    heights[c]! += colWReal / aspect;
  });
  const rects = new Array<Rect>(n);
  members.forEach((list, c) => {
    const free = area.h - gapY * (list.length - 1);
    const natural = list.map((i) => colWReal / Math.min(2, Math.max(0.5, items[i]!.aspect || 1)));
    const total = natural.reduce((a, b) => a + b, 0);
    let y = area.y;
    list.forEach((i, k) => {
      const h = (natural[k]! / total) * free;
      rects[i] = { x: area.x + c * (colW + gapX), y, w: colW, h };
      y += h + gapY;
    });
  });
  return rects;
}

/** First item in the middle, the rest split into bands above and below it. */
function centerpiece(items: LayoutItem[], area: Rect, ctx: Ctx): Rect[] {
  const n = items.length;
  if (n <= 2) return gridIn(n, area, ctx);
  const { gapY } = ctx.frame;
  const rest = n - 1;
  const topCount = Math.ceil(rest / 2);
  const bottomCount = rest - topCount;
  const perRow = Math.max(2, Math.min(8, Math.ceil(Math.sqrt(rest * 1.6))));
  const topRows = Math.ceil(topCount / perRow);
  const bottomRows = bottomCount ? Math.ceil(bottomCount / perRow) : 0;
  const totalRows = topRows + bottomRows;
  // One gap after each row of the top band, one before each row of the bottom band.
  const gaps = totalRows * gapY;
  const rowH = Math.min(area.h * 0.19, (area.h * 0.62 - gaps) / totalRows);
  const topH = topRows * rowH + (topRows - 1) * gapY;
  const bottomH = bottomRows ? bottomRows * rowH + (bottomRows - 1) * gapY : 0;
  const centerH = area.h - totalRows * rowH - gaps;
  const top: Rect = { ...area, h: topH };
  const center: Rect = { ...area, y: area.y + topH + gapY, h: centerH };
  const bottom: Rect = { ...area, y: center.y + centerH + gapY, h: bottomH };
  const cols = (k: number) => Math.min(k, perRow);
  return [
    center,
    ...gridIn(topCount, top, ctx, cols(topCount)),
    ...gridIn(bottomCount, bottom, ctx, cols(bottomCount)),
  ];
}

const ENGINES: Record<TemplateId, (items: LayoutItem[], area: Rect, ctx: Ctx) => Rect[]> = {
  grid: (items, area, ctx) => gridIn(items.length, area, ctx),
  collage,
  editorial,
  mosaic,
  centerpiece,
  minimal: (items, area, ctx) => gridIn(items.length, area, ctx),
};

export function layoutBoard(
  templateId: TemplateId,
  items: LayoutItem[],
  size: PageSize,
  orientation: Orientation,
  makeId: () => string,
): BoardSlot[] {
  if (items.length === 0) return [];
  const frame = pageFrame(size, orientation, templateId);
  const rects = ENGINES[templateId](items, frame.content, { frame });
  return rects.map((rect, i) => ({ ...rect, id: makeId(), itemId: items[i]?.id ?? null }));
}

/**
 * Suggest a template from what's in the basket. Deterministic and free:
 * few items suit a cover layout, mixed photo shapes suit the mosaic, lots of items suit a grid.
 */
export function suggestTemplate(items: LayoutItem[]): TemplateId {
  const n = items.length;
  if (n <= 1) return "minimal";
  if (n <= 5) return "editorial";
  if (n > 30) return "grid";
  const shapes = items.map((i) => (i.aspect > 1.15 ? "wide" : i.aspect < 0.87 ? "tall" : "square"));
  const kinds = new Set(shapes).size;
  if (kinds >= 2 && shapes.filter((s) => s !== "square").length / n >= 0.4) return "mosaic";
  return "collage";
}
