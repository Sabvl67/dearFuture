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

const MARGIN_PT = 36; // 0.5 inch, safe for most home printers
const TITLE_PT = 54;
const GAP_PT = 8;

export interface PageFrame {
  page: { w: number; h: number };
  title: Rect;
  content: Rect;
  gapX: number;
  gapY: number;
}

export function pageFrame(size: PageSize, orientation: Orientation): PageFrame {
  const page = pageDims(size, orientation);
  const mx = MARGIN_PT / page.w;
  const my = MARGIN_PT / page.h;
  const titleH = TITLE_PT / page.h;
  return {
    page,
    title: { x: mx, y: my, w: 1 - 2 * mx, h: titleH },
    content: { x: mx, y: my + titleH, w: 1 - 2 * mx, h: 1 - 2 * my - titleH },
    gapX: GAP_PT / page.w,
    gapY: GAP_PT / page.h,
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

interface Cell {
  col: number;
  row: number;
  cw: number;
  ch: number;
}

function cellsToRects(cells: Cell[], cols: number, rows: number, frame: PageFrame): Rect[] {
  const { content, gapX, gapY } = frame;
  const cellW = (content.w - gapX * (cols - 1)) / cols;
  const cellH = (content.h - gapY * (rows - 1)) / rows;
  // Fractional col/cw (from a stretched last row) still lines up: see stretchLastRow.
  return cells.map((c) => ({
    x: content.x + c.col * (cellW + gapX),
    y: content.y + c.row * (cellH + gapY),
    w: c.cw * cellW + (c.cw - 1) * gapX,
    h: c.ch * cellH + (c.ch - 1) * gapY,
  }));
}

/** Widen a partly filled last row so the page has no empty gap at the bottom right. */
function stretchLastRow(cells: Cell[], cols: number, minRow: number): Cell[] {
  const lastRow = Math.max(...cells.map((c) => c.row));
  if (lastRow < minRow) return cells;
  const last = cells.filter((c) => c.row === lastRow && c.ch === 1);
  if (last.length === 0 || last.length >= cols) return cells;
  const cw = cols / last.length;
  last.forEach((c, i) => {
    c.col = i * cw;
    c.cw = cw;
  });
  return cells;
}

/** Pick a column count that keeps cells close to square on this page. */
function bestCols(n: number, frame: PageFrame): number {
  const aspect = (frame.content.w * frame.page.w) / (frame.content.h * frame.page.h);
  return Math.max(1, Math.min(n, Math.round(Math.sqrt(n * aspect)) || 1));
}

function gridCells(n: number, frame: PageFrame): { cells: Cell[]; cols: number; rows: number } {
  const cols = bestCols(n, frame);
  const rows = Math.ceil(n / cols);
  const cells = Array.from({ length: n }, (_, i) => ({ col: i % cols, row: Math.floor(i / cols), cw: 1, ch: 1 }));
  return { cells: stretchLastRow(cells, cols, 0), cols, rows };
}

/** First item is featured at 2x2, the rest fill the remaining cells in reading order. */
function collageCells(n: number, frame: PageFrame): { cells: Cell[]; cols: number; rows: number } {
  if (n <= 2) return gridCells(n, frame);
  const cols = n <= 5 ? 3 : n <= 12 ? 4 : 5;
  // Featured block takes 4 cells; others take 1 each.
  const rows = Math.max(2, Math.ceil((n - 1 + 4) / cols));
  const taken = new Set<string>();
  const cells: Cell[] = [{ col: 0, row: 0, cw: 2, ch: 2 }];
  for (const [c, r] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) taken.add(`${c},${r}`);
  let r = 0;
  let c = 0;
  while (cells.length < n) {
    if (!taken.has(`${c},${r}`)) {
      cells.push({ col: c, row: r, cw: 1, ch: 1 });
      taken.add(`${c},${r}`);
    }
    c++;
    if (c >= cols) {
      c = 0;
      r++;
    }
  }
  // Rows 0 and 1 sit beside the featured block, so only stretch rows below it.
  return { cells: stretchLastRow(cells, cols, 2), cols, rows };
}

export function layoutBoard(
  templateId: TemplateId,
  itemIds: string[],
  size: PageSize,
  orientation: Orientation,
  makeId: () => string,
): BoardSlot[] {
  const n = itemIds.length;
  if (n === 0) return [];
  const frame = pageFrame(size, orientation);
  const { cells, cols, rows } = templateId === "collage" ? collageCells(n, frame) : gridCells(n, frame);
  return cellsToRects(cells, cols, rows, frame).map((rect, i) => ({ ...rect, id: makeId(), itemId: itemIds[i] ?? null }));
}

export const TEMPLATES: { id: TemplateId; label: string; hint: string }[] = [
  { id: "grid", label: "Even grid", hint: "Every item gets the same space." },
  { id: "collage", label: "Feature collage", hint: "The first item is large, the rest fill around it." },
];
