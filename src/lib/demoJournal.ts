// A sample journal for the home page, built from the app's own stickers and stationery.
// The "photos" are simple drawn illustrations (inline SVG made for this site), not stock or AI images.
import { MESH_PRESETS, presetMesh } from "./backgrounds";
import type { CardFields } from "./stationery";
import type { BasketItem, CanvasElement, ID, ImageItem, JournalPage } from "./types";

const svg = (body: string) =>
  `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 300 300' preserveAspectRatio='xMidYMid slice'>${body}</svg>`,
  )}`;

/** Flat, calm scenes in the site palette. */
const SCENES: Record<string, { alt: string; src: string }> = {
  sea: {
    alt: "Drawing of the sun rising over the sea",
    src: svg(
      "<rect width='300' height='300' fill='#efe3cf'/><circle cx='150' cy='170' r='46' fill='#e9b98f'/>" +
        "<rect y='170' width='300' height='130' fill='#a9c1cb'/><path d='M0 196h300M30 218h240M70 240h160' stroke='#d9e6ea' stroke-width='4' stroke-linecap='round'/>",
    ),
  },
  hills: {
    alt: "Drawing of green hills under a pale sky",
    src: svg(
      "<rect width='300' height='300' fill='#e6ece4'/><circle cx='220' cy='80' r='26' fill='#f1e2bd'/>" +
        "<path d='M0 210 Q80 140 160 200 T300 180 V300 H0Z' fill='#9db39f'/><path d='M0 250 Q110 190 210 240 T300 230 V300 H0Z' fill='#6f8d78'/>",
    ),
  },
  night: {
    alt: "Drawing of a crescent moon over a quiet town",
    src: svg(
      "<rect width='300' height='300' fill='#2f3a40'/><circle cx='205' cy='90' r='30' fill='#efe6cf'/><circle cx='219' cy='80' r='28' fill='#2f3a40'/>" +
        "<path d='M20 300V200h40v-30h30v130M110 300V190h50v110M180 300V210h35v-25h40v115' fill='#46545b'/>" +
        "<path d='M128 210h12v12h-12zM196 230h10v10h-10z' fill='#e9c98f'/>",
    ),
  },
  plant: {
    alt: "Drawing of a potted plant by a window",
    src: svg(
      "<rect width='300' height='300' fill='#f3ede2'/><rect x='40' y='30' width='220' height='170' fill='#dfe8ec'/><path d='M150 30v170M40 115h220' stroke='#f3ede2' stroke-width='8'/>" +
        "<path d='M115 205h70l-10 70h-50z' fill='#c99a7c'/><path d='M150 205c-30-30-40-70-20-95M150 205c20-40 45-55 70-55M150 205c-5-45 5-80 25-100' stroke='#6f8d78' stroke-width='8' fill='none' stroke-linecap='round'/>",
    ),
  },
};

const photo = (id: string): ImageItem => ({
  id,
  projectId: "demo",
  themeIds: [],
  caption: SCENES[id]!.alt,
  order: 0,
  createdAt: 0,
  kind: "image",
  fileName: `${id}.svg`,
  mimeType: "image/svg+xml",
  byteSize: 0,
  width: 300,
  height: 300,
  hash: id,
});

export const DEMO_ITEMS: Map<ID, BasketItem> = new Map(Object.keys(SCENES).map((id) => [id, photo(id)]));
export const DEMO_THUMBS: Record<ID, string> = Object.fromEntries(Object.entries(SCENES).map(([id, s]) => [id, s.src]));

let n = 0;
const base = (x: number, y: number, w: number, h: number, rotation = 0) => ({ id: `d${n++}`, x, y, w, h, rotation });
const pic = (itemId: string, frame: "polaroid" | "tape" | "none", ...r: [number, number, number, number, number?]) =>
  ({ ...base(...r), kind: "item", itemId, frame }) as CanvasElement;
const sticker = (name: string, alt: string, ...r: [number, number, number, number, number?]) =>
  ({ ...base(...r), kind: "sticker", src: `/stickers/${name}.svg`, alt }) as CanvasElement;
const heading = (text: string, ...r: [number, number, number, number, number?]) =>
  ({ ...base(...r), kind: "text", text, style: "heading", color: "white", sizePt: 30 }) as CanvasElement;
const card = (fields: CardFields, ...r: [number, number, number, number, number?]) =>
  ({ ...base(...r), kind: "card", ...fields }) as CanvasElement;
const check = (text: string, done = false) => ({ id: `c${n++}`, text, done });
// Soft mesh backgrounds on two pages show off the page-background feature.
const mesh = (id: string) =>
  presetMesh(
    MESH_PRESETS.find((p) => p.id === id)!,
    7,
  );

export const DEMO_PAGES: JournalPage[] = [
  {
    id: "p1",
    paper: "dots",
    background: null,
    elements: [
      heading("Slow mornings", 0.12, 0.07, 0.76, 0.08),
      sticker("underline", "", 0.3, 0.15, 0.4, 0.03),
      pic("sea", "polaroid", 0.1, 0.22, 0.52, 0.44, -3),
      sticker("tape-sage", "", 0.24, 0.2, 0.26, 0.04, -4),
      card(
        { card: "sticky", variant: "butter", data: { text: "Swim before 8 am, once a week" } },
        0.55,
        0.55,
        0.36,
        0.28,
        4,
      ),
      sticker("sparkle", "", 0.74, 0.27, 0.1, 0.08),
      sticker("sun", "", 0.14, 0.78, 0.12, 0.09),
    ],
  },
  {
    id: "p2",
    paper: "grid",
    background: mesh("sage-sky"),
    elements: [
      card(
        {
          card: "goal",
          variant: "sage",
          data: {
            goal: "Run my first 10K",
            why: "To feel strong",
            byWhen: "September",
            steps: [check("Run 3 times a week", true), check("Sign up for a race"), check("Buy good shoes", true)],
          },
        },
        0.08,
        0.08,
        0.6,
        0.32,
        -2,
      ),
      pic("hills", "tape", 0.42, 0.42, 0.5, 0.33, 3),
      card(
        {
          card: "habit",
          variant: "dots",
          data: { habit: "Morning walk", done: [true, true, false, true, true, true, false] },
        },
        0.08,
        0.8,
        0.62,
        0.13,
        -1,
      ),
      sticker("sprig", "", 0.16, 0.46, 0.1, 0.22, -8),
    ],
  },
  {
    id: "p3",
    paper: "lined",
    background: null,
    elements: [
      card(
        { card: "quote", variant: "ink", data: { text: "Small steps, every day.", author: "" } },
        0.14,
        0.07,
        0.72,
        0.19,
        -2,
      ),
      pic("night", "polaroid", 0.46, 0.33, 0.44, 0.38, 4),
      card(
        {
          card: "todo",
          variant: "kraft",
          data: {
            title: "Learn to bake",
            items: [check("Sourdough starter", true), check("Focaccia"), check("Cinnamon buns")],
          },
        },
        0.08,
        0.4,
        0.36,
        0.34,
        -3,
      ),
      sticker("moon", "", 0.76, 0.8, 0.1, 0.08),
      sticker("star", "", 0.2, 0.82, 0.08, 0.06, 10),
    ],
  },
  {
    id: "p4",
    paper: "dots",
    background: mesh("golden"),
    elements: [
      heading("More of this", 0.12, 0.07, 0.76, 0.08),
      pic("plant", "polaroid", 0.2, 0.2, 0.6, 0.47, 2),
      sticker("tape-clay", "", 0.36, 0.18, 0.28, 0.04, 3),
      card(
        {
          card: "gratitude",
          variant: "butter",
          data: { prompt: "Things I'm grateful for", lines: ["Sunday calls with Mom", "Fresh bread", "My own corner"] },
        },
        0.1,
        0.66,
        0.5,
        0.27,
        -2,
      ),
      sticker("heart", "", 0.7, 0.74, 0.11, 0.08, 8),
    ],
  },
];
