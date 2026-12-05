"use client";
// App state (Zustand) mirrored to IndexedDB (Dexie). Every action updates memory first, then saves.
import { create } from "zustand";
import { BackupError, base64ToBlob, blobToBase64, buildBackupBlob, parseBackup, type EncodedImage } from "./backup";
import { blobKey, getDB } from "./db";
import { newId } from "./ids";
import { convertHeic, decode, isHeicLike, makeThumbnail, MAX_ITEMS, sha256, validateFile } from "./images";
import { createJournal, removeItemEverywhere } from "./journal";
import { orderItemsForBoard } from "./layout";
import {
  SCHEMA_VERSION,
  type BasketItem,
  type Board,
  type ID,
  type ImageItem,
  type Orientation,
  type PageSize,
  emptyReflection,
  REFLECTION_MAX,
  type Project,
  type Reflection,
  type StoredBlob,
  type Theme,
} from "./types";

type Status = "loading" | "ready" | "error";

export interface AddFilesResult {
  added: number;
  /** The new basket items, in the order they were picked. */
  newItems: ImageItem[];
  errors: string[];
}

export interface RestoreResult {
  /** Photos that were in the backup but couldn't be read. */
  skipped: number;
}

/** done/total plus an optional note on what is happening right now. */
export type ProgressFn = (done: number, total: number, note?: string) => void;

interface State {
  status: Status;
  loadError: string | null;
  project: Project | null;
  items: BasketItem[];
  themes: Theme[];
  board: Board | null;
  /** Object URLs for thumbnails, keyed by item id. */
  thumbs: Record<ID, string>;
  /** Journal snapshots for undo and redo. Memory only, cleared on reload. */
  past: Board[];
  future: Board[];

  init: () => Promise<void>;
  updateProject: (patch: Partial<Pick<Project, "title" | "period">>) => Promise<void>;
  updateReflection: (patch: Partial<Reflection>) => Promise<void>;
  /** Record that the first-upload wishing jar has played, so it never plays again for this project. */
  markJarPlayed: () => Promise<void>;

  addFiles: (files: File[], onProgress?: ProgressFn) => Promise<AddFilesResult>;
  addNote: (text: string) => Promise<void>;
  updateItem: (id: ID, patch: { caption?: string; text?: string }) => Promise<void>;
  removeItem: (id: ID) => Promise<void>;
  moveItem: (id: ID, direction: -1 | 1) => Promise<void>;

  addTheme: (name: string) => Promise<Theme | null>;
  renameTheme: (id: ID, name: string) => Promise<void>;
  deleteTheme: (id: ID) => Promise<void>;
  assignTheme: (itemId: ID, themeId: ID | null) => Promise<void>;

  /** Lay every basket item out as a fresh journal. Replaces the current one (undoable). */
  buildBoard: (opts?: { pageSize?: PageSize; orientation?: Orientation }) => Promise<void>;
  updateBoard: (patch: Partial<Pick<Board, "title">>) => Promise<void>;
  /** Show a change without saving it, such as each step of a drag. */
  previewBoard: (next: Board) => void;
  /**
   * Save a change and make it undoable. `before` is the state to return to on undo;
   * pass the state from when a drag started, so a whole drag undoes in one step.
   */
  saveBoard: (next: Board, before?: Board) => Promise<void>;
  undo: () => Promise<void>;
  redo: () => Promise<void>;

  getOriginal: (itemId: ID) => Promise<Blob | undefined>;
  exportBackup: (onProgress?: ProgressFn) => Promise<Blob>;
  restoreBackup: (file: File, onProgress?: ProgressFn) => Promise<RestoreResult>;
  startOver: () => Promise<void>;
}

const now = () => Date.now();
/** Undo steps kept in memory. Boards are small (no image bytes), so this is cheap. */
const HISTORY_LIMIT = 60;
let initPromise: Promise<void> | null = null;

function newProject(): Project {
  const t = now();
  const year = new Date().getMonth() >= 9 ? new Date().getFullYear() + 1 : new Date().getFullYear();
  return {
    id: newId(),
    schemaVersion: SCHEMA_VERSION,
    title: `My ${year} vision`,
    period: String(year),
    createdAt: t,
    updatedAt: t,
    reflection: emptyReflection(),
    jarPlayedAt: null,
  };
}

async function loadThumbs(items: BasketItem[]): Promise<Record<ID, string>> {
  const db = getDB();
  const thumbs: Record<ID, string> = {};
  const keys = items.filter((i) => i.kind === "image").map((i) => blobKey(i.id, "thumb"));
  const rows = await db.blobs.bulkGet(keys);
  for (const row of rows) if (row) thumbs[row.itemId] = URL.createObjectURL(row.blob);
  return thumbs;
}

function revokeAll(thumbs: Record<ID, string>) {
  Object.values(thumbs).forEach((u) => URL.revokeObjectURL(u));
}

/** Ask the browser not to evict our data. Not every browser honors it, so backups still matter. */
function requestPersistence() {
  if (typeof navigator !== "undefined" && navigator.storage?.persist) {
    navigator.storage.persist().catch(() => undefined);
  }
}

export const useStore = create<State>()((set, get) => {
  /** Mark the project as edited. */
  const touch = async () => {
    const p = get().project;
    if (!p) return;
    const next = { ...p, updatedAt: now() };
    set({ project: next });
    await getDB().projects.put(next);
  };

  /** Load the most recent project (or create one) into memory. */
  const load = async () => {
    const db = getDB();
    let project = await db.projects.orderBy("updatedAt").last();
    if (!project) {
      project = newProject();
      await db.projects.put(project);
    }
    const [items, themes, board] = await Promise.all([
      db.items.where("projectId").equals(project.id).sortBy("order"),
      db.themes.where("projectId").equals(project.id).sortBy("order"),
      db.boards.where("projectId").equals(project.id).first(),
    ]);
    const thumbs = await loadThumbs(items);
    revokeAll(get().thumbs);
    set({ status: "ready", project, items, themes, board: board ?? null, thumbs, past: [], future: [] });
  };

  const saveItems = async (items: BasketItem[]) => {
    await getDB().items.bulkPut(items);
    await touch();
  };

  return {
    status: "loading",
    loadError: null,
    project: null,
    items: [],
    themes: [],
    board: null,
    thumbs: {},
    past: [],
    future: [],

    init: async () => {
      if (get().status === "ready") return;
      // Guard against double calls (React dev mode runs effects twice) creating two projects.
      initPromise ??= load();
      try {
        await initPromise;
      } catch (err) {
        console.error(err);
        set({
          status: "error",
          loadError:
            "Your browser blocked local storage, so nothing can be saved. Private browsing modes often do this. Try a regular window.",
        });
      }
    },

    updateProject: async (patch) => {
      const p = get().project;
      if (!p) return;
      const next = { ...p, ...patch, updatedAt: now() };
      set({ project: next });
      await getDB().projects.put(next);
    },

    updateReflection: async (patch) => {
      const p = get().project;
      if (!p) return;
      const reflection = { ...emptyReflection(), ...p.reflection };
      for (const [key, value] of Object.entries(patch) as [keyof Reflection, string][]) {
        reflection[key] = value.slice(0, REFLECTION_MAX);
      }
      const next = { ...p, reflection, updatedAt: now() };
      set({ project: next });
      await getDB().projects.put(next);
    },

    markJarPlayed: async () => {
      const p = get().project;
      if (!p || p.jarPlayedAt) return;
      const next = { ...p, jarPlayedAt: now() };
      set({ project: next });
      await getDB().projects.put(next);
    },

    addFiles: async (files, onProgress) => {
      const { project } = get();
      if (!project) return { added: 0, newItems: [], errors: ["The project hasn't loaded yet."] };
      const newItems: ImageItem[] = [];
      requestPersistence();
      const errors: string[] = [];
      let added = 0;
      const seen = new Set(
        get()
          .items.filter((i): i is ImageItem => i.kind === "image")
          .map((i) => i.hash),
      );
      const db = getDB();
      // One file at a time keeps memory flat for big batches on phones.
      for (const [index, original] of files.entries()) {
        let file = original;
        onProgress?.(index, files.length);
        if (get().items.length >= MAX_ITEMS) {
          errors.push(`The basket holds up to ${MAX_ITEMS} items. ${files.length - index} file(s) were not added.`);
          break;
        }
        const check = validateFile(file);
        if (!check.ok) {
          errors.push(check.reason);
          continue;
        }
        try {
          // Hash the file as picked, so picking the same HEIC twice is still caught.
          const hash = await sha256(file);
          if (seen.has(hash)) {
            errors.push(`${file.name} is already in your basket, so it was skipped.`);
            continue;
          }
          if (isHeicLike(file)) {
            onProgress?.(index, files.length, `Converting ${file.name} from iPhone format…`);
            file = await convertHeic(file);
          }
          const bitmap = await decode(file);
          const thumb = await makeThumbnail(bitmap);
          const item: ImageItem = {
            id: newId(),
            projectId: project.id,
            kind: "image",
            themeIds: [],
            caption: "",
            order: (get().items.at(-1)?.order ?? 0) + 1,
            createdAt: now(),
            fileName: file.name,
            mimeType: file.type,
            byteSize: file.size,
            width: bitmap.width,
            height: bitmap.height,
            hash,
          };
          bitmap.close();
          await db.transaction("rw", db.items, db.blobs, async () => {
            await db.items.put(item);
            await db.blobs.bulkPut([
              { key: blobKey(item.id, "original"), itemId: item.id, variant: "original", blob: file },
              { key: blobKey(item.id, "thumb"), itemId: item.id, variant: "thumb", blob: thumb },
            ]);
          });
          seen.add(hash);
          added++;
          newItems.push(item);
          set((s) => ({ items: [...s.items, item], thumbs: { ...s.thumbs, [item.id]: URL.createObjectURL(thumb) } }));
        } catch (err) {
          const quota = err instanceof Error && err.name === "QuotaExceededError";
          errors.push(
            quota
              ? "Your browser is out of storage space for this site. Download a backup, then remove some photos."
              : `${file.name}: ${err instanceof Error ? err.message : "could not be added."}`,
          );
          if (quota) break;
        }
      }
      onProgress?.(files.length, files.length);
      if (added) await touch();
      return { added, newItems, errors };
    },

    addNote: async (text) => {
      const { project, items } = get();
      const trimmed = text.trim();
      if (!project || !trimmed) return;
      const item: BasketItem = {
        id: newId(),
        projectId: project.id,
        kind: "note",
        text: trimmed.slice(0, 5000),
        themeIds: [],
        caption: "",
        order: (items.at(-1)?.order ?? 0) + 1,
        createdAt: now(),
      };
      set({ items: [...items, item] });
      await saveItems([item]);
    },

    updateItem: async (id, patch) => {
      const items = get().items.map((i) => {
        if (i.id !== id) return i;
        const caption = patch.caption ?? i.caption;
        return i.kind === "note" ? { ...i, caption, text: patch.text ?? i.text } : { ...i, caption };
      });
      set({ items });
      const changed = items.find((i) => i.id === id);
      if (changed) await saveItems([changed]);
    },

    removeItem: async (id) => {
      const { items, thumbs, board } = get();
      const db = getDB();
      const url = thumbs[id];
      if (url) URL.revokeObjectURL(url);
      const { [id]: _removed, ...rest } = thumbs;
      const nextBoard = board ? { ...removeItemEverywhere(board, id), updatedAt: now() } : null;
      // Undo snapshots may still point at the deleted item, so drop them.
      set({ items: items.filter((i) => i.id !== id), thumbs: rest, board: nextBoard, past: [], future: [] });
      await db.transaction("rw", db.items, db.blobs, db.boards, async () => {
        await db.items.delete(id);
        await db.blobs.where("itemId").equals(id).delete();
        if (nextBoard) await db.boards.put(nextBoard);
      });
      await touch();
    },

    moveItem: async (id, direction) => {
      const items = [...get().items];
      const i = items.findIndex((x) => x.id === id);
      const j = i + direction;
      const a = items[i];
      const b = items[j];
      if (!a || !b) return;
      const swappedA = { ...a, order: b.order };
      const swappedB = { ...b, order: a.order };
      items[i] = swappedB;
      items[j] = swappedA;
      set({ items });
      await saveItems([swappedA, swappedB]);
    },

    addTheme: async (name) => {
      const { project, themes } = get();
      const trimmed = name.trim().slice(0, 80);
      if (!project || !trimmed) return null;
      const theme: Theme = {
        id: newId(),
        projectId: project.id,
        name: trimmed,
        order: (themes.at(-1)?.order ?? 0) + 1,
      };
      set({ themes: [...themes, theme] });
      await getDB().themes.put(theme);
      await touch();
      return theme;
    },

    renameTheme: async (id, name) => {
      const trimmed = name.trim().slice(0, 80);
      if (!trimmed) return;
      const themes = get().themes.map((t) => (t.id === id ? { ...t, name: trimmed } : t));
      set({ themes });
      const t = themes.find((x) => x.id === id);
      if (t) await getDB().themes.put(t);
      await touch();
    },

    // Deleting a theme never deletes items. They go back to Unsorted.
    deleteTheme: async (id) => {
      const db = getDB();
      const affected = get()
        .items.filter((i) => i.themeIds.includes(id))
        .map((i) => ({ ...i, themeIds: i.themeIds.filter((t) => t !== id) }));
      const byId = new Map(affected.map((i) => [i.id, i]));
      set((s) => ({ themes: s.themes.filter((t) => t.id !== id), items: s.items.map((i) => byId.get(i.id) ?? i) }));
      await db.transaction("rw", db.themes, db.items, async () => {
        await db.themes.delete(id);
        await db.items.bulkPut(affected);
      });
      await touch();
    },

    assignTheme: async (itemId, themeId) => {
      const items = get().items.map((i) => (i.id === itemId ? { ...i, themeIds: themeId ? [themeId] : [] } : i));
      set({ items });
      const changed = items.find((i) => i.id === itemId);
      if (changed) await saveItems([changed]);
    },

    buildBoard: async (opts = {}) => {
      const { project, items, themes, board } = get();
      if (!project) return;
      const next = createJournal({
        id: board?.id ?? newId(),
        projectId: project.id,
        title: board?.title ?? project.title,
        items: orderItemsForBoard(items, themes),
        pageSize: opts.pageSize ?? board?.pageSize ?? "letter",
        orientation: opts.orientation ?? board?.orientation ?? "portrait",
        makeId: newId,
        now: now(),
      });
      await get().saveBoard(next);
      await touch();
    },

    updateBoard: async (patch) => {
      const board = get().board;
      if (!board) return;
      const next = { ...board, ...patch, updatedAt: now() };
      set({ board: next });
      await getDB().boards.put(next);
    },

    previewBoard: (next) => set({ board: next }),

    saveBoard: async (next, before) => {
      const prev = before ?? get().board;
      const stamped = { ...next, updatedAt: now() };
      set((s) => ({
        board: stamped,
        past: prev ? [...s.past, prev].slice(-HISTORY_LIMIT) : s.past,
        future: [],
      }));
      await getDB().boards.put(stamped);
    },

    undo: async () => {
      const { past, board } = get();
      const prev = past.at(-1);
      if (!prev || !board) return;
      set((s) => ({ board: prev, past: s.past.slice(0, -1), future: [board, ...s.future] }));
      await getDB().boards.put(prev);
    },

    redo: async () => {
      const { future, board } = get();
      const next = future[0];
      if (!next || !board) return;
      set((s) => ({ board: next, future: s.future.slice(1), past: [...s.past, board] }));
      await getDB().boards.put(next);
    },

    getOriginal: async (itemId) => (await getDB().blobs.get(blobKey(itemId, "original")))?.blob,

    exportBackup: async (onProgress) => {
      const { project, items, themes, board } = get();
      if (!project) throw new Error("Nothing to back up yet.");
      const images: Record<string, EncodedImage> = {};
      const photos = items.filter((i): i is ImageItem => i.kind === "image");
      for (const [index, item] of photos.entries()) {
        onProgress?.(index, photos.length);
        const blob = await get().getOriginal(item.id);
        if (blob) images[item.id] = { mimeType: item.mimeType, data: await blobToBase64(blob) };
      }
      onProgress?.(photos.length, photos.length);
      return buildBackupBlob({ project, items, themes, boards: board ? [board] : [] }, images);
    },

    restoreBackup: async (file, onProgress) => {
      if (file.size > 2_500 * 1024 * 1024) throw new BackupError("This file is too large to restore in a browser.");
      const backup = parseBackup(await file.text());
      const db = getDB();
      const blobs: StoredBlob[] = [];
      const photos = backup.items.filter((i): i is ImageItem => i.kind === "image");
      const unreadable = new Set<ID>();
      for (const [index, item] of photos.entries()) {
        onProgress?.(index, photos.length);
        const enc = backup.images[item.id];
        if (!enc) {
          unreadable.add(item.id);
          continue;
        }
        let original: Blob;
        let thumb: Blob;
        try {
          original = base64ToBlob(enc.data, enc.mimeType);
          const bitmap = await decode(original);
          thumb = await makeThumbnail(bitmap);
          bitmap.close();
        } catch {
          // One damaged photo shouldn't block the rest of the project.
          unreadable.add(item.id);
          continue;
        }
        blobs.push(
          { key: blobKey(item.id, "original"), itemId: item.id, variant: "original" as const, blob: original },
          { key: blobKey(item.id, "thumb"), itemId: item.id, variant: "thumb" as const, blob: thumb },
        );
      }
      // Replace everything in one transaction so a failed restore leaves the old project intact.
      await db.transaction("rw", [db.projects, db.items, db.blobs, db.themes, db.boards], async () => {
        await Promise.all([
          db.projects.clear(),
          db.items.clear(),
          db.blobs.clear(),
          db.themes.clear(),
          db.boards.clear(),
        ]);
        await db.projects.put(backup.project);
        await db.items.bulkPut(backup.items.filter((i) => !unreadable.has(i.id)));
        await db.blobs.bulkPut(blobs);
        await db.themes.bulkPut(backup.themes);
        await db.boards.bulkPut(
          backup.boards.map((b) => [...unreadable].reduce((acc, itemId) => removeItemEverywhere(acc, itemId), b)),
        );
      });
      onProgress?.(photos.length, photos.length);
      await load();
      return { skipped: unreadable.size };
    },

    startOver: async () => {
      const db = getDB();
      await db.transaction("rw", [db.projects, db.items, db.blobs, db.themes, db.boards], async () => {
        await Promise.all([
          db.projects.clear(),
          db.items.clear(),
          db.blobs.clear(),
          db.themes.clear(),
          db.boards.clear(),
        ]);
      });
      await load();
    },
  };
});
