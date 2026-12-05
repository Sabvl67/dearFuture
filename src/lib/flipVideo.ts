// Record a 9:16 flip-through video of the journal, made on the device with canvas + MediaRecorder.
// Pages are drawn as a notebook turning one page at a time (like the phone view), with an optional
// page-turn sound and an optional "Made with Dear Future" line. Nothing is uploaded.
import { scheduleFlip } from "./pageSound";
import { drawBackdrop, drawWatermark, pageRect, PHONE_SIZE } from "./phoneCanvas";

export const VIDEO_TIMING = { intro: 1.1, flip: 0.85, hold: 1.5, outro: 1.2 };
const FPS = 30;

/** The best format this browser can record. MP4 first: TikTok, Instagram and iPhones all take it. */
export function videoFormat(): { mime: string; ext: "mp4" | "webm" } | null {
  if (typeof MediaRecorder === "undefined" || typeof HTMLCanvasElement === "undefined") return null;
  if (!("captureStream" in HTMLCanvasElement.prototype)) return null;
  const options: { mime: string; ext: "mp4" | "webm" }[] = [
    { mime: "video/mp4;codecs=avc1.42E01F,mp4a.40.2", ext: "mp4" },
    { mime: "video/mp4;codecs=avc1", ext: "mp4" },
    { mime: "video/mp4", ext: "mp4" },
    { mime: "video/webm;codecs=vp9,opus", ext: "webm" },
    { mime: "video/webm;codecs=vp8,opus", ext: "webm" },
    { mime: "video/webm", ext: "webm" },
  ];
  return options.find((o) => MediaRecorder.isTypeSupported(o.mime)) ?? null;
}

/** Total length in seconds for `faceCount` faces (cover + pages). */
export function videoDuration(faceCount: number, t = VIDEO_TIMING): number {
  if (faceCount <= 0) return 0;
  const turns = faceCount - 1;
  return t.intro + turns * t.flip + Math.max(0, turns - 1) * t.hold + (turns > 0 ? t.outro : 0);
}

/** Start time (seconds) of each page turn. */
export function turnTimes(faceCount: number, t = VIDEO_TIMING): number[] {
  return Array.from({ length: Math.max(0, faceCount - 1) }, (_, i) => t.intro + i * (t.flip + t.hold));
}

/**
 * What shows at time `sec`: the face on top (`index`) and, while turning, how far it has turned (0 to 1).
 * Progress is eased so the page lifts slowly, speeds up, then settles.
 */
export function frameAt(sec: number, faceCount: number, t = VIDEO_TIMING): { index: number; progress: number } {
  const starts = turnTimes(faceCount, t);
  for (let i = 0; i < starts.length; i++) {
    const s = starts[i]!;
    if (sec < s) return { index: i, progress: 0 };
    if (sec < s + t.flip) {
      const k = (sec - s) / t.flip;
      return { index: i, progress: k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2 };
    }
  }
  return { index: Math.max(0, faceCount - 1), progress: 0 };
}

const PAPER_BACK = "#f7f5ee";
const SLICES = 96;

/** Draw one frame: the next page underneath, and the current page turning around its left edge. */
function drawFrame(
  ctx: CanvasRenderingContext2D,
  faces: ImageBitmap[],
  index: number,
  progress: number,
  rect: ReturnType<typeof pageRect>,
  watermark: boolean,
) {
  const { w: W, h: H } = PHONE_SIZE;
  ctx.drawImage(backdrop(W, H), 0, 0);

  const shadow = () => {
    ctx.shadowColor = "rgba(31, 36, 33, 0.18)";
    ctx.shadowBlur = 40;
    ctx.shadowOffsetY = 14;
  };
  const under = progress > 0 ? faces[index + 1] : undefined;
  const top = faces[index]!;

  ctx.save();
  shadow();
  ctx.drawImage(under ?? top, rect.x, rect.y, rect.w, rect.h);
  ctx.restore();

  if (under) {
    // Shadow cast on the page underneath, strongest near the spine while the page is up.
    const lift = Math.sin(progress * Math.PI);
    const g = ctx.createLinearGradient(rect.x, 0, rect.x + rect.w * 0.6, 0);
    g.addColorStop(0, `rgba(0,0,0,${0.22 * lift})`);
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(rect.x, rect.y, rect.w, rect.h);

    const angle = progress * Math.PI;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const persp = rect.w * 4; // matches the on-screen book (perspective = 4 x leaf width)
    const cy = rect.y + rect.h / 2;
    const cx = rect.x + rect.w / 2;
    const front = cos > 0;
    const sliceW = top.width / SLICES;
    for (let s = 0; s < SLICES; s++) {
      const u0 = s / SLICES;
      const u1 = (s + 1) / SLICES;
      const project = (u: number) => {
        const x = rect.x + u * rect.w * cos;
        const z = u * rect.w * sin;
        const k = persp / (persp - z);
        return { x: cx + (x - cx) * k, k };
      };
      const a = project(u0);
      const b = project(u1);
      const left = Math.min(a.x, b.x);
      const width = Math.abs(b.x - a.x) + 0.6; // overlap a hair so seams don't show
      const k = (a.k + b.k) / 2;
      const h = rect.h * k;
      const y = cy - h / 2;
      if (front) ctx.drawImage(top, s * sliceW, 0, sliceW, top.height, left, y, width, h);
      else {
        ctx.fillStyle = PAPER_BACK;
        ctx.fillRect(left, y, width, h);
      }
    }
    // Shade the turning page as it tilts away from the light.
    const shade = front ? 0.35 * (1 - cos) : 0.25 * (1 + cos);
    const x0 = rect.x;
    const x1 = cx + (rect.x + rect.w * cos - cx) * (persp / (persp - rect.w * sin));
    const g2 = ctx.createLinearGradient(x0, 0, x1, 0);
    g2.addColorStop(0, `rgba(0,0,0,${shade * 0.4})`);
    g2.addColorStop(1, `rgba(0,0,0,${shade})`);
    ctx.fillStyle = g2;
    const k1 = persp / (persp - rect.w * sin);
    ctx.beginPath();
    ctx.moveTo(x0, rect.y);
    ctx.lineTo(x1, cy - (rect.h * k1) / 2);
    ctx.lineTo(x1, cy + (rect.h * k1) / 2);
    ctx.lineTo(x0, rect.y + rect.h);
    ctx.closePath();
    ctx.fill();
  }

  if (watermark) drawWatermark(ctx, W, H);
}

let backdropCache: HTMLCanvasElement | null = null;
function backdrop(w: number, h: number): HTMLCanvasElement {
  if (backdropCache?.width === w && backdropCache.height === h) return backdropCache;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  drawBackdrop(c.getContext("2d")!, w, h);
  backdropCache = c;
  return c;
}

export interface VideoOptions {
  watermark: boolean;
  sound: boolean;
  onProgress?: (share: number) => void;
}

/**
 * Record the flip-through in real time (the length of the video). `faces` are the cover then each page,
 * all the same size. Resolves with the finished video file.
 */
export async function recordFlipVideo(faces: ImageBitmap[], fileName: string, opts: VideoOptions): Promise<File> {
  const format = videoFormat();
  if (!format) throw new Error("This browser can't record video");
  if (faces.length === 0) throw new Error("Nothing to record");

  const canvas = document.createElement("canvas");
  canvas.width = PHONE_SIZE.w;
  canvas.height = PHONE_SIZE.h;
  const ctx = canvas.getContext("2d")!;
  const rect = pageRect(faces[0]!.width / faces[0]!.height);
  drawFrame(ctx, faces, 0, 0, rect, opts.watermark);

  const stream = canvas.captureStream(FPS);
  let audio: AudioContext | null = null;
  if (opts.sound && typeof AudioContext !== "undefined") {
    audio = new AudioContext();
    await audio.resume();
    const dest = audio.createMediaStreamDestination();
    for (const track of dest.stream.getAudioTracks()) stream.addTrack(track);
    const t0 = audio.currentTime + 0.05;
    for (const at of turnTimes(faces.length)) scheduleFlip(audio, dest, t0 + at, 0.6);
  }

  const recorder = new MediaRecorder(stream, { mimeType: format.mime, videoBitsPerSecond: 8_000_000 });
  const chunks: Blob[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data.size) chunks.push(e.data);
  };
  const stopped = new Promise<void>((resolve, reject) => {
    recorder.onstop = () => resolve();
    recorder.onerror = () => reject(new Error("Recording failed"));
  });

  const total = videoDuration(faces.length);
  recorder.start(250);
  const start = performance.now();
  await new Promise<void>((resolve) => {
    const tick = () => {
      const sec = (performance.now() - start) / 1000;
      const { index, progress } = frameAt(sec, faces.length);
      drawFrame(ctx, faces, index, progress, rect, opts.watermark);
      opts.onProgress?.(Math.min(1, sec / total));
      if (sec >= total) resolve();
      else requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  recorder.stop();
  await stopped;
  stream.getTracks().forEach((t) => t.stop());
  await audio?.close();

  const type = format.mime.split(";")[0]!;
  return new File([new Blob(chunks, { type })], `${fileName}.${format.ext}`, { type });
}
