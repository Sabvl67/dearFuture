"use client";
import type { CSSProperties, HTMLAttributes, ReactNode } from "react";
import {
  PAGE_COLOR,
  PAPER_COLORS,
  photoBox,
  RULE_COLOR,
  RULE_PT,
  TAPE_COLOR,
  TAPE_OPACITY,
  tapeBox,
  textPadding,
  todoLines,
  type Box,
} from "@/lib/journal";
import { MESH_RULE_COLOR, meshCss } from "@/lib/backgrounds";
import { pageDims } from "@/lib/layout";
import { CardVisual } from "@/components/CardVisual";
import type { BasketItem, Board, CanvasElement, ID, JournalPage, Paper } from "@/lib/types";

export interface PageViewProps {
  board: Pick<Board, "pageSize" | "orientation">;
  page: JournalPage;
  byId: Map<ID, BasketItem>;
  thumbs: Record<ID, string>;
  className?: string;
  style?: CSSProperties;
  /** Small previews load images lazily. */
  lazy?: boolean;
  /** Extra props per element, used by the editor for pointer and keyboard handling. */
  elementProps?: (el: CanvasElement, index: number) => HTMLAttributes<HTMLDivElement> & Record<string, unknown>;
  /** Drawn above the elements in page coordinates, such as selection handles. */
  overlay?: ReactNode;
  pageProps?: HTMLAttributes<HTMLDivElement>;
}

const pct = (v: number) => `${v * 100}%`;

/** Faint paper grain. A tiny inline SVG, so there is no extra request and nothing to license. */
// Base64, not URL-encoded: image export tools decode URL-encoded data and break the url(#n) filter reference.
const GRAIN =
  "url(data:image/svg+xml;base64,PHN2ZyB4bWxucz0naHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmcnIHdpZHRoPScxNjAnIGhlaWdodD0nMTYwJz48ZmlsdGVyIGlkPSduJz48ZmVUdXJidWxlbmNlIHR5cGU9J2ZyYWN0YWxOb2lzZScgYmFzZUZyZXF1ZW5jeT0nLjknIG51bU9jdGF2ZXM9JzInIHN0aXRjaFRpbGVzPSdzdGl0Y2gnLz48ZmVDb2xvck1hdHJpeCB2YWx1ZXM9JzAgMCAwIDAgMC40NSAwIDAgMCAwIDAuNCAwIDAgMCAwIDAuMyAwIDAgMCAuMDYgMCcvPjwvZmlsdGVyPjxyZWN0IHdpZHRoPScxMDAlJyBoZWlnaHQ9JzEwMCUnIGZpbHRlcj0ndXJsKCNuKScvPjwvc3ZnPg==)";

function rulingStyle(paper: Paper, pageW: number, color = RULE_COLOR): CSSProperties | null {
  if (paper === "plain") return null;
  const step = `${(RULE_PT / pageW) * 100}cqw`;
  const line = `${(0.5 / pageW) * 100}cqw`;
  if (paper === "dots") {
    return {
      backgroundImage: `radial-gradient(circle, ${color} ${(0.8 / pageW) * 100}cqw, transparent ${(1 / pageW) * 100}cqw)`,
      backgroundSize: `${step} ${step}`,
      backgroundPosition: `calc(${step} / -2) calc(${step} / -2)`,
    };
  }
  const horizontal = `linear-gradient(to bottom, ${color} ${line}, transparent ${line})`;
  const vertical = `linear-gradient(to right, ${color} ${line}, transparent ${line})`;
  return {
    backgroundImage: paper === "grid" ? `${horizontal}, ${vertical}` : horizontal,
    backgroundSize: `${step} ${step}`,
  };
}

/**
 * One journal page as it will print. Positions are page fractions and sizes use container query units,
 * so text and frames scale with the preview. Shared by the editor, page thumbnails and the flip-through view.
 */
export function JournalPageView({
  board,
  page,
  byId,
  thumbs,
  className = "",
  style,
  lazy,
  elementProps,
  overlay,
  pageProps,
}: PageViewProps) {
  const dims = pageDims(board.pageSize, board.orientation);
  const margin = ((RULE_PT * 1.5) / dims.w) * 100;
  const marginY = ((RULE_PT * 1.5) / dims.h) * 100;
  const mesh = page.background;
  const ruling = rulingStyle(page.paper, dims.w, mesh ? MESH_RULE_COLOR : RULE_COLOR);

  return (
    <div
      {...pageProps}
      className={`@container relative w-full overflow-hidden ${className}`}
      style={{
        aspectRatio: `${dims.w} / ${dims.h}`,
        background: mesh ? meshCss(mesh, dims.w / dims.h) : PAGE_COLOR,
        ...style,
      }}
    >
      {ruling && (
        <div
          aria-hidden
          className="pointer-events-none absolute"
          style={{ left: `${margin}%`, right: `${margin}%`, top: `${marginY}%`, bottom: `${marginY}%`, ...ruling }}
        />
      )}
      <div aria-hidden className="pointer-events-none absolute inset-0" style={{ backgroundImage: GRAIN }} />
      {page.elements.map((el, i) => (
        <div
          key={el.id}
          className="absolute"
          style={{
            left: pct(el.x),
            top: pct(el.y),
            width: pct(el.w),
            height: pct(el.h),
            transform: el.rotation ? `rotate(${el.rotation}deg)` : undefined,
          }}
          {...elementProps?.(el, i)}
        >
          <ElementVisual el={el} byId={byId} thumbs={thumbs} pageW={dims.w} pageH={dims.h} lazy={lazy} />
        </div>
      ))}
      {overlay}
    </div>
  );
}

/** Convert a box in points (inside an element) to percentages of the element. */
function boxStyle(b: Box, wPt: number, hPt: number): CSSProperties {
  return { left: pct(b.x / wPt), top: pct(b.y / hPt), width: pct(b.w / wPt), height: pct(b.h / hPt) };
}

const SOFT_SHADOW = "0 1px 2px rgba(31,36,33,.12), 0 4px 12px rgba(31,36,33,.06)";
/** Ragged ends, like torn washi tape. */
const TAPE_CLIP =
  "polygon(0 8%, 3% 0, 6% 10%, 9% 0, 91% 0, 94% 12%, 97% 0, 100% 10%, 100% 90%, 97% 100%, 94% 88%, 91% 100%, 9% 100%, 6% 90%, 3% 100%, 0 92%)";

function ElementVisual({
  el,
  byId,
  thumbs,
  pageW,
  pageH,
  lazy,
}: {
  el: CanvasElement;
  byId: Map<ID, BasketItem>;
  thumbs: Record<ID, string>;
  pageW: number;
  pageH: number;
  lazy?: boolean;
}) {
  const wPt = el.w * pageW;
  const hPt = el.h * pageH;
  const pt = (v: number) => `${(v / pageW) * 100}cqw`;

  switch (el.kind) {
    case "item": {
      const item = byId.get(el.itemId);
      if (!item) return <div className="h-full w-full border border-dashed border-line" />;
      if (item.kind === "note") {
        return (
          <div
            className="flex h-full w-full items-center justify-center overflow-hidden text-center"
            style={{ background: PAPER_COLORS.cream.hex, padding: pt(10), fontSize: pt(14), boxShadow: SOFT_SHADOW }}
          >
            <p className="break-words whitespace-pre-line" style={{ lineHeight: 1.35 }}>
              {item.text}
            </p>
          </div>
        );
      }
      const box = photoBox(el.frame, wPt, hPt);
      const thumb = thumbs[item.id];
      const label = item.caption || item.fileName;
      return (
        <div
          className="relative h-full w-full"
          style={{ background: el.frame === "polaroid" ? "#ffffff" : undefined, boxShadow: SOFT_SHADOW }}
        >
          {thumb ? (
            // Thumbnails are local object URLs, so next/image has nothing to optimize here.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={thumb}
              alt={label}
              draggable={false}
              loading={lazy ? "lazy" : undefined}
              decoding="async"
              className="absolute object-cover select-none"
              style={boxStyle(box, wPt, hPt)}
            />
          ) : (
            <div className="absolute bg-note" role="img" aria-label={label} style={boxStyle(box, wPt, hPt)} />
          )}
          {el.frame === "tape" && <Tape wPt={wPt} hPt={hPt} />}
        </div>
      );
    }
    case "text": {
      const heading = el.style === "heading";
      const todo = el.style === "todo";
      return (
        <div
          className={`flex h-full w-full flex-col justify-center overflow-hidden ${heading ? "font-serif" : ""} ${
            el.style === "label" ? "font-semibold" : ""
          }`}
          style={{
            background: heading ? undefined : PAPER_COLORS[el.color].hex,
            padding: pt(textPadding(el.style)),
            fontSize: pt(el.sizePt),
            lineHeight: 1.35,
            boxShadow: heading ? undefined : SOFT_SHADOW,
            textAlign: todo ? "left" : "center",
          }}
        >
          {todo ? (
            <ul>
              {todoLines(el.text).map((line, i) => (
                <li key={i} className="flex items-start" style={{ gap: pt(el.sizePt * 0.5) }}>
                  <span
                    aria-hidden
                    className="mt-[0.25em] inline-flex shrink-0 items-center justify-center border border-ink"
                    style={{ width: "0.8em", height: "0.8em", fontSize: "1em", lineHeight: 1 }}
                  >
                    {line.done ? <span style={{ fontSize: "0.7em" }}>✓</span> : null}
                  </span>
                  <span className="break-words">{line.text}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="break-words whitespace-pre-line">{el.text}</p>
          )}
        </div>
      );
    }
    case "sticker":
      // Bundled same-origin artwork. Decorative stickers carry an empty alt.
      // eslint-disable-next-line @next/next/no-img-element
      return <img src={el.src} alt={el.alt} draggable={false} className="h-full w-full select-none" />;
    case "card":
      return <CardVisual el={el} wPt={wPt} hPt={hPt} />;
    default:
      return null;
  }
}

function Tape({ wPt, hPt }: { wPt: number; hPt: number }) {
  const t = tapeBox(wPt, hPt);
  return (
    <div
      aria-hidden
      className="absolute"
      style={{
        ...boxStyle(t, wPt, hPt),
        background: TAPE_COLOR,
        opacity: TAPE_OPACITY,
        transform: `rotate(${t.rotation}deg)`,
        clipPath: TAPE_CLIP,
      }}
    />
  );
}
