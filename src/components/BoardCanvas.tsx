"use client";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { ItemPreview } from "@/components/ItemPreview";
import { getTemplate, pageFrame } from "@/lib/layout";
import type { BasketItem, BoardSlot, ID, Orientation, PageSize, TemplateId } from "@/lib/types";

export interface CanvasBoard {
  title: string;
  templateId: TemplateId;
  pageSize: PageSize;
  orientation: Orientation;
  slots: BoardSlot[];
}

interface Props {
  board: CanvasBoard;
  byId: Map<ID, BasketItem>;
  thumbs: Record<ID, string>;
  className?: string;
  /** Small previews skip the "Empty" labels and load images lazily. */
  compact?: boolean;
  /** Make each slot a button. Return props for that slot's button. */
  slotButton?: (slot: BoardSlot, index: number) => ButtonHTMLAttributes<HTMLButtonElement> & { "data-testid"?: string };
  /** Extra classes per slot, such as a selection outline. */
  slotClass?: (slot: BoardSlot) => string;
}

/**
 * The page as it will print. Positions are page fractions from the layout engine,
 * and sizes use container query units so text scales with the preview.
 */
export function BoardCanvas({ board, byId, thumbs, className = "", compact, slotButton, slotClass }: Props) {
  const frame = pageFrame(board.pageSize, board.orientation, board.templateId);
  const { style } = getTemplate(board.templateId);
  const pct = (v: number) => `${v * 100}%`;

  return (
    <div
      className={`@container relative w-full overflow-hidden ${className}`}
      style={{ aspectRatio: `${frame.page.w} / ${frame.page.h}`, background: style.background, color: style.ink }}
    >
      <div
        className={`absolute flex items-center ${style.titleAlign === "center" ? "justify-center text-center" : "justify-start text-left"} ${
          style.titleFont === "serif" ? "font-serif" : "font-sans font-semibold tracking-wide"
        } ${style.titleUppercase ? "uppercase" : ""}`}
        style={{
          left: pct(frame.title.x),
          top: pct(frame.title.y),
          width: pct(frame.title.w),
          height: pct(frame.title.h),
          fontSize: `${(style.titleSizePt / frame.page.w) * 100}cqw`,
          lineHeight: 1.15,
        }}
      >
        <span className="line-clamp-2">{board.title}</span>
      </div>
      {board.slots.map((slot, i) => {
        const item = slot.itemId ? byId.get(slot.itemId) : undefined;
        const content: ReactNode = item ? (
          item.kind === "note" ? (
            <div
              className="flex h-full w-full items-center justify-center p-[6%] text-center"
              style={{ background: style.noteBackground, fontSize: "2.4cqw" }}
            >
              <p className="line-clamp-[12] break-words whitespace-pre-line">{item.text}</p>
            </div>
          ) : (
            <ItemPreview item={item} thumb={thumbs[item.id]} className="h-full w-full" lazy={compact} />
          )
        ) : compact ? null : (
          <span className="text-xs text-muted">Empty</span>
        );
        const position = { left: pct(slot.x), top: pct(slot.y), width: pct(slot.w), height: pct(slot.h) };
        const base = `absolute overflow-hidden ${item ? "" : "flex items-center justify-center border border-dashed border-line bg-paper/70"} ${slotClass?.(slot) ?? ""}`;
        if (slotButton) {
          return (
            <button key={slot.id} type="button" className={base} style={position} {...slotButton(slot, i)}>
              {content}
            </button>
          );
        }
        return (
          <div key={slot.id} className={base} style={position}>
            {content}
          </div>
        );
      })}
    </div>
  );
}
