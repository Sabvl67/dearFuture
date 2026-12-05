"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { ElementInspector } from "@/components/ElementInspector";
import { ElementTray, elementForEntry } from "@/components/ElementTray";
import { ItemPreview } from "@/components/ItemPreview";
import { describeElement, JournalEditor } from "@/components/JournalEditor";
import { JournalBook } from "@/components/JournalBook";
import { JournalPageView } from "@/components/JournalPageView";
import { StepFooter } from "@/components/StudioShell";
import { ACCEPT_ATTR } from "@/lib/images";
import { newId } from "@/lib/ids";
import {
  addElement,
  addPage,
  arrangePage,
  movePage,
  newItemElement,
  newTextElement,
  PAPERS,
  placedItemIds,
  removePage,
  resizeJournal,
  setBackground,
  setPaper,
  TEXT_PRESETS,
  TEXT_STYLES,
} from "@/lib/journal";
import { pageDims, TEMPLATES } from "@/lib/layout";
import { ENTRY_BY_ID, TRAY_DRAG } from "@/lib/tray";
import { BackgroundPicker } from "@/components/BackgroundPicker";
import { useStore } from "@/lib/store";
import type { BasketItem, Board, CanvasElement, ID, Orientation, PageSize, Paper, TemplateId } from "@/lib/types";

const pageAspect = (b: Board) => {
  const d = pageDims(b.pageSize, b.orientation);
  return d.w / d.h;
};

/** Each new thing lands a little lower and to the right of the last, so nothing hides behind anything. */
const CASCADE = [0, 1, 2, 3, 4, 5].map((i) => ({ x: 0.42 + i * 0.035, y: 0.4 + i * 0.035 }));

export default function BoardPage() {
  const items = useStore((s) => s.items);
  const thumbs = useStore((s) => s.thumbs);
  const board = useStore((s) => s.board);
  const canUndo = useStore((s) => s.past.length > 0);
  const canRedo = useStore((s) => s.future.length > 0);
  const buildBoard = useStore((s) => s.buildBoard);
  const updateBoard = useStore((s) => s.updateBoard);
  const saveBoard = useStore((s) => s.saveBoard);
  const previewBoard = useStore((s) => s.previewBoard);
  const undo = useStore((s) => s.undo);
  const redo = useStore((s) => s.redo);
  const addFiles = useStore((s) => s.addFiles);

  const [pageId, setPageId] = useState<ID | null>(null);
  const [selectedId, setSelectedId] = useState<ID | null>(null);
  const [snapOn, setSnapOn] = useState(false);
  const [arrangeWith, setArrangeWith] = useState<TemplateId>("collage");
  const [scrapbook, setScrapbook] = useState(true);
  const [confirmDeletePage, setConfirmDeletePage] = useState(false);
  const [confirmRebuild, setConfirmRebuild] = useState(false);
  const [uploadMsg, setUploadMsg] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [showAllBasket, setShowAllBasket] = useState(false);
  const cascade = useRef(0);
  const fileRef = useRef<HTMLInputElement>(null);
  /** The board before a color edit started, so a whole color-picker drag undoes in one step. */
  const colorEditStart = useRef<Board | null>(null);

  // First visit: lay the journal out automatically.
  useEffect(() => {
    if (!board && items.length > 0) void buildBoard();
  }, [board, items.length, buildBoard]);

  // Ctrl/Cmd+Z and Shift+Ctrl/Cmd+Z, except while typing in a field.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const t = e.target as HTMLElement | null;
      if (t?.closest("input, textarea, select")) return;
      if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== "z") return;
      e.preventDefault();
      void (e.shiftKey ? redo() : undo());
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [undo, redo]);

  const byId = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);
  const placed = useMemo(() => (board ? placedItemIds(board) : new Set<ID>()), [board]);

  if (!board) {
    return items.length === 0 ? (
      <div>
        <h1 className="font-display text-3xl">Your journal</h1>
        <p className="mt-4 text-muted">Your basket is empty, so there is nothing to place yet.</p>
        <Link href="/basket/" className="btn btn-primary mt-6">
          Add photos to your basket
        </Link>
      </div>
    ) : (
      <p className="text-muted" role="status">
        Laying out your journal…
      </p>
    );
  }

  const pageIndex = Math.max(
    0,
    board.pages.findIndex((p) => p.id === pageId),
  );
  const page = board.pages[pageIndex]!;
  const selected = page.elements.find((e) => e.id === selectedId) ?? null;
  const unplaced = items.filter((i) => !placed.has(i.id));
  const basketList = showAllBasket ? items : unplaced;

  const goTo = (i: number) => {
    const p = board.pages[Math.min(board.pages.length - 1, Math.max(0, i))];
    if (p) {
      setPageId(p.id);
      setSelectedId(null);
      setConfirmDeletePage(false);
    }
  };
  const nextSpot = () => CASCADE[cascade.current++ % CASCADE.length]!;
  const save = (next: Board) => void saveBoard(next, board);

  // Match colors to this page's photos, or to the whole basket when the page has none yet.
  const pagePhotoUrls = page.elements.flatMap((e) =>
    e.kind === "item" && thumbs[e.itemId] ? [thumbs[e.itemId]!] : [],
  );
  const photoUrls = pagePhotoUrls.length
    ? pagePhotoUrls
    : items.flatMap((i) => (i.kind === "image" && thumbs[i.id] ? [thumbs[i.id]!] : []));

  function place(item: BasketItem, b: Board = board!) {
    const el = newItemElement(item, newId, b.pageSize, b.orientation, nextSpot());
    setSelectedId(el.id);
    return addElement(b, page.id, el);
  }

  async function onUpload(files: File[]) {
    if (!files.length) return;
    setUploading(true);
    setUploadMsg(null);
    try {
      const { newItems, errors } = await addFiles(files);
      const current = useStore.getState().board ?? board!;
      let next = current;
      for (const item of newItems) next = place(item, next);
      if (newItems.length) await saveBoard(next, current);
      const added = newItems.length
        ? `Added ${newItems.length} photo${newItems.length === 1 ? "" : "s"} to this page and your basket.`
        : "";
      setUploadMsg([added, ...errors].filter(Boolean).join(" "));
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  /** Add something from the tray and select it, so its settings open. */
  function placeFromTray(el: CanvasElement) {
    save(addElement(board!, page.id, el));
    setSelectedId(el.id);
  }

  function onPageDrop(e: React.DragEvent<HTMLDivElement>) {
    const entry = ENTRY_BY_ID.get(e.dataTransfer.getData(TRAY_DRAG));
    const files = Array.from(e.dataTransfer.files).filter((f) => f.type.startsWith("image/"));
    if (!entry && !files.length) return;
    e.preventDefault();
    if (files.length) {
      void onUpload(files);
      return;
    }
    const rect = (e.currentTarget.querySelector("[data-journal-page]") ?? e.currentTarget).getBoundingClientRect();
    const at = { x: (e.clientX - rect.left) / rect.width, y: (e.clientY - rect.top) / rect.height };
    if (entry) placeFromTray(elementForEntry(entry, pageDims(board!.pageSize, board!.orientation), newId, at));
  }

  function focusText(id: ID) {
    setSelectedId(id);
    // Wait for the inspector to render its text box.
    requestAnimationFrame(() => document.getElementById("element-text")?.focus());
  }

  return (
    <div>
      <h1 className="font-display text-3xl">Your journal</h1>
      <p className="mt-2 max-w-2xl text-muted">
        Drag anything to move it. Use the handles to resize or tilt. Add notes, to-do lists and more photos whenever you
        like.
      </p>

      <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0">
          {/* Toolbar */}
          <div className="mb-3 flex flex-wrap items-center gap-2" role="toolbar" aria-label="Journal tools">
            <button type="button" className="btn btn-sm" onClick={() => void undo()} disabled={!canUndo}>
              Undo
            </button>
            <button type="button" className="btn btn-sm" onClick={() => void redo()} disabled={!canRedo}>
              Redo
            </button>
            <label className="ml-1 inline-flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={snapOn}
                onChange={(e) => setSnapOn(e.target.checked)}
                className="h-4 w-4 accent-[var(--color-accent)]"
              />
              Snap to grid
            </label>
            <div className="ml-auto flex items-center gap-2">
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => goTo(pageIndex - 1)}
                disabled={pageIndex === 0}
                aria-label="Previous page"
              >
                Previous
              </button>
              <span className="text-sm text-muted" aria-live="polite">
                Page {pageIndex + 1} of {board.pages.length}
              </span>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => goTo(pageIndex + 1)}
                disabled={pageIndex === board.pages.length - 1}
                aria-label="Next page"
              >
                Next
              </button>
            </div>
          </div>

          <JournalBook className="mx-auto max-w-[680px]">
            <div
              data-testid="journal-page"
              onDragOver={(e) => {
                if (e.dataTransfer.types.includes(TRAY_DRAG) || e.dataTransfer.types.includes("Files"))
                  e.preventDefault();
              }}
              onDrop={onPageDrop}
            >
              <JournalEditor
                board={board}
                page={page}
                byId={byId}
                thumbs={thumbs}
                selectedId={selectedId}
                onSelect={setSelectedId}
                snapOn={snapOn}
                onEditText={focusText}
              />
            </div>
          </JournalBook>
          <p className="mt-6 text-center text-xs text-muted">
            {board.pageSize === "letter" ? "US Letter" : "A4"} pages. The cover and spine are only on screen; the PDF
            prints the pages.
          </p>

          {/* Page strip */}
          <nav aria-label="Journal pages" className="mt-4">
            <ol className="flex gap-3 overflow-x-auto pb-2">
              {board.pages.map((p, i) => (
                <li key={p.id} className="w-20 shrink-0">
                  <button
                    type="button"
                    onClick={() => goTo(i)}
                    aria-current={i === pageIndex ? "page" : undefined}
                    aria-label={`Go to page ${i + 1}`}
                    className={`block w-full rounded-md border p-1 ${i === pageIndex ? "border-accent ring-2 ring-accent" : "border-line"}`}
                  >
                    <JournalPageView
                      board={board}
                      page={p}
                      byId={byId}
                      thumbs={thumbs}
                      lazy
                      className="pointer-events-none"
                    />
                    <span className="mt-1 block text-center text-xs">{i + 1}</span>
                  </button>
                </li>
              ))}
              <li className="w-20 shrink-0">
                <button
                  type="button"
                  className="btn h-full min-h-28 w-full flex-col text-xs"
                  onClick={() => {
                    const next = addPage(board, newId, pageIndex);
                    save(next);
                    setPageId(next.pages[pageIndex + 1]!.id);
                    setSelectedId(null);
                  }}
                >
                  Add a page
                </button>
              </li>
            </ol>
          </nav>
        </div>

        <aside className="space-y-6">
          {selected && (
            <ElementInspector
              board={board}
              pageId={page.id}
              el={selected}
              title={describeElement(selected, byId)}
              onDone={() => setSelectedId(null)}
              onMovedToPage={(id) => {
                setPageId(id);
              }}
            />
          )}

          <section className="card space-y-4 p-4" aria-labelledby="add-title">
            <h2 id="add-title" className="text-sm font-medium">
              Add to page {pageIndex + 1}
            </h2>
            <div className="grid grid-cols-2 gap-2">
              {TEXT_STYLES.map((style) => (
                <button
                  key={style}
                  type="button"
                  className="btn btn-sm"
                  onClick={() => {
                    const el = newTextElement(style, newId, nextSpot());
                    save(addElement(board, page.id, el));
                    focusText(el.id);
                  }}
                >
                  Add {TEXT_PRESETS[style].label.toLowerCase()}
                </button>
              ))}
            </div>

            <div>
              <input
                ref={fileRef}
                id="journal-upload"
                type="file"
                accept={ACCEPT_ATTR}
                multiple
                className="sr-only"
                onChange={(e) => void onUpload(Array.from(e.target.files ?? []))}
              />
              <button
                type="button"
                className="btn w-full"
                disabled={uploading}
                onClick={() => fileRef.current?.click()}
              >
                {uploading ? "Adding photos…" : "Upload photos to this page"}
              </button>
              {uploadMsg && (
                <p className="mt-2 text-xs text-muted" role="status">
                  {uploadMsg}
                </p>
              )}
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between gap-2">
                <p className="text-xs text-muted">
                  {showAllBasket ? "Everything in your basket" : "From your basket, not in the journal yet"}
                </p>
                <button type="button" className="text-xs underline" onClick={() => setShowAllBasket((v) => !v)}>
                  {showAllBasket ? "Show unused only" : "Show all"}
                </button>
              </div>
              {basketList.length ? (
                <ul className="grid max-h-64 grid-cols-4 gap-2 overflow-y-auto">
                  {basketList.map((item) => (
                    <li key={item.id}>
                      <button
                        type="button"
                        className="block w-full overflow-hidden rounded-md border border-line hover:border-accent"
                        onClick={() => save(place(item))}
                        aria-label={`Add ${item.kind === "note" ? `note "${item.text.slice(0, 30)}"` : item.caption || item.fileName} to this page`}
                      >
                        <ItemPreview item={item} thumb={thumbs[item.id]} className="aspect-square w-full text-[8px]" />
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-muted">Everything in your basket is already in the journal.</p>
              )}
            </div>
          </section>

          <ElementTray
            page={pageDims(board.pageSize, board.orientation)}
            newId={newId}
            nextSpot={nextSpot}
            onPlace={placeFromTray}
            onFiles={(files) => void onUpload(files)}
          />

          <section className="card space-y-4 p-4" aria-labelledby="page-title">
            <h2 id="page-title" className="text-sm font-medium">
              Page {pageIndex + 1}
            </h2>
            <div>
              <label htmlFor="paper" className="label">
                Paper
              </label>
              <select
                id="paper"
                className="input"
                value={page.paper}
                onChange={(e) => save(setPaper(board, page.id, e.target.value as Paper))}
              >
                {PAPERS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>
            <BackgroundPicker
              key={page.id}
              value={page.background}
              aspect={pageAspect(board)}
              photoUrls={photoUrls}
              pageCount={board.pages.length}
              onPreview={(bg) => {
                colorEditStart.current ??= board;
                previewBoard(setBackground(board, page.id, bg));
              }}
              onChange={(bg) => {
                const before = colorEditStart.current ?? board;
                colorEditStart.current = null;
                void saveBoard(setBackground(board, page.id, bg), before);
              }}
              onApplyAll={() => save(setBackground(board, null, page.background))}
            />
            <div>
              <label htmlFor="arrange" className="label">
                Tidy the photos on this page
              </label>
              <select
                id="arrange"
                className="input"
                value={arrangeWith}
                onChange={(e) => setArrangeWith(e.target.value as TemplateId)}
              >
                {TEMPLATES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
              <label className="mt-2 flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={scrapbook}
                  onChange={(e) => setScrapbook(e.target.checked)}
                  className="h-4 w-4 accent-[var(--color-accent)]"
                />
                Scrapbook style (slight tilts and frames)
              </label>
              <button
                type="button"
                className="btn btn-sm mt-2 w-full"
                onClick={() => {
                  setSelectedId(null);
                  save(arrangePage(board, page.id, arrangeWith, scrapbook, byId, newId));
                }}
              >
                Arrange photos on this page
              </button>
              <p className="mt-1 text-xs text-muted">Text stays where it is. You can undo this.</p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                className="btn btn-sm"
                disabled={pageIndex === 0}
                onClick={() => save(movePage(board, page.id, -1))}
              >
                Move page earlier
              </button>
              <button
                type="button"
                className="btn btn-sm"
                disabled={pageIndex === board.pages.length - 1}
                onClick={() => save(movePage(board, page.id, 1))}
              >
                Move page later
              </button>
            </div>
            {board.pages.length > 1 &&
              (confirmDeletePage ? (
                <div className="space-y-2" role="alert">
                  <p className="text-sm">
                    Delete page {pageIndex + 1}
                    {page.elements.length ? ` and the ${page.elements.length} things on it` : ""}? Photos stay in your
                    basket.
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      className="btn btn-sm btn-danger"
                      onClick={() => {
                        save(removePage(board, page.id));
                        goTo(pageIndex - 1);
                      }}
                    >
                      Delete page
                    </button>
                    <button type="button" className="btn btn-sm" onClick={() => setConfirmDeletePage(false)}>
                      Keep it
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  className="btn btn-sm btn-danger w-full"
                  onClick={() => setConfirmDeletePage(true)}
                >
                  Delete this page
                </button>
              ))}
          </section>

          <section className="card space-y-4 p-4" aria-labelledby="journal-settings">
            <h2 id="journal-settings" className="text-sm font-medium">
              Journal
            </h2>
            <div>
              <label htmlFor="board-title" className="label">
                Journal name
              </label>
              <input
                id="board-title"
                className="input"
                defaultValue={board.title}
                key={board.id}
                maxLength={120}
                onBlur={(e) => void updateBoard({ title: e.target.value })}
              />
              <p className="mt-1 text-xs text-muted">
                Used for the PDF file name. Edit the heading on the page itself.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="page-size" className="label">
                  Paper size
                </label>
                <select
                  id="page-size"
                  className="input"
                  value={board.pageSize}
                  onChange={(e) => save(resizeJournal(board, e.target.value as PageSize, board.orientation))}
                >
                  <option value="letter">US Letter</option>
                  <option value="a4">A4</option>
                </select>
              </div>
              <div>
                <label htmlFor="orientation" className="label">
                  Direction
                </label>
                <select
                  id="orientation"
                  className="input"
                  value={board.orientation}
                  onChange={(e) => save(resizeJournal(board, board.pageSize, e.target.value as Orientation))}
                >
                  <option value="portrait">Portrait</option>
                  <option value="landscape">Landscape</option>
                </select>
              </div>
            </div>
            {confirmRebuild ? (
              <div className="space-y-2" role="alert">
                <p className="text-sm">
                  This replaces every page with a fresh layout of your whole basket. You can undo it.
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    className="btn btn-sm btn-danger"
                    onClick={() => {
                      setConfirmRebuild(false);
                      setSelectedId(null);
                      setPageId(null);
                      void buildBoard();
                    }}
                  >
                    Start fresh
                  </button>
                  <button type="button" className="btn btn-sm" onClick={() => setConfirmRebuild(false)}>
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <button type="button" className="btn btn-sm w-full" onClick={() => setConfirmRebuild(true)}>
                Start fresh from my basket
              </button>
            )}
          </section>
        </aside>
      </div>

      <StepFooter
        back={{ href: "/themes/", label: "Back to themes" }}
        next={{ href: "/journal/", label: "Next: flip through your journal" }}
      />
    </div>
  );
}
