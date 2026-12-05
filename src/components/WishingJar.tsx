"use client";
// First-upload animation: each photo becomes a folded wish that drops into a glass jar, then the lid goes on.
// Shown in place of the plain progress text, only for a project's first photo upload.
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { dropInterval, paperSpot } from "@/lib/jar";
import { playSound } from "@/lib/sound";

const FALL_MS = 900;
const SEAL_MS = 1600;
const CLOSE_MS = 400;

interface Props {
  /** Files in this batch. */
  total: number;
  /** Files processed so far. One paper drops per processed file. */
  done: number;
  /** True once every file is processed. The jar then seals and closes. */
  finished: boolean;
  onClosed: () => void;
}

// Outline of the jar: neck, shoulders, straight body, rounded base.
const JAR_PATH =
  "M66 46 L66 60 C66 74 28 74 28 100 L28 222 Q28 246 52 246 L148 246 Q172 246 172 222 L172 100 C172 74 134 74 134 60 L134 46";

function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function WishingJar({ total, done, finished, onClosed }: Props) {
  const [released, setReleased] = useState(0);
  const [phase, setPhase] = useState<"filling" | "sealed" | "closing">("filling");
  const dialogRef = useRef<HTMLDivElement>(null);
  const reduced = useRef(prefersReducedMotion());
  const target = Math.min(done, total);

  useEffect(() => {
    dialogRef.current?.focus();
  }, []);

  // Release papers one at a time so a fast batch still reads as papers dropping in.
  useEffect(() => {
    if (released >= target) return;
    const t = setTimeout(
      () => {
        setReleased((r) => r + 1);
        // The paper lands about 80% of the way through its fall.
        playSound("drop", reduced.current ? 0 : (FALL_MS * 0.8) / 1000);
      },
      reduced.current ? 0 : dropInterval(total),
    );
    return () => clearTimeout(t);
  }, [released, target, total]);

  // The lid lands 70% of the way through its 700 ms drop (see wish-seal in globals.css).
  useEffect(() => {
    if (phase === "sealed") playSound("pop", reduced.current ? 0 : 0.49);
  }, [phase]);

  // When the batch is done and the last paper has landed, put the lid on, then fade out.
  useEffect(() => {
    if (!finished || released < target) return;
    if (phase === "filling") {
      const t = setTimeout(() => setPhase("sealed"), reduced.current ? 0 : FALL_MS);
      return () => clearTimeout(t);
    }
    if (phase === "sealed") {
      const t = setTimeout(() => setPhase("closing"), reduced.current ? 900 : SEAL_MS);
      return () => clearTimeout(t);
    }
    const t = setTimeout(onClosed, reduced.current ? 0 : CLOSE_MS);
    return () => clearTimeout(t);
  }, [finished, released, target, phase, onClosed]);

  const papers = Array.from({ length: released }, (_, i) => paperSpot(i, total));
  const status =
    phase === "filling"
      ? `Folding wish ${Math.max(released, 1)} of ${total}`
      : `Sealed. ${total === 1 ? "Your wish is" : "Your wishes are"} in the jar.`;

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="jar-title"
      tabIndex={-1}
      className={`wish-overlay fixed inset-0 z-50 flex flex-col items-center justify-center bg-paper px-6 outline-none ${
        phase === "closing" ? "wish-overlay-closing" : ""
      }`}
    >
      <h2 id="jar-title" className="font-display text-2xl">
        Into the jar they go
      </h2>
      <p className="mt-1 text-sm text-muted">Each photo is folded into a wish and saved on this device.</p>

      <div className="wish-jar relative mt-8 aspect-[200/260] w-56 sm:w-64" aria-hidden="true">
        {/* Back of the glass */}
        <svg viewBox="0 0 200 260" className="absolute inset-0 h-full w-full">
          <path d={`${JAR_PATH} Z`} fill="#eef2ef" fillOpacity="0.55" />
          <ellipse cx="100" cy="246" rx="70" ry="5" fill="#1f2421" fillOpacity="0.05" />
        </svg>

        {papers.map((s, i) => (
          <span
            key={i}
            className="wish-paper absolute"
            style={
              {
                left: `${s.left}%`,
                top: `${s.top}%`,
                width: `${s.width}%`,
                height: `${s.height}%`,
                "--r": `${s.rotate}deg`,
                "--r0": `${s.startRotate}deg`,
                "--dx": `${s.dx}cqw`,
                "--fall": s.fall,
                animationDuration: `${FALL_MS}ms`,
              } as CSSProperties
            }
          >
            <svg viewBox="0 0 26 16" className="h-full w-full overflow-visible">
              <rect x="0.5" y="0.5" width="25" height="15" rx="1" fill={s.tint} stroke="#1f2421" strokeOpacity="0.22" />
              <path d="M17 0.5 L25.5 8" stroke="#1f2421" strokeOpacity="0.16" fill="none" />
              <path d="M3.5 6 H13 M3.5 9.5 H10" stroke="#1f2421" strokeOpacity="0.12" strokeLinecap="round" />
            </svg>
          </span>
        ))}

        {/* Front of the glass: outline, rim, highlights and a twine tie */}
        <svg viewBox="0 0 200 260" className="pointer-events-none absolute inset-0 h-full w-full">
          <path
            d={JAR_PATH}
            fill="none"
            stroke="#1f2421"
            strokeOpacity="0.5"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <rect
            x="62"
            y="40"
            width="76"
            height="9"
            rx="3"
            fill="#ffffff"
            fillOpacity="0.6"
            stroke="#1f2421"
            strokeOpacity="0.5"
            strokeWidth="1.5"
          />
          <path d="M42 112 L42 210" stroke="#ffffff" strokeWidth="5" strokeLinecap="round" strokeOpacity="0.9" />
          <path d="M52 104 L52 128" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" strokeOpacity="0.8" />
          <path d="M156 150 L156 220" stroke="#1f2421" strokeOpacity="0.08" strokeWidth="2" strokeLinecap="round" />
          <path d="M66 56 Q100 60 134 56" stroke="#4a6656" strokeWidth="1.5" fill="none" />
          <path d="M66 59 Q100 63 134 59" stroke="#4a6656" strokeWidth="1.5" fill="none" />
          <path
            d="M120 60 q-6 12 -10 16 M122 60 q2 12 6 17"
            stroke="#4a6656"
            strokeWidth="1.2"
            fill="none"
            strokeLinecap="round"
          />
        </svg>

        {phase !== "filling" && (
          <svg viewBox="0 0 200 260" className="wish-lid pointer-events-none absolute inset-0 h-full w-full">
            <rect
              x="58"
              y="22"
              width="84"
              height="22"
              rx="5"
              fill="#d9ccb6"
              stroke="#1f2421"
              strokeOpacity="0.4"
              strokeWidth="1.5"
            />
            <path d="M58 30 H142" stroke="#1f2421" strokeOpacity="0.12" />
            <circle cx="78" cy="36" r="1" fill="#1f2421" fillOpacity="0.15" />
            <circle cx="104" cy="27" r="1" fill="#1f2421" fillOpacity="0.15" />
            <circle cx="126" cy="37" r="1" fill="#1f2421" fillOpacity="0.15" />
          </svg>
        )}
      </div>

      <p className="mt-6 font-display text-lg" role="status" aria-live="polite">
        {status}
      </p>
      <div className="mt-3 h-1 w-56 overflow-hidden rounded-full bg-line sm:w-64">
        <div
          className="h-full bg-accent transition-[width] duration-300"
          style={{ width: `${(released / total) * 100}%` }}
        />
      </div>
    </div>
  );
}
