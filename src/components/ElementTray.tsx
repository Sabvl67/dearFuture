"use client";
// The element tray: stationery cards, stickers and Pinterest searches.
// It only creates elements. The journal page decides where they go and saves them.
import { useEffect, useMemo, useRef, useState } from "react";
import { cardSvg, estimateMeasure, svgDataUrl } from "@/lib/stationery";
import {
  cardForEntry,
  PINTEREST_SEARCHES,
  pinterestUrl,
  placeEntry,
  TRAY,
  TRAY_DRAG,
  type TrayEntry,
} from "@/lib/tray";
import type { CanvasElement, ID } from "@/lib/types";

/** Turn a tray entry into a new element. `at` is a drop point in page fractions. */
export function elementForEntry(
  entry: TrayEntry,
  page: { w: number; h: number },
  newId: () => ID,
  at?: { x: number; y: number },
  nth = 0,
): CanvasElement {
  const p = placeEntry(entry, page, at, nth);
  return entry.type === "sticker"
    ? { id: newId(), kind: "sticker", src: entry.src, alt: entry.alt, ...p }
    : { id: newId(), kind: "card", ...cardForEntry(entry), ...p };
}

interface Props {
  /** Page size in PDF points, so new elements get a sensible size. */
  page: { w: number; h: number };
  newId: () => ID;
  /** Called with a new element to add to the current page. */
  onPlace: (el: CanvasElement) => void;
  /** Called with image files pasted while the page is open. */
  onFiles?: (files: File[]) => void;
  /** Where the next clicked item lands, so new things don't stack exactly. Defaults to near the center. */
  nextSpot?: () => { x: number; y: number };
  /** Start collapsed, for example on small screens. */
  defaultOpen?: boolean;
}

export function ElementTray({ page, newId, onPlace, onFiles, nextSpot, defaultOpen = true }: Props) {
  const [open, setOpen] = useState(defaultOpen);
  const placed = useRef(0);

  // Preview images for cards are built once. They use the estimate so they don't depend on fonts loading.
  const previews = useMemo(() => {
    const map = new Map<string, string>();
    for (const section of TRAY) {
      for (const e of section.entries) {
        if (e.type === "card")
          map.set(e.id, svgDataUrl(cardSvg(cardForEntry(e), e.w, e.h, { measure: estimateMeasure })));
      }
    }
    return map;
  }, []);

  function place(entry: TrayEntry) {
    onPlace(elementForEntry(entry, page, newId, nextSpot?.(), placed.current++));
  }

  // Paste an image (for example one copied from Pinterest) straight onto the page.
  const filesRef = useRef(onFiles);
  useEffect(() => {
    filesRef.current = onFiles;
  }, [onFiles]);
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest("input, textarea, [contenteditable='true']")) return;
      const files = Array.from(e.clipboardData?.files ?? []).filter((f) => f.type.startsWith("image/"));
      if (!files.length || !filesRef.current) return;
      e.preventDefault();
      filesRef.current(files);
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, []);

  return (
    <section aria-labelledby="tray-title" className="card overflow-hidden">
      <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
        <h2 id="tray-title" className="text-sm font-medium">
          Stickers and stationery
        </h2>
        <button
          type="button"
          className="btn btn-sm"
          aria-expanded={open}
          aria-controls="element-tray-body"
          onClick={() => setOpen((o) => !o)}
        >
          {open ? "Hide" : "Show"}
        </button>
      </div>

      <div id="element-tray-body" hidden={!open} className="max-h-[70vh] overflow-y-auto">
        <p className="border-b border-line px-4 py-3 text-xs text-muted">
          Click one to add it to this page, or drag it to where you want it. Select it on the page to edit the words.
        </p>

        {TRAY.map((section) => (
          <details key={section.id} className="group border-b border-line" open={section.id === "notes"}>
            <summary className="cursor-pointer list-none px-4 py-3 text-sm font-medium marker:hidden">
              <span className="flex items-center justify-between">
                {section.title}
                <span aria-hidden="true" className="text-muted transition-transform group-open:rotate-90">
                  ›
                </span>
              </span>
            </summary>
            <ul className="grid grid-cols-3 gap-2 px-4 pb-4">
              {section.entries.map((entry) => {
                const label = entry.type === "card" ? entry.label : entry.alt;
                const src = entry.type === "card" ? previews.get(entry.id) : entry.src;
                return (
                  <li key={entry.id}>
                    <button
                      type="button"
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.setData(TRAY_DRAG, entry.id);
                        e.dataTransfer.effectAllowed = "copy";
                      }}
                      onClick={() => place(entry)}
                      title={label}
                      aria-label={`Add ${label.toLowerCase()} to the page`}
                      className="flex aspect-square w-full items-center justify-center rounded-md border border-line bg-paper p-1.5 hover:border-accent"
                    >
                      {/* Small bundled or generated SVGs. next/image adds nothing here. */}
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={src} alt="" className="max-h-full max-w-full object-contain" draggable={false} />
                    </button>
                  </li>
                );
              })}
            </ul>
          </details>
        ))}

        <section className="p-4">
          <h3 className="text-sm font-medium">Find more on Pinterest</h3>
          <p className="mt-1 text-xs text-muted">
            Opens Pinterest in a new tab. Save an image you like, then add it with Upload photos, or copy it and paste
            it here. Only use images you have the right to use, since most pins belong to their creators.
          </p>
          <ul className="mt-3 space-y-1.5">
            {PINTEREST_SEARCHES.map((s) => (
              <li key={s.query}>
                <a
                  href={pinterestUrl(s.query)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between rounded-md border border-line px-3 py-2 text-sm hover:border-accent"
                >
                  <span>Search Pinterest for {s.label.toLowerCase()}</span>
                  <span className="sr-only"> (opens in a new tab)</span>
                  <span aria-hidden="true" className="text-muted">
                    ↗
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </section>
  );
}
