"use client";
import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type Ref,
} from "react";
import {
  bookShift,
  bookSize,
  buildLeaves,
  easeInOut,
  easeOut,
  maxTurned,
  positionLabel,
  visibleFaces,
  type BookMode,
  type Face,
} from "@/lib/flipbook";

export interface FlipBookHandle {
  next: () => void;
  prev: () => void;
}

interface FlipBookProps {
  pageCount: number;
  /** Page width / height. */
  aspect: number;
  /** Draws content page `index`. Only pages near the open spread are drawn. */
  renderPage: (index: number) => ReactNode;
  cover: ReactNode;
  backCover: ReactNode;
  label: string;
  onPositionChange?: (state: { label: string; canPrev: boolean; canNext: boolean }) => void;
  /** Called as a page starts to turn, e.g. to play a sound. */
  onTurn?: (dir: Dir) => void;
  /** Tallest the book may be, as a share of the window height. */
  heightRatio?: number;
  /** Tallest the book may be, in CSS px. */
  maxHeight?: number;
  className?: string;
  ref?: Ref<FlipBookHandle>;
}

type Dir = "next" | "prev";
interface Motion {
  leaf: number;
  dir: Dir;
  progress: number;
}

const FLIP_MS = 750;
const SPREAD_MIN_WIDTH = 720;

export function FlipBook({
  pageCount,
  aspect,
  renderPage,
  cover,
  backCover,
  label,
  onPositionChange,
  onTurn,
  heightRatio = 0.66,
  maxHeight = 960,
  className = "py-6",
  ref,
}: FlipBookProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const bookRef = useRef<HTMLDivElement>(null);
  const leafRefs = useRef<(HTMLDivElement | null)[]>([]);
  const [avail, setAvail] = useState<{ w: number; h: number } | null>(null);
  const [turnedRaw, setTurned] = useState(0);
  const [active, setActive] = useState<number | null>(null);
  const motion = useRef<Motion | null>(null);
  const raf = useRef(0);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const measure = () => setAvail({ w: el.clientWidth, h: Math.min(window.innerHeight * heightRatio, maxHeight) });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    window.addEventListener("resize", measure);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [heightRatio, maxHeight]);

  const mode: BookMode = avail && avail.w >= SPREAD_MIN_WIDTH ? "spread" : "single";
  const leaves = useMemo(() => buildLeaves(pageCount, mode), [pageCount, mode]);
  const limit = maxTurned(leaves, mode);
  // Keep the position valid when the mode or page count changes.
  const turned = Math.min(turnedRaw, limit);
  const size = avail ? bookSize(mode === "spread" ? avail.w * 0.94 : avail.w * 0.9, avail.h, aspect, mode) : null;

  const posLabel = positionLabel(leaves, turned, pageCount);
  useEffect(() => {
    onPositionChange?.({ label: posLabel, canPrev: turned > 0, canNext: turned < limit });
  }, [onPositionChange, posLabel, turned, limit]);

  const leafAngle = (progress: number, dir: Dir) => (dir === "next" ? -180 * progress : -180 * (1 - progress));

  const paint = useCallback(
    (m: Motion) => {
      const el = leafRefs.current[m.leaf];
      if (!el || !size) return;
      const angle = leafAngle(m.progress, m.dir);
      el.style.transform = `perspective(${size.leafW * 4}px) rotateY(${angle}deg)`;
      const lift = Math.sin((Math.abs(angle) * Math.PI) / 180);
      el.style.setProperty("--lift", lift.toFixed(3));
      const t = m.dir === "next" ? turned + m.progress : turned - m.progress;
      if (bookRef.current)
        bookRef.current.style.transform = `translateX(${bookShift(t, leaves.length, mode) * size.leafW}px)`;
    },
    [size, turned, leaves.length, mode],
  );

  const finish = useCallback(
    (m: Motion, to: 0 | 1, ms: number, ease: (t: number) => number) => {
      cancelAnimationFrame(raf.current);
      const from = m.progress;
      const start = performance.now();
      const step = (now: number) => {
        const k = ms <= 0 ? 1 : Math.min(1, (now - start) / ms);
        m.progress = from + (to - from) * ease(k);
        paint(m);
        if (k < 1) {
          raf.current = requestAnimationFrame(step);
          return;
        }
        motion.current = null;
        if (to === 1) setTurned((t) => Math.min(t, limit) + (m.dir === "next" ? 1 : -1));
        setActive(null);
      };
      raf.current = requestAnimationFrame(step);
    },
    [paint, limit],
  );

  const begin = useCallback(
    (dir: Dir): Motion | null => {
      if (motion.current) return null;
      const leaf = dir === "next" ? turned : turned - 1;
      if (leaf < 0 || (dir === "next" && turned >= limit)) return null;
      const m = { leaf, dir, progress: 0 };
      motion.current = m;
      setActive(leaf);
      onTurn?.(dir);
      return m;
    },
    [turned, limit, onTurn],
  );

  const flip = useCallback(
    (dir: Dir) => {
      const m = begin(dir);
      if (!m) return;
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      finish(m, 1, reduce ? 0 : FLIP_MS, easeInOut);
    },
    [begin, finish],
  );

  useImperativeHandle(ref, () => ({ next: () => flip("next"), prev: () => flip("prev") }), [flip]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName))) return;
      if (e.key === "ArrowRight") flip("next");
      else if (e.key === "ArrowLeft") flip("prev");
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [flip]);

  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  /**
   * Which way a tap turns. A closed book always opens or closes. When open, a tap on the right page goes
   * forward and on the left page goes back. On a phone (one page) only the left edge goes back.
   */
  function tapDirection(x: number, box: DOMRect): Dir {
    if (turned <= 0) return "next";
    if (turned >= limit) return "prev";
    if (mode === "spread") return x >= box.left + box.width / 2 ? "next" : "prev";
    return x < box.left + box.width * 0.3 ? "prev" : "next";
  }

  // Drag or swipe to turn, or tap a page.
  const gesture = useRef<{ x: number; t: number; id: number; m: Motion | null } | null>(null);

  function onPointerDown(e: React.PointerEvent) {
    if (motion.current || e.button !== 0) return;
    gesture.current = { x: e.clientX, t: performance.now(), id: e.pointerId, m: null };
  }

  function onPointerMove(e: React.PointerEvent) {
    const g = gesture.current;
    if (!g || g.id !== e.pointerId || !size) return;
    const dx = e.clientX - g.x;
    if (!g.m) {
      if (Math.abs(dx) < 8) return;
      g.m = begin(dx < 0 ? "next" : "prev");
      if (!g.m) {
        gesture.current = null;
        return;
      }
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    }
    const travel = size.leafW * (mode === "spread" ? 1.6 : 1);
    g.m.progress = Math.max(0, Math.min(1, (g.m.dir === "next" ? -dx : dx) / travel));
    paint(g.m);
  }

  function onPointerUp(e: React.PointerEvent) {
    const g = gesture.current;
    gesture.current = null;
    if (!g || g.id !== e.pointerId) return;
    if (!g.m) {
      if (e.type !== "pointerup") return;
      flip(tapDirection(e.clientX, e.currentTarget.getBoundingClientRect()));
      return;
    }
    const dx = e.clientX - g.x;
    const speed = Math.abs(dx) / Math.max(1, performance.now() - g.t); // px per ms
    const done = e.type === "pointerup" && (g.m.progress > 0.35 || speed > 0.5);
    const left = done ? 1 - g.m.progress : g.m.progress;
    finish(g.m, done ? 1 : 0, Math.max(120, FLIP_MS * 0.7 * left), easeOut);
  }

  const [leftFace, rightFace] = visibleFaces(leaves, turned);
  const faceContent = (face: Face, leafIndex: number): ReactNode => {
    // Draw only pages near the open spread, so long journals stay light.
    const near = Math.abs(leafIndex - turned) <= 2;
    switch (face.kind) {
      case "cover":
        return cover;
      case "back-cover":
        return backCover;
      case "page":
        return near ? renderPage(face.page!) : null;
      default:
        return null;
    }
  };

  return (
    <div ref={wrapRef} className={`w-full overflow-hidden ${className}`}>
      {size && size.paperW > 0 ? (
        <div
          role="region"
          aria-roledescription="book"
          aria-label={label}
          className="flip-book relative mx-auto cursor-pointer touch-pan-y select-none [&_img]:[-webkit-user-drag:none]"
          style={{ width: mode === "spread" ? size.leafW * 2 : size.leafW, height: size.leafH }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onDragStart={(e) => e.preventDefault()}
        >
          <p className="sr-only" aria-live="polite">
            {posLabel}
          </p>
          <div
            ref={bookRef}
            className="absolute inset-0"
            style={{ transform: `translateX(${bookShift(turned, leaves.length, mode) * size.leafW}px)` }}
          >
            {mode === "single" && (
              // Spine of the cover, peeking out on the bound side
              <div
                className="journal-case absolute top-0 rounded-l-md"
                style={{ left: -size.margin, width: size.margin * 2, height: size.leafH }}
              />
            )}
            {leaves.map((leaf, i) => {
              const isTurned = i < turned;
              const z = i === active ? leaves.length * 3 : isTurned ? i + 1 : leaves.length * 2 - i;
              return (
                <div
                  key={`${mode}-${i}`}
                  ref={(el) => {
                    leafRefs.current[i] = el;
                  }}
                  className="absolute top-0"
                  style={{
                    left: mode === "spread" ? size.leafW : 0,
                    width: size.leafW,
                    height: size.leafH,
                    zIndex: z,
                    transformOrigin: "left center",
                    transformStyle: "preserve-3d",
                    transform: `perspective(${size.leafW * 4}px) rotateY(${isTurned ? -180 : 0}deg)`,
                    // Turned leaves in phone mode sit off to the left, out of sight.
                    visibility: mode === "single" && isTurned && i !== active ? "hidden" : undefined,
                  }}
                >
                  <FaceView face={leaf.front} side="front" size={size} hidden={leaf.front !== rightFace}>
                    {faceContent(leaf.front, i)}
                  </FaceView>
                  <FaceView face={leaf.back} side="back" size={size} hidden={leaf.back !== leftFace}>
                    {faceContent(leaf.back, i)}
                  </FaceView>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div style={{ height: 400 }} />
      )}
    </div>
  );
}

function FaceView({
  face,
  side,
  size,
  hidden,
  children,
}: {
  face: Face;
  side: "front" | "back";
  size: ReturnType<typeof bookSize>;
  hidden: boolean;
  children: ReactNode;
}) {
  const isCover = face.kind === "cover" || face.kind === "back-cover";
  const isCase = isCover || face.kind === "inside-cover";
  // The spine is on the left of a front face and on the right of a back face.
  const toSpine = side === "front" ? "to right" : "to left";
  return (
    <div
      aria-hidden={hidden || undefined}
      className="absolute inset-0"
      style={{
        backfaceVisibility: "hidden",
        WebkitBackfaceVisibility: "hidden",
        transform: side === "back" ? "rotateY(180deg)" : undefined,
      }}
    >
      {isCase ? (
        <div
          className={`journal-case absolute inset-0 overflow-hidden ${side === "front" ? "rounded-r-md" : "rounded-l-md"}`}
        >
          {isCover ? (
            <div className="[container-type:inline-size] absolute inset-0">{children}</div>
          ) : (
            // Endpaper glued inside the cover board
            <div
              className="journal-endpaper absolute"
              style={{
                top: size.margin,
                bottom: size.margin,
                [side === "front" ? "left" : "right"]: 0,
                width: size.paperW,
                backgroundImage: `linear-gradient(${toSpine}, rgb(0 0 0 / 0.10), rgb(0 0 0 / 0) 7%)`,
              }}
            />
          )}
        </div>
      ) : (
        <div
          className="[container-type:inline-size] absolute overflow-hidden bg-white"
          style={{
            top: size.margin,
            width: size.paperW,
            height: size.paperH,
            [side === "front" ? "left" : "right"]: 0,
            boxShadow: "0 1px 2px rgb(0 0 0 / 0.08)",
          }}
        >
          {children}
          <div
            className="pointer-events-none absolute inset-0"
            style={{ background: `linear-gradient(${toSpine}, rgb(0 0 0 / 0.10), rgb(0 0 0 / 0) 7%)` }}
          />
          {!hidden && (
            <div aria-hidden className={`page-curl ${side === "front" ? "page-curl-right" : "page-curl-left"}`} />
          )}
        </div>
      )}
      {/* Shade that deepens as the page lifts */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          opacity: "calc(var(--lift, 0) * 0.55)",
          background: `linear-gradient(${side === "front" ? "to left" : "to right"}, rgb(0 0 0 / 0.28), rgb(0 0 0 / 0) 70%)`,
        }}
      />
    </div>
  );
}
