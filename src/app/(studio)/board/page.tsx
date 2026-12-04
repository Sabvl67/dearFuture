"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { BoardCanvas, type CanvasBoard } from "@/components/BoardCanvas";
import { ItemPreview } from "@/components/ItemPreview";
import { StepFooter } from "@/components/StudioShell";
import { TemplatePicker } from "@/components/TemplatePicker";
import { getTemplate, layoutBoard, orderItemsForBoard, suggestTemplate, TEMPLATES, toLayoutItems } from "@/lib/layout";
import { useStore } from "@/lib/store";
import type { ID, TemplateId } from "@/lib/types";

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
  const [previewId, setPreviewId] = useState<TemplateId | null>(null);

  // First visit: lay the board out automatically.
  useEffect(() => {
    if (!board && items.length > 0) void buildBoard();
  }, [board, items.length, buildBoard]);

  const byId = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);
  const layoutItems = useMemo(() => toLayoutItems(orderItemsForBoard(items, themes)), [items, themes]);
  const suggested = useMemo(() => suggestTemplate(layoutItems), [layoutItems]);
  // Lay out every template with the user's own items, for the picker and the preview.
  const previews = useMemo(() => {
    if (!board) return null;
    let n = 0;
    const out = {} as Record<TemplateId, CanvasBoard>;
    for (const t of TEMPLATES) {
      out[t.id] = {
        title: board.title,
        templateId: t.id,
        pageSize: board.pageSize,
        orientation: board.orientation,
        slots:
          t.id === board.templateId
            ? board.slots
            : layoutBoard(t.id, layoutItems, board.pageSize, board.orientation, () => `p${n++}`),
      };
    }
    return out;
  }, [board, layoutItems]);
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
  if (!board || !previews)
    return (
      <p className="text-muted" role="status">
        Laying out your board…
      </p>
    );

  const previewing = previewId && previewId !== board.templateId ? previewId : null;
  const selectedSlot = board.slots.find((s) => s.id === selected) ?? null;

  function handleSlotClick(id: ID) {
    if (selected && selected !== id) {
      void swapSlots(selected, id);
      setSelected(null);
    } else {
      setSelected(selected === id ? null : id);
    }
  }

  const currentLabel = getTemplate(board.templateId).label;

  return (
    <div>
      <h1 className="font-serif text-3xl">Your board</h1>
      <p className="mt-2 max-w-2xl text-muted">
        Items are placed theme by theme. Pick a layout, then fine-tune: drag one spot onto another, or tap two spots to
        swap them.
      </p>

      <div className="mt-6">
        <TemplatePicker
          previews={previews}
          current={board.templateId}
          showing={previewing ?? board.templateId}
          suggested={suggested}
          byId={byId}
          thumbs={thumbs}
          onPick={(id) => {
            setSelected(null);
            setPreviewId(id === board.templateId ? null : id);
          }}
        />
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[320px_1fr]">
        <div className="lg:order-2">
          {previewing ? (
            <div
              className="mx-auto mb-4 max-w-[640px] rounded-lg border border-accent bg-accent-soft p-4"
              aria-live="polite"
            >
              <p className="text-sm">
                <strong>Previewing {getTemplate(previewing).label}.</strong> Using it places every item again and undoes
                your manual swaps.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    void buildBoard({ templateId: previewing });
                    setPreviewId(null);
                  }}
                >
                  Use {getTemplate(previewing).label} layout
                </button>
                <button type="button" className="btn" onClick={() => setPreviewId(null)}>
                  Keep {currentLabel}
                </button>
              </div>
            </div>
          ) : null}

          {previewing ? (
            <BoardCanvas
              board={previews[previewing]}
              byId={byId}
              thumbs={thumbs}
              className="mx-auto max-w-[640px] border border-line shadow-sm"
            />
          ) : (
            <div data-testid="board-canvas">
              <BoardCanvas
                board={board}
                byId={byId}
                thumbs={thumbs}
                className="mx-auto max-w-[640px] border border-line shadow-sm"
                slotClass={(slot) => (selected === slot.id ? "z-10 outline-3 outline-offset-1 outline-accent" : "")}
                slotButton={(slot, i) => {
                  const item = slot.itemId ? byId.get(slot.itemId) : undefined;
                  const theme = item?.themeIds[0] ? themeName.get(item.themeIds[0]) : undefined;
                  return {
                    draggable: true,
                    onDragStart: (e) => e.dataTransfer.setData(SLOT_DRAG, slot.id),
                    onDragOver: (e) => {
                      if (e.dataTransfer.types.includes(SLOT_DRAG)) e.preventDefault();
                    },
                    onDrop: (e) => {
                      e.preventDefault();
                      const from = e.dataTransfer.getData(SLOT_DRAG);
                      if (from) void swapSlots(from, slot.id);
                      setSelected(null);
                    },
                    onClick: () => handleSlotClick(slot.id),
                    "aria-pressed": selected === slot.id,
                    "aria-label": `Spot ${i + 1}: ${
                      item
                        ? item.kind === "note"
                          ? `note, ${item.text.slice(0, 40)}`
                          : item.caption || item.fileName
                        : "empty"
                    }${theme ? `, theme ${theme}` : ""}`,
                    "data-testid": "board-slot",
                  };
                }}
              />
            </div>
          )}
          <p className="mt-2 text-center text-xs text-muted">
            {previewing ? "Preview only. " : ""}
            {board.pageSize === "letter" ? "US Letter" : "A4"} page. The PDF uses your full-quality photos.
          </p>
        </div>

        <aside className="space-y-6 lg:order-1">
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

          <div>
            <button type="button" className="btn w-full" onClick={() => void buildBoard()}>
              Re-arrange automatically
            </button>
            <p className="mt-2 text-xs text-muted">Places every basket item again and undoes manual swaps.</p>
          </div>

          {selectedSlot && (
            <div className="card space-y-3 p-4" aria-live="polite">
              <p className="text-sm font-medium">Spot selected</p>
              <p className="text-xs text-muted">Tap another spot on the board to swap them.</p>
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
                          <ItemPreview
                            item={item}
                            thumb={thumbs[item.id]}
                            className="aspect-square w-full text-[8px]"
                          />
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
              {unplaced.length} item{unplaced.length === 1 ? " isn't" : "s aren't"} on the board. Select a spot to place
              one, or re-arrange automatically.
            </p>
          )}
        </aside>
      </div>

      <StepFooter
        back={{ href: "/themes/", label: "Back to themes" }}
        next={{ href: "/finish/", label: "Next: download" }}
      />
    </div>
  );
}
