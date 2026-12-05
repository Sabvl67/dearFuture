"use client";
import { useState } from "react";
import { ItemPreview } from "@/components/ItemPreview";
import { StepFooter } from "@/components/StudioShell";
import { useStore } from "@/lib/store";
import type { BasketItem, ID, Theme } from "@/lib/types";

const SUGGESTIONS = ["Career", "Learning", "Money", "Travel", "Relationships", "Creativity", "Home", "Well-being"];
const UNSORTED = "unsorted";
const DRAG_TYPE = "application/x-dear-future-item";

export default function ThemesPage() {
  const items = useStore((s) => s.items);
  const themes = useStore((s) => s.themes);
  const thumbs = useStore((s) => s.thumbs);
  const addTheme = useStore((s) => s.addTheme);
  const assignTheme = useStore((s) => s.assignTheme);
  const [name, setName] = useState("");

  const unusedSuggestions = SUGGESTIONS.filter((s) => !themes.some((t) => t.name.toLowerCase() === s.toLowerCase()));
  const themeIds = new Set(themes.map((t) => t.id));
  const unsorted = items.filter((i) => !i.themeIds.some((id) => themeIds.has(id)));

  return (
    <div>
      <h1 className="font-display text-3xl">Group into themes</h1>
      <p className="mt-2 max-w-2xl text-muted">
        Make a theme for each part of life you want to focus on. Drag items into a theme, or use the menu under each
        item.
      </p>

      <form
        className="mt-6 flex max-w-xl gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void addTheme(name).then(() => setName(""));
        }}
      >
        <label htmlFor="theme-name" className="sr-only">
          New theme name
        </label>
        <input
          id="theme-name"
          className="input"
          placeholder="New theme, e.g. A slower year"
          value={name}
          maxLength={80}
          onChange={(e) => setName(e.target.value)}
        />
        <button type="submit" className="btn btn-primary shrink-0" disabled={!name.trim()}>
          Add theme
        </button>
      </form>
      {unusedSuggestions.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-sm text-muted">Quick add:</span>
          {unusedSuggestions.map((s) => (
            <button key={s} type="button" className="btn btn-sm" onClick={() => void addTheme(s)}>
              + {s}
            </button>
          ))}
        </div>
      )}

      <div className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <Bucket
          title="Unsorted"
          targetId={UNSORTED}
          items={unsorted}
          themes={themes}
          thumbs={thumbs}
          onDropItem={(itemId) => void assignTheme(itemId, null)}
          onAssign={(itemId, themeId) => void assignTheme(itemId, themeId)}
        />
        {themes.map((t) => (
          <Bucket
            key={t.id}
            theme={t}
            title={t.name}
            targetId={t.id}
            items={items.filter((i) => i.themeIds.includes(t.id))}
            themes={themes}
            thumbs={thumbs}
            onDropItem={(itemId) => void assignTheme(itemId, t.id)}
            onAssign={(itemId, themeId) => void assignTheme(itemId, themeId)}
          />
        ))}
      </div>

      <StepFooter
        back={{ href: "/basket/", label: "Back to basket" }}
        next={{ href: "/board/", label: "Next: lay out your board" }}
      />
    </div>
  );
}

function Bucket({
  theme,
  title,
  targetId,
  items,
  themes,
  thumbs,
  onDropItem,
  onAssign,
}: {
  theme?: Theme;
  title: string;
  targetId: string;
  items: BasketItem[];
  themes: Theme[];
  thumbs: Record<ID, string>;
  onDropItem: (itemId: ID) => void;
  onAssign: (itemId: ID, themeId: ID | null) => void;
}) {
  const renameTheme = useStore((s) => s.renameTheme);
  const deleteTheme = useStore((s) => s.deleteTheme);
  const [over, setOver] = useState(false);

  return (
    <section
      aria-label={title}
      data-testid={`bucket-${theme ? title : "unsorted"}`}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes(DRAG_TYPE)) {
          e.preventDefault();
          setOver(true);
        }
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        const id = e.dataTransfer.getData(DRAG_TYPE);
        if (id) onDropItem(id);
      }}
      className={`card flex min-h-40 flex-col p-4 ${over ? "border-accent bg-accent-soft" : ""} ${theme ? "" : "bg-note"}`}
    >
      <div className="flex items-center gap-2">
        {theme ? (
          <>
            <label htmlFor={`theme-${theme.id}`} className="sr-only">
              Theme name
            </label>
            <input
              id={`theme-${theme.id}`}
              className="input font-display text-base"
              defaultValue={theme.name}
              key={theme.name}
              maxLength={80}
              onBlur={(e) =>
                e.target.value.trim() ? void renameTheme(theme.id, e.target.value) : (e.target.value = theme.name)
              }
              onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
            />
            <button
              type="button"
              className="btn btn-sm btn-danger shrink-0"
              onClick={() => void deleteTheme(theme.id)}
              title="Items in this theme move back to Unsorted"
            >
              Delete
            </button>
          </>
        ) : (
          <h2 className="font-display text-lg">{title}</h2>
        )}
      </div>
      <p className="mt-1 text-xs text-muted">
        {items.length} item{items.length === 1 ? "" : "s"}
        {theme && " · deleting a theme keeps its items"}
      </p>
      {items.length === 0 ? (
        <p className="mt-4 flex-1 rounded-md border border-dashed border-line p-4 text-center text-sm text-muted">
          Drag items here
        </p>
      ) : (
        <ul className="mt-3 grid grid-cols-3 gap-2">
          {items.map((item) => (
            <li
              key={item.id}
              draggable
              onDragStart={(e) => {
                e.dataTransfer.setData(DRAG_TYPE, item.id);
                e.dataTransfer.effectAllowed = "move";
              }}
              className="cursor-grab overflow-hidden rounded-md border border-line bg-surface active:cursor-grabbing"
              data-testid="theme-item"
            >
              <ItemPreview item={item} thumb={thumbs[item.id]} className="aspect-square w-full text-xs" />
              <label className="sr-only" htmlFor={`assign-${targetId}-${item.id}`}>
                Theme for this item
              </label>
              <select
                id={`assign-${targetId}-${item.id}`}
                className="w-full border-t border-line bg-surface px-1 py-1 text-xs"
                value={theme?.id ?? ""}
                onChange={(e) => onAssign(item.id, e.target.value || null)}
              >
                <option value="">Unsorted</option>
                {themes.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
