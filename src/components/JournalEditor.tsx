"use client";
import { useRef, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import { JournalPageView } from "@/components/JournalPageView";
import { newId } from "@/lib/ids";
import {
  duplicateElement,
  MIN_SIZE,
  normalizeAngle,
  removeElement,
  snap,
  SNAP_STEP,
  updateElement,
} from "@/lib/journal";
import { cardAlt } from "@/lib/stationery";
import { playSound } from "@/lib/sound";
import { useStore } from "@/lib/store";
import type { BasketItem, Board, CanvasElement, ID, JournalPage } from "@/lib/types";

interface Props {
  board: Board;
  page: JournalPage;
  byId: Map<ID, BasketItem>;
  thumbs: Record<ID, string>;
  selectedId: ID | null;
  onSelect: (id: ID | null) => void;
  snapOn: boolean;
  /** Called on double-click, so the page can focus the text box for that element. */
  onEditText?: (id: ID) => void;
}

type Gesture =
  | { type: "move"; id: ID; startX: number; startY: number; el: CanvasElement; before: Board; moved: boolean }
  | { type: "resize"; id: ID; sx: -1 | 0 | 1; sy: -1 | 0 | 1; el: CanvasElement; before: Board; rect: DOMRect }
  | { type: "rotate"; id: ID; el: CanvasElement; before: Board; rect: DOMRect };

const HANDLES: { sx: -1 | 0 | 1; sy: -1 | 0 | 1; label: string }[] = [
  { sx: -1, sy: -1, label: "top left" },
  { sx: 1, sy: -1, label: "top right" },
  { sx: 1, sy: 1, label: "bottom right" },
  { sx: -1, sy: 1, label: "bottom left" },
  { sx: 1, sy: 0, label: "right edge" },
  { sx: 0, sy: 1, label: "bottom edge" },
];

export function describeElement(el: CanvasElement, byId: Map<ID, BasketItem>): string {
  switch (el.kind) {
    case "item": {
      const item = byId.get(el.itemId);
      if (!item) return "Missing item";
      return item.kind === "note" ? `Note: ${item.text.slice(0, 40)}` : `Photo: ${item.caption || item.fileName}`;
    }
    case "text":
      return `${el.style === "todo" ? "To-do list" : el.style[0]!.toUpperCase() + el.style.slice(1)}: ${el.text.slice(0, 40)}`;
    case "sticker":
      return `Sticker${el.alt ? `: ${el.alt}` : ""}`;
    case "card":
      return cardAlt(el).slice(0, 60);
    default:
      return "Element";
  }
}

/**
 * The editable page. Elements move with pointer events (mouse, pen and touch alike), and every gesture
 * previews live and saves once on release, so one drag is one undo step.
 */
export function JournalEditor({ board, page, byId, thumbs, selectedId, onSelect, snapOn, onEditText }: Props) {
  const previewBoard = useStore((s) => s.previewBoard);
  const saveBoard = useStore((s) => s.saveBoard);
  const gesture = useRef<Gesture | null>(null);
  const selected = page.elements.find((e) => e.id === selectedId) ?? null;

  const current = () => useStore.getState().board ?? board;
  const pageRect = (target: Element) =>
    (target.closest("[data-journal-page]") as HTMLElement | null)?.getBoundingClientRect() ?? null;

  function begin(e: ReactPointerEvent, g: Gesture) {
    e.stopPropagation();
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    gesture.current = g;
  }

  function onElementPointerDown(e: ReactPointerEvent<HTMLDivElement>, el: CanvasElement) {
    if (e.button !== 0) return;
    onSelect(el.id);
    begin(e, { type: "move", id: el.id, startX: e.clientX, startY: e.clientY, el, before: current(), moved: false });
  }

  function onPointerMove(e: ReactPointerEvent) {
    const g = gesture.current;
    if (!g) return;
    const rect = g.type === "move" ? pageRect(e.currentTarget) : g.rect;
    if (!rect) return;
    const { el } = g;
    let patch: Partial<CanvasElement>;
    if (g.type === "move") {
      const dx = (e.clientX - g.startX) / rect.width;
      const dy = (e.clientY - g.startY) / rect.height;
      // Ignore tiny jitters so a tap selects without nudging.
      if (!g.moved && Math.hypot(e.clientX - g.startX, e.clientY - g.startY) < 3) return;
      g.moved = true;
      playSound("rustle");
      let x = el.x + dx;
      let y = el.y + dy;
      if (snapOn) {
        x = snap(x);
        y = snap(y, (SNAP_STEP * rect.width) / rect.height);
      }
      patch = { x, y };
    } else if (g.type === "rotate") {
      const cx = rect.left + (el.x + el.w / 2) * rect.width;
      const cy = rect.top + (el.y + el.h / 2) * rect.height;
      let deg = (Math.atan2(e.clientY - cy, e.clientX - cx) * 180) / Math.PI + 90;
      if (snapOn || e.shiftKey) deg = Math.round(deg / 15) * 15;
      else if (Math.abs(normalizeAngle(deg)) < 3) deg = 0; // a light pull toward straight
      patch = { rotation: normalizeAngle(deg) };
    } else {
      patch = resizePatch(g, e.clientX, e.clientY, rect, e.shiftKey);
    }
    previewBoard(updateElement(current(), page.id, g.id, patch));
  }

  function onPointerUp() {
    const g = gesture.current;
    gesture.current = null;
    if (!g || (g.type === "move" && !g.moved)) return;
    void saveBoard(current(), g.before);
  }

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>, el: CanvasElement) {
    const b = current();
    const big = e.shiftKey;
    const step = snapOn ? SNAP_STEP : big ? 0.05 : 0.005;
    let next: Board | null = null;
    const move = (dx: number, dy: number) => updateElement(b, page.id, el.id, { x: el.x + dx, y: el.y + dy });
    const scale = (k: number) => {
      const w = el.w * k;
      const h = el.h * k;
      return updateElement(b, page.id, el.id, { w, h, x: el.x - (w - el.w) / 2, y: el.y - (h - el.h) / 2 });
    };
    switch (e.key) {
      case "ArrowLeft":
        next = move(-step, 0);
        break;
      case "ArrowRight":
        next = move(step, 0);
        break;
      case "ArrowUp":
        next = move(0, -step);
        break;
      case "ArrowDown":
        next = move(0, step);
        break;
      case "[":
        next = updateElement(b, page.id, el.id, { rotation: el.rotation - (big ? 15 : 2) });
        break;
      case "]":
        next = updateElement(b, page.id, el.id, { rotation: el.rotation + (big ? 15 : 2) });
        break;
      case "+":
      case "=":
        next = scale(1.05);
        break;
      case "-":
      case "_":
        next = scale(1 / 1.05);
        break;
      case "Delete":
      case "Backspace":
        next = removeElement(b, page.id, el.id);
        onSelect(null);
        break;
      case "Enter":
        if (el.kind === "text") onEditText?.(el.id);
        break;
      case "Escape":
        onSelect(null);
        (e.currentTarget as HTMLElement).blur();
        break;
      case "d":
        if (e.metaKey || e.ctrlKey) next = duplicateElement(b, page.id, el.id, newId);
        break;
      default:
        return;
    }
    e.preventDefault();
    if (next) void saveBoard(next, b);
  }

  const overlay = selected ? (
    <SelectionFrame
      el={selected}
      onRotateStart={(e) => {
        const rect = pageRect(e.currentTarget);
        if (rect) begin(e, { type: "rotate", id: selected.id, el: selected, before: current(), rect });
      }}
      onResizeStart={(e, sx, sy) => {
        const rect = pageRect(e.currentTarget);
        if (rect) begin(e, { type: "resize", id: selected.id, sx, sy, el: selected, before: current(), rect });
      }}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
    />
  ) : null;

  return (
    <JournalPageView
      board={board}
      page={page}
      byId={byId}
      thumbs={thumbs}
      className="touch-pan-y"
      pageProps={
        {
          "data-journal-page": "",
          onPointerDown: (e) => {
            if (e.target === e.currentTarget) onSelect(null);
          },
          role: "group",
          "aria-label": "Journal page. Select an item, then drag it, or use the arrow keys to move it.",
        } as React.HTMLAttributes<HTMLDivElement>
      }
      overlay={overlay}
      elementProps={(el) => ({
        tabIndex: 0,
        role: "button",
        "aria-label": describeElement(el, byId),
        "aria-pressed": el.id === selectedId,
        "data-testid": "journal-element",
        className: "absolute cursor-grab touch-none outline-none active:cursor-grabbing",
        onPointerDown: (e: ReactPointerEvent<HTMLDivElement>) => onElementPointerDown(e, el),
        onPointerMove,
        onPointerUp,
        onPointerCancel: onPointerUp,
        onFocus: () => onSelect(el.id),
        onKeyDown: (e: KeyboardEvent<HTMLDivElement>) => onKeyDown(e, el),
        onDoubleClick: () => el.kind === "text" && onEditText?.(el.id),
      })}
    />
  );
}

/**
 * Resize from a handle, keeping the opposite corner or edge fixed even when the element is rotated.
 * Corners keep the shape (hold Shift to stretch freely); edge handles stretch one side.
 */
function resizePatch(
  g: Extract<Gesture, { type: "resize" }>,
  px: number,
  py: number,
  rect: DOMRect,
  free: boolean,
): Partial<CanvasElement> {
  const { el, sx, sy } = g;
  const w = el.w * rect.width;
  const h = el.h * rect.height;
  const t = (el.rotation * Math.PI) / 180;
  const cos = Math.cos(t);
  const sin = Math.sin(t);
  const c = { x: rect.left + (el.x + el.w / 2) * rect.width, y: rect.top + (el.y + el.h / 2) * rect.height };
  // Anchor: the point opposite the handle, in screen space.
  const ax = (-sx * w) / 2;
  const ay = (-sy * h) / 2;
  const anchor = { x: c.x + ax * cos - ay * sin, y: c.y + ax * sin + ay * cos };
  // Pointer relative to the anchor, in the element's own (unrotated) axes.
  const dx = px - anchor.x;
  const dy = py - anchor.y;
  const lx = dx * cos + dy * sin;
  const ly = -dx * sin + dy * cos;
  const minW = MIN_SIZE * rect.width;
  const minH = MIN_SIZE * rect.height;
  let nw = w;
  let nh = h;
  if (sx && sy && !free) {
    const k = Math.max((sx * lx * w + sy * ly * h) / (w * w + h * h), Math.max(minW / w, minH / h));
    nw = w * k;
    nh = h * k;
  } else {
    if (sx) nw = Math.max(minW, sx * lx);
    if (sy) nh = Math.max(minH, sy * ly);
  }
  // New center: half the new size away from the anchor, along the handle's direction.
  const ox = sx ? (sx * nw) / 2 : 0;
  const oy = sy ? (sy * nh) / 2 : 0;
  const nc = { x: anchor.x + ox * cos - oy * sin, y: anchor.y + ox * sin + oy * cos };
  return {
    w: nw / rect.width,
    h: nh / rect.height,
    x: (nc.x - rect.left - nw / 2) / rect.width,
    y: (nc.y - rect.top - nh / 2) / rect.height,
  };
}

function SelectionFrame({
  el,
  onRotateStart,
  onResizeStart,
  onPointerMove,
  onPointerUp,
}: {
  el: CanvasElement;
  onRotateStart: (e: ReactPointerEvent<HTMLDivElement>) => void;
  onResizeStart: (e: ReactPointerEvent<HTMLDivElement>, sx: -1 | 0 | 1, sy: -1 | 0 | 1) => void;
  onPointerMove: (e: ReactPointerEvent) => void;
  onPointerUp: () => void;
}) {
  // Near the top of the page the rotate handle would be cut off, so it moves below.
  const rotateBelow = el.y < 0.08;
  const pct = (v: number) => `${v * 100}%`;
  return (
    <div
      className="pointer-events-none absolute z-[2]"
      style={{
        left: pct(el.x),
        top: pct(el.y),
        width: pct(el.w),
        height: pct(el.h),
        transform: el.rotation ? `rotate(${el.rotation}deg)` : undefined,
      }}
    >
      <div className="absolute inset-0 outline-2 outline-offset-2 outline-accent" />
      <div
        className="absolute left-1/2 w-px bg-accent"
        style={rotateBelow ? { top: "100%", height: 18 } : { bottom: "100%", height: 18 }}
      />
      <div
        role="presentation"
        title="Drag to rotate"
        className="pointer-events-auto absolute left-1/2 flex h-7 w-7 -translate-x-1/2 cursor-grab touch-none items-center justify-center"
        style={rotateBelow ? { top: "calc(100% + 14px)" } : { bottom: "calc(100% + 14px)" }}
        onPointerDown={onRotateStart}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <span className="block h-3.5 w-3.5 rounded-full border-2 border-accent bg-surface" />
      </div>
      {HANDLES.map((hd) => (
        <div
          key={hd.label}
          role="presentation"
          title={`Drag to resize from the ${hd.label}`}
          className="pointer-events-auto absolute flex h-6 w-6 touch-none items-center justify-center"
          style={{
            left: `calc(${hd.sx === -1 ? "0%" : hd.sx === 1 ? "100%" : "50%"} - 12px)`,
            top: `calc(${hd.sy === -1 ? "0%" : hd.sy === 1 ? "100%" : "50%"} - 12px)`,
            cursor: handleCursor(hd.sx, hd.sy, el.rotation),
          }}
          onPointerDown={(e) => onResizeStart(e, hd.sx, hd.sy)}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        >
          <span className="block h-2.5 w-2.5 border border-accent bg-surface" />
        </div>
      ))}
    </div>
  );
}

function handleCursor(sx: number, sy: number, rotation: number) {
  const angle = ((((Math.atan2(sy, sx) * 180) / Math.PI + rotation) % 180) + 180) % 180;
  const cursors = ["ew-resize", "nwse-resize", "ns-resize", "nesw-resize"];
  return cursors[Math.round(angle / 45) % 4];
}
