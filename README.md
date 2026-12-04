# Dear Future

Make a printable vision board or binder from your own photos and notes. Free, no account, everything stays in your browser.

## Run locally

Needs Node 22+.

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Scripts

| Command          | What it does              |
| ---------------- | ------------------------- |
| `npm run dev`    | Dev server                |
| `npm run check`  | Lint, typecheck and tests |
| `npm run build`  | Static export to `out/`   |
| `npm run format` | Format with Prettier      |

## Stack

Next.js (static export), TypeScript, Tailwind CSS, Zustand, Dexie (IndexedDB), Vitest.
