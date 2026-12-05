// Portable project backup as one JSON file. Browser storage can be wiped, so this is the safety net.
import { isHex, MESH_COLORS } from "./backgrounds";
import { ACCEPTED_TYPES } from "./images";
import { newId } from "./ids";
import { isLegacyBoard, migrateBoardV2, PAPER_COLOR_IDS, PAPERS, TEXT_STYLES } from "./journal";
import { isTemplateId } from "./layout";
import { checkCard } from "./stationery";
import {
  emptyReflection,
  REFLECTION_KEYS,
  REFLECTION_MAX,
  SCHEMA_VERSION,
  type BasketItem,
  type Board,
  type CanvasElement,
  type JournalPage,
  type LegacyBoardV2,
  type MeshBackground,
  type Project,
  type Reflection,
  type Theme,
} from "./types";

export interface ProjectData {
  project: Project;
  items: BasketItem[];
  themes: Theme[];
  boards: Board[];
}

export interface EncodedImage {
  mimeType: string;
  /** Base64, no data: prefix. */
  data: string;
}

export interface BackupFile extends ProjectData {
  app: "dear-future";
  kind: "project-backup";
  schemaVersion: number;
  exportedAt: string;
  /** Original image bytes keyed by item id. Thumbnails are rebuilt on restore. */
  images: Record<string, EncodedImage>;
}

/**
 * Build the backup as Blob parts so large photo sets are never joined into one giant string in memory.
 */
export function buildBackupBlob(data: ProjectData, images: Record<string, EncodedImage>, now = new Date()): Blob {
  const head = {
    app: "dear-future",
    kind: "project-backup",
    schemaVersion: SCHEMA_VERSION,
    exportedAt: now.toISOString(),
    ...data,
  };
  const headJson = JSON.stringify(head);
  const parts: string[] = [headJson.slice(0, -1), ',"images":{'];
  Object.entries(images).forEach(([id, img], i) => {
    parts.push(`${i ? "," : ""}${JSON.stringify(id)}:{"mimeType":${JSON.stringify(img.mimeType)},"data":"`);
    parts.push(img.data);
    parts.push('"}');
  });
  parts.push("}}");
  return new Blob(parts, { type: "application/json" });
}

export class BackupError extends Error {}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === "string";
const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isStrArr = (v: unknown): v is string[] => Array.isArray(v) && v.every(isStr);
const clampText = (s: string, max: number) => s.slice(0, max);

function checkItem(v: unknown): BasketItem {
  if (
    !isObj(v) ||
    !isStr(v.id) ||
    !isStr(v.projectId) ||
    !isStrArr(v.themeIds) ||
    !isNum(v.order) ||
    !isNum(v.createdAt)
  ) {
    throw new BackupError("A basket item in this backup is damaged.");
  }
  const base = {
    id: v.id,
    projectId: v.projectId,
    themeIds: v.themeIds,
    caption: clampText(isStr(v.caption) ? v.caption : "", 500),
    order: v.order,
    createdAt: v.createdAt,
  };
  if (v.kind === "note" && isStr(v.text)) return { ...base, kind: "note", text: clampText(v.text, 5000) };
  if (
    v.kind === "image" &&
    isStr(v.fileName) &&
    isStr(v.mimeType) &&
    (ACCEPTED_TYPES as readonly string[]).includes(v.mimeType) &&
    isNum(v.byteSize) &&
    isNum(v.width) &&
    isNum(v.height) &&
    isStr(v.hash)
  ) {
    return {
      ...base,
      kind: "image",
      fileName: clampText(v.fileName, 255),
      mimeType: v.mimeType,
      byteSize: v.byteSize,
      width: v.width,
      height: v.height,
      hash: v.hash,
    };
  }
  throw new BackupError("A basket item in this backup is damaged.");
}

function checkTheme(v: unknown): Theme {
  if (!isObj(v) || !isStr(v.id) || !isStr(v.projectId) || !isStr(v.name) || !isNum(v.order)) {
    throw new BackupError("A theme in this backup is damaged.");
  }
  return { id: v.id, projectId: v.projectId, name: clampText(v.name, 80), order: v.order };
}

const isPageSize = (v: unknown) => v === "letter" || v === "a4";
const isOrientation = (v: unknown) => v === "portrait" || v === "landscape";
const damaged = () => new BackupError("The board in this backup is damaged.");

/** Schema 1 and 2 boards: fixed slots. Validated here, then turned into a journal by migrate(). */
function checkLegacyBoard(v: unknown): LegacyBoardV2 {
  if (
    !isObj(v) ||
    !isStr(v.id) ||
    !isStr(v.projectId) ||
    !isStr(v.title) ||
    !isTemplateId(v.templateId) ||
    !isPageSize(v.pageSize) ||
    !isOrientation(v.orientation) ||
    !Array.isArray(v.slots)
  ) {
    throw damaged();
  }
  const slots = v.slots.map((s) => {
    if (!isObj(s) || !isStr(s.id) || !isNum(s.x) || !isNum(s.y) || !isNum(s.w) || !isNum(s.h)) throw damaged();
    return { id: s.id, x: s.x, y: s.y, w: s.w, h: s.h, itemId: isStr(s.itemId) ? s.itemId : null };
  });
  return {
    id: v.id,
    projectId: v.projectId,
    title: clampText(v.title, 120),
    templateId: v.templateId,
    pageSize: v.pageSize as LegacyBoardV2["pageSize"],
    orientation: v.orientation as LegacyBoardV2["orientation"],
    slots,
    updatedAt: isNum(v.updatedAt) ? v.updatedAt : Date.now(),
  };
}

/**
 * One element on a page. Unknown kinds are dropped rather than failing the restore,
 * so a backup from a newer build with extra decorations still opens.
 * Add a branch here when a new element kind joins the CanvasElement union.
 */
function checkElement(v: unknown): CanvasElement | null {
  if (!isObj(v) || !isStr(v.id) || !isNum(v.x) || !isNum(v.y) || !isNum(v.w) || !isNum(v.h)) throw damaged();
  const base = {
    id: v.id,
    x: v.x,
    y: v.y,
    w: Math.max(0.01, v.w),
    h: Math.max(0.01, v.h),
    rotation: isNum(v.rotation) ? v.rotation : 0,
  };
  switch (v.kind) {
    case "item":
      if (!isStr(v.itemId)) throw damaged();
      return {
        ...base,
        kind: "item",
        itemId: v.itemId,
        frame: v.frame === "polaroid" || v.frame === "tape" ? v.frame : "none",
      };
    case "text":
      return {
        ...base,
        kind: "text",
        text: clampText(isStr(v.text) ? v.text : "", 2000),
        style: (TEXT_STYLES as unknown[]).includes(v.style) ? (v.style as (typeof TEXT_STYLES)[number]) : "note",
        color: (PAPER_COLOR_IDS as unknown[]).includes(v.color)
          ? (v.color as (typeof PAPER_COLOR_IDS)[number])
          : "white",
        sizePt: isNum(v.sizePt) ? Math.min(96, Math.max(6, v.sizePt)) : 12,
      };
    case "sticker":
      // Only our own bundled stickers, never an outside URL.
      if (!isStr(v.src) || !/^\/stickers\/[\w-]+\.(svg|png)$/.test(v.src)) return null;
      return { ...base, kind: "sticker", src: v.src, alt: clampText(isStr(v.alt) ? v.alt : "", 200) };
    case "card": {
      // Unknown card kinds are dropped like unknown element kinds.
      const card = checkCard(v);
      return card ? { ...base, kind: "card", ...card } : null;
    }
    default:
      return null;
  }
}

/** A broken or unknown background falls back to plain paper rather than failing the whole restore. */
function checkBackground(v: unknown): MeshBackground | null {
  if (!isObj(v) || v.kind !== "mesh" || !Array.isArray(v.colors)) return null;
  const colors = v.colors.filter(isHex).slice(0, MESH_COLORS);
  if (colors.length !== MESH_COLORS) return null;
  const seed = isNum(v.seed) ? Math.abs(Math.floor(v.seed)) % 0x7fffffff : 1;
  return { kind: "mesh", colors: colors.map((c) => c.toLowerCase()), seed };
}

function checkPage(v: unknown): JournalPage {
  if (!isObj(v) || !isStr(v.id) || !Array.isArray(v.elements)) throw damaged();
  const paper = PAPERS.some((p) => p.id === v.paper) ? (v.paper as JournalPage["paper"]) : "plain";
  return {
    id: v.id,
    paper,
    background: checkBackground(v.background),
    elements: v.elements.map(checkElement).filter((e): e is CanvasElement => e !== null),
  };
}

function checkBoard(v: unknown): Board {
  if (
    !isObj(v) ||
    !isStr(v.id) ||
    !isStr(v.projectId) ||
    !isStr(v.title) ||
    !isPageSize(v.pageSize) ||
    !isOrientation(v.orientation) ||
    !Array.isArray(v.pages) ||
    v.pages.length === 0
  ) {
    throw damaged();
  }
  return {
    id: v.id,
    projectId: v.projectId,
    title: clampText(v.title, 120),
    pageSize: v.pageSize as Board["pageSize"],
    orientation: v.orientation as Board["orientation"],
    pages: v.pages.map(checkPage),
    updatedAt: isNum(v.updatedAt) ? v.updatedAt : Date.now(),
  };
}

function checkReflection(v: unknown): Reflection {
  const r = emptyReflection();
  if (!isObj(v)) return r;
  for (const key of REFLECTION_KEYS) {
    const value = v[key];
    if (isStr(value)) r[key] = clampText(value, REFLECTION_MAX);
  }
  return r;
}

/** Upgrade older backups to the current shape. Add a case here whenever SCHEMA_VERSION goes up. */
function migrate(raw: Record<string, unknown>): Record<string, unknown> {
  const version = raw.schemaVersion;
  if (!isNum(version)) throw new BackupError("This file has no schema version, so it can't be restored.");
  if (version > SCHEMA_VERSION) {
    throw new BackupError("This backup was made by a newer version of Dear Future. Refresh the page and try again.");
  }
  // 1 -> 2: projects gain an empty reflection.
  if (version < 2 && isObj(raw.project) && !isObj(raw.project.reflection)) {
    raw = { ...raw, project: { ...raw.project, reflection: emptyReflection() } };
  }
  // 2 -> 3: fixed-slot boards become one free-form journal page.
  if (version < 3 && Array.isArray(raw.boards)) {
    raw = {
      ...raw,
      boards: raw.boards.map((b) => (isLegacyBoard(b) ? migrateBoardV2(checkLegacyBoard(b), newId) : b)),
    };
  }
  // 3 -> 4: projects gain jarPlayedAt. A backup with items has already had its first upload.
  if (version < 4 && isObj(raw.project) && !("jarPlayedAt" in raw.project)) {
    const started = Array.isArray(raw.items) && raw.items.length > 0;
    raw = { ...raw, project: { ...raw.project, jarPlayedAt: started ? Date.now() : null } };
  }
  return raw;
}

/** Parse and validate untrusted backup JSON. Throws BackupError with a readable message. */
export function parseBackup(json: string): BackupFile {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    throw new BackupError("This file isn't valid JSON. Pick a backup file saved from Dear Future.");
  }
  if (!isObj(raw) || raw.app !== "dear-future" || raw.kind !== "project-backup") {
    throw new BackupError("This isn't a Dear Future backup file.");
  }
  const v = migrate(raw);
  const p = v.project;
  if (!isObj(p) || !isStr(p.id) || !isStr(p.title) || !isNum(p.createdAt)) {
    throw new BackupError("The project details in this backup are damaged.");
  }
  const project: Project = {
    id: p.id,
    schemaVersion: SCHEMA_VERSION,
    title: clampText(p.title, 120),
    period: isStr(p.period) ? clampText(p.period, 40) : "",
    createdAt: p.createdAt,
    updatedAt: isNum(p.updatedAt) ? p.updatedAt : Date.now(),
    reflection: checkReflection(p.reflection),
    jarPlayedAt: isNum(p.jarPlayedAt) ? p.jarPlayedAt : null,
  };
  if (!Array.isArray(v.items) || !Array.isArray(v.themes) || !Array.isArray(v.boards) || !isObj(v.images)) {
    throw new BackupError("This backup is missing parts and can't be restored.");
  }
  const items = v.items.map(checkItem).map((i) => ({ ...i, projectId: project.id }));
  const themes = v.themes.map(checkTheme).map((t) => ({ ...t, projectId: project.id }));
  const boards = v.boards.map(checkBoard).map((b) => ({ ...b, projectId: project.id }));

  const images: Record<string, EncodedImage> = {};
  for (const item of items) {
    if (item.kind !== "image") continue;
    const img = v.images[item.id];
    if (!isObj(img) || !isStr(img.data) || !isStr(img.mimeType)) {
      throw new BackupError(`The photo "${item.fileName}" is missing from this backup.`);
    }
    images[item.id] = { mimeType: item.mimeType, data: img.data };
  }

  // Drop references to things that don't exist, rather than failing the whole restore.
  const themeIds = new Set(themes.map((t) => t.id));
  const itemIds = new Set(items.map((i) => i.id));
  for (const item of items) item.themeIds = item.themeIds.filter((id) => themeIds.has(id));
  for (const board of boards) {
    for (const page of board.pages) {
      page.elements = page.elements.filter((e) => e.kind !== "item" || itemIds.has(e.itemId));
    }
  }

  return {
    app: "dear-future",
    kind: "project-backup",
    schemaVersion: SCHEMA_VERSION,
    exportedAt: isStr(v.exportedAt) ? v.exportedAt : "",
    project,
    items,
    themes,
    boards,
    images,
  };
}

export function backupFileName(title: string, now = new Date()): string {
  const slug =
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "vision";
  return `dear-future-${slug}-${now.toISOString().slice(0, 10)}.json`;
}

// Browser helpers for base64 <-> Blob.
export async function blobToBase64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let bin = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  return btoa(bin);
}

export function base64ToBlob(b64: string, mimeType: string): Blob {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: mimeType });
}
