import Dexie, { type Table } from "dexie";
import { newId } from "./ids";
import { isLegacyBoard, migrateBoardV2 } from "./journal";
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
    // Schema 3: boards become journals with free-form pages. Old slots turn into page one.
    this.version(3)
      .stores({})
      .upgrade(async (tx) => {
        await tx
          .table("boards")
          .toCollection()
          .modify((b: unknown, ref: { value: unknown }) => {
            if (isLegacyBoard(b)) ref.value = migrateBoardV2(b, newId);
          });
        await tx
          .table("projects")
          .toCollection()
          .modify((p: Project) => {
            p.schemaVersion = 3;
          });
      });
    // Schema 4: projects gain jarPlayedAt. Projects that already hold items count as played,
    // so returning users don't get the first-upload animation out of nowhere.
    this.version(4)
      .stores({})
      .upgrade(async (tx) => {
        const items: BasketItem[] = await tx.table("items").toArray();
        const started = new Set(items.map((i) => i.projectId));
        await tx
          .table("projects")
          .toCollection()
          .modify((p: Project) => {
            p.jarPlayedAt ??= started.has(p.id) ? Date.now() : null;
            p.schemaVersion = 4;
          });
      });
    // Schema 5: journal pages gain a background. Existing pages keep plain paper.
    this.version(5)
      .stores({})
      .upgrade(async (tx) => {
        await tx
          .table("boards")
          .toCollection()
          .modify((b: Board) => {
            b.pages = b.pages.map((p) => ({ ...p, background: p.background ?? null }));
          });
        await tx
          .table("projects")
          .toCollection()
          .modify((p: Project) => {
            p.schemaVersion = 5;
          });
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
