// Shared data model. Every screen reads and writes these shapes.
// Bump SCHEMA_VERSION when a stored shape changes, and add a migration in db.ts and backup.ts.
import type { CardFields } from "./stationery";
export const SCHEMA_VERSION = 5;

export type ID = string;

export interface Project {
  id: ID;
  schemaVersion: number;
  title: string;
  /** Free text so it isn't tied to one year, e.g. "2027" or "Spring 2027". */
  period: string;
  createdAt: number;
  updatedAt: number;
  /** Optional reflection answers for the Vision Blueprint. Added in schema version 2. */
  reflection: Reflection;
  /** When the wishing jar animation played for the first photo upload. Null until then. Added in schema version 4. */
  jarPlayedAt: number | null;
}

/** Free-text answers. An empty string means "not specified", never a guess. */
export interface Reflection {
  vision: string;
  motivations: string;
  situation: string;
  constraints: string;
  priorities: string;
  questions: string;
}

export const REFLECTION_KEYS = [
  "vision",
  "motivations",
  "situation",
  "constraints",
  "priorities",
  "questions",
] as const;
export const REFLECTION_MAX = 4000;

export const emptyReflection = (): Reflection => ({
  vision: "",
  motivations: "",
  situation: "",
  constraints: "",
  priorities: "",
  questions: "",
});

interface BasketItemBase {
  id: ID;
  projectId: ID;
  /** Themes this item belongs to. The UI currently keeps one, but the model allows several. */
  themeIds: ID[];
  caption: string;
  order: number;
  createdAt: number;
}

export interface ImageItem extends BasketItemBase {
  kind: "image";
  fileName: string;
  mimeType: string;
  byteSize: number;
  width: number;
  height: number;
  /** SHA-256 of the original file, used to skip exact duplicates. */
  hash: string;
}

export interface NoteItem extends BasketItemBase {
  kind: "note";
  text: string;
}

export type BasketItem = ImageItem | NoteItem;

/** Image bytes live in their own table so metadata stays small and fast to load. */
export interface StoredBlob {
  /** `${itemId}:${variant}` */
  key: string;
  itemId: ID;
  variant: "original" | "thumb";
  blob: Blob;
}

export interface Theme {
  id: ID;
  projectId: ID;
  name: string;
  order: number;
}

// Template ids name the auto-arrange layouts. Adding one widens this union; no schema bump needed.
export type TemplateId = "grid" | "collage" | "editorial" | "mosaic" | "centerpiece" | "minimal";
export type PageSize = "letter" | "a4";
export type Orientation = "portrait" | "landscape";

/** A rectangle on the page, in fractions (0 to 1) of the page width and height. */
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Ruling printed on a journal page. */
export type Paper = "plain" | "grid" | "dots" | "lined";
/** How a photo sits on the page. */
export type PhotoFrame = "none" | "polaroid" | "tape";
export type TextStyle = "heading" | "note" | "todo" | "label";
/** Muted paper colors for notes and labels. Values live in journal.ts. */
export type PaperColor = "white" | "cream" | "sage" | "sky" | "blush" | "sand";

/**
 * Shared by every element. The rect is the unrotated box, in page fractions, x/y top-left.
 * Rotation is clockwise degrees around the box center.
 */
interface ElementBase extends Rect {
  id: ID;
  rotation: number;
}

/** A basket photo or basket note placed on a page. */
export interface ItemElement extends ElementBase {
  kind: "item";
  itemId: ID;
  frame: PhotoFrame;
}

/** Free text written straight onto the page: headings, notes, to-do lists, labels. */
export interface TextElement extends ElementBase {
  kind: "text";
  text: string;
  style: TextStyle;
  color: PaperColor;
  /** Largest font size in PDF points. Text shrinks to fit the box. */
  sizePt: number;
}

/** Decoration from a bundled same-origin image under /stickers/, such as washi tape or a doodle. */
export interface StickerElement extends ElementBase {
  kind: "sticker";
  src: string;
  alt: string;
}

/**
 * Stationery with editable content: sticky notes, to-do lists, affirmations, goals, gratitude prompts and
 * habit trackers. `card`, `variant` and `data` come from CardFields; drawn by cardSvg in stationery.ts.
 */
export type CardElement = ElementBase & { kind: "card" } & CardFields;

export type CanvasElement = ItemElement | TextElement | StickerElement | CardElement;
export type ElementKind = CanvasElement["kind"];

/** A soft mesh gradient behind the page. Colors are #rrggbb: the base first, then four blobs. */
export interface MeshBackground {
  kind: "mesh";
  colors: string[];
  /** Picks the blob layout. Same seed, same look on screen and in the PDF. */
  seed: number;
}

export interface JournalPage {
  id: ID;
  paper: Paper;
  /** Null means plain journal paper. Added in schema version 5. */
  background: MeshBackground | null;
  /** Array order is layer order: the last element is on top. */
  elements: CanvasElement[];
}

/** A journal: one or more pages that share a paper size. Schema version 3 replaced fixed slots with pages. */
export interface Board {
  id: ID;
  projectId: ID;
  title: string;
  pageSize: PageSize;
  orientation: Orientation;
  pages: JournalPage[];
  updatedAt: number;
}

/** Schema 2 board shape, kept only so old data can be migrated. */
export interface LegacyBoardV2 {
  id: ID;
  projectId: ID;
  title: string;
  templateId: TemplateId;
  pageSize: PageSize;
  orientation: Orientation;
  slots: (Rect & { id: ID; itemId: ID | null })[];
  updatedAt: number;
}
