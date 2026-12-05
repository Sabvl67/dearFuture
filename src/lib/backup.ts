// Portable project backup as one JSON file. Browser storage can be wiped, so this is the safety net.
import { ACCEPTED_TYPES } from "./images";
import { isTemplateId } from "./layout";
import {
  emptyReflection,
  REFLECTION_KEYS,
  REFLECTION_MAX,
  SCHEMA_VERSION,
  type BasketItem,
  type Board,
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

function checkBoard(v: unknown): Board {
  if (
    !isObj(v) ||
    !isStr(v.id) ||
    !isStr(v.projectId) ||
    !isStr(v.title) ||
    !isTemplateId(v.templateId) ||
    !(v.pageSize === "letter" || v.pageSize === "a4") ||
    !(v.orientation === "portrait" || v.orientation === "landscape") ||
    !Array.isArray(v.slots)
  ) {
    throw new BackupError("The board in this backup is damaged.");
  }
  const slots = v.slots.map((s) => {
    if (!isObj(s) || !isStr(s.id) || !isNum(s.x) || !isNum(s.y) || !isNum(s.w) || !isNum(s.h)) {
      throw new BackupError("The board in this backup is damaged.");
    }
    return { id: s.id, x: s.x, y: s.y, w: s.w, h: s.h, itemId: isStr(s.itemId) ? s.itemId : null };
  });
  return {
    id: v.id,
    projectId: v.projectId,
    title: clampText(v.title, 120),
    templateId: v.templateId,
    pageSize: v.pageSize,
    orientation: v.orientation,
    slots,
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
    for (const slot of board.slots) if (slot.itemId && !itemIds.has(slot.itemId)) slot.itemId = null;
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
