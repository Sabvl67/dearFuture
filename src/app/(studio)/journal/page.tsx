"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { FlipBook, type FlipBookHandle } from "@/components/FlipBook";
import { JournalBackCover, JournalCover } from "@/components/JournalCover";
import { JournalPageView } from "@/components/JournalPageView";
import { StepFooter } from "@/components/StudioShell";
import { download } from "@/lib/download";
import { recordFlipVideo, videoDuration, videoFormat } from "@/lib/flipVideo";
import { pageDims } from "@/lib/layout";
import { canShareFiles, downscaleForExport, fitToPhone, pageFileNames, renderToPng, zipFiles } from "@/lib/pageImages";
import { playFlip, setSoundPref, soundPref } from "@/lib/pageSound";
import { useStore } from "@/lib/store";
import type { ID } from "@/lib/types";

type Format = "phone" | "page" | "video";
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

  // Optional page-turn sound, remembered in this browser. Off until turned on.
  // This page only renders in the browser (after the project loads), so reading browser APIs here is safe.
  const [sound, setSound] = useState(soundPref);
  const toggleSound = () => {
    const on = !sound;
    setSound(on);
    setSoundPref(on);
    if (on) playFlip();
  };
  const onTurn = useCallback(() => {
    if (sound) playFlip();
  }, [sound]);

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
  const [watermark, setWatermark] = useState(true);
  const [canVideo] = useState(() => videoFormat() !== null);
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
      if (format === "video") {
        const bitmaps: ImageBitmap[] = [];
        for (const [i, face] of faces.entries()) {
          setWorking(`Getting page ${i + 1} of ${faces.length} ready…`);
          bitmaps.push(await createImageBitmap(await renderToPng(face, EXPORT_WIDTH, height, 0.9)));
        }
        const secs = Math.ceil(videoDuration(faces.length));
        const base = names[0]!.replace(/-01-cover\.png$/, "-flip-through");
        try {
          const video = await recordFlipVideo(bitmaps, base, {
            watermark,
            sound,
            onProgress: (k) =>
              setWorking(`Recording a ${secs} second video… ${Math.round(k * 100)}%. Keep this tab open.`),
          });
          out.push(video);
        } finally {
          bitmaps.forEach((b) => b.close());
        }
      } else {
        for (const [i, face] of faces.entries()) {
          setWorking(`Making image ${i + 1} of ${faces.length}…`);
          let blob = await renderToPng(face, EXPORT_WIDTH, height, format === "phone" ? 1.5 : 2.5);
          if (format === "phone") blob = await fitToPhone(blob, { watermark });
          out.push(new File([blob], names[i]!, { type: "image/png" }));
        }
      }
      setFiles(out);
      setWorking(null);
    } catch (err) {
      console.error(err);
      setWorking(null);
      setError(
        format === "video"
          ? "The video couldn't be made. Try again, or save pages as images instead."
          : "The images couldn't be made. Try again, or try another browser.",
      );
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

  async function downloadFiles() {
    if (files.length === 1) download(files[0]!, files[0]!.name);
    else download(await zipFiles(files), pageFileNames(title, 1)[0]!.replace(/-01-cover\.png$/, "-pages.zip"));
  }
  const isVideo = files.length === 1 && files[0]!.type.startsWith("video/");

  if (pageCount === 0) {
    return (
      <div>
        <h1 className="font-display text-3xl">Your journal</h1>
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
          <h1 className="font-display text-3xl">Your journal</h1>
          <p className="mt-2 max-w-2xl text-muted">
            Tap a page to turn it, or swipe. On a keyboard, use the left and right arrow keys.
          </p>
        </div>
        <a href="#save" className="btn btn-primary hidden md:inline-flex">
          Save for TikTok or print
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
        onTurn={onTurn}
      />

      <div className="flex items-center justify-center gap-2 text-sm text-muted">
        {/* Turning happens by tapping the page; these stay for keyboard and screen reader users. */}
        <button
          type="button"
          className="sr-only rounded-md px-2 py-1 hover:text-ink focus:not-sr-only disabled:opacity-40 md:not-sr-only"
          onClick={() => bookRef.current?.prev()}
          disabled={!pos.canPrev}
        >
          Previous page
        </button>
        <p className="min-w-40 text-center">{pos.label}</p>
        <button
          type="button"
          className="sr-only rounded-md px-2 py-1 hover:text-ink focus:not-sr-only disabled:opacity-40 md:not-sr-only"
          onClick={() => bookRef.current?.next()}
          disabled={!pos.canNext}
        >
          Next page
        </button>
        <span aria-hidden className="mx-1 hidden h-4 w-px bg-line md:block" />
        <button
          type="button"
          className="hidden rounded-md px-2 py-1 hover:text-ink md:inline-block"
          aria-pressed={sound}
          onClick={toggleSound}
        >
          Page sound: {sound ? "on" : "off"}
        </button>
      </div>

      <div className="mt-10 grid gap-6 lg:grid-cols-2">
        <section className="card p-6" aria-labelledby="cover-heading">
          <h2 id="cover-heading" className="font-display text-xl">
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
          <h2 id="save-heading" className="font-display text-xl">
            Save for TikTok or print
          </h2>
          <p className="mt-2 text-sm text-muted">
            Everything is made on your device and nothing is uploaded. On a phone, tap Share and pick TikTok or
            Instagram. On a computer, download the files and upload them there.
          </p>
          <fieldset className="mt-4 space-y-2">
            <legend className="label">What to make</legend>
            {canVideo && (
              <label className="flex items-start gap-2 text-sm">
                <input
                  type="radio"
                  name="format"
                  className="mt-1"
                  checked={format === "video"}
                  onChange={() => setFormat("video")}
                />
                <span>
                  Flip-through video, 1080 x 1920
                  <span className="block text-xs text-muted">
                    The pages turning one by one, about {Math.ceil(videoDuration(pageCount + 1))} seconds. Includes the
                    page sound when it&apos;s on.
                  </span>
                </span>
              </label>
            )}
            <label className="flex items-start gap-2 text-sm">
              <input
                type="radio"
                name="format"
                className="mt-1"
                checked={format === "phone"}
                onChange={() => setFormat("phone")}
              />
              <span>
                Phone-size images, 1080 x 1920
                <span className="block text-xs text-muted">One image per page, for a photo carousel.</span>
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
          {format !== "page" && (
            <label className="mt-3 flex items-center gap-2 text-sm">
              <input type="checkbox" checked={watermark} onChange={(e) => setWatermark(e.target.checked)} />
              Add a small &ldquo;Made with Dear Future&rdquo; line at the bottom
            </label>
          )}
          <button
            type="button"
            className="btn btn-primary mt-4"
            onClick={() => void makeImages()}
            disabled={working !== null}
          >
            {format === "video" ? "Make the video" : "Make images"}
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
                {isVideo ? "Your video is ready." : `${files.length} image${files.length === 1 ? "" : "s"} ready.`}
              </p>
              {isVideo ? (
                <video
                  src={previews[0]}
                  controls
                  playsInline
                  className="mt-3 h-72 rounded border border-line bg-note"
                  aria-label="Flip-through video preview"
                />
              ) : (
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
              )}
              <div className="mt-3 flex flex-wrap gap-2">
                {canShare && (
                  <button type="button" className="btn btn-primary" onClick={() => void shareImages()}>
                    Share to TikTok or save
                  </button>
                )}
                <button type="button" className="btn" onClick={() => void downloadFiles()}>
                  {files.length === 1 ? (isVideo ? "Download video" : "Download image") : "Download all as ZIP"}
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
        bottomClass="bottom-[57px] md:bottom-0"
      />

      {/* Sticky controls on phones */}
      <div className="fixed inset-x-0 bottom-0 z-50 flex items-center gap-2 border-t border-line bg-surface/95 px-4 py-3 backdrop-blur md:hidden">
        <button type="button" className="btn btn-sm" aria-pressed={sound} onClick={toggleSound}>
          Sound {sound ? "on" : "off"}
        </button>
        <span className="flex-1 truncate text-center text-xs text-muted">{pos.label}</span>
        <a href="#save" className="btn btn-primary btn-sm">
          Save for TikTok
        </a>
      </div>
    </div>
  );
}
