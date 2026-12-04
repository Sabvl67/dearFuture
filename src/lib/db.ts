import Dexie, { type Table } from "dexie";
import { emptyReflection, type BasketItem, type Board, type Project, type StoredBlob, type Theme } from "./types";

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
    // Schema 2: projects gain a reflection object. Same tables and indexes.
    this.version(2)
      .stores({})
      .upgrade((tx) =>
        tx
          .table("projects")
          .toCollection()
          .modify((p: Project) => {
            p.reflection ??= emptyReflection();
            p.schemaVersion = 2;
          }),
      );
  }
}

let instance: DearFutureDB | null = null;

/** Lazily open the database so nothing touches IndexedDB during the static build. */
export function getDB(): DearFutureDB {
  if (!instance) instance = new DearFutureDB();
  return instance;
}

export const blobKey = (itemId: string, variant: StoredBlob["variant"]) => `${itemId}:${variant}`;
