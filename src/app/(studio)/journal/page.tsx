"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { FlipBook, type FlipBookHandle } from "@/components/FlipBook";
import { JournalBackCover, JournalCover } from "@/components/JournalCover";
import { JournalPageView } from "@/components/JournalPageView";
import { StepFooter } from "@/components/StudioShell";
import { download } from "@/lib/download";
import { pageDims } from "@/lib/layout";
import { canShareFiles, downscaleForExport, fitToPhone, pageFileNames, renderToPng, zipFiles } from "@/lib/pageImages";
import { useStore } from "@/lib/store";
import type { ID } from "@/lib/types";

type Format = "phone" | "page";
const EXPORT_WIDTH = 1200; // CSS px for the captured page; pixel ratio adds detail on top

export default function JournalPage() {
  const project = useStore((s) => s.project);
  const items = useStore((s) => s.items);
  const thumbs = useStore((s) => s.thumbs);
  const board = useStore((s) => s.board);
  const getOriginal = useStore((s) => s.getOriginal);
  const updateProject = useStore((s) => s.updateProject);

  const bookRef = useRef<FlipBookHandle>(null);
  const [pos, setPos] = useState({ label: "Cover", canPrev: false, canNext: true });
  const onPositionChange = useCallback((p: typeof pos) => setPos(p), []);

  const byId = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);
  const pageCount = board?.pages.length ?? 0;
  const renderPage = useCallback(
    (index: number, srcs: Record<ID, string> = thumbs): ReactNode => {
      const page = board?.pages[index];
      return board && page ? <JournalPageView board={board} page={page} byId={byId} thumbs={srcs} /> : null;
    },
    [board, byId, thumbs],
  );
  const dims = board ? pageDims(board.pageSize, board.orientation) : pageDims("letter", "portrait");
  const aspect = dims.w / dims.h;

  const title = project?.title ?? "";
  const period = project?.period ?? "";
  const cover = <JournalCover title={title} period={period} />;

  // Export
  const [format, setFormat] = useState<Format>("phone");
  const [working, setWorking] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [files, setFiles] = useState<File[]>([]);
  const previews = useMemo(() => files.map((f) => URL.createObjectURL(f)), [files]);
  useEffect(() => () => previews.forEach((u) => URL.revokeObjectURL(u)), [previews]);

  async function makeImages() {
    if (!board) return;
    setError(null);
    setFiles([]);
    setWorking("Getting your photos ready…");
    const urls: string[] = [];
    try {
      const srcs: Record<ID, string> = { ...thumbs };
      const placed = board.pages.flatMap((p) => p.elements.flatMap((el) => (el.kind === "item" ? [el.itemId] : [])));
      const imageIds = [...new Set(placed)].filter((id) => byId.get(id)?.kind === "image");
      for (const id of imageIds) {
        const original = await getOriginal(id);
        if (!original) continue;
        const url = URL.createObjectURL(await downscaleForExport(original));
        urls.push(url);
        srcs[id] = url;
      }
      const faces: ReactNode[] = [cover, ...Array.from({ length: pageCount }, (_, i) => renderPage(i, srcs))];
      const names = pageFileNames(title, faces.length);
      const out: File[] = [];
      const height = Math.round(EXPORT_WIDTH / aspect);
      for (const [i, face] of faces.entries()) {
        setWorking(`Making image ${i + 1} of ${faces.length}…`);
        let blob = await renderToPng(face, EXPORT_WIDTH, height, format === "phone" ? 1.5 : 2.5);
        if (format === "phone") blob = await fitToPhone(blob);
        out.push(new File([blob], names[i]!, { type: "image/png" }));
      }
      setFiles(out);
      setWorking(null);
    } catch (err) {
      console.error(err);
      setWorking(null);
      setError("The images couldn't be made. Try again, or try another browser.");
    } finally {
      urls.forEach((u) => URL.revokeObjectURL(u));
    }
  }

  async function shareImages() {
    try {
      await navigator.share({ files, title: title || "My journal" });
    } catch (err) {
      // Closing the share sheet is not an error.
      if ((err as Error).name !== "AbortError") setError("Sharing didn't work here. Use Download instead.");
    }
  }

  async function downloadZip() {
    download(await zipFiles(files), pageFileNames(title, 1)[0]!.replace(/-01-cover\.png$/, "-pages.zip"));
  }

  if (pageCount === 0) {
    return (
      <div>
        <h1 className="font-serif text-3xl">Your journal</h1>
        <p className="mt-4 text-muted">
          There are no pages yet. Lay out your board first, then come back to flip through it.
        </p>
        <Link href={items.length ? "/board/" : "/basket/"} className="btn btn-primary mt-6">
          {items.length ? "Go to your board" : "Add photos to your basket"}
        </Link>
      </div>
    );
  }

  const canShare = files.length > 0 && canShareFiles(files);

  return (
    <div className="pb-20 md:pb-0">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl">Your journal</h1>
          <p className="mt-2 max-w-2xl text-muted">
            Swipe or drag a page to turn it. On a keyboard, use the left and right arrow keys.
          </p>
        </div>
        <a href="#save" className="btn btn-primary hidden md:inline-flex">
          Save pages as images
        </a>
      </div>

      <FlipBook
        ref={bookRef}
        pageCount={pageCount}
        aspect={aspect}
        renderPage={renderPage}
        cover={cover}
        backCover={<JournalBackCover />}
        label={title || "Your journal"}
        onPositionChange={onPositionChange}
      />

      <div className="hidden items-center justify-center gap-4 md:flex">
        <button type="button" className="btn" onClick={() => bookRef.current?.prev()} disabled={!pos.canPrev}>
          Previous page
        </button>
        <p className="min-w-40 text-center text-sm text-muted">{pos.label}</p>
        <button type="button" className="btn" onClick={() => bookRef.current?.next()} disabled={!pos.canNext}>
          Next page
        </button>
      </div>

      <div className="mt-10 grid gap-6 lg:grid-cols-2">
        <section className="card p-6" aria-labelledby="cover-heading">
          <h2 id="cover-heading" className="font-serif text-xl">
            Cover
          </h2>
          <div className="mt-4 space-y-4">
            <div>
              <label htmlFor="cover-title" className="label">
                Title
              </label>
              <input
                id="cover-title"
                className="input"
                defaultValue={title}
                key={`t-${project?.id}`}
                maxLength={80}
                onBlur={(e) => e.target.value.trim() && void updateProject({ title: e.target.value.trim() })}
              />
            </div>
            <div>
              <label htmlFor="cover-period" className="label">
                Year or season
              </label>
              <input
                id="cover-period"
                className="input"
                defaultValue={period}
                key={`p-${project?.id}`}
                maxLength={40}
                placeholder="2027"
                onBlur={(e) => void updateProject({ period: e.target.value.trim() })}
              />
            </div>
          </div>
        </section>

        <section id="save" className="card scroll-mt-6 p-6" aria-labelledby="save-heading">
          <h2 id="save-heading" className="font-serif text-xl">
            Save pages as images
          </h2>
          <p className="mt-2 text-sm text-muted">
            One image for the cover and one for each page, ready for a TikTok or Instagram photo carousel. Images are
            made on your device and nothing is uploaded.
          </p>
          <fieldset className="mt-4 space-y-2">
            <legend className="label">Size</legend>
            <label className="flex items-start gap-2 text-sm">
              <input
                type="radio"
                name="format"
                className="mt-1"
                checked={format === "phone"}
                onChange={() => setFormat("phone")}
              />
              <span>
                Phone screen, 1080 x 1920
                <span className="block text-xs text-muted">Page on a soft background, sized for TikTok and Reels.</span>
              </span>
            </label>
            <label className="flex items-start gap-2 text-sm">
              <input
                type="radio"
                name="format"
                className="mt-1"
                checked={format === "page"}
                onChange={() => setFormat("page")}
              />
              <span>
                Page only, high resolution
                <span className="block text-xs text-muted">Just the page, for keeping or printing.</span>
              </span>
            </label>
          </fieldset>
          <button
            type="button"
            className="btn btn-primary mt-4"
            onClick={() => void makeImages()}
            disabled={working !== null}
          >
            Make images
          </button>
          <p className="mt-2 text-sm text-muted" role="status">
            {working}
          </p>
          {error && (
            <p className="mt-2 text-sm text-danger" role="alert">
              {error}
            </p>
          )}
          {files.length > 0 && (
            <div className="mt-4 border-t border-line pt-4">
              <p className="text-sm">
                {files.length} image{files.length === 1 ? "" : "s"} ready.
              </p>
              <ul className="mt-3 flex gap-2 overflow-x-auto pb-1">
                {previews.map((src, i) => (
                  <li key={src} className="shrink-0">
                    <img
                      src={src}
                      alt={i === 0 ? "Cover image" : `Page ${i} image`}
                      className="h-28 rounded border border-line"
                    />
                  </li>
                ))}
              </ul>
              <div className="mt-3 flex flex-wrap gap-2">
                {canShare && (
                  <button type="button" className="btn btn-primary" onClick={() => void shareImages()}>
                    Share or save to Photos
                  </button>
                )}
                <button type="button" className="btn" onClick={() => void downloadZip()}>
                  Download all as ZIP
                </button>
              </div>
            </div>
          )}
          <p className="mt-4 text-xs text-muted">
            Sharing a link to your journal isn&apos;t possible yet, because your journal is saved only in this browser.
          </p>
        </section>
      </div>

      <StepFooter
        back={{ href: "/board/", label: "Back to board" }}
        next={{ href: "/finish/", label: "Next: download PDF and backup" }}
      />

      {/* Sticky controls on phones */}
      <div className="fixed inset-x-0 bottom-0 z-50 flex items-center gap-2 border-t border-line bg-surface/95 px-4 py-3 backdrop-blur md:hidden">
        <button type="button" className="btn btn-sm" onClick={() => bookRef.current?.prev()} disabled={!pos.canPrev}>
          Previous
        </button>
        <button type="button" className="btn btn-sm" onClick={() => bookRef.current?.next()} disabled={!pos.canNext}>
          Next
        </button>
        <span className="flex-1 truncate text-center text-xs text-muted">{pos.label}</span>
        <a href="#save" className="btn btn-primary btn-sm">
          Save as images
        </a>
      </div>
    </div>
  );
}
