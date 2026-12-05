"use client";
import { useState } from "react";
import { newId } from "@/lib/ids";
import {
  duplicateElement,
  FRAMES,
  moveElementToPage,
  PAPER_COLOR_IDS,
  PAPER_COLORS,
  removeElement,
  reorderElement,
  TEXT_PRESETS,
  TEXT_STYLES,
  updateElement,
  type LayerMove,
} from "@/lib/journal";
import { CardEditor } from "@/components/CardInspector";
import { useStore } from "@/lib/store";
import type { Board, CanvasElement, ID, TextStyle } from "@/lib/types";

interface Props {
  board: Board;
  pageId: ID;
  el: CanvasElement;
  title: string;
  onDone: () => void;
  /** Moving to another page follows the element there. */
  onMovedToPage: (pageId: ID) => void;
}

const LAYERS: { move: LayerMove; label: string }[] = [
  { move: "front", label: "Bring to front" },
  { move: "forward", label: "Bring forward" },
  { move: "backward", label: "Send backward" },
  { move: "back", label: "Send to back" },
];

/** Settings for the selected element. Every control here also works with the keyboard alone. */
export function ElementInspector({ board, pageId, el, title, onDone, onMovedToPage }: Props) {
  const saveBoard = useStore((s) => s.saveBoard);
  const previewBoard = useStore((s) => s.previewBoard);
  const [rotateFrom, setRotateFrom] = useState<Board | null>(null);
  const save = (next: Board) => void saveBoard(next, board);
  const patch = (p: Partial<CanvasElement>) => save(updateElement(board, pageId, el.id, p));
  const pageIndex = board.pages.findIndex((p) => p.id === pageId);

  return (
    <section className="card space-y-4 p-4" aria-labelledby="inspector-title">
      <div className="flex items-start justify-between gap-2">
        <h2 id="inspector-title" className="text-sm font-medium break-words">
          {title}
        </h2>
        <button type="button" className="btn btn-sm shrink-0" onClick={onDone}>
          Done
        </button>
      </div>

      {el.kind === "card" && <CardEditor key={el.id} board={board} pageId={pageId} el={el} />}

      {el.kind === "text" && (
        <>
          <div>
            <label htmlFor="element-text" className="label">
              Text
            </label>
            <textarea
              id="element-text"
              className="input min-h-24"
              key={el.id}
              defaultValue={el.text}
              maxLength={2000}
              onBlur={(e) => e.target.value !== el.text && patch({ text: e.target.value })}
            />
            {el.style === "todo" && (
              <p className="mt-1 text-xs text-muted">
                One task per line. Start a line with &quot;x &quot; to tick it off.
              </p>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="element-style" className="label">
                Type
              </label>
              <select
                id="element-style"
                className="input"
                value={el.style}
                onChange={(e) => patch({ style: e.target.value as TextStyle })}
              >
                {TEXT_STYLES.map((s) => (
                  <option key={s} value={s}>
                    {TEXT_PRESETS[s].label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="element-size" className="label">
                Text size
              </label>
              <select
                id="element-size"
                className="input"
                value={el.sizePt}
                onChange={(e) => patch({ sizePt: Number(e.target.value) })}
              >
                {[9, 10, 12, 14, 16, 20, 24, 28, 36, 48].map((s) => (
                  <option key={s} value={s}>
                    {s} pt
                  </option>
                ))}
              </select>
            </div>
          </div>
          {el.style !== "heading" && (
            <fieldset>
              <legend className="label">Paper color</legend>
              <div className="flex flex-wrap gap-2">
                {PAPER_COLOR_IDS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-pressed={el.color === c}
                    aria-label={PAPER_COLORS[c].label}
                    title={PAPER_COLORS[c].label}
                    onClick={() => patch({ color: c })}
                    className={`h-8 w-8 rounded-md border ${el.color === c ? "border-accent ring-2 ring-accent" : "border-line"}`}
                    style={{ background: PAPER_COLORS[c].hex }}
                  />
                ))}
              </div>
            </fieldset>
          )}
        </>
      )}

      {el.kind === "item" && el.frame !== undefined && (
        <fieldset>
          <legend className="label">Frame</legend>
          <div className="flex flex-wrap gap-2">
            {FRAMES.map((f) => (
              <button
                key={f.id}
                type="button"
                aria-pressed={el.frame === f.id}
                className={`btn btn-sm ${el.frame === f.id ? "border-accent bg-accent-soft" : ""}`}
                onClick={() => patch({ frame: f.id })}
              >
                {f.label}
              </button>
            ))}
          </div>
        </fieldset>
      )}

      <div>
        <label htmlFor="element-rotation" className="label">
          Tilt: {Math.round(el.rotation)}°
        </label>
        <div className="flex items-center gap-2">
          <input
            id="element-rotation"
            type="range"
            min={-180}
            max={180}
            step={1}
            value={Math.round(el.rotation)}
            className="w-full accent-[var(--color-accent)]"
            onPointerDown={() => setRotateFrom(board)}
            onChange={(e) => {
              const next = updateElement(board, pageId, el.id, { rotation: Number(e.target.value) });
              // Slider drags preview live and save once on release; keyboard steps save each time.
              if (rotateFrom) previewBoard(next);
              else save(next);
            }}
            onPointerUp={() => {
              const b = useStore.getState().board;
              if (rotateFrom && b) void saveBoard(b, rotateFrom);
              setRotateFrom(null);
            }}
          />
          <button type="button" className="btn btn-sm shrink-0" onClick={() => patch({ rotation: 0 })}>
            Straighten
          </button>
        </div>
      </div>

      <fieldset>
        <legend className="label">Layer</legend>
        <div className="grid grid-cols-2 gap-2">
          {LAYERS.map((l) => (
            <button
              key={l.move}
              type="button"
              className="btn btn-sm"
              onClick={() => save(reorderElement(board, pageId, el.id, l.move))}
            >
              {l.label}
            </button>
          ))}
        </div>
      </fieldset>

      {board.pages.length > 1 && (
        <div>
          <label htmlFor="element-page" className="label">
            Move to page
          </label>
          <select
            id="element-page"
            className="input"
            value={pageId}
            onChange={(e) => {
              save(moveElementToPage(board, pageId, el.id, e.target.value));
              onMovedToPage(e.target.value);
            }}
          >
            {board.pages.map((p, i) => (
              <option key={p.id} value={p.id}>
                Page {i + 1}
                {i === pageIndex ? " (this page)" : ""}
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          className="btn btn-sm"
          onClick={() => save(duplicateElement(board, pageId, el.id, newId))}
        >
          Duplicate
        </button>
        <button
          type="button"
          className="btn btn-sm btn-danger"
          onClick={() => {
            save(removeElement(board, pageId, el.id));
            onDone();
          }}
        >
          Remove from page
        </button>
      </div>
      {el.kind === "item" && <p className="text-xs text-muted">Removing it from the page keeps it in your basket.</p>}
      <details className="text-xs text-muted">
        <summary className="cursor-pointer">Keyboard shortcuts</summary>
        <ul className="mt-2 space-y-1">
          <li>Arrow keys move it. Hold Shift for bigger steps.</li>
          <li>[ and ] tilt it. + and - resize it.</li>
          <li>Delete removes it from the page. Esc deselects.</li>
          <li>Ctrl or Cmd + Z undoes, Ctrl or Cmd + Shift + Z redoes.</li>
        </ul>
      </details>
    </section>
  );
}
