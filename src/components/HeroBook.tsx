"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { FlipBook, type FlipBookHandle } from "@/components/FlipBook";
import { JournalBackCover, JournalCover } from "@/components/JournalCover";
import { JournalPageView } from "@/components/JournalPageView";
import { DEMO_ITEMS, DEMO_PAGES, DEMO_THUMBS } from "@/lib/demoJournal";
import { pageDims } from "@/lib/layout";

const BOARD = { pageSize: "letter", orientation: "portrait" } as const;
const dims = pageDims(BOARD.pageSize, BOARD.orientation);

/** A sample journal on the home page that visitors can flip through, the same way their own will. */
export function HeroBook() {
  const ref = useRef<FlipBookHandle>(null);
  const touched = useRef(false);
  const [label, setLabel] = useState("Cover");
  const onPosition = useCallback((p: { label: string }) => setLabel(p.label), []);

  // Open the cover once, gently, so it's clear this is a book. Skipped with reduced motion or after a tap.
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setTimeout(() => {
      if (!touched.current) ref.current?.next();
    }, 1400);
    return () => window.clearTimeout(id);
  }, []);

  const renderPage = useCallback(
    (i: number) => <JournalPageView board={BOARD} page={DEMO_PAGES[i]!} byId={DEMO_ITEMS} thumbs={DEMO_THUMBS} />,
    [],
  );

  return (
    // Any press on the book counts as the visitor taking over, so the automatic opening is skipped.
    <figure onPointerDown={() => (touched.current = true)}>
      <FlipBook
        ref={ref}
        pageCount={DEMO_PAGES.length}
        aspect={dims.w / dims.h}
        renderPage={renderPage}
        cover={<JournalCover title="My year, gently" period="2027" />}
        backCover={<JournalBackCover />}
        label="Sample journal"
        onPositionChange={onPosition}
        heightRatio={0.6}
        maxHeight={620}
        className="py-4"
      />
      <figcaption className="text-center text-sm text-muted">
        A sample journal. Tap a page to turn it. <span className="sr-only">{label}</span>
      </figcaption>
    </figure>
  );
}
