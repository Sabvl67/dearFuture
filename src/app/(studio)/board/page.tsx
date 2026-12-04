"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ItemPreview } from "@/components/ItemPreview";
import { StepFooter } from "@/components/StudioShell";
import { pageFrame, TEMPLATES } from "@/lib/layout";
import { useStore } from "@/lib/store";
import type { ID } from "@/lib/types";

const SLOT_DRAG = "application/x-dear-future-slot";

export default function BoardPage() {
  const items = useStore((s) => s.items);
  const themes = useStore((s) => s.themes);
  const thumbs = useStore((s) => s.thumbs);
  const board = useStore((s) => s.board);
  const buildBoard = useStore((s) => s.buildBoard);
  const updateBoard = useStore((s) => s.updateBoard);
  const swapSlots = useStore((s) => s.swapSlots);
  const setSlotItem = useStore((s) => s.setSlotItem);
  const [selected, setSelected] = useState<ID | null>(null);

  // First visit: lay the board out automatically.
  useEffect(() => {
    if (!board && items.length > 0) void buildBoard();
  }, [board, items.length, buildBoard]);

  const byId = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);
  const themeName = useMemo(() => new Map(themes.map((t) => [t.id, t.name])), [themes]);
  const placed = new Set(board?.slots.map((s) => s.itemId).filter(Boolean));
  const unplaced = items.filter((i) => !placed.has(i.id));

  if (items.length === 0) {
    return (
      <div>
        <h1 className="font-serif text-3xl">Your board</h1>
        <p className="mt-4 text-muted">Your basket is empty, so there is nothing to place yet.</p>
        <Link href="/basket/" className="btn btn-primary mt-6">
          Add photos to your basket
        </Link>
      </div>
    );
  }
  if (!board) return <p className="text-muted">Laying out your board…</p>;

  const frame = pageFrame(board.pageSize, board.orientation);
  const selectedSlot = board.slots.find((s) => s.id === selected) ?? null;

  function handleSlotClick(id: ID) {
    if (selected && selected !== id) {
      void swapSlots(selected, id);
      setSelected(null);
    } else {
      setSelected(selected === id ? null : id);
    }
  }

  return (
    <div>
      <h1 className="font-serif text-3xl">Your board</h1>
      <p className="mt-2 max-w-2xl text-muted">
        Items are placed theme by theme. To move something, drag it onto another spot, or click one spot and then another to swap them.
      </p>

      <div className="mt-6 grid gap-8 lg:grid-cols-[320px_1fr]">
        <aside className="space-y-6">
          <div>
            <label htmlFor="board-title" className="label">
              Board title
            </label>
            <input
              id="board-title"
              className="input"
              defaultValue={board.title}
              key={board.id}
              maxLength={120}
              onBlur={(e) => void updateBoard({ title: e.target.value })}
            />
          </div>

          <fieldset>
            <legend className="label">Layout</legend>
            <div className="space-y-2">
              {TEMPLATES.map((t) => (
                <label key={t.id} className={`card flex cursor-pointer gap-3 p-3 ${board.templateId === t.id ? "border-accent" : ""}`}>
                  <input
                    type="radio"
                    name="template"
                    checked={board.templateId === t.id}
                    onChange={() => void buildBoard({ templateId: t.id })}
                  />
                  <span>
                    <span className="block text-sm font-medium">{t.label}</span>
                    <span className="block text-xs text-muted">{t.hint}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="page-size" className="label">
                Paper
              </label>
              <select
                id="page-size"
                className="input"
                value={board.pageSize}
                onChange={(e) => void buildBoard({ pageSize: e.target.value as "letter" | "a4" })}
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
                onChange={(e) => void buildBoard({ orientation: e.target.value as "portrait" | "landscape" })}
              >
                <option value="portrait">Portrait</option>
                <option value="landscape">Landscape</option>
              </select>
            </div>
          </div>

          <button type="button" className="btn w-full" onClick={() => void buildBoard()}>
            Re-arrange automatically
          </button>
          <p className="-mt-4 text-xs text-muted">This places every basket item again and undoes manual swaps.</p>

          {selectedSlot && (
            <div className="card space-y-3 p-4" aria-live="polite">
              <p className="text-sm font-medium">Spot selected</p>
              <p className="text-xs text-muted">Click another spot on the board to swap them.</p>
              {selectedSlot.itemId && (
                <button
                  type="button"
                  className="btn btn-sm w-full"
                  onClick={() => {
                    void setSlotItem(selectedSlot.id, null);
                    setSelected(null);
                  }}
                >
                  Leave this spot empty
                </button>
              )}
              {unplaced.length > 0 && (
                <div>
                  <p className="mb-2 text-xs text-muted">Or put an item that isn&apos;t on the board here:</p>
                  <ul className="grid grid-cols-4 gap-2">
                    {unplaced.map((item) => (
                      <li key={item.id}>
                        <button
                          type="button"
                          className="block w-full overflow-hidden rounded-md border border-line"
                          onClick={() => {
                            void setSlotItem(selectedSlot.id, item.id);
                            setSelected(null);
                          }}
                          aria-label={`Put ${item.kind === "note" ? "note" : item.caption || item.fileName} here`}
                        >
                          <ItemPreview item={item} thumb={thumbs[item.id]} className="aspect-square w-full text-[8px]" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <button type="button" className="btn btn-sm w-full" onClick={() => setSelected(null)}>
                Cancel
              </button>
            </div>
          )}

          {unplaced.length > 0 && !selectedSlot && (
            <p className="text-sm text-muted">
              {unplaced.length} item{unplaced.length === 1 ? " isn't" : "s aren't"} on the board. Select a spot to place one, or re-arrange automatically.
            </p>
          )}
        </aside>

        <div>
          <div
            className="@container relative mx-auto w-full max-w-[640px] border border-line bg-white shadow-sm"
            style={{ aspectRatio: `${frame.page.w} / ${frame.page.h}` }}
            data-testid="board-canvas"
          >
            <div
              className="absolute flex items-center justify-center text-center font-serif"
              style={{
                left: `${frame.title.x * 100}%`,
                top: `${frame.title.y * 100}%`,
                width: `${frame.title.w * 100}%`,
                height: `${frame.title.h * 100}%`,
                fontSize: `${(26 / frame.page.w) * 100}cqw`,
              }}
            >
              <span className="line-clamp-2">{board.title}</span>
            </div>
            {board.slots.map((slot, i) => {
              const item = slot.itemId ? byId.get(slot.itemId) : undefined;
              const isSel = selected === slot.id;
              const theme = item?.themeIds[0] ? themeName.get(item.themeIds[0]) : undefined;
              return (
                <button
                  key={slot.id}
                  type="button"
                  draggable
                  onDragStart={(e) => e.dataTransfer.setData(SLOT_DRAG, slot.id)}
                  onDragOver={(e) => e.dataTransfer.types.includes(SLOT_DRAG) && e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    const from = e.dataTransfer.getData(SLOT_DRAG);
                    if (from) void swapSlots(from, slot.id);
                    setSelected(null);
                  }}
                  onClick={() => handleSlotClick(slot.id)}
                  aria-pressed={isSel}
                  aria-label={`Spot ${i + 1}: ${
                    item ? (item.kind === "note" ? `note, ${item.text.slice(0, 40)}` : item.caption || item.fileName) : "empty"
                  }${theme ? `, theme ${theme}` : ""}`}
                  data-testid="board-slot"
                  className={`absolute overflow-hidden ${isSel ? "z-10 outline-3 outline-offset-1 outline-accent" : ""} ${
                    item ? "" : "border border-dashed border-line bg-paper"
                  }`}
                  style={{
                    left: `${slot.x * 100}%`,
                    top: `${slot.y * 100}%`,
                    width: `${slot.w * 100}%`,
                    height: `${slot.h * 100}%`,
                  }}
                >
                  {item ? (
                    item.kind === "note" ? (
                      <div className="flex h-full w-full items-center justify-center bg-note p-[3%] text-center" style={{ fontSize: "1.8cqw" }}>
                        <p className="whitespace-pre-line break-words">{item.text}</p>
                      </div>
                    ) : (
                      <ItemPreview item={item} thumb={thumbs[item.id]} className="h-full w-full" />
                    )
                  ) : (
                    <span className="text-xs text-muted">Empty</span>
                  )}
                </button>
              );
            })}
          </div>
          <p className="mt-2 text-center text-xs text-muted">
            Preview of your {board.pageSize === "letter" ? "US Letter" : "A4"} page. The PDF uses your full-quality photos.
          </p>
        </div>
      </div>

      <StepFooter back={{ href: "/themes/", label: "Back to themes" }} next={{ href: "/finish/", label: "Next: download" }} />
    </div>
  );
}
