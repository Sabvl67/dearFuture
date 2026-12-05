"use client";
// Page background: plain paper, a preset mesh gradient, custom colors, or colors matched to the user's photos.
import { useRef, useState } from "react";
import {
  MESH_PRESETS,
  meshCss,
  meshFromPalette,
  newSeed,
  photoPalette,
  presetMesh,
  type MeshPreset,
} from "@/lib/backgrounds";
import { PAGE_COLOR } from "@/lib/journal";
import type { MeshBackground } from "@/lib/types";

const COLOR_LABELS = ["Base", "Top left", "Top right", "Bottom left", "Bottom right"];

const sameColors = (a: MeshBackground | null, p: MeshPreset) =>
  !!a && a.colors.length === p.colors.length && a.colors.every((c, i) => c.toLowerCase() === p.colors[i]);

export function BackgroundPicker({
  value,
  aspect,
  photoUrls,
  pageCount,
  onPreview,
  onChange,
  onApplyAll,
}: {
  value: MeshBackground | null;
  /** Page width / height, so swatches look like the page. */
  aspect: number;
  /** Thumbnails to match colors from: this page's photos, or the whole basket when the page has none. */
  photoUrls: string[];
  pageCount: number;
  /** Show a change without saving it, used while a color picker is open. */
  onPreview: (bg: MeshBackground | null) => void;
  onChange: (bg: MeshBackground | null) => void;
  onApplyAll: () => void;
}) {
  const [matched, setMatched] = useState<string[] | null>(null);
  const [matching, setMatching] = useState(false);
  const [status, setStatus] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  async function match() {
    setMatching(true);
    setStatus("");
    try {
      const palette = await photoPalette(photoUrls);
      const mesh = meshFromPalette(palette, value?.seed ?? newSeed());
      if (!mesh) {
        setStatus("Couldn't read colors from these photos. Try another page or add a photo first.");
        return;
      }
      setMatched(palette);
      onChange(mesh);
      setStatus(`Matched to ${photoUrls.length} photo${photoUrls.length === 1 ? "" : "s"}.`);
    } finally {
      setMatching(false);
    }
  }

  // Color pickers fire on every drag step. Show each step, save once the user pauses.
  function editColor(i: number, hex: string) {
    if (!value) return;
    const next = { ...value, colors: value.colors.map((c, j) => (j === i ? hex : c)) };
    onPreview(next);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => onChange(next), 400);
  }

  const swatch = "aspect-[3/4] w-full rounded-md border transition-colors";
  const ring = (on: boolean) => (on ? "border-accent ring-2 ring-accent" : "border-line hover:border-muted");

  return (
    <fieldset className="space-y-3">
      <legend className="label">Background</legend>
      <div className="grid grid-cols-6 gap-1.5">
        <button
          type="button"
          className={`${swatch} ${ring(!value)}`}
          style={{ background: PAGE_COLOR }}
          aria-pressed={!value}
          aria-label="Plain paper background"
          title="Plain paper"
          onClick={() => onChange(null)}
        />
        {MESH_PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            className={`${swatch} ${ring(sameColors(value, p))}`}
            style={{ background: meshCss(presetMesh(p, value?.seed ?? 1), aspect) }}
            aria-pressed={sameColors(value, p)}
            aria-label={`${p.label} gradient background`}
            title={p.label}
            onClick={() => onChange(presetMesh(p, value?.seed ?? 1))}
          />
        ))}
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          className="btn btn-sm"
          onClick={() => void match()}
          disabled={matching || photoUrls.length === 0}
          title={photoUrls.length === 0 ? "Add a photo first" : undefined}
        >
          {matching ? "Reading colors…" : "Match my photos"}
        </button>
        <button
          type="button"
          className="btn btn-sm"
          disabled={!value}
          onClick={() => value && onChange({ ...value, seed: newSeed() })}
        >
          Shuffle the blend
        </button>
      </div>
      <p className="text-xs text-muted" role="status" aria-live="polite">
        {status}
      </p>

      {matched && matched.length > 0 && (
        <div>
          <p className="text-xs text-muted">Colors from your photos</p>
          <ul className="mt-1 flex gap-1" aria-label="Colors from your photos">
            {matched.map((c) => (
              <li key={c} className="h-5 flex-1 rounded-sm border border-line" style={{ background: c }} title={c}>
                <span className="sr-only">{c}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {value && (
        <details className="text-sm">
          <summary className="cursor-pointer text-xs font-medium">Edit colors</summary>
          <div className="mt-2 grid grid-cols-5 gap-1.5">
            {value.colors.map((c, i) => (
              <label key={i} className="flex flex-col items-center gap-1 text-[10px] text-muted">
                <input
                  type="color"
                  value={c}
                  onChange={(e) => editColor(i, e.target.value)}
                  className="h-8 w-full cursor-pointer rounded-sm border border-line bg-surface"
                />
                {COLOR_LABELS[i]}
              </label>
            ))}
          </div>
        </details>
      )}

      {pageCount > 1 && (
        <button type="button" className="btn btn-sm w-full" onClick={onApplyAll}>
          Use this background on every page
        </button>
      )}
    </fieldset>
  );
}
