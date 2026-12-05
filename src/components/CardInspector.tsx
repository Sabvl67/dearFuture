"use client";
// Form for editing a stationery card's words, checkboxes and paper style.
// Editing happens here, in labeled fields, so it works with a keyboard and screen readers.
import { useCallback, useEffect, useId, useRef } from "react";
import { updateElement } from "@/lib/journal";
import { useStore } from "@/lib/store";
import type { Board, CardElement, ID } from "@/lib/types";
import {
  CARD_LABELS,
  checkId,
  HABIT_LENGTHS,
  LIMITS,
  VARIANTS,
  type CardFields,
  type CheckItem,
} from "@/lib/stationery";

interface Props {
  fields: CardFields;
  onChange: (next: CardFields) => void;
}

function Field({
  label,
  value,
  onChange,
  max,
  multiline,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  max: number;
  multiline?: boolean;
}) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="label">
        {label}
      </label>
      {multiline ? (
        <textarea
          id={id}
          className="input min-h-20"
          value={value}
          maxLength={max}
          onChange={(e) => onChange(e.target.value)}
        />
      ) : (
        <input id={id} className="input" value={value} maxLength={max} onChange={(e) => onChange(e.target.value)} />
      )}
    </div>
  );
}

function CheckList({
  legend,
  items,
  onChange,
}: {
  legend: string;
  items: CheckItem[];
  onChange: (items: CheckItem[]) => void;
}) {
  const set = (id: string, patch: Partial<CheckItem>) =>
    onChange(items.map((i) => (i.id === id ? { ...i, ...patch } : i)));
  return (
    <fieldset>
      <legend className="label">{legend}</legend>
      <ul className="space-y-2">
        {items.map((item, i) => (
          <li key={item.id} className="flex items-center gap-2">
            <input
              type="checkbox"
              className="size-4 accent-accent"
              checked={item.done}
              onChange={(e) => set(item.id, { done: e.target.checked })}
              aria-label={`Mark item ${i + 1} as done`}
            />
            <input
              className="input"
              value={item.text}
              maxLength={LIMITS.short}
              onChange={(e) => set(item.id, { text: e.target.value })}
              aria-label={`Item ${i + 1}`}
            />
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => onChange(items.filter((x) => x.id !== item.id))}
              aria-label={`Remove item ${i + 1}`}
            >
              Remove
            </button>
          </li>
        ))}
      </ul>
      {items.length < LIMITS.listItems && (
        <button
          type="button"
          className="btn btn-sm mt-2"
          onClick={() => onChange([...items, { id: checkId(), text: "", done: false }])}
        >
          Add an item
        </button>
      )}
    </fieldset>
  );
}

export function CardInspector({ fields, onChange }: Props) {
  const variantName = useId();

  const body = (() => {
    switch (fields.card) {
      case "sticky": {
        const d = fields.data;
        return (
          <Field
            label="Note"
            multiline
            value={d.text}
            max={LIMITS.long}
            onChange={(text) => onChange({ ...fields, data: { text } })}
          />
        );
      }
      case "todo": {
        const d = fields.data;
        return (
          <>
            <Field
              label="Title"
              value={d.title}
              max={LIMITS.short}
              onChange={(title) => onChange({ ...fields, data: { ...d, title } })}
            />
            <CheckList
              legend="Items"
              items={d.items}
              onChange={(items) => onChange({ ...fields, data: { ...d, items } })}
            />
          </>
        );
      }
      case "quote": {
        const d = fields.data;
        return (
          <>
            <Field
              label="Words"
              multiline
              value={d.text}
              max={LIMITS.long}
              onChange={(text) => onChange({ ...fields, data: { ...d, text } })}
            />
            <Field
              label="Who said it (optional)"
              value={d.author}
              max={LIMITS.short}
              onChange={(author) => onChange({ ...fields, data: { ...d, author } })}
            />
          </>
        );
      }
      case "goal": {
        const d = fields.data;
        return (
          <>
            <Field
              label="Goal"
              value={d.goal}
              max={LIMITS.short}
              onChange={(goal) => onChange({ ...fields, data: { ...d, goal } })}
            />
            <Field
              label="Why it matters (optional)"
              value={d.why}
              max={LIMITS.short}
              onChange={(why) => onChange({ ...fields, data: { ...d, why } })}
            />
            <Field
              label="By when (optional)"
              value={d.byWhen}
              max={60}
              onChange={(byWhen) => onChange({ ...fields, data: { ...d, byWhen } })}
            />
            <CheckList
              legend="Steps"
              items={d.steps}
              onChange={(steps) => onChange({ ...fields, data: { ...d, steps } })}
            />
          </>
        );
      }
      case "gratitude": {
        const d = fields.data;
        return (
          <>
            <Field
              label="Prompt"
              value={d.prompt}
              max={LIMITS.short}
              onChange={(prompt) => onChange({ ...fields, data: { ...d, prompt } })}
            />
            <fieldset>
              <legend className="label">Answers</legend>
              <div className="space-y-2">
                {d.lines.map((line, i) => (
                  <input
                    key={i}
                    className="input"
                    value={line}
                    maxLength={LIMITS.short}
                    aria-label={`Answer ${i + 1}`}
                    onChange={(e) =>
                      onChange({
                        ...fields,
                        data: { ...d, lines: d.lines.map((l, j) => (j === i ? e.target.value : l)) },
                      })
                    }
                  />
                ))}
              </div>
              <div className="mt-2 flex gap-2">
                {d.lines.length < LIMITS.gratitudeLines && (
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => onChange({ ...fields, data: { ...d, lines: [...d.lines, ""] } })}
                  >
                    Add a line
                  </button>
                )}
                {d.lines.length > 1 && (
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => onChange({ ...fields, data: { ...d, lines: d.lines.slice(0, -1) } })}
                  >
                    Remove last line
                  </button>
                )}
              </div>
            </fieldset>
          </>
        );
      }
      case "habit": {
        const d = fields.data;
        return (
          <>
            <Field
              label="Habit"
              value={d.habit}
              max={LIMITS.short}
              onChange={(habit) => onChange({ ...fields, data: { ...d, habit } })}
            />
            <HabitDays done={d.done} onChange={(done) => onChange({ ...fields, data: { ...d, done } })} />
          </>
        );
      }
    }
  })();

  return (
    <div className="space-y-4">
      <p className="text-sm font-medium">{CARD_LABELS[fields.card]}</p>
      {body}
      <fieldset>
        <legend className="label">Paper</legend>
        <div className="flex flex-wrap gap-2">
          {VARIANTS[fields.card].map((v) => (
            <label
              key={v.id}
              className={`flex cursor-pointer items-center gap-2 rounded-md border px-2.5 py-1.5 text-xs ${fields.variant === v.id ? "border-accent" : "border-line"}`}
            >
              <input
                type="radio"
                name={variantName}
                className="accent-accent"
                checked={fields.variant === v.id}
                onChange={() => onChange({ ...fields, variant: v.id } as CardFields)}
              />
              <span
                aria-hidden="true"
                className="size-3.5 rounded-sm border border-line"
                style={{ background: v.paper }}
              />
              {v.label}
            </label>
          ))}
        </div>
      </fieldset>
    </div>
  );
}

function HabitDays({ done, onChange }: { done: boolean[]; onChange: (done: boolean[]) => void }) {
  const lengthId = useId();
  return (
    <>
      <div>
        <label htmlFor={lengthId} className="label">
          Days to track
        </label>
        <select
          id={lengthId}
          className="input"
          value={done.length}
          onChange={(e) => {
            const len = Number(e.target.value);
            onChange(Array.from({ length: len }, (_, i) => done[i] ?? false));
          }}
        >
          {HABIT_LENGTHS.map((l) => (
            <option key={l} value={l}>
              {l} days
            </option>
          ))}
        </select>
      </div>
      <fieldset>
        <legend className="label">Days done</legend>
        <div className="grid grid-cols-7 gap-1.5">
          {done.map((d, i) => (
            <button
              key={i}
              type="button"
              aria-pressed={d}
              aria-label={`Day ${i + 1}`}
              onClick={() => onChange(done.map((x, j) => (j === i ? !x : x)))}
              className={`h-8 rounded-md border text-xs ${d ? "border-accent bg-accent text-white" : "border-line bg-surface text-ink"}`}
            >
              {i + 1}
            </button>
          ))}
        </div>
      </fieldset>
    </>
  );
}

/**
 * Card editing wired to the journal. Typing previews live; the change is saved as one undo step
 * when focus leaves the editor or the card is deselected.
 */
export function CardEditor({ board, pageId, el }: { board: Board; pageId: ID; el: CardElement }) {
  const previewBoard = useStore((s) => s.previewBoard);
  const saveBoard = useStore((s) => s.saveBoard);
  const before = useRef<Board | null>(null);

  const commit = useCallback(() => {
    const start = before.current;
    const now = useStore.getState().board;
    before.current = null;
    if (start && now) void saveBoard(now, start);
  }, [saveBoard]);

  // Deselecting the card or pressing Done unmounts this editor, so save then.
  useEffect(() => commit, [commit]);

  function change(fields: CardFields) {
    const current = useStore.getState().board ?? board;
    before.current ??= current;
    previewBoard(updateElement(current, pageId, el.id, fields));
  }

  return (
    <div
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) commit();
      }}
    >
      <CardInspector fields={el} onChange={change} />
    </div>
  );
}
