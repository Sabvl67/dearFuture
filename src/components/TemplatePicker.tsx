"use client";
import { BoardCanvas, type CanvasBoard } from "@/components/BoardCanvas";
import { TEMPLATES } from "@/lib/layout";
import type { BasketItem, ID, TemplateId } from "@/lib/types";

interface Props {
  /** One laid-out preview per template, built from the user's own items. */
  previews: Record<TemplateId, CanvasBoard>;
  current: TemplateId;
  showing: TemplateId;
  suggested: TemplateId;
  byId: Map<ID, BasketItem>;
  thumbs: Record<ID, string>;
  onPick: (id: TemplateId) => void;
}

export function TemplatePicker({ previews, current, showing, suggested, byId, thumbs, onPick }: Props) {
  return (
    <fieldset className="min-w-0">
      <legend className="label">Choose a layout</legend>
      <p className="mb-3 text-sm text-muted">
        Tap one to preview it with your own photos. Nothing changes until you choose to use it.
      </p>
      <ul className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0 xl:grid-cols-6">
        {TEMPLATES.map((t) => {
          const active = showing === t.id;
          return (
            <li key={t.id} className="w-40 shrink-0 snap-start sm:w-auto">
              <button
                type="button"
                onClick={() => onPick(t.id)}
                aria-pressed={active}
                data-testid={`template-${t.id}`}
                className={`card block h-full w-full p-2 text-left transition-colors hover:border-accent ${
                  active ? "border-accent ring-2 ring-accent" : ""
                }`}
              >
                <BoardCanvas
                  board={previews[t.id]}
                  byId={byId}
                  thumbs={thumbs}
                  compact
                  className="pointer-events-none border border-line"
                />
                <span className="mt-2 flex flex-wrap items-center gap-1.5">
                  <span className="text-sm font-medium">{t.label}</span>
                  {t.id === current && (
                    <span className="rounded bg-accent-soft px-1.5 py-0.5 text-[11px] text-accent-strong">In use</span>
                  )}
                  {t.id === suggested && t.id !== current && (
                    <span className="rounded border border-line px-1.5 py-0.5 text-[11px] text-muted">Suggested</span>
                  )}
                </span>
                <span className="mt-0.5 block text-xs text-muted">{t.hint}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </fieldset>
  );
}
