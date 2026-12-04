// Browser-side image handling: validation, hashing, size reading and thumbnails.

export const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"] as const;
export const ACCEPT_ATTR = ACCEPTED_TYPES.join(",");
export const MAX_FILE_BYTES = 10 * 1024 * 1024;
export const MAX_ITEMS = 200;
const THUMB_MAX = 480;

export type ValidationResult = { ok: true } | { ok: false; reason: string };

export function validateFile(file: { name: string; type: string; size: number }): ValidationResult {
  if (!(ACCEPTED_TYPES as readonly string[]).includes(file.type)) {
    return { ok: false, reason: `${file.name}: only JPEG, PNG, WebP and GIF images are supported.` };
  }
  if (file.size > MAX_FILE_BYTES) {
    const mb = (file.size / 1024 / 1024).toFixed(1);
    return { ok: false, reason: `${file.name} is ${mb} MB. The limit is 10 MB per photo.` };
  }
  if (file.size === 0) return { ok: false, reason: `${file.name} is empty.` };
  return { ok: true };
}

export async function sha256(blob: Blob): Promise<string> {
  const buf = await blob.arrayBuffer();
  const digest = await crypto.subtle.digest("SHA-256", buf);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function decode(blob: Blob): Promise<ImageBitmap> {
  try {
    return await createImageBitmap(blob);
  } catch {
    throw new Error("This file could not be read as an image. It may be damaged.");
  }
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not encode image."))), type, quality),
  );
}

/** Small JPEG preview for the UI. Originals are kept untouched for printing. */
export async function makeThumbnail(bitmap: ImageBitmap): Promise<Blob> {
  const scale = Math.min(1, THUMB_MAX / Math.max(bitmap.width, bitmap.height));
  const w = Math.max(1, Math.round(bitmap.width * scale));
  const h = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not available in this browser.");
  // White behind transparent PNGs so they don't turn black as JPEG.
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(bitmap, 0, 0, w, h);
  return canvasToBlob(canvas, "image/jpeg", 0.82);
}

/**
 * Crop an image to fill a box (like CSS object-fit: cover) and return a JPEG.
 * Used for PDF export, so the output is capped to keep memory reasonable on phones.
 */
export async function coverCrop(blob: Blob, boxW: number, boxH: number, maxPx: number): Promise<Blob> {
  const bitmap = await decode(blob);
  try {
    const boxRatio = boxW / boxH;
    const imgRatio = bitmap.width / bitmap.height;
    let sw = bitmap.width;
    let sh = bitmap.height;
    if (imgRatio > boxRatio) sw = sh * boxRatio;
    else sh = sw / boxRatio;
    const sx = (bitmap.width - sw) / 2;
    const sy = (bitmap.height - sh) / 2;
    // Never upscale beyond the source, never exceed maxPx on the long side.
    const scale = Math.min(1, maxPx / Math.max(sw, sh));
    const outW = Math.max(1, Math.round(sw * scale));
    const outH = Math.max(1, Math.round(sh * scale));
    const canvas = document.createElement("canvas");
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas is not available in this browser.");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, outW, outH);
    ctx.drawImage(bitmap, sx, sy, sw, sh, 0, 0, outW, outH);
    const out = await canvasToBlob(canvas, "image/jpeg", 0.9);
    canvas.width = canvas.height = 0; // release memory early on mobile
    return out;
  } finally {
    bitmap.close();
  }
}
