// Turn journal pages into PNG files for photo carousels (TikTok, Reels) or keeping.
// Pages are drawn by the same React components as the screen, captured with html-to-image.
import { zipSync } from "fflate";
import { toBlob } from "html-to-image";
import type { ReactNode } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";

/** 9:16, the size TikTok and Instagram suggest for photo posts. */
export const PHONE_SIZE = { w: 1080, h: 1920 };
const PHONE_BG = "#fafaf7";
const EXPORT_IMAGE_MAX = 2000;

const isSafari = () =>
  typeof navigator !== "undefined" && /^((?!chrome|android|crios|fxios).)*safari/i.test(navigator.userAgent);

/** Draw `node` off screen in a box of width x height CSS px and capture it as a PNG. */
export async function renderToPng(node: ReactNode, width: number, height: number, pixelRatio: number): Promise<Blob> {
  const host = document.createElement("div");
  host.setAttribute("aria-hidden", "true");
  Object.assign(host.style, { position: "fixed", left: "-100000px", top: "0", pointerEvents: "none" });
  document.body.appendChild(host);
  const root = createRoot(host);
  try {
    flushSync(() =>
      root.render(
        <div
          style={{
            position: "relative",
            width,
            height,
            overflow: "hidden",
            containerType: "inline-size",
            background: "#fff",
          }}
        >
          {node}
        </div>,
      ),
    );
    const el = host.firstElementChild as HTMLElement;
    await Promise.all(Array.from(el.querySelectorAll("img")).map((img) => img.decode().catch(() => undefined)));
    await document.fonts.ready;
    const opts = { width, height, pixelRatio, cacheBust: false };
    // Safari often leaves images out of the first capture.
    if (isSafari()) await toBlob(el, opts);
    const blob = await toBlob(el, opts);
    if (!blob) throw new Error("Capture returned nothing");
    return blob;
  } finally {
    root.unmount();
    host.remove();
  }
}

/** Center a page image on a 1080x1920 canvas with a soft shadow. */
export async function fitToPhone(page: Blob): Promise<Blob> {
  const bmp = await createImageBitmap(page);
  const canvas = document.createElement("canvas");
  canvas.width = PHONE_SIZE.w;
  canvas.height = PHONE_SIZE.h;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = PHONE_BG;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  // Leave room top and bottom for the app's own buttons and caption.
  const scale = Math.min((PHONE_SIZE.w - 2 * 72) / bmp.width, (PHONE_SIZE.h - 2 * 240) / bmp.height);
  const w = Math.round(bmp.width * scale);
  const h = Math.round(bmp.height * scale);
  ctx.shadowColor = "rgba(31, 36, 33, 0.18)";
  ctx.shadowBlur = 40;
  ctx.shadowOffsetY = 14;
  ctx.drawImage(bmp, (PHONE_SIZE.w - w) / 2, (PHONE_SIZE.h - h) / 2, w, h);
  bmp.close();
  return canvasToPng(canvas);
}

/** A smaller copy of a large photo, so captures stay fast and don't run out of memory on phones. */
export async function downscaleForExport(blob: Blob): Promise<Blob> {
  const bmp = await createImageBitmap(blob);
  const scale = Math.min(1, EXPORT_IMAGE_MAX / Math.max(bmp.width, bmp.height));
  if (scale === 1) {
    bmp.close();
    return blob;
  }
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("toBlob failed"))), "image/jpeg", 0.92),
  );
}

function canvasToPng(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("toBlob failed"))), "image/png"),
  );
}

export async function zipFiles(files: File[]): Promise<Blob> {
  const entries: Record<string, Uint8Array> = {};
  for (const f of files) entries[f.name] = new Uint8Array(await f.arrayBuffer());
  // PNGs are already compressed, so store them as they are.
  return new Blob([zipSync(entries, { level: 0 }) as BlobPart], { type: "application/zip" });
}

export function canShareFiles(files: File[]): boolean {
  return typeof navigator !== "undefined" && typeof navigator.canShare === "function" && navigator.canShare({ files });
}

/** File names that sort in reading order: dear-future-my-2027-vision-01-cover.png, ...-02.png */
export function pageFileNames(title: string, count: number): string[] {
  const slug =
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "journal";
  const pad = (n: number) => String(n).padStart(2, "0");
  return Array.from({ length: count }, (_, i) => `dear-future-${slug}-${pad(i + 1)}${i === 0 ? "-cover" : ""}.png`);
}
