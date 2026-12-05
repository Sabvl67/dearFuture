// Printable PDF export with pdf-lib. Runs entirely in the browser. One PDF page per journal page.
// Text is drawn to a canvas first so any language or emoji prints, which PDF standard fonts can't do.
import { degrees, PDFDocument, rgb, type PDFImage, type PDFPage } from "pdf-lib";
import { MESH_RULE_OPACITY, MESH_RULE_RGB, paintMesh } from "./backgrounds";
import { coverCrop } from "./images";
import {
  INK,
  PAGE_COLOR,
  PAPER_COLORS,
  photoBox,
  RULE_COLOR,
  RULE_PT,
  TAPE_COLOR,
  TAPE_OPACITY,
  tapeBox,
  textPadding,
  todoLines,
  type Box,
} from "./journal";
import { pageDims } from "./layout";
import { cardSvg, svgDataUrl } from "./stationery";
import type { BasketItem, Board, CanvasElement, ID, JournalPage, MeshBackground, TextStyle } from "./types";

const PRINT_PPI = 300;
const MAX_IMAGE_PX = 2400; // keeps memory sane on phones while still printing well
const TEXT_SCALE = 3; // canvas pixels per PDF point for text and stickers

function hexToRgb(hex: string) {
  const n = parseInt(hex.replace("#", ""), 16);
  return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const lines: string[] = [];
  for (const para of text.split(/\n/)) {
    const words = para.split(/\s+/).filter(Boolean);
    if (!words.length) {
      lines.push("");
      continue;
    }
    let line = "";
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width <= maxW || !line) {
        line = test;
      } else {
        lines.push(line);
        line = word;
      }
    }
    lines.push(line);
  }
  return lines;
}

const serif = (px: number) => `${px}px Georgia, "Times New Roman", serif`;
const sans = (px: number) => `${px}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
const sansBold = (px: number) => `600 ${px}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;

const FONTS: Record<TextStyle, (px: number) => string> = {
  heading: serif,
  note: sans,
  todo: sans,
  label: sansBold,
};

function canvasPng(canvas: HTMLCanvasElement): Promise<Uint8Array> {
  return new Promise<Blob>((res, rej) =>
    canvas.toBlob((b) => (b ? res(b) : rej(new Error("Render failed"))), "image/png"),
  ).then(async (b) => {
    canvas.width = canvas.height = 0;
    return new Uint8Array(await b.arrayBuffer());
  });
}

interface TextOpts {
  style: TextStyle;
  background?: string;
  maxSizePt: number;
}

/** Fit text into a box, shrinking the font as needed, and return a PNG. To-do lists get drawn checkboxes. */
async function renderText(text: string, wPt: number, hPt: number, o: TextOpts): Promise<Uint8Array> {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(wPt * TEXT_SCALE));
  canvas.height = Math.max(1, Math.round(hPt * TEXT_SCALE));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not available in this browser.");
  if (o.background) {
    ctx.fillStyle = o.background;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  const todo = o.style === "todo";
  const items = todo ? todoLines(text) : [];
  const pad = textPadding(o.style) * TEXT_SCALE;
  const innerW = canvas.width - pad * 2;
  const innerH = canvas.height - pad * 2;
  const font = FONTS[o.style];
  let sizePt = o.maxSizePt;
  let lines: { text: string; box: boolean; done: boolean }[] = [];
  let lineH = 0;
  let boxW = 0;
  for (; sizePt >= 5; sizePt -= 0.5) {
    const px = sizePt * TEXT_SCALE;
    ctx.font = font(px);
    lineH = px * 1.35;
    boxW = todo ? px * 1.4 : 0;
    lines = todo
      ? items.flatMap((it) =>
          wrapLines(ctx, it.text, innerW - boxW).map((t, k) => ({ text: t, box: k === 0, done: it.done })),
        )
      : wrapLines(ctx, text, innerW).map((t) => ({ text: t, box: false, done: false }));
    if (lines.length * lineH <= innerH) break;
  }
  const maxLines = Math.max(1, Math.floor(innerH / lineH));
  if (lines.length > maxLines) {
    lines = lines.slice(0, maxLines);
    lines[maxLines - 1] = { ...lines[maxLines - 1]!, text: `${lines[maxLines - 1]!.text}…` };
  }
  const align = o.style === "heading" || o.style === "label" || o.style === "note" ? "center" : "left";
  ctx.fillStyle = INK;
  ctx.strokeStyle = INK;
  ctx.textBaseline = "middle";
  ctx.textAlign = align;
  const top = pad + Math.max(0, (innerH - lines.length * lineH) / 2);
  lines.forEach((line, i) => {
    const cy = top + i * lineH + lineH / 2;
    if (todo) {
      const s = sizePt * TEXT_SCALE * 0.8;
      if (line.box) {
        ctx.lineWidth = Math.max(1, TEXT_SCALE * 0.6);
        ctx.strokeRect(pad, cy - s / 2, s, s);
        if (line.done) {
          ctx.beginPath();
          ctx.moveTo(pad + s * 0.2, cy);
          ctx.lineTo(pad + s * 0.42, cy + s * 0.25);
          ctx.lineTo(pad + s * 0.82, cy - s * 0.3);
          ctx.stroke();
        }
      }
      ctx.fillText(line.text, pad + boxW, cy, innerW - boxW);
    } else {
      ctx.fillText(line.text, align === "center" ? canvas.width / 2 : pad, cy, innerW);
    }
  });
  return canvasPng(canvas);
}

/** Rasterize a bundled sticker (usually SVG) at print resolution. */
async function renderSticker(src: string, wPt: number, hPt: number): Promise<Uint8Array> {
  const img = new Image();
  img.decoding = "async";
  img.src = src;
  await img.decode();
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(wPt * TEXT_SCALE));
  canvas.height = Math.max(1, Math.round(hPt * TEXT_SCALE));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not available in this browser.");
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvasPng(canvas);
}

/** Mesh backgrounds are smooth, so a modest raster prints cleanly and keeps the file small. */
const MESH_PX = 900;

async function renderMesh(bg: MeshBackground, W: number, H: number): Promise<Uint8Array> {
  const canvas = document.createElement("canvas");
  canvas.width = MESH_PX;
  canvas.height = Math.round((MESH_PX * H) / W);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not available");
  paintMesh(ctx, bg, canvas.width, canvas.height);
  const blob = await new Promise<Blob>((res, rej) =>
    canvas.toBlob((b) => (b ? res(b) : rej(new Error("Render failed"))), "image/jpeg", 0.92),
  );
  canvas.width = canvas.height = 0;
  return new Uint8Array(await blob.arrayBuffer());
}

/** Draw the page color or mesh, then the ruling: dots, squares or lines, inside a small margin like a real notebook. */
async function drawPaper(
  doc: PDFDocument,
  page: PDFPage,
  jp: JournalPage,
  W: number,
  H: number,
  meshes: Map<string, PDFImage>,
) {
  page.drawRectangle({ x: 0, y: 0, width: W, height: H, color: hexToRgb(PAGE_COLOR) });
  let opacity = 1;
  let color = hexToRgb(RULE_COLOR);
  if (jp.background) {
    try {
      // Pages that share a background share one embedded image.
      const key = JSON.stringify(jp.background);
      let img = meshes.get(key);
      if (!img) {
        img = await doc.embedJpg(await renderMesh(jp.background, W, H));
        meshes.set(key, img);
      }
      page.drawImage(img, { x: 0, y: 0, width: W, height: H });
      const [r, g, b] = MESH_RULE_RGB;
      color = rgb(r / 255, g / 255, b / 255);
      opacity = MESH_RULE_OPACITY;
    } catch (err) {
      // Plain paper is a fine fallback; the rest of the page still prints.
      console.error(err);
    }
  }
  const paper = jp.paper;
  if (paper === "plain") return;
  const m = RULE_PT * 1.5;
  if (paper === "dots") {
    for (let x = m; x <= W - m + 0.01; x += RULE_PT)
      for (let y = m; y <= H - m + 0.01; y += RULE_PT) page.drawCircle({ x, y, size: 0.7, color, opacity });
    return;
  }
  for (let y = m; y <= H - m + 0.01; y += RULE_PT)
    page.drawLine({ start: { x: m, y }, end: { x: W - m, y }, thickness: 0.4, color, opacity });
  if (paper === "grid")
    for (let x = m; x <= W - m + 0.01; x += RULE_PT)
      page.drawLine({ start: { x, y: m }, end: { x, y: H - m }, thickness: 0.4, color, opacity });
}

export interface PdfInput {
  board: Board;
  items: BasketItem[];
  getOriginal: (id: ID) => Promise<Blob | undefined>;
  onProgress?: (done: number, total: number) => void;
}

export interface PdfResult {
  bytes: Uint8Array;
  /** Elements that couldn't be drawn (usually a damaged photo). The rest of the journal is still made. */
  skipped: number;
}

/**
 * Turn a box inside a rotated element into pdf-lib draw options.
 * Element boxes are top-down page fractions rotated clockwise; PDF is bottom-up and rotates counterclockwise
 * around a shape's bottom-left corner, so we rotate that corner around the element center ourselves.
 */
function placer(el: CanvasElement, W: number, H: number) {
  const ew = el.w * W;
  const eh = el.h * H;
  const cx = (el.x + el.w / 2) * W;
  const cy = H - (el.y + el.h / 2) * H;
  return (b: Box, extraRotation = 0) => {
    const theta = -(el.rotation + extraRotation);
    const rad = (theta * Math.PI) / 180;
    // Rotate the child's own center around the element center, then its corner around its center.
    const ox = b.x + b.w / 2 - ew / 2;
    const oy = eh / 2 - (b.y + b.h / 2);
    const elRad = (-el.rotation * Math.PI) / 180;
    const bx = cx + ox * Math.cos(elRad) - oy * Math.sin(elRad);
    const by = cy + ox * Math.sin(elRad) + oy * Math.cos(elRad);
    const hx = -b.w / 2;
    const hy = -b.h / 2;
    return {
      x: bx + hx * Math.cos(rad) - hy * Math.sin(rad),
      y: by + hx * Math.sin(rad) + hy * Math.cos(rad),
      width: b.w,
      height: b.h,
      rotate: degrees(theta),
    };
  };
}

export async function exportBoardPdf({ board, items, getOriginal, onProgress }: PdfInput): Promise<PdfResult> {
  const { w: W, h: H } = pageDims(board.pageSize, board.orientation);
  const doc = await PDFDocument.create();
  doc.setTitle(board.title || "Vision journal");
  doc.setCreator("Dear Future");
  doc.setProducer("Dear Future");
  const byId = new Map(items.map((i) => [i.id, i]));
  const total = board.pages.reduce((n, p) => n + p.elements.length, 0);
  let done = 0;
  let skipped = 0;
  const meshes = new Map<string, PDFImage>();

  for (const jp of board.pages) {
    const page = doc.addPage([W, H]);
    await drawPaper(doc, page, jp, W, H, meshes);
    for (const el of jp.elements) {
      onProgress?.(done++, total);
      try {
        await drawElement(doc, page, el, W, H, byId, getOriginal);
      } catch (err) {
        console.error(err);
        skipped++;
      }
    }
  }
  onProgress?.(total, total);
  return { bytes: await doc.save(), skipped };
}

/** Draw one element. Add a case here when a new element kind joins the CanvasElement union. */
async function drawElement(
  doc: PDFDocument,
  page: PDFPage,
  el: CanvasElement,
  W: number,
  H: number,
  byId: Map<ID, BasketItem>,
  getOriginal: (id: ID) => Promise<Blob | undefined>,
) {
  const place = placer(el, W, H);
  const ew = el.w * W;
  const eh = el.h * H;
  const whole: Box = { x: 0, y: 0, w: ew, h: eh };
  switch (el.kind) {
    case "item": {
      const item = byId.get(el.itemId);
      if (!item) return;
      if (item.kind === "note") {
        const png = await renderText(item.text, ew, eh, {
          style: "note",
          background: PAPER_COLORS.cream.hex,
          maxSizePt: 14,
        });
        page.drawImage(await doc.embedPng(png), place(whole));
        return;
      }
      if (el.frame === "polaroid") {
        page.drawRectangle({
          ...place(whole),
          color: rgb(1, 1, 1),
          borderColor: hexToRgb("#e4e1d8"),
          borderWidth: 0.5,
        });
      }
      const box = photoBox(el.frame, ew, eh);
      const original = await getOriginal(item.id);
      if (!original) throw new Error("Missing original");
      const maxPx = Math.min(MAX_IMAGE_PX, (Math.max(box.w, box.h) / 72) * PRINT_PPI);
      const jpg = await coverCrop(original, box.w, box.h, maxPx);
      page.drawImage(await doc.embedJpg(new Uint8Array(await jpg.arrayBuffer())), place(box));
      if (el.frame === "tape") {
        const t = tapeBox(ew, eh);
        page.drawRectangle({ ...place(t, t.rotation), color: hexToRgb(TAPE_COLOR), opacity: TAPE_OPACITY });
      }
      return;
    }
    case "text": {
      if (!el.text.trim()) return;
      const png = await renderText(el.text, ew, eh, {
        style: el.style,
        background: el.style === "heading" ? undefined : PAPER_COLORS[el.color].hex,
        maxSizePt: el.sizePt,
      });
      page.drawImage(await doc.embedPng(png), place(whole));
      return;
    }
    case "sticker": {
      const png = await renderSticker(el.src, ew, eh);
      page.drawImage(await doc.embedPng(png), place(whole));
      return;
    }
    case "card": {
      // Same SVG as the screen, rasterized at print resolution.
      const png = await renderSticker(svgDataUrl(cardSvg(el, ew, eh)), ew, eh);
      page.drawImage(await doc.embedPng(png), place(whole));
      return;
    }
    default:
      // A kind this build doesn't know how to print yet. Skip it rather than fail the whole PDF.
      return;
  }
}

/** Warn when a photo would print below ~150 PPI where it sits. */
export function lowResolutionItems(board: Board, items: BasketItem[]): ID[] {
  const page = pageDims(board.pageSize, board.orientation);
  const byId = new Map(items.map((i) => [i.id, i]));
  const low = new Set<ID>();
  for (const p of board.pages)
    for (const e of p.elements) {
      if (e.kind !== "item") continue;
      const item = byId.get(e.itemId);
      if (!item || item.kind !== "image") continue;
      const box = photoBox(e.frame, e.w * page.w, e.h * page.h);
      // Cover-crop scales by the tighter side, so that side sets the printed resolution.
      const ppi = Math.min(item.width / (box.w / 72), item.height / (box.h / 72));
      if (ppi < 150) low.add(item.id);
    }
  return [...low];
}
