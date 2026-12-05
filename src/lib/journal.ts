// Journal model helpers. Every function here is pure: it takes a board and returns a new one,
// so the editor, undo history and tests all share the same operations.
import { layoutRects, pageDims, pageFrame, suggestTemplate, type LayoutItem } from "./layout";
import type {
  BasketItem,
  Board,
  CanvasElement,
  ID,
  ItemElement,
  JournalPage,
  LegacyBoardV2,
  MeshBackground,
  Orientation,
  PageSize,
  Paper,
  PaperColor,
  PhotoFrame,
  TemplateId,
  TextElement,
  TextStyle,
} from "./types";

export const PAPERS: { id: Paper; label: string }[] = [
  { id: "plain", label: "Plain" },
  { id: "dots", label: "Dot grid" },
  { id: "grid", label: "Squared" },
  { id: "lined", label: "Lined" },
];

/** Page paper color, shared by the screen and the PDF. */
export const PAGE_COLOR = "#fdfcf8";
/** Ruling ink: light enough to sit behind photos, dark enough to read as a journal page. */
export const RULE_COLOR = "#dcd9cf";
/** Ruling spacing in PDF points (about 5 mm). */
export const RULE_PT = 14;
export const INK = "#1f2421";

export const PAPER_COLORS: Record<PaperColor, { label: string; hex: string }> = {
  white: { label: "White", hex: "#ffffff" },
  cream: { label: "Cream", hex: "#faf4e4" },
  sand: { label: "Sand", hex: "#efe6d6" },
  sage: { label: "Sage", hex: "#e3ebe1" },
  sky: { label: "Sky", hex: "#e2eaf0" },
  blush: { label: "Blush", hex: "#f3e6e2" },
};
export const PAPER_COLOR_IDS = Object.keys(PAPER_COLORS) as PaperColor[];

export const FRAMES: { id: PhotoFrame; label: string }[] = [
  { id: "none", label: "No frame" },
  { id: "polaroid", label: "Instant photo" },
  { id: "tape", label: "Taped" },
];

/** Washi tape tint, drawn semi-transparent over the top edge of taped photos. */
export const TAPE_COLOR = "#d9cbb0";
export const TAPE_OPACITY = 0.75;

interface TextPreset {
  label: string;
  w: number;
  h: number;
  sizePt: number;
  color: PaperColor;
  text: string;
}

export const TEXT_PRESETS: Record<TextStyle, TextPreset> = {
  heading: { label: "Heading", w: 0.6, h: 0.08, sizePt: 28, color: "white", text: "My goals" },
  note: { label: "Note", w: 0.3, h: 0.18, sizePt: 12, color: "cream", text: "Write a note" },
  todo: {
    label: "To-do list",
    w: 0.34,
    h: 0.2,
    sizePt: 12,
    color: "white",
    text: "First step\nSecond step\nThird step",
  },
  label: { label: "Label", w: 0.3, h: 0.05, sizePt: 12, color: "sage", text: "Label" },
};
export const TEXT_STYLES = Object.keys(TEXT_PRESETS) as TextStyle[];

/** Smallest element side, as a page fraction, so nothing shrinks out of reach. */
export const MIN_SIZE = 0.03;
/** Snap step in page-width fractions (about 7 mm on Letter). */
export const SNAP_STEP = 1 / 30;

/** Gentle tilts for the scrapbook look. Fixed, so the same basket always lays out the same way. */
const TILTS = [-2.5, 1.8, -1.2, 2.8, -3.2, 1.1, 2.2, -1.8, 0.8, -2.2];
const FRAME_CYCLE: PhotoFrame[] = ["polaroid", "none", "tape", "none"];
/** Up to this many items share one page on the first layout. Bigger baskets get more pages. */
export const ITEMS_PER_PAGE = 9;

export const newPage = (
  makeId: () => string,
  paper: Paper = "dots",
  background: MeshBackground | null = null,
): JournalPage => ({
  id: makeId(),
  paper,
  background,
  elements: [],
});

export function newTextElement(
  style: TextStyle,
  makeId: () => string,
  at: { x: number; y: number } = { x: 0.5, y: 0.5 },
): TextElement {
  const p = TEXT_PRESETS[style];
  return {
    id: makeId(),
    kind: "text",
    style,
    text: p.text,
    color: p.color,
    sizePt: p.sizePt,
    rotation: style === "note" ? -1.5 : 0,
    w: p.w,
    h: p.h,
    x: clamp(at.x - p.w / 2, 0, 1 - p.w),
    y: clamp(at.y - p.h / 2, 0, 1 - p.h),
  };
}

/** Place a basket item at a point, sized by its shape so it starts about a quarter of the page wide. */
export function newItemElement(
  item: BasketItem,
  makeId: () => string,
  pageSize: PageSize,
  orientation: Orientation,
  at: { x: number; y: number } = { x: 0.5, y: 0.5 },
): ItemElement {
  const page = pageDims(pageSize, orientation);
  const aspect = item.kind === "image" && item.height > 0 ? item.width / item.height : 1;
  const wPt = page.w * 0.32;
  const hPt = Math.min(page.h * 0.4, wPt / clamp(aspect, 0.5, 2));
  const w = wPt / page.w;
  const h = hPt / page.h;
  return {
    id: makeId(),
    kind: "item",
    itemId: item.id,
    frame: item.kind === "image" ? "polaroid" : "none",
    rotation: 0,
    w,
    h,
    x: clamp(at.x - w / 2, 0, 1 - w),
    y: clamp(at.y - h / 2, 0, 1 - h),
  };
}

export function clamp(v: number, min: number, max: number) {
  return Math.min(max, Math.max(min, v));
}

/** Round to the snap step. */
export const snap = (v: number, step = SNAP_STEP) => Math.round(v / step) * step;

/** Normalize to -180..180 so stored angles stay readable. */
export function normalizeAngle(deg: number) {
  const a = ((((deg + 180) % 360) + 360) % 360) - 180;
  return Object.is(a, -0) ? 0 : a;
}

/** Keep an element's center on the page so it can't get lost off the edge. */
export function keepOnPage<T extends CanvasElement>(el: T): T {
  const w = clamp(el.w, MIN_SIZE, 2);
  const h = clamp(el.h, MIN_SIZE, 2);
  return {
    ...el,
    w,
    h,
    x: clamp(el.x, -w / 2, 1 - w / 2),
    y: clamp(el.y, -h / 2, 1 - h / 2),
    rotation: normalizeAngle(el.rotation),
  };
}

// ---------------------------------------------------------------------------
// Building a journal from the basket

interface ArrangeOpts {
  templateId: TemplateId;
  pageSize: PageSize;
  orientation: Orientation;
  /** Tilt items slightly and vary frames for the scrapbook look. */
  scrapbook: boolean;
  makeId: () => string;
  /** Leave the title band empty on pages that have no heading. */
  withTitle?: boolean;
}

/** Lay items out with a template, then loosen them up so the page looks handmade. */
export function arrangeItems(items: BasketItem[], o: ArrangeOpts): ItemElement[] {
  const layout: LayoutItem[] = items.map((i) => ({
    id: i.id,
    aspect: i.kind === "image" && i.height > 0 ? i.width / i.height : 1,
  }));
  const rects = layoutRects(o.templateId, layout, o.pageSize, o.orientation);
  const page = pageDims(o.pageSize, o.orientation);
  return rects.map((r, i) => {
    const item = items[i]!;
    // Inset by a share of the shorter real side so tilted items only just overlap.
    const inset = o.scrapbook ? Math.min(r.w * page.w, r.h * page.h) * 0.06 : 0;
    const dx = inset / page.w;
    const dy = inset / page.h;
    return {
      id: o.makeId(),
      kind: "item",
      itemId: item.id,
      frame: o.scrapbook && item.kind === "image" ? FRAME_CYCLE[i % FRAME_CYCLE.length]! : "none",
      rotation: o.scrapbook ? TILTS[i % TILTS.length]! : 0,
      x: r.x + dx,
      y: r.y + dy,
      w: r.w - 2 * dx,
      h: r.h - 2 * dy,
    };
  });
}

/** Split n items into page-sized groups of nearly equal size. */
export function pageChunks<T>(list: T[], perPage = ITEMS_PER_PAGE): T[][] {
  // A few extra items fit on one page better than a nearly empty second page.
  if (list.length <= perPage + 3) return [list];
  const pages = Math.ceil(list.length / perPage);
  const size = Math.ceil(list.length / pages);
  const out: T[][] = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}

export function headingFor(
  title: string,
  pageSize: PageSize,
  orientation: Orientation,
  templateId: TemplateId,
  makeId: () => string,
): TextElement {
  const { title: rect } = pageFrame(pageSize, orientation, templateId);
  return {
    id: makeId(),
    kind: "text",
    style: "heading",
    text: title,
    color: "white",
    sizePt: 28,
    rotation: 0,
    ...rect,
  };
}

interface CreateOpts {
  id: ID;
  projectId: ID;
  title: string;
  /** Already in board order (theme order, then basket order). */
  items: BasketItem[];
  pageSize: PageSize;
  orientation: Orientation;
  makeId: () => string;
  now: number;
}

/** A fresh journal: the title on page one, items spread across as many pages as they need. */
export function createJournal(o: CreateOpts): Board {
  const chunks = pageChunks(o.items);
  const pages = chunks.map((chunk, i) => {
    const templateId = chunk.length ? pickTemplate(chunk) : "collage";
    const page = newPage(o.makeId);
    const elements: CanvasElement[] = arrangeItems(chunk, {
      templateId,
      pageSize: o.pageSize,
      orientation: o.orientation,
      scrapbook: true,
      makeId: o.makeId,
    });
    if (i === 0 && o.title.trim())
      elements.push(headingFor(o.title.trim(), o.pageSize, o.orientation, templateId, o.makeId));
    return { ...page, elements };
  });
  return {
    id: o.id,
    projectId: o.projectId,
    title: o.title,
    pageSize: o.pageSize,
    orientation: o.orientation,
    pages,
    updatedAt: o.now,
  };
}

function pickTemplate(items: BasketItem[]): TemplateId {
  return suggestTemplate(
    items.map((i) => ({ id: i.id, aspect: i.kind === "image" && i.height > 0 ? i.width / i.height : 1 })),
  );
}

// ---------------------------------------------------------------------------
// Editing operations

const mapPage = (board: Board, pageId: ID, fn: (p: JournalPage) => JournalPage): Board => ({
  ...board,
  pages: board.pages.map((p) => (p.id === pageId ? fn(p) : p)),
});

export function addElement(board: Board, pageId: ID, el: CanvasElement): Board {
  return mapPage(board, pageId, (p) => ({ ...p, elements: [...p.elements, keepOnPage(el)] }));
}

export function updateElement(board: Board, pageId: ID, elId: ID, patch: Partial<CanvasElement>): Board {
  return mapPage(board, pageId, (p) => ({
    ...p,
    elements: p.elements.map((e) => (e.id === elId ? keepOnPage({ ...e, ...patch } as CanvasElement) : e)),
  }));
}

export function removeElement(board: Board, pageId: ID, elId: ID): Board {
  return mapPage(board, pageId, (p) => ({ ...p, elements: p.elements.filter((e) => e.id !== elId) }));
}

export type LayerMove = "front" | "forward" | "backward" | "back";

export function reorderElement(board: Board, pageId: ID, elId: ID, move: LayerMove): Board {
  return mapPage(board, pageId, (p) => {
    const list = [...p.elements];
    const i = list.findIndex((e) => e.id === elId);
    if (i < 0) return p;
    const [el] = list.splice(i, 1);
    const to =
      move === "front" ? list.length : move === "back" ? 0 : clamp(i + (move === "forward" ? 1 : -1), 0, list.length);
    list.splice(to, 0, el!);
    return { ...p, elements: list };
  });
}

/** Move an element to another page, keeping its position, on top of that page's layers. */
export function moveElementToPage(board: Board, fromPageId: ID, elId: ID, toPageId: ID): Board {
  if (fromPageId === toPageId) return board;
  const el = board.pages.find((p) => p.id === fromPageId)?.elements.find((e) => e.id === elId);
  if (!el || !board.pages.some((p) => p.id === toPageId)) return board;
  return addElement(removeElement(board, fromPageId, elId), toPageId, el);
}

export function duplicateElement(board: Board, pageId: ID, elId: ID, makeId: () => string): Board {
  const el = board.pages.find((p) => p.id === pageId)?.elements.find((e) => e.id === elId);
  if (!el) return board;
  return addElement(board, pageId, { ...el, id: makeId(), x: el.x + 0.03, y: el.y + 0.03 });
}

/** Insert a blank page after `afterIndex` (default: at the end). It keeps the paper and background of the page before. */
export function addPage(board: Board, makeId: () => string, afterIndex = board.pages.length - 1): Board {
  const prev = board.pages[afterIndex];
  const pages = [...board.pages];
  pages.splice(afterIndex + 1, 0, newPage(makeId, prev?.paper ?? "dots", prev?.background ?? null));
  return { ...board, pages };
}

/** A journal always keeps at least one page. */
export function removePage(board: Board, pageId: ID): Board {
  if (board.pages.length <= 1) return board;
  return { ...board, pages: board.pages.filter((p) => p.id !== pageId) };
}

export function movePage(board: Board, pageId: ID, direction: -1 | 1): Board {
  const pages = [...board.pages];
  const i = pages.findIndex((p) => p.id === pageId);
  const j = i + direction;
  if (i < 0 || j < 0 || j >= pages.length) return board;
  [pages[i], pages[j]] = [pages[j]!, pages[i]!];
  return { ...board, pages };
}

export function setPaper(board: Board, pageId: ID, paper: Paper): Board {
  return mapPage(board, pageId, (p) => ({ ...p, paper }));
}

/** Set one page's background, or every page's when `pageId` is null. */
export function setBackground(board: Board, pageId: ID | null, background: MeshBackground | null): Board {
  if (pageId) return mapPage(board, pageId, (p) => ({ ...p, background }));
  return { ...board, pages: board.pages.map((p) => ({ ...p, background })) };
}

/**
 * Re-arrange the basket items on one page with a template. Text stays where it is,
 * and stays on top, so headings and notes the user wrote are never lost.
 */
export function arrangePage(
  board: Board,
  pageId: ID,
  templateId: TemplateId,
  scrapbook: boolean,
  items: Map<ID, BasketItem>,
  makeId: () => string,
): Board {
  return mapPage(board, pageId, (p) => {
    const placed = p.elements.filter((e): e is ItemElement => e.kind === "item");
    const list = placed.map((e) => items.get(e.itemId)).filter((i): i is BasketItem => !!i);
    const arranged = arrangeItems(list, {
      templateId,
      pageSize: board.pageSize,
      orientation: board.orientation,
      scrapbook,
      makeId,
    });
    // Keep each item's chosen frame when it isn't a scrapbook re-shuffle.
    const frames = new Map(placed.map((e) => [e.itemId, e.frame]));
    const items2 = arranged.map((e) => (scrapbook ? e : { ...e, frame: frames.get(e.itemId) ?? e.frame }));
    const others = p.elements.filter((e) => e.kind !== "item");
    return { ...p, elements: [...items2, ...others] };
  });
}

/** Drop every placement of a basket item, on every page. Used when the item is deleted. */
export function removeItemEverywhere(board: Board, itemId: ID): Board {
  return {
    ...board,
    pages: board.pages.map((p) => ({
      ...p,
      elements: p.elements.filter((e) => !(e.kind === "item" && e.itemId === itemId)),
    })),
  };
}

export function placedItemIds(board: Board): Set<ID> {
  const ids = new Set<ID>();
  for (const p of board.pages) for (const e of p.elements) if (e.kind === "item") ids.add(e.itemId);
  return ids;
}

export const elementCount = (board: Board) => board.pages.reduce((n, p) => n + p.elements.length, 0);

/** Lines of a to-do list. A leading "x " or "[x]" marks a line as done. */
export function todoLines(text: string): { text: string; done: boolean }[] {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const m = /^(\[x\]|x)\s+/i.exec(line);
      return m ? { text: line.slice(m[0].length), done: true } : { text: line.replace(/^\[\s?\]\s*/, ""), done: false };
    });
}

// ---------------------------------------------------------------------------
// Migration

/** Schema 2 boards had fixed slots and a printed title. Turn them into one journal page. */
export function migrateBoardV2(old: LegacyBoardV2, makeId: () => string): Board {
  const elements: CanvasElement[] = old.slots
    .filter((s) => s.itemId)
    .map((s) => ({
      id: s.id,
      kind: "item" as const,
      itemId: s.itemId as ID,
      frame: "none" as const,
      rotation: 0,
      x: s.x,
      y: s.y,
      w: s.w,
      h: s.h,
    }));
  if (old.title.trim())
    elements.push(headingFor(old.title.trim(), old.pageSize, old.orientation, old.templateId, makeId));
  return {
    id: old.id,
    projectId: old.projectId,
    title: old.title,
    pageSize: old.pageSize,
    orientation: old.orientation,
    pages: [{ id: makeId(), paper: "plain", background: null, elements }],
    updatedAt: old.updatedAt,
  };
}

export const isLegacyBoard = (b: unknown): b is LegacyBoardV2 =>
  typeof b === "object" && b !== null && Array.isArray((b as { slots?: unknown }).slots) && !("pages" in b);

/**
 * Change paper size or direction without distorting anything: centers keep their place on the page,
 * and every element is scaled by the same factor so photos keep their shape.
 */
export function resizeJournal(board: Board, pageSize: PageSize, orientation: Orientation): Board {
  const from = pageDims(board.pageSize, board.orientation);
  const to = pageDims(pageSize, orientation);
  const s = Math.min(to.w / from.w, to.h / from.h);
  const kx = (from.w * s) / to.w;
  const ky = (from.h * s) / to.h;
  return {
    ...board,
    pageSize,
    orientation,
    pages: board.pages.map((p) => ({
      ...p,
      elements: p.elements.map((e) => {
        const cx = e.x + e.w / 2;
        const cy = e.y + e.h / 2;
        const w = e.w * kx;
        const h = e.h * ky;
        return keepOnPage({ ...e, w, h, x: cx - w / 2, y: cy - h / 2 });
      }),
    })),
  };
}

// ---------------------------------------------------------------------------
// Frame geometry, in points, shared by the screen and the PDF so both match.

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Where the photo sits inside its element box. Polaroids get a white border with a deeper bottom. */
export function photoBox(frame: PhotoFrame, wPt: number, hPt: number): Box {
  if (frame !== "polaroid") return { x: 0, y: 0, w: wPt, h: hPt };
  const pad = Math.min(wPt, hPt) * 0.055;
  const bottom = pad * 3.2;
  return { x: pad, y: pad, w: Math.max(1, wPt - 2 * pad), h: Math.max(1, hPt - pad - bottom) };
}

/** A strip of washi tape across the top edge, slightly tilted relative to the photo. */
export function tapeBox(wPt: number, hPt: number): Box & { rotation: number } {
  const w = Math.min(wPt * 0.42, 110);
  const h = Math.min(Math.max(hPt * 0.09, 10), 22);
  return { x: (wPt - w) / 2, y: -h * 0.45, w, h, rotation: -3 };
}

/** Inner padding for text boxes in points. Headings sit straight on the page with none. */
export const textPadding = (style: TextStyle) => (style === "heading" ? 0 : style === "label" ? 6 : 10);
