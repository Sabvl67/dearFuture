// Shared drawing for 9:16 exports (photo-carousel images and the flip-through video):
// the soft mesh backdrop from the website, and the optional "Made with Dear Future" line.

export const PHONE_SIZE = { w: 1080, h: 1920 };

/** Same blend as `.mesh` in globals.css: sage, sand, mist and clay over warm paper. */
const MESH: { x: number; y: number; r: number; color: string }[] = [
  { x: 0.08, y: 0.12, r: 0.62, color: "211 225 212" },
  { x: 0.92, y: 0.06, r: 0.6, color: "236 225 202" },
  { x: 0.84, y: 0.82, r: 0.66, color: "210 223 233" },
  { x: 0.18, y: 0.94, r: 0.58, color: "240 221 207" },
];

export function drawBackdrop(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.fillStyle = "#f6f3ec";
  ctx.fillRect(0, 0, w, h);
  const span = Math.max(w, h);
  for (const m of MESH) {
    const g = ctx.createRadialGradient(m.x * w, m.y * h, 0, m.x * w, m.y * h, m.r * span);
    g.addColorStop(0, `rgb(${m.color} / 0.95)`);
    g.addColorStop(1, `rgb(${m.color} / 0)`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }
}

/** The display font the site loaded, so canvas text matches the headings. Falls back to Georgia. */
export function displayFont(): string {
  if (typeof document === "undefined") return "Georgia, serif";
  const v = getComputedStyle(document.documentElement).getPropertyValue("--font-display-face").trim();
  return v ? `${v}, Georgia, serif` : "Georgia, serif";
}

export function drawWatermark(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.save();
  ctx.shadowColor = "transparent";
  ctx.fillStyle = "rgb(28 31 29 / 0.55)";
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.font = `italic ${Math.round(w * 0.034)}px ${displayFont()}`;
  ctx.fillText("Made with Dear Future", w / 2, h - Math.round(h * 0.07));
  ctx.restore();
}

/** Where a page of the given aspect (w / h) sits on the phone canvas, leaving room for TikTok's buttons. */
export function pageRect(aspect: number, w = PHONE_SIZE.w, h = PHONE_SIZE.h) {
  const maxW = w - 2 * Math.round(w * 0.085);
  const maxH = h - 2 * Math.round(h * 0.135);
  const pw = Math.min(maxW, maxH * aspect);
  const ph = pw / aspect;
  return { x: Math.round((w - pw) / 2), y: Math.round((h - ph) / 2 - h * 0.015), w: Math.round(pw), h: Math.round(ph) };
}
