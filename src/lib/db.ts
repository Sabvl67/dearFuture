import Dexie, { type Table } from "dexie";
import type { BasketItem, Board, Project, StoredBlob, Theme } from "./types";

// IndexedDB via Dexie. Dexie's own version() is the IndexedDB schema (tables and indexes).
// Project.schemaVersion is the app data shape. They are separate on purpose.
export class DearFutureDB extends Dexie {
  projects!: Table<Project, string>;
  items!: Table<BasketItem, string>;
  blobs!: Table<StoredBlob, string>;
  themes!: Table<Theme, string>;
  boards!: Table<Board, string>;

  constructor() {
    super("dear-future");
    this.version(1).stores({
      projects: "id, updatedAt",
      items: "id, projectId, order",
      blobs: "key, itemId",
      themes: "id, projectId, order",
      boards: "id, projectId",
    });
  }
}

let instance: DearFutureDB | null = null;

/** Lazily open the database so nothing touches IndexedDB during the static build. */
export function getDB(): DearFutureDB {
  if (!instance) instance = new DearFutureDB();
  return instance;
}

export const blobKey = (itemId: string, variant: StoredBlob["variant"]) => `${itemId}:${variant}`;
