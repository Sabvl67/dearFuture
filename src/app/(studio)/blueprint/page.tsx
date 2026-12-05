"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { StepFooter } from "@/components/StudioShell";
import {
  blueprintFileName,
  buildBlueprint,
  defaultBlueprintOptions,
  EVALUATION_MODES,
  REFLECTION_SECTIONS,
  starterMessage,
  type BlueprintOptions,
} from "@/lib/blueprint";
import { download } from "@/lib/download";
import { useStore } from "@/lib/store";
import { emptyReflection, REFLECTION_MAX, type Reflection } from "@/lib/types";

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export default function BlueprintPage() {
  const project = useStore((s) => s.project);
  const items = useStore((s) => s.items);
  const themes = useStore((s) => s.themes);
  const updateReflection = useStore((s) => s.updateReflection);

  // Typing updates the preview right away. Answers are saved shortly after typing stops, and on leaving a field.
  const [draft, setDraft] = useState<Reflection>(() => ({ ...emptyReflection(), ...project?.reflection }));
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pending = useRef<Partial<Reflection>>({});
  const flush = () => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = null;
    const patch = pending.current;
    pending.current = {};
    if (Object.keys(patch).length) void updateReflection(patch);
  };
  const flushRef = useRef(flush);
  useEffect(() => {
    flushRef.current = flush;
  });
  // Save anything still pending when leaving the page.
  useEffect(() => () => flushRef.current(), []);
  const edit = (key: keyof Reflection, value: string) => {
    setDraft((d) => ({ ...d, [key]: value }));
    pending.current = { ...pending.current, [key]: value };
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(flush, 400);
  };
  const [options, setOptions] = useState<BlueprintOptions>(defaultBlueprintOptions);
  const [status, setStatus] = useState<string | null>(null);

  const markdown = useMemo(
    () => (project ? buildBlueprint({ project: { ...project, reflection: draft }, items, themes, options }) : ""),
    [project, draft, items, themes, options],
  );

  if (!project) return null;

  const sortedThemes = [...themes].sort((a, b) => a.order - b.order);
  const themeIds = new Set(themes.map((t) => t.id));
  const unsortedCount = items.filter((i) => !i.themeIds.some((id) => themeIds.has(id))).length;
  const nothingYet = items.length === 0 && themes.length === 0;

  const setOption = <K extends keyof BlueprintOptions>(key: K, value: BlueprintOptions[K]) =>
    setOptions((o) => ({ ...o, [key]: value }));
  const toggleTheme = (id: string, include: boolean) =>
    setOption(
      "excludedThemeIds",
      include ? options.excludedThemeIds.filter((x) => x !== id) : [...options.excludedThemeIds, id],
    );

  return (
    <div>
      <h1 className="font-display text-3xl">Vision Blueprint</h1>
      <p className="mt-2 max-w-2xl text-muted">
        A short Markdown file that sums up your themes, goals and context. Attach it in ChatGPT, Claude, Gemini or
        another AI assistant to get a reality check or a plan, without writing a prompt yourself. Every question here is
        optional.
      </p>

      {nothingYet && (
        <p className="card mt-6 bg-note p-4 text-sm">
          Your basket is empty, so the Blueprint will only hold your reflection.{" "}
          <Link href="/basket/" className="underline">
            Add notes or photos
          </Link>{" "}
          and{" "}
          <Link href="/themes/" className="underline">
            group them into themes
          </Link>{" "}
          for a fuller picture.
        </p>
      )}

      <div className="mt-8 grid gap-8 lg:grid-cols-2">
        <div className="space-y-8">
          <section aria-labelledby="reflect-heading">
            <h2 id="reflect-heading" className="font-display text-xl">
              Reflect
            </h2>
            <p className="mt-1 text-sm text-muted">
              Leave anything blank. The file will say it wasn&apos;t specified, so the AI asks instead of guessing.
            </p>
            <div className="mt-4 space-y-5">
              {REFLECTION_SECTIONS.map((s) => (
                <div key={s.key}>
                  <label htmlFor={`reflect-${s.key}`} className="label">
                    {s.prompt}
                  </label>
                  <p id={`reflect-${s.key}-hint`} className="mb-1.5 text-xs text-muted">
                    {s.hint}
                  </p>
                  <textarea
                    id={`reflect-${s.key}`}
                    aria-describedby={`reflect-${s.key}-hint`}
                    className="input min-h-20"
                    rows={s.key === "vision" ? 3 : 2}
                    maxLength={REFLECTION_MAX}
                    value={draft[s.key]}
                    onChange={(e) => edit(s.key, e.target.value)}
                    onBlur={flush}
                  />
                </div>
              ))}
            </div>
          </section>

          <section aria-labelledby="mode-heading">
            <h2 id="mode-heading" className="font-display text-xl">
              What should the AI help with?
            </h2>
            <fieldset className="mt-3 space-y-2">
              <legend className="sr-only">Type of help</legend>
              {EVALUATION_MODES.map((m) => (
                <label
                  key={m.id}
                  className={`card flex cursor-pointer gap-3 p-3 ${options.mode === m.id ? "border-accent bg-accent-soft" : ""}`}
                >
                  <input
                    type="radio"
                    name="mode"
                    value={m.id}
                    checked={options.mode === m.id}
                    onChange={() => setOption("mode", m.id)}
                    className="mt-1 accent-[var(--color-accent)]"
                  />
                  <span>
                    <span className="block text-sm font-medium">{m.label}</span>
                    <span className="block text-sm text-muted">{m.summary}</span>
                  </span>
                </label>
              ))}
            </fieldset>
          </section>

          <section aria-labelledby="include-heading">
            <h2 id="include-heading" className="font-display text-xl">
              What to include
            </h2>
            <p className="mt-1 text-sm text-muted">
              Photo file names are never included. Photos only appear by their description.
            </p>
            <fieldset className="mt-3 space-y-2">
              <legend className="sr-only">Parts of your project to include</legend>
              <Check
                id="inc-reflection"
                label="My reflection answers"
                checked={options.includeReflection}
                onChange={(v) => setOption("includeReflection", v)}
              />
              {sortedThemes.map((t) => (
                <Check
                  key={t.id}
                  id={`inc-${t.id}`}
                  label={`Theme: ${t.name}`}
                  checked={!options.excludedThemeIds.includes(t.id)}
                  onChange={(v) => toggleTheme(t.id, v)}
                />
              ))}
              {unsortedCount > 0 && (
                <Check
                  id="inc-unsorted"
                  label={`Items not in a theme (${unsortedCount})`}
                  checked={options.includeUnsorted}
                  onChange={(v) => setOption("includeUnsorted", v)}
                />
              )}
            </fieldset>
          </section>
        </div>

        <div className="lg:sticky lg:top-20 lg:self-start">
          <section aria-labelledby="preview-heading" className="card p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="preview-heading" className="font-display text-xl">
                Preview
              </h2>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className="btn"
                  onClick={() =>
                    void copyText(markdown).then((ok) =>
                      setStatus(ok ? "Blueprint copied." : "Copy didn't work here. Use Download instead."),
                    )
                  }
                >
                  Copy text
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    download(
                      new Blob([markdown], { type: "text/markdown;charset=utf-8" }),
                      blueprintFileName(project.title),
                    );
                    setStatus("Blueprint downloaded.");
                  }}
                >
                  Download .md file
                </button>
              </div>
            </div>
            <p className="mt-2 text-sm text-muted" role="status">
              {status}
            </p>
            <pre
              tabIndex={0}
              aria-label="Blueprint preview"
              className="mt-2 max-h-[60vh] overflow-auto rounded-md border border-line bg-paper p-4 font-mono text-xs leading-relaxed break-words whitespace-pre-wrap"
            >
              {markdown}
            </pre>
          </section>

          <section aria-labelledby="share-heading" className="mt-6 p-1">
            <h2 id="share-heading" className="font-medium">
              How to use it
            </h2>
            <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-muted">
              <li>Download the file and open your AI assistant.</li>
              <li>Attach the file, then paste the message below and send.</li>
            </ol>
            <div className="mt-3 rounded-md border border-line bg-surface p-3 text-sm">
              {starterMessage(options.mode)}
            </div>
            <button
              type="button"
              className="btn btn-sm mt-2"
              onClick={() =>
                void copyText(starterMessage(options.mode)).then((ok) =>
                  setStatus(ok ? "Message copied." : "Copy didn't work here. Select the text instead."),
                )
              }
            >
              Copy message
            </button>
            <p className="mt-4 text-xs text-muted">
              Dear Future makes this file in your browser and sends it nowhere. Once you upload it to an AI service,
              that service&apos;s own privacy terms apply, so read the preview first and untick anything you&apos;d
              rather keep private.
            </p>
          </section>
        </div>
      </div>

      <StepFooter back={{ href: "/finish/", label: "Back to download" }} />
    </div>
  );
}

function Check({
  id,
  label,
  checked,
  onChange,
}: {
  id: string;
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="flex items-center gap-2">
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="accent-[var(--color-accent)]"
      />
      <label htmlFor={id} className="text-sm">
        {label}
      </label>
    </div>
  );
}
