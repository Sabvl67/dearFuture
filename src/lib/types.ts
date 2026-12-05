// Shared data model. Every screen reads and writes these shapes.
// Bump SCHEMA_VERSION when a stored shape changes, and add a migration in db.ts and backup.ts.
export const SCHEMA_VERSION = 2;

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

// Adding a template id widens this union; older saved boards stay valid, so no schema bump is needed.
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

export interface BoardSlot extends Rect {
  id: ID;
  itemId: ID | null;
}

export interface Board {
  id: ID;
  projectId: ID;
  title: string;
  templateId: TemplateId;
  pageSize: PageSize;
  orientation: Orientation;
  slots: BoardSlot[];
  updatedAt: number;
}
