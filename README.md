# Dear Future

Make a printable vision board from your own photos and notes. Runs entirely in the browser: no account, no backend, no AI.

## Flow

1. **Basket** (`/basket`): add photos (JPEG, PNG, WebP, GIF, up to 10 MB each) and written notes.
2. **Themes** (`/themes`): create themes and drag items into them (or use the menu under each item).
3. **Board** (`/board`): items are auto-placed theme by theme. Two layouts: even grid and feature collage. Swap spots by dragging or clicking two spots.
4. **Download** (`/finish`): printable PDF (US Letter or A4), plus JSON backup and restore.

## Develop

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # unit tests (layout engine, backup format)
npm run typecheck
npm run build      # static site in out/
```

## How data is stored

- Zustand store (`src/lib/store.ts`) holds the open project in memory and writes every change to IndexedDB through Dexie (`src/lib/db.ts`).
- Types live in `src/lib/types.ts`. `SCHEMA_VERSION` is the app data version. Bump it and add a migration in `src/lib/backup.ts` when a stored shape changes.
- Photos are stored as blobs in their own table (original plus a small thumbnail). The original is used for the PDF.
- Browser storage can be cleared, so the backup file (`src/lib/backup.ts`) carries everything, including original photos as base64.
