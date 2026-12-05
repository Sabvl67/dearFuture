// What the element tray offers. Stickers are SVG files in public/stickers/ (drawn for this app).
// Cards are stationery with editable text, drawn by cardSvg in stationery.ts.
import { BASE_SIZE, type CardKind, newCard, type CardFields } from "./stationery";

export interface StickerEntry {
  type: "sticker";
  id: string;
  /** Same-origin path to the SVG. */
  src: string;
  /** Alt text for screen readers. */
  alt: string;
  /** Default size in PDF points. */
  w: number;
  h: number;
}

export interface CardEntry {
  type: "card";
  id: string;
  card: CardKind;
  variant: string;
  label: string;
  w: number;
  h: number;
}

export type TrayEntry = StickerEntry | CardEntry;

export interface TraySection {
  id: string;
  title: string;
  entries: TrayEntry[];
}

const sticker = (id: string, alt: string, w: number, h: number): StickerEntry => ({
  type: "sticker",
  id,
  src: `/stickers/${id}.svg`,
  alt,
  w,
  h,
});

const card = (card: CardKind, variant: string, label: string): CardEntry => ({
  type: "card",
  id: `${card}-${variant}`,
  card,
  variant,
  label,
  ...BASE_SIZE[card],
});

export const TRAY: TraySection[] = [
  {
    id: "notes",
    title: "Notes and lists",
    entries: [
      card("sticky", "butter", "Butter sticky note"),
      card("sticky", "sage", "Sage sticky note"),
      card("sticky", "mist", "Blue sticky note"),
      card("sticky", "clay", "Clay sticky note"),
      card("todo", "lined", "Lined to-do list"),
      card("todo", "grid", "Grid to-do list"),
      card("todo", "kraft", "Kraft to-do list"),
    ],
  },
  {
    id: "goals",
    title: "Goals and habits",
    entries: [
      card("goal", "index", "Goal card"),
      card("goal", "sage", "Sage goal card"),
      card("habit", "dots", "Habit tracker, circles"),
      card("habit", "squares", "Habit tracker, squares"),
      card("gratitude", "lined", "Gratitude prompt"),
      card("gratitude", "butter", "Butter gratitude prompt"),
    ],
  },
  {
    id: "words",
    title: "Affirmations",
    entries: [
      card("quote", "card", "Affirmation card"),
      card("quote", "label", "Outlined affirmation"),
      card("quote", "ink", "Dark affirmation card"),
    ],
  },
  {
    id: "tape",
    title: "Washi tape",
    entries: [
      sticker("tape-sage", "Sage striped washi tape", 150, 28),
      sticker("tape-grid", "Grid washi tape", 150, 28),
      sticker("tape-dots", "Dotted blue washi tape", 150, 28),
      sticker("tape-kraft", "Kraft paper tape", 150, 28),
      sticker("tape-linen", "Linen washi tape", 150, 28),
      sticker("tape-clay", "Clay wave washi tape", 150, 28),
    ],
  },
  {
    id: "frames",
    title: "Frames and corners",
    entries: [
      sticker("frame-line", "Thin double-line frame", 150, 180),
      sticker("frame-stitch", "Stitched frame", 150, 180),
      sticker("frame-arch", "Arch frame", 140, 182),
      sticker("frame-scallop", "Round dotted frame", 150, 150),
      sticker("photo-corner", "Black photo corner", 30, 30),
      sticker("photo-corner-kraft", "Kraft photo corner", 30, 30),
      sticker("label-tag", "Kraft label tag", 90, 45),
    ],
  },
  {
    id: "doodles",
    title: "Doodles",
    entries: [
      sticker("star", "Star", 50, 50),
      sticker("sparkle", "Sparkle", 50, 50),
      sticker("heart", "Heart", 50, 45),
      sticker("sun", "Sun", 56, 56),
      sticker("moon", "Crescent moon", 50, 50),
      sticker("sprig", "Leafy sprig", 36, 84),
      sticker("arrow", "Curved arrow", 90, 45),
      sticker("underline", "Wavy underline", 130, 20),
      sticker("circle-scribble", "Hand-drawn circle", 130, 78),
      sticker("paperclip", "Paperclip", 22, 60),
      sticker("pushpin", "Push pin", 30, 36),
      sticker("bookmark", "Ribbon bookmark", 24, 72),
    ],
  },
];

export const ENTRY_BY_ID = new Map(TRAY.flatMap((s) => s.entries).map((e) => [e.id, e]));

/** Drag-and-drop type used when an entry is dragged from the tray onto a page. */
export const TRAY_DRAG = "application/x-dear-future-tray";

/** Pinterest searches that open in a new tab. Users save images they have the right to use, then add them as photos. */
export const PINTEREST_SEARCHES = [
  { label: "Vision board stickers", query: "vision board stickers" },
  { label: "Aesthetic quotes", query: "aesthetic quotes" },
  { label: "Journal stickers printable", query: "journal stickers printable" },
  { label: "Vision board backgrounds", query: "vision board background" },
] as const;

export const pinterestUrl = (query: string) => `https://www.pinterest.com/search/pins/?q=${encodeURIComponent(query)}`;

export interface Placement {
  x: number;
  y: number;
  w: number;
  h: number;
  rotation: number;
}

/**
 * Size and position for a new element on a page, as fractions of the page.
 * `at` is the drop point (fractions); without it the element lands near the center with a small offset
 * so repeated clicks don't stack exactly on top of each other.
 */
export function placeEntry(
  size: { w: number; h: number },
  page: { w: number; h: number },
  at?: { x: number; y: number },
  nth = 0,
): Placement {
  // Never let a new element be larger than 60% of the page.
  const fit = Math.min(1, (page.w * 0.6) / size.w, (page.h * 0.6) / size.h);
  const w = (size.w * fit) / page.w;
  const h = (size.h * fit) / page.h;
  const offset = ((nth % 6) - 2.5) * 0.02;
  const cx = at?.x ?? 0.5 + offset;
  const cy = at?.y ?? 0.5 + offset;
  const clamp = (v: number, size: number) => Math.min(1 - size, Math.max(0, v - size / 2));
  return { x: clamp(cx, w), y: clamp(cy, h), w, h, rotation: 0 };
}

/** Fresh card fields for a tray entry. */
export function cardForEntry(entry: CardEntry): CardFields {
  return newCard(entry.card, entry.variant);
}
