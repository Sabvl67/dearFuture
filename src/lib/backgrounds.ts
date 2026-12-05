// Page backgrounds: soft mesh gradients, presets, and palettes pulled from the user's own photos.
// A mesh is a base color plus four large, soft color blobs. The same blob maths drives the CSS on screen
// and the canvas used for the PDF, so both look the same.
import type { MeshBackground } from "./types";

/** Base color plus four blob colors. */
export const MESH_COLORS = 5;

export interface MeshPreset {
  id: string;
  label: string;
  colors: string[];
}

/** Calm, low-saturation presets. Every color is light enough for dark text and photos to sit on. */
export const MESH_PRESETS: MeshPreset[] = [
  { id: "morning", label: "Morning mist", colors: ["#f5f3ee", "#dde6ea", "#efe3d6", "#e3eadf", "#f1e6e1"] },
  { id: "golden", label: "Golden hour", colors: ["#fbf4e8", "#f2d7ae", "#efc7aa", "#f6e5c3", "#e8d0b0"] },
  { id: "ocean", label: "Ocean", colors: ["#eef3f5", "#bcd4dd", "#d7e5e8", "#a9c3cd", "#e1ebee"] },
  { id: "forest", label: "Forest", colors: ["#eff2eb", "#c6d3bf", "#dfe6d5", "#b2c2ab", "#e6ebdf"] },
  { id: "sunset", label: "Sunset", colors: ["#fbf0ea", "#f0c8b6", "#f4dbc5", "#e3b8b0", "#f6e5da"] },
  { id: "sand", label: "Sand", colors: ["#f7f2ea", "#e6d9c4", "#eee5d4", "#d9cbb3", "#f2ebdf"] },
  { id: "sage-sky", label: "Sage and sky", colors: ["#f2f5f2", "#cddbd0", "#d3e1ea", "#e2eae1", "#e7eef2"] },
  { id: "clay", label: "Clay", colors: ["#f8f0ec", "#e8d1c8", "#f0e1d7", "#d9c0b4", "#f4e8e2"] },
  { id: "lilac", label: "Lilac haze", colors: ["#f4f3f5", "#dcd8e3", "#e7e2e6", "#d3dae4", "#efebee"] },
  { id: "citrus", label: "Citrus", colors: ["#fbf9ee", "#efe6b8", "#e3ebc8", "#f3deb4", "#f7f1db"] },
];

export interface Blob {
  /** Center, as fractions of page width and height. */
  x: number;
  y: number;
  /** Radii, as fractions of page width and height. */
  rx: number;
  ry: number;
}

/** Small seeded random generator so a seed always gives the same mesh on screen, in thumbnails and in the PDF. */
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Starting spots, one per corner area, so the color spreads over the whole page. */
const ANCHORS: [number, number][] = [
  [0.15, 0.12],
  [0.88, 0.2],
  [0.12, 0.85],
  [0.85, 0.88],
];

/** Blob layout for a seed. `aspect` is page width / height, so blobs stay round on any page shape. */
export function meshBlobs(seed: number, aspect: number): Blob[] {
  const rand = mulberry32(seed);
  return ANCHORS.map(([ax, ay]) => {
    const x = clamp01(ax + (rand() - 0.5) * 0.4);
    const y = clamp01(ay + (rand() - 0.5) * 0.4);
    // Radius as a fraction of the page width; the height radius follows from the aspect.
    const r = 0.6 + rand() * 0.35;
    return { x, y, rx: r, ry: r * aspect };
  });
}

/** Ruling over a mesh: a see-through ink so dots and lines show on any tint. Same values in the PDF. */
export const MESH_RULE_RGB: [number, number, number] = [45, 42, 35];
export const MESH_RULE_OPACITY = 0.16;
export const MESH_RULE_COLOR = `rgba(${MESH_RULE_RGB.join(",")},${MESH_RULE_OPACITY})`;

/** Alpha falloff from the blob center outwards. Shared by CSS and canvas. */
export const BLOB_STOPS: [number, number][] = [
  [0, 1],
  [0.35, 0.75],
  [0.7, 0.25],
  [1, 0],
];

/** CSS background for a mesh, layered over its base color. */
export function meshCss(bg: MeshBackground, aspect: number): string {
  const blobs = meshBlobs(bg.seed, aspect);
  const layers = blobs.map((b, i) => {
    const [r, g, bl] = hexToRgb(colorAt(bg, i + 1));
    const stops = BLOB_STOPS.map(([at, a]) => `rgba(${r},${g},${bl},${a}) ${at * 100}%`).join(", ");
    return `radial-gradient(${pct(b.rx)} ${pct(b.ry)} at ${pct(b.x)} ${pct(b.y)}, ${stops})`;
  });
  // CSS lists the top layer first; canvas draws the first blob first. Reverse so they match.
  return `${layers.reverse().join(", ")}, ${colorAt(bg, 0)}`;
}

/** Paint a mesh onto a canvas context of size w by h. Used for the PDF. */
export function paintMesh(ctx: CanvasRenderingContext2D, bg: MeshBackground, w: number, h: number) {
  ctx.fillStyle = colorAt(bg, 0);
  ctx.fillRect(0, 0, w, h);
  meshBlobs(bg.seed, w / h).forEach((b, i) => {
    const [r, g, bl] = hexToRgb(colorAt(bg, i + 1));
    ctx.save();
    ctx.translate(b.x * w, b.y * h);
    ctx.scale(b.rx * w, b.ry * h);
    const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    for (const [at, a] of BLOB_STOPS) grad.addColorStop(at, `rgba(${r},${g},${bl},${a})`);
    ctx.fillStyle = grad;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  });
}

export const presetMesh = (preset: MeshPreset, seed = 1): MeshBackground => ({
  kind: "mesh",
  colors: [...preset.colors],
  seed,
});

/** A new seed for "Shuffle". Kept to 31 bits so it survives JSON and backups. */
export const newSeed = () => Math.floor(Math.random() * 0x7fffffff);

// ---------- Colors from photos ----------

/**
 * The main colors in a set of RGBA pixels, most common first.
 * Pixels are grouped into coarse buckets; near-identical colors are merged so the palette has variety.
 * Slightly favors colorful buckets so a blue sky beats a grey wall of the same size.
 */
export function extractPalette(pixels: Uint8ClampedArray | number[], count = 5): string[] {
  const buckets = new Map<number, { n: number; r: number; g: number; b: number }>();
  for (let i = 0; i + 3 < pixels.length; i += 4) {
    if ((pixels[i + 3] ?? 0) < 128) continue; // transparent
    const r = pixels[i] ?? 0;
    const g = pixels[i + 1] ?? 0;
    const b = pixels[i + 2] ?? 0;
    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
    const bucket = buckets.get(key);
    if (bucket) {
      bucket.n++;
      bucket.r += r;
      bucket.g += g;
      bucket.b += b;
    } else buckets.set(key, { n: 1, r, g, b });
  }
  const ranked = [...buckets.values()]
    .map((k) => {
      const rgb: RGB = [k.r / k.n, k.g / k.n, k.b / k.n];
      return { rgb, score: k.n * (1 + 1.5 * saturation(rgb)) };
    })
    .sort((a, b) => b.score - a.score);

  const picked: RGB[] = [];
  for (const min of [60, 35, 15]) {
    for (const { rgb } of ranked) {
      if (picked.length >= count) break;
      if (picked.every((p) => distance(p, rgb) >= min)) picked.push(rgb);
    }
    if (picked.length >= count) break;
  }
  return picked.map(rgbToHex);
}

/**
 * Turn raw photo colors into a soft mesh: every color is mixed toward warm white so the page stays calm and
 * readable, and the lightest becomes the base.
 */
export function meshFromPalette(palette: string[], seed = 1): MeshBackground | null {
  if (!palette.length) return null;
  const soft = palette.map((c) => mix(c, PAPER_WHITE, 0.55));
  const lightest = [...soft].sort((a, b) => lightness(b) - lightness(a))[0] ?? PAPER_WHITE;
  const base = mix(lightest, PAPER_WHITE, 0.6);
  const blobs = Array.from({ length: MESH_COLORS - 1 }, (_, i) => soft[i % soft.length] ?? PAPER_WHITE);
  return { kind: "mesh", colors: [base, ...blobs], seed };
}

// ---------- Small color helpers ----------

const PAPER_WHITE = "#fdfcf8";

/** Color `i` of a mesh. Validated data always has five; fall back to paper white just in case. */
const colorAt = (bg: MeshBackground, i: number) => bg.colors[i] ?? bg.colors[0] ?? PAPER_WHITE;

type RGB = [number, number, number];

export const isHex = (v: unknown): v is string => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);

function hexToRgb(hex: string): RGB {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToHex([r, g, b]: RGB): string {
  return `#${[r, g, b]
    .map((v) =>
      Math.round(Math.min(255, Math.max(0, v)))
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
}

/** Mix `a` toward `b` by `t` (0 keeps a, 1 gives b). */
export function mix(a: string, b: string, t: number): string {
  const x = hexToRgb(a);
  const y = hexToRgb(b);
  return rgbToHex([x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t]);
}

/** Relative luminance (WCAG), 0 to 1. */
export function lightness(hex: string): number {
  const lin = (v: number) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  const [r, g, b] = hexToRgb(hex);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function saturation([r, g, b]: RGB): number {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  return max === 0 ? 0 : (max - min) / max;
}

const distance = (a: RGB, b: RGB) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const pct = (v: number) => `${+(v * 100).toFixed(2)}%`;

// ---------- Browser only ----------

/** Pixels sampled per photo edge. Tiny on purpose: colors, not detail. */
const SAMPLE_PX = 48;

/**
 * Read a small, downscaled copy of each photo and return the main colors across all of them.
 * Runs on local thumbnails, so nothing leaves the device. Photos that fail to load are skipped.
 */
export async function photoPalette(urls: string[], count = 5): Promise<string[]> {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SAMPLE_PX;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return [];
  const all: number[] = [];
  for (const url of urls.slice(0, 24)) {
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      ctx.clearRect(0, 0, SAMPLE_PX, SAMPLE_PX);
      ctx.drawImage(img, 0, 0, SAMPLE_PX, SAMPLE_PX);
      const data = ctx.getImageData(0, 0, SAMPLE_PX, SAMPLE_PX).data;
      for (let i = 0; i < data.length; i++) all.push(data[i] ?? 0);
    } catch {
      // skip unreadable photos
    }
  }
  canvas.width = canvas.height = 0;
  return extractPalette(all, count);
}
