// Stationery cards: sticky notes, to-do lists, quotes, goals, gratitude prompts and habit trackers.
// Each card is drawn by one pure function, cardSvg, so the screen preview and the PDF look the same.
// The SVG is self-contained (no external files, system fonts only) so it works as an <img> and on a canvas.

export type CardKind = "sticky" | "todo" | "quote" | "goal" | "gratitude" | "habit";

export interface CheckItem {
  id: string;
  text: string;
  done: boolean;
}

export interface StickyData {
  text: string;
}
export interface TodoData {
  title: string;
  items: CheckItem[];
}
export interface QuoteData {
  text: string;
  author: string;
}
export interface GoalData {
  goal: string;
  why: string;
  byWhen: string;
  steps: CheckItem[];
}
export interface GratitudeData {
  prompt: string;
  lines: string[];
}
export interface HabitData {
  habit: string;
  /** One entry per day. Length is one of HABIT_LENGTHS. */
  done: boolean[];
}

export interface CardDataMap {
  sticky: StickyData;
  todo: TodoData;
  quote: QuoteData;
  goal: GoalData;
  gratitude: GratitudeData;
  habit: HabitData;
}

/** A card as stored on a journal page (minus the shared position fields). */
export type CardFields = { [K in CardKind]: { card: K; variant: string; data: CardDataMap[K] } }[CardKind];

export const LIMITS = {
  short: 120,
  long: 600,
  listItems: 12,
  gratitudeLines: 5,
} as const;
export const HABIT_LENGTHS = [7, 14, 21, 30] as const;

interface VariantDef {
  id: string;
  label: string;
  paper: string;
  ink: string;
  /** Rule lines, accents and checkboxes. */
  line: string;
}

const INK = "#1f2421";
const MUTED = "#5f6661";

/** Muted, paper-like colors. One accent family, nothing loud. */
export const VARIANTS: Record<CardKind, VariantDef[]> = {
  sticky: [
    { id: "butter", label: "Butter", paper: "#f5ecc4", ink: INK, line: "#d9cb8e" },
    { id: "sage", label: "Sage", paper: "#e2eadc", ink: INK, line: "#b7c7ad" },
    { id: "mist", label: "Mist", paper: "#e1e9ef", ink: INK, line: "#b4c5d1" },
    { id: "clay", label: "Clay", paper: "#efe1d8", ink: INK, line: "#d2b6a5" },
    { id: "paper", label: "Paper", paper: "#f8f6f0", ink: INK, line: "#dcd8cc" },
  ],
  todo: [
    { id: "lined", label: "Lined", paper: "#fdfcf8", ink: INK, line: "#c9d3da" },
    { id: "grid", label: "Grid", paper: "#fbfbf8", ink: INK, line: "#d9ddd6" },
    { id: "kraft", label: "Kraft", paper: "#e6d8bf", ink: INK, line: "#b9a582" },
  ],
  quote: [
    { id: "card", label: "Card", paper: "#fbf9f3", ink: INK, line: "#4a6656" },
    { id: "label", label: "Label", paper: "#ffffff", ink: INK, line: "#1f2421" },
    { id: "ink", label: "Dark", paper: "#2b302d", ink: "#f4f3ee", line: "#9fb3a6" },
  ],
  goal: [
    { id: "index", label: "Index card", paper: "#fdfcf8", ink: INK, line: "#c9d3da" },
    { id: "sage", label: "Sage", paper: "#eef2ea", ink: INK, line: "#b7c7ad" },
  ],
  gratitude: [
    { id: "lined", label: "Lined", paper: "#fdfcf8", ink: INK, line: "#c9d3da" },
    { id: "butter", label: "Butter", paper: "#f7f0d6", ink: INK, line: "#d9cb8e" },
  ],
  habit: [
    { id: "dots", label: "Circles", paper: "#fdfcf8", ink: INK, line: "#4a6656" },
    { id: "squares", label: "Squares", paper: "#fdfcf8", ink: INK, line: "#5f6661" },
  ],
};

/** Natural size in PDF points. Fonts scale with the card when it is resized. */
export const BASE_SIZE: Record<CardKind, { w: number; h: number }> = {
  sticky: { w: 140, h: 140 },
  todo: { w: 170, h: 210 },
  quote: { w: 200, h: 110 },
  goal: { w: 200, h: 140 },
  gratitude: { w: 180, h: 150 },
  habit: { w: 200, h: 90 },
};

export const CARD_LABELS: Record<CardKind, string> = {
  sticky: "Sticky note",
  todo: "To-do list",
  quote: "Affirmation card",
  goal: "Goal card",
  gratitude: "Gratitude prompt",
  habit: "Habit tracker",
};

let idCounter = 0;
export const checkId = () => `c${Date.now().toString(36)}${(idCounter++).toString(36)}`;

export function defaultData<K extends CardKind>(card: K): CardDataMap[K] {
  const d: CardDataMap = {
    sticky: { text: "" },
    todo: { title: "To do", items: [1, 2, 3].map(() => ({ id: checkId(), text: "", done: false })) },
    quote: { text: "I am allowed to take up space.", author: "" },
    goal: { goal: "", why: "", byWhen: "", steps: [1, 2, 3].map(() => ({ id: checkId(), text: "", done: false })) },
    gratitude: { prompt: "Three things I'm grateful for", lines: ["", "", ""] },
    habit: { habit: "", done: Array<boolean>(7).fill(false) },
  };
  return d[card];
}

export function newCard<K extends CardKind>(card: K, variant?: string): Extract<CardFields, { card: K }> {
  return { card, variant: variantOf(card, variant ?? "").id, data: defaultData(card) } as unknown as Extract<
    CardFields,
    { card: K }
  >;
}

export function variantOf(card: CardKind, id: string): VariantDef {
  const list = VARIANTS[card];
  return list.find((v) => v.id === id) ?? (list[0] as VariantDef);
}

// ---------- Text measuring and wrapping ----------

export type Measure = (text: string, font: string) => number;

/** Rough width estimate for tests and server builds. The browser uses canvas measureText. */
export const estimateMeasure: Measure = (text, font) => {
  const size = Number(/(\d+(?:\.\d+)?)px/.exec(font)?.[1] ?? 12);
  return text.length * size * (font.includes("Georgia") ? 0.5 : 0.52);
};

let canvasCtx: CanvasRenderingContext2D | null = null;
export const browserMeasure: Measure = (text, font) => {
  if (typeof document === "undefined") return estimateMeasure(text, font);
  canvasCtx ??= document.createElement("canvas").getContext("2d");
  if (!canvasCtx) return estimateMeasure(text, font);
  canvasCtx.font = font;
  return canvasCtx.measureText(text).width;
};

export const SERIF = 'Georgia, "Times New Roman", serif';
export const SANS = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

/** Break text into lines that fit maxW. Long words are split so nothing overflows. */
export function wrap(text: string, maxW: number, font: string, measure: Measure): string[] {
  const out: string[] = [];
  for (const para of text.split("\n")) {
    const words = para.split(/\s+/).filter(Boolean);
    if (!words.length) {
      out.push("");
      continue;
    }
    let line = "";
    for (let word of words) {
      // Split words wider than the line (URLs, long names).
      while (measure(word, font) > maxW && word.length > 1) {
        let cut = word.length - 1;
        while (cut > 1 && measure(word.slice(0, cut), font) > maxW) cut--;
        if (line) out.push(line);
        out.push(word.slice(0, cut));
        line = "";
        word = word.slice(cut);
      }
      const test = line ? `${line} ${word}` : word;
      if (!line || measure(test, font) <= maxW) line = test;
      else {
        out.push(line);
        line = word;
      }
    }
    out.push(line);
  }
  return out;
}

/** Wrap, then cut to maxLines with an ellipsis on the last kept line. */
export function clampLines(lines: string[], maxLines: number): string[] {
  if (maxLines <= 0) return [];
  if (lines.length <= maxLines) return lines;
  const kept = lines.slice(0, maxLines);
  kept[maxLines - 1] = `${(kept[maxLines - 1] ?? "").replace(/\s+$/, "")}…`;
  return kept;
}

export function escapeXml(s: string): string {
  return (
    s
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&apos;")
      // Strip control characters that are not allowed in XML.
      .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "")
  );
}

const n = (v: number) => (Math.round(v * 100) / 100).toString();

// ---------- Drawing helpers ----------

interface Ctx {
  w: number;
  h: number;
  /** Scale relative to the card's natural size. */
  s: number;
  v: VariantDef;
  measure: Measure;
  parts: string[];
}

function textLines(
  c: Ctx,
  lines: string[],
  x: number,
  y: number,
  o: {
    size: number;
    family: string;
    color?: string;
    anchor?: "start" | "middle";
    italic?: boolean;
    weight?: number;
    lh?: number;
  },
) {
  const lh = (o.lh ?? 1.3) * o.size;
  const attrs = [
    `font-family='${escapeXml(o.family)}'`,
    `font-size='${n(o.size)}'`,
    `fill='${o.color ?? c.v.ink}'`,
    o.anchor === "middle" ? "text-anchor='middle'" : "",
    o.italic ? "font-style='italic'" : "",
    o.weight ? `font-weight='${o.weight}'` : "",
  ]
    .filter(Boolean)
    .join(" ");
  lines.forEach((line, i) => {
    if (!line) return;
    c.parts.push(`<text x='${n(x)}' y='${n(y + i * lh + o.size * 0.8)}' ${attrs}>${escapeXml(line)}</text>`);
  });
  return lines.length * lh;
}

function fontStr(size: number, family: string, italic = false, weight = 400) {
  return `${italic ? "italic " : ""}${weight} ${size}px ${family}`;
}

/** Shrink font from max to min until the text fits the box. */
function fitText(
  c: Ctx,
  text: string,
  boxW: number,
  boxH: number,
  family: string,
  max: number,
  min: number,
  italic = false,
) {
  let size = max;
  let lines: string[] = [];
  for (; size >= min; size -= 0.5) {
    lines = wrap(text, boxW, fontStr(size, family, italic), c.measure);
    if (lines.length * size * 1.3 <= boxH) return { size, lines };
  }
  size = min;
  lines = wrap(text, boxW, fontStr(size, family, italic), c.measure);
  return { size, lines: clampLines(lines, Math.floor(boxH / (size * 1.3))) };
}

function checkbox(c: Ctx, x: number, y: number, size: number, done: boolean, round = false) {
  const r = round ? size / 2 : size * 0.18;
  c.parts.push(
    `<rect x='${n(x)}' y='${n(y)}' width='${n(size)}' height='${n(size)}' rx='${n(r)}' fill='none' stroke='${c.v.ink}' stroke-opacity='0.7' stroke-width='${n(Math.max(0.6, size * 0.09))}'/>`,
  );
  if (done) {
    c.parts.push(
      `<path d='M${n(x + size * 0.2)} ${n(y + size * 0.52)} L${n(x + size * 0.42)} ${n(y + size * 0.74)} L${n(x + size * 0.82)} ${n(y + size * 0.26)}' fill='none' stroke='${c.v.line === c.v.paper ? c.v.ink : "#4a6656"}' stroke-width='${n(size * 0.14)}' stroke-linecap='round' stroke-linejoin='round'/>`,
    );
  }
}

function paper(c: Ctx, o: { shadow?: boolean; fold?: boolean; radius?: number } = {}) {
  const { w, h, v } = c;
  const pad = o.shadow ? 3 * c.s : 0;
  const pw = w - pad;
  const ph = h - pad;
  if (o.shadow) {
    c.parts.push(
      `<rect x='${n(pad)}' y='${n(pad)}' width='${n(pw)}' height='${n(ph)}' rx='${n(o.radius ?? 0)}' fill='#1f2421' fill-opacity='0.08'/>`,
    );
  }
  if (o.fold) {
    const f = Math.min(pw, ph) * 0.12;
    c.parts.push(`<path d='M0 0 H${n(pw)} V${n(ph - f)} L${n(pw - f)} ${n(ph)} H0 Z' fill='${v.paper}'/>`);
    c.parts.push(
      `<path d='M${n(pw)} ${n(ph - f)} L${n(pw - f)} ${n(ph - f)} L${n(pw - f)} ${n(ph)} Z' fill='#1f2421' fill-opacity='0.08'/>`,
    );
  } else {
    c.parts.push(`<rect width='${n(pw)}' height='${n(ph)}' rx='${n(o.radius ?? 0)}' fill='${v.paper}'/>`);
  }
  return { pw, ph };
}

function hRules(c: Ctx, x1: number, x2: number, y0: number, step: number, yMax: number) {
  for (let y = y0; y <= yMax; y += step) {
    c.parts.push(
      `<line x1='${n(x1)}' y1='${n(y)}' x2='${n(x2)}' y2='${n(y)}' stroke='${c.v.line}' stroke-width='${n(0.6 * c.s)}'/>`,
    );
  }
}

// ---------- Cards ----------

function drawSticky(c: Ctx, d: StickyData) {
  const { pw, ph } = paper(c, { shadow: true, fold: true });
  const pad = 12 * c.s;
  // A strip of slightly darker glue at the top, like a real sticky note.
  c.parts.push(`<rect width='${n(pw)}' height='${n(ph * 0.12)}' fill='#1f2421' fill-opacity='0.03'/>`);
  const text = d.text.trim() || "Write something";
  const fit = fitText(c, text, pw - pad * 2, ph - pad * 2, SANS, 15 * c.s, 6 * c.s);
  const top = pad + Math.max(0, (ph - pad * 2 - fit.lines.length * fit.size * 1.3) / 2);
  textLines(c, fit.lines, pw / 2, top, {
    size: fit.size,
    family: SANS,
    anchor: "middle",
    color: d.text.trim() ? c.v.ink : MUTED,
  });
}

function drawChecklist(c: Ctx, items: CheckItem[], x: number, y: number, w: number, yMax: number, size: number) {
  const row = size * 1.9;
  const box = size * 0.95;
  let cy = y;
  for (const item of items) {
    if (cy + row > yMax + 0.01) break;
    checkbox(c, x, cy + (row - box) / 2 - size * 0.1, box, item.done);
    const font = fontStr(size, SANS);
    const line = clampLines(wrap(item.text, w - box - size * 0.7, font, c.measure), 1)[0] ?? "";
    if (line) {
      textLines(c, [line], x + box + size * 0.6, cy + (row - size) / 2 - size * 0.15, {
        size,
        family: SANS,
        color: item.done ? MUTED : c.v.ink,
      });
      if (item.done) {
        const tw = Math.min(c.measure(line, font), w - box - size * 0.7);
        const ly = cy + row / 2 - size * 0.05;
        c.parts.push(
          `<line x1='${n(x + box + size * 0.6)}' y1='${n(ly)}' x2='${n(x + box + size * 0.6 + tw)}' y2='${n(ly)}' stroke='${MUTED}' stroke-width='${n(size * 0.07)}'/>`,
        );
      }
    }
    cy += row;
  }
  return row;
}

function drawTodo(c: Ctx, d: TodoData) {
  const { pw, ph } = paper(c, { shadow: true });
  const pad = 14 * c.s;
  const size = 10 * c.s;
  if (c.v.id === "grid") {
    const step = 9 * c.s;
    for (let x = step; x < pw; x += step)
      c.parts.push(
        `<line x1='${n(x)}' y1='0' x2='${n(x)}' y2='${n(ph)}' stroke='${c.v.line}' stroke-width='${n(0.4 * c.s)}'/>`,
      );
    for (let y = step; y < ph; y += step)
      c.parts.push(
        `<line x1='0' y1='${n(y)}' x2='${n(pw)}' y2='${n(y)}' stroke='${c.v.line}' stroke-width='${n(0.4 * c.s)}'/>`,
      );
  }
  const titleSize = 14 * c.s;
  const title = clampLines(wrap(d.title.trim() || "To do", pw - pad * 2, fontStr(titleSize, SERIF), c.measure), 1);
  textLines(c, title, pad, pad, { size: titleSize, family: SERIF });
  const ruleY = pad + titleSize * 1.6;
  c.parts.push(
    `<line x1='${n(pad)}' y1='${n(ruleY)}' x2='${n(pw - pad)}' y2='${n(ruleY)}' stroke='${c.v.ink}' stroke-opacity='0.5' stroke-width='${n(0.7 * c.s)}'/>`,
  );
  const listTop = ruleY + 6 * c.s;
  if (c.v.id !== "grid") hRules(c, pad, pw - pad, listTop + size * 1.9, size * 1.9, ph - pad);
  drawChecklist(c, d.items, pad, listTop, pw - pad * 2, ph - pad, size);
}

function drawQuote(c: Ctx, d: QuoteData) {
  const { w, h, v } = c;
  const pad = 16 * c.s;
  if (v.id === "label") {
    c.parts.push(`<rect width='${n(w)}' height='${n(h)}' fill='${v.paper}'/>`);
    const inset = 4 * c.s;
    c.parts.push(
      `<rect x='${n(inset)}' y='${n(inset)}' width='${n(w - inset * 2)}' height='${n(h - inset * 2)}' fill='none' stroke='${v.line}' stroke-width='${n(1 * c.s)}'/>`,
    );
  } else {
    paper(c, { shadow: v.id === "card" });
    if (v.id === "card") {
      c.parts.push(
        `<line x1='${n(w / 2 - 12 * c.s)}' y1='${n(pad * 0.7)}' x2='${n(w / 2 + 12 * c.s)}' y2='${n(pad * 0.7)}' stroke='${v.line}' stroke-width='${n(1.2 * c.s)}'/>`,
      );
    }
  }
  const author = d.author.trim();
  const authorSize = 8 * c.s;
  const authorH = author ? authorSize * 2 : 0;
  const text = d.text.trim() || "Your words here";
  const fit = fitText(c, text, w - pad * 2, h - pad * 2 - authorH, SERIF, 16 * c.s, 6 * c.s, true);
  const blockH = fit.lines.length * fit.size * 1.3 + authorH;
  const top = pad + Math.max(0, (h - pad * 2 - blockH) / 2);
  textLines(c, fit.lines, w / 2, top, {
    size: fit.size,
    family: SERIF,
    anchor: "middle",
    italic: true,
    color: d.text.trim() ? v.ink : MUTED,
  });
  if (author) {
    const line = clampLines(wrap(author, w - pad * 2, fontStr(authorSize, SANS), c.measure), 1);
    textLines(c, line, w / 2, top + fit.lines.length * fit.size * 1.3 + authorSize * 0.6, {
      size: authorSize,
      family: SANS,
      anchor: "middle",
      color: v.id === "ink" ? v.line : MUTED,
    });
  }
}

function drawGoal(c: Ctx, d: GoalData) {
  const { pw, ph } = paper(c, { shadow: true });
  const pad = 12 * c.s;
  const labelSize = 6.5 * c.s;
  const size = 9 * c.s;
  // Index card: one accent rule under the header, light rules below.
  const headerY = pad + 18 * c.s;
  if (c.v.id === "index")
    c.parts.push(
      `<line x1='0' y1='${n(headerY)}' x2='${n(pw)}' y2='${n(headerY)}' stroke='#b9806f' stroke-opacity='0.6' stroke-width='${n(0.8 * c.s)}'/>`,
    );
  textLines(c, ["GOAL"], pad, pad - 2 * c.s, { size: labelSize, family: SANS, color: MUTED, weight: 600 });
  const goal = clampLines(wrap(d.goal.trim() || "My goal", pw - pad * 2, fontStr(12 * c.s, SERIF), c.measure), 1);
  textLines(c, goal, pad, pad + labelSize * 1.1, {
    size: 12 * c.s,
    family: SERIF,
    color: d.goal.trim() ? c.v.ink : MUTED,
  });
  let y = headerY + 6 * c.s;
  const meta: string[] = [];
  if (d.why.trim()) meta.push(`Why: ${d.why.trim()}`);
  if (d.byWhen.trim()) meta.push(`By: ${d.byWhen.trim()}`);
  for (const m of meta) {
    const l = clampLines(wrap(m, pw - pad * 2, fontStr(8 * c.s, SANS), c.measure), 1);
    y += textLines(c, l, pad, y, { size: 8 * c.s, family: SANS, color: MUTED });
  }
  if (meta.length) y += 3 * c.s;
  drawChecklist(c, d.steps, pad, y, pw - pad * 2, ph - pad * 0.6, size);
}

function drawGratitude(c: Ctx, d: GratitudeData) {
  const { pw, ph } = paper(c, { shadow: true });
  const pad = 14 * c.s;
  const size = 9.5 * c.s;
  const prompt = clampLines(
    wrap(d.prompt.trim() || "I'm grateful for", pw - pad * 2, fontStr(11 * c.s, SERIF, true), c.measure),
    2,
  );
  const ph1 = textLines(c, prompt, pad, pad, { size: 11 * c.s, family: SERIF, italic: true });
  const top = pad + ph1 + 4 * c.s;
  const count = Math.max(1, d.lines.length);
  const step = Math.max(size * 1.8, (ph - pad - top) / count);
  d.lines.forEach((text, i) => {
    const base = top + step * (i + 1);
    if (base > ph - pad * 0.5) return;
    const numW = size * 1.2;
    textLines(c, [`${i + 1}.`], pad, base - size * 1.25, { size, family: SANS, color: MUTED });
    c.parts.push(
      `<line x1='${n(pad + numW)}' y1='${n(base)}' x2='${n(pw - pad)}' y2='${n(base)}' stroke='${c.v.line}' stroke-width='${n(0.6 * c.s)}'/>`,
    );
    const line = clampLines(wrap(text, pw - pad * 2 - numW, fontStr(size, SANS), c.measure), 1);
    textLines(c, line, pad + numW + 2 * c.s, base - size * 1.25, { size, family: SANS });
  });
}

function drawHabit(c: Ctx, d: HabitData) {
  const { pw, ph } = paper(c, { shadow: true });
  const pad = 12 * c.s;
  const titleSize = 11 * c.s;
  const title = clampLines(wrap(d.habit.trim() || "My habit", pw - pad * 2, fontStr(titleSize, SERIF), c.measure), 1);
  textLines(c, title, pad, pad, { size: titleSize, family: SERIF, color: d.habit.trim() ? c.v.ink : MUTED });
  const days = d.done.length || 7;
  const cols = days <= 7 ? days : days <= 14 ? 7 : 10;
  const rows = Math.ceil(days / cols);
  const top = pad + titleSize * 1.8;
  const areaW = pw - pad * 2;
  const areaH = ph - top - pad;
  const cell = Math.min(areaW / cols, areaH / rows);
  const box = cell * 0.68;
  const numSize = Math.max(3, box * 0.32);
  const startX = pad + (areaW - cell * cols) / 2;
  for (let i = 0; i < days; i++) {
    const cx = startX + (i % cols) * cell + (cell - box) / 2;
    const cy = top + (areaH - cell * rows) / 2 + Math.floor(i / cols) * cell + (cell - box) / 2;
    const round = c.v.id === "dots";
    const r = round ? box / 2 : box * 0.15;
    const done = d.done[i];
    c.parts.push(
      `<rect x='${n(cx)}' y='${n(cy)}' width='${n(box)}' height='${n(box)}' rx='${n(r)}' fill='${done ? c.v.line : "none"}' stroke='${c.v.line}' stroke-width='${n(Math.max(0.5, box * 0.06))}'/>`,
    );
    c.parts.push(
      `<text x='${n(cx + box / 2)}' y='${n(cy + box / 2 + numSize * 0.35)}' font-family='${escapeXml(SANS)}' font-size='${n(numSize)}' text-anchor='middle' fill='${done ? "#ffffff" : MUTED}'>${i + 1}</text>`,
    );
  }
}

export interface CardSvgOpts {
  measure?: Measure;
}

/**
 * Draw a card as an SVG string sized wPt by hPt (PDF points).
 * All user text is escaped, and there are no scripts or external references.
 */
export function cardSvg(fields: CardFields, wPt: number, hPt: number, opts: CardSvgOpts = {}): string {
  const base = BASE_SIZE[fields.card];
  const w = Math.max(1, wPt);
  const h = Math.max(1, hPt);
  const c: Ctx = {
    w,
    h,
    s: Math.max(0.25, Math.min(w / base.w, h / base.h)),
    v: variantOf(fields.card, fields.variant),
    measure: opts.measure ?? browserMeasure,
    parts: [],
  };
  switch (fields.card) {
    case "sticky":
      drawSticky(c, fields.data);
      break;
    case "todo":
      drawTodo(c, fields.data);
      break;
    case "quote":
      drawQuote(c, fields.data);
      break;
    case "goal":
      drawGoal(c, fields.data);
      break;
    case "gratitude":
      drawGratitude(c, fields.data);
      break;
    case "habit":
      drawHabit(c, fields.data);
      break;
  }
  return `<svg xmlns='http://www.w3.org/2000/svg' width='${n(w)}' height='${n(h)}' viewBox='0 0 ${n(w)} ${n(h)}'>${c.parts.join("")}</svg>`;
}

/** Base64 rather than URL-encoded: html-to-image (journal PNG export) mangles URL-encoded SVG data URLs. */
export function svgDataUrl(svg: string): string {
  const bytes = new TextEncoder().encode(svg);
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return `data:image/svg+xml;base64,${btoa(bin)}`;
}

/** Screen-reader description of a card, including what it says. */
export function cardAlt(fields: CardFields): string {
  const label = CARD_LABELS[fields.card];
  const list = (items: CheckItem[]) => {
    const filled = items.filter((i) => i.text.trim());
    if (!filled.length) return "";
    return filled.map((i) => `${i.text.trim()}${i.done ? " (done)" : ""}`).join("; ");
  };
  const parts: string[] = [label];
  switch (fields.card) {
    case "sticky":
      parts.push(fields.data.text.trim());
      break;
    case "todo":
      parts.push(fields.data.title.trim(), list(fields.data.items));
      break;
    case "quote":
      parts.push(fields.data.text.trim(), fields.data.author.trim() ? `by ${fields.data.author.trim()}` : "");
      break;
    case "goal":
      parts.push(fields.data.goal.trim(), list(fields.data.steps));
      break;
    case "gratitude":
      parts.push(fields.data.prompt.trim(), fields.data.lines.filter((l) => l.trim()).join("; "));
      break;
    case "habit": {
      const done = fields.data.done.filter(Boolean).length;
      parts.push(fields.data.habit.trim(), `${done} of ${fields.data.done.length} days done`);
      break;
    }
  }
  return parts.filter(Boolean).join(": ").slice(0, 400);
}

// ---------- Validation for untrusted data (backups) ----------

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");

function checkItems(v: unknown): CheckItem[] {
  if (!Array.isArray(v)) return [];
  return v
    .filter(isObj)
    .slice(0, LIMITS.listItems)
    .map((i) => ({
      id: typeof i.id === "string" && i.id ? i.id.slice(0, 40) : checkId(),
      text: str(i.text, LIMITS.short),
      done: i.done === true,
    }));
}

/** Validate card fields from an untrusted source. Returns null if the card kind is unknown. */
export function checkCard(v: unknown): CardFields | null {
  if (!isObj(v) || typeof v.card !== "string" || !(v.card in VARIANTS)) return null;
  const card = v.card as CardKind;
  const variant = variantOf(card, str(v.variant, 40)).id;
  const d = isObj(v.data) ? v.data : {};
  switch (card) {
    case "sticky":
      return { card, variant, data: { text: str(d.text, LIMITS.long) } };
    case "todo":
      return { card, variant, data: { title: str(d.title, LIMITS.short), items: checkItems(d.items) } };
    case "quote":
      return { card, variant, data: { text: str(d.text, LIMITS.long), author: str(d.author, LIMITS.short) } };
    case "goal":
      return {
        card,
        variant,
        data: {
          goal: str(d.goal, LIMITS.short),
          why: str(d.why, LIMITS.short),
          byWhen: str(d.byWhen, 60),
          steps: checkItems(d.steps),
        },
      };
    case "gratitude": {
      const lines = Array.isArray(d.lines)
        ? d.lines.slice(0, LIMITS.gratitudeLines).map((l) => str(l, LIMITS.short))
        : [];
      return { card, variant, data: { prompt: str(d.prompt, LIMITS.short), lines } };
    }
    case "habit": {
      const raw = Array.isArray(d.done) ? d.done : [];
      const len = (HABIT_LENGTHS as readonly number[]).includes(raw.length) ? raw.length : 7;
      const done = Array.from({ length: len }, (_, i) => raw[i] === true);
      return { card, variant, data: { habit: str(d.habit, LIMITS.short), done } };
    }
  }
}
