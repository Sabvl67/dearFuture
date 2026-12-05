// Printable PDF export with pdf-lib. Runs entirely in the browser.
// Text is drawn to a canvas first so any language or emoji prints, which PDF standard fonts can't do.
import { PDFDocument, rgb } from "pdf-lib";
import { coverCrop } from "./images";
import { getTemplate, pageFrame } from "./layout";
import type { BasketItem, Board, ID } from "./types";

const PRINT_PPI = 300;
const MAX_IMAGE_PX = 2400; // keeps memory sane on phones while still printing well
const TEXT_SCALE = 3; // canvas pixels per PDF point for text blocks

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

interface TextBlockOpts {
  font: (sizePx: number) => string;
  color: string;
  background?: string;
  align: "left" | "center";
  maxSizePt: number;
  minSizePt: number;
  paddingPt: number;
}

/** Fit text into a box, shrinking the font as needed, and return a PNG. */
async function renderText(text: string, wPt: number, hPt: number, o: TextBlockOpts): Promise<Uint8Array> {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(wPt * TEXT_SCALE);
  canvas.height = Math.round(hPt * TEXT_SCALE);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not available in this browser.");
  if (o.background) {
    ctx.fillStyle = o.background;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  const pad = o.paddingPt * TEXT_SCALE;
  const innerW = canvas.width - pad * 2;
  const innerH = canvas.height - pad * 2;
  let sizePt = o.maxSizePt;
  let lines: string[] = [];
  let lineH = 0;
  for (; sizePt >= o.minSizePt; sizePt -= 0.5) {
    ctx.font = o.font(sizePt * TEXT_SCALE);
    lines = wrapLines(ctx, text, innerW);
    lineH = sizePt * TEXT_SCALE * 1.35;
    if (lines.length * lineH <= innerH) break;
  }
  const maxLines = Math.max(1, Math.floor(innerH / lineH));
  if (lines.length > maxLines) {
    lines = lines.slice(0, maxLines);
    lines[maxLines - 1] = `${lines[maxLines - 1]}…`;
  }
  ctx.fillStyle = o.color;
  ctx.textBaseline = "top";
  ctx.textAlign = o.align;
  const x = o.align === "center" ? canvas.width / 2 : pad;
  const top = pad + Math.max(0, (innerH - lines.length * lineH) / 2);
  lines.forEach((line, i) => ctx.fillText(line, x, top + i * lineH, innerW));
  const blob = await new Promise<Blob>((res, rej) =>
    canvas.toBlob((b) => (b ? res(b) : rej(new Error("Text render failed"))), "image/png"),
  );
  return new Uint8Array(await blob.arrayBuffer());
}

const serif = (px: number) => `${px}px Georgia, "Times New Roman", serif`;
const sans = (px: number) => `${px}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
const sansBold = (px: number) => `600 ${px}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;

export interface PdfInput {
  board: Board;
  items: BasketItem[];
  getOriginal: (id: ID) => Promise<Blob | undefined>;
  onProgress?: (done: number, total: number) => void;
}

export interface PdfResult {
  bytes: Uint8Array;
  /** Items that couldn't be drawn (usually a damaged photo). The rest of the page is still made. */
  skipped: number;
}

export async function exportBoardPdf({ board, items, getOriginal, onProgress }: PdfInput): Promise<PdfResult> {
  const frame = pageFrame(board.pageSize, board.orientation, board.templateId);
  const { style } = getTemplate(board.templateId);
  const { w: W, h: H } = frame.page;
  const doc = await PDFDocument.create();
  doc.setTitle(board.title || "Vision board");
  doc.setCreator("Dear Future");
  doc.setProducer("Dear Future");
  const page = doc.addPage([W, H]);
  page.drawRectangle({ x: 0, y: 0, width: W, height: H, color: hexToRgb(style.background) });

  // PDF y runs bottom-up; our rects run top-down.
  const toPdf = (r: { x: number; y: number; w: number; h: number }) => ({
    x: r.x * W,
    y: H - (r.y + r.h) * H,
    width: r.w * W,
    height: r.h * H,
  });

  if (board.title.trim()) {
    const t = toPdf(frame.title);
    const text = style.titleUppercase ? board.title.trim().toUpperCase() : board.title.trim();
    const png = await renderText(text, t.width, t.height - 12, {
      font: style.titleFont === "serif" ? serif : sansBold,
      color: style.ink,
      align: style.titleAlign,
      maxSizePt: style.titleSizePt,
      minSizePt: 12,
      paddingPt: 0,
    });
    page.drawImage(await doc.embedPng(png), { ...t, y: t.y + 12, height: t.height - 12 });
  }

  const byId = new Map(items.map((i) => [i.id, i]));
  const filled = board.slots.filter((s) => s.itemId && byId.has(s.itemId));
  let skipped = 0;
  for (const [done, slot] of filled.entries()) {
    onProgress?.(done, filled.length);
    const item = byId.get(slot.itemId as string);
    if (!item) continue;
    const box = toPdf(slot);
    try {
      if (item.kind === "image") {
        const original = await getOriginal(item.id);
        if (!original) throw new Error("Missing original");
        const maxPx = Math.min(MAX_IMAGE_PX, (Math.max(box.width, box.height) / 72) * PRINT_PPI);
        const jpg = await coverCrop(original, box.width, box.height, maxPx);
        page.drawImage(await doc.embedJpg(new Uint8Array(await jpg.arrayBuffer())), box);
      } else {
        const png = await renderText(item.text, box.width, box.height, {
          font: sans,
          color: style.ink,
          background: style.noteBackground,
          align: "center",
          maxSizePt: 16,
          minSizePt: 6,
          paddingPt: 10,
        });
        page.drawImage(await doc.embedPng(png), box);
      }
    } catch (err) {
      console.error(err);
      skipped++;
    }
  }
  onProgress?.(filled.length, filled.length);
  return { bytes: await doc.save(), skipped };
}

/** Warn when a photo would print below ~150 PPI in its slot. */
export function lowResolutionItems(board: Board, items: BasketItem[]): ID[] {
  const { page } = pageFrame(board.pageSize, board.orientation, board.templateId);
  const byId = new Map(items.map((i) => [i.id, i]));
  const low: ID[] = [];
  for (const s of board.slots) {
    const item = s.itemId ? byId.get(s.itemId) : undefined;
    if (!item || item.kind !== "image") continue;
    const inchesW = (s.w * page.w) / 72;
    const inchesH = (s.h * page.h) / 72;
    // Cover-crop scales by the tighter side, so that side sets the printed resolution.
    const ppi = Math.min(item.width / inchesW, item.height / inchesH);
    if (ppi < 150) low.push(item.id);
  }
  return low;
}
