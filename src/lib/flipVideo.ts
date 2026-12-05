// A 1080x1920 flip-through video of the journal, made on the device.
// Each page is drawn on a canvas with a page-turn effect, and MediaRecorder records the canvas.
// No screen sharing is needed, so it works the same on phones and computers.
import { easeInOut } from "@/lib/flipbook";
import { PHONE_SIZE } from "@/lib/pageImages";

export const VIDEO_FPS = 30;
const BG = "#fafaf7";
const PAPER_BACK = "#f4f2ed";
const COVER_BACK = "#efece4";

export interface Timing {
  /** Seconds the first face (the cover) stays still. */
  first: number;
  /** Seconds each page stays still before the next turn. */
  hold: number;
  /** Seconds one page turn takes. */
  turn: number;
  /** Seconds the last page stays still at the end. */
  last: number;
}

/** A calm pace that keeps long journals under about a minute. */
export function videoTiming(faceCount: number): Timing {
  const turns = Math.max(0, faceCount - 1);
  return { first: 1.2, hold: turns > 12 ? 1.1 : 1.6, turn: 0.9, last: 2.2 };
}

export function videoDuration(faceCount: number, t: Timing = videoTiming(faceCount)): number {
  const turns = Math.max(0, faceCount - 1);
  if (turns === 0) return t.first + t.last;
  return t.first + turns * t.turn + (turns - 1) * t.hold + t.last;
}

/** Start time, in seconds, of each page turn. */
export function turnStarts(faceCount: number, t: Timing = videoTiming(faceCount)): number[] {
  return Array.from({ length: Math.max(0, faceCount - 1) }, (_, i) => t.first + i * (t.turn + t.hold));
}

/** What shows at `time`: the face on top, and a turn in progress (0 to 1) if there is one. */
export function frameAt(time: number, faceCount: number, t: Timing = videoTiming(faceCount)) {
  const starts = turnStarts(faceCount, t);
  for (let i = 0; i < starts.length; i++) {
    const s = starts[i]!;
    if (time < s) return { face: i, turn: null };
    if (time < s + t.turn) return { face: i, turn: easeInOut((time - s) / t.turn) };
  }
  return { face: Math.max(0, faceCount - 1), turn: null };
}

/**
 * Where a vertical line on a turning page lands on screen. The page turns around its left edge.
 * `u` is how far across the page (0 at the spine, 1 at the outer edge), `angle` is 0 (flat) to PI (turned).
 * Returns the x offset from the spine and the height scale, with perspective like the on-screen book.
 */
export function project(u: number, angle: number, width: number) {
  const distance = width * 4;
  const x = u * width * Math.cos(angle);
  const z = u * width * Math.sin(angle);
  const scale = distance / (distance - z);
  return { x: x * scale, scale };
}

/** The best video type this browser can record. MP4 first, since every app takes it. */
export function pickVideoType(isSupported: (type: string) => boolean, withAudio = false): string | null {
  const types = withAudio
    ? [
        "video/mp4;codecs=avc1.42E01E,mp4a.40.2",
        "video/mp4",
        "video/webm;codecs=vp9,opus",
        "video/webm;codecs=vp8,opus",
        "video/webm",
      ]
    : ["video/mp4;codecs=avc1.42E01E", "video/mp4", "video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"];
  return types.find((type) => isSupported(type)) ?? null;
}

export function canRecordVideo(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof MediaRecorder !== "undefined" &&
    typeof HTMLCanvasElement.prototype.captureStream === "function" &&
    pickVideoType((t) => MediaRecorder.isTypeSupported(t)) !== null
  );
}

interface Layout {
  x: number;
  y: number;
  w: number;
  h: number;
}

function pageLayout(face: ImageBitmap): Layout {
  // Same framing as the phone images: room above and below for TikTok's own buttons and caption.
  const scale = Math.min((PHONE_SIZE.w - 2 * 72) / face.width, (PHONE_SIZE.h - 2 * 240) / face.height);
  const w = Math.round(face.width * scale);
  const h = Math.round(face.height * scale);
  return { x: Math.round((PHONE_SIZE.w - w) / 2), y: Math.round((PHONE_SIZE.h - h) / 2), w, h };
}

/** Draw one frame. `faces[0]` is the cover. */
export function drawFrame(ctx: CanvasRenderingContext2D, faces: ImageBitmap[], time: number) {
  const { face, turn } = frameAt(time, faces.length);
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, PHONE_SIZE.w, PHONE_SIZE.h);
  const top = faces[face]!;
  const box = pageLayout(top);

  const flat = (img: ImageBitmap) => {
    ctx.save();
    ctx.shadowColor = "rgba(31, 36, 33, 0.18)";
    ctx.shadowBlur = 40;
    ctx.shadowOffsetY = 14;
    ctx.drawImage(img, box.x, box.y, box.w, box.h);
    ctx.restore();
  };

  if (turn === null) {
    flat(top);
    return;
  }

  // The next page waits underneath, shaded where the turning page still covers it.
  flat(faces[face + 1]!);
  const angle = turn * Math.PI;
  const edge = project(1, angle, box.w).x;
  if (edge > 0) {
    const shade = ctx.createLinearGradient(box.x + edge, 0, box.x + edge + 60, 0);
    shade.addColorStop(0, `rgba(0, 0, 0, ${0.18 * Math.sin(angle)})`);
    shade.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = shade;
    ctx.fillRect(box.x + edge, box.y, Math.min(60, box.w - edge), box.h);
  }

  // The turning page, drawn as thin vertical strips so it narrows with perspective.
  const strips = 72;
  const showingBack = angle > Math.PI / 2;
  const cy = box.y + box.h / 2;
  const lift = Math.sin(angle);
  for (let i = 0; i < strips; i++) {
    const u0 = i / strips;
    const u1 = (i + 1) / strips;
    const a = project(u0, angle, box.w);
    const b = project(u1, angle, box.w);
    const left = box.x + Math.min(a.x, b.x);
    const width = Math.abs(b.x - a.x) + 0.8; // a hair of overlap hides seams
    const h = box.h * ((a.scale + b.scale) / 2);
    const y = cy - h / 2;
    if (showingBack) {
      ctx.fillStyle = face === 0 ? COVER_BACK : PAPER_BACK;
      ctx.fillRect(left, y, width, h);
    } else {
      const sx = u0 * top.width;
      ctx.drawImage(top, sx, 0, top.width / strips + 0.5, top.height, left, y, width, h);
    }
    // Darker toward the spine as the page lifts, like the on-screen book.
    ctx.fillStyle = `rgba(0, 0, 0, ${(0.22 * lift * (1 - (u0 + u1) / 2)).toFixed(3)})`;
    ctx.fillRect(left, y, width, h);
  }
}

export interface RecordOptions {
  faces: ImageBitmap[];
  canvas: HTMLCanvasElement;
  /** Extra audio to include, such as the page-turn sounds. */
  audio?: MediaStream | null;
  /** Called at the start of each page turn, for sound effects. */
  onTurn?: () => void;
  onProgress?: (fraction: number) => void;
  signal?: AbortSignal;
}

/** Plays the flip-through on `canvas` in real time while recording it. Resolves with the video file data. */
export function recordFlipVideo({ faces, canvas, audio, onTurn, onProgress, signal }: RecordOptions): Promise<Blob> {
  canvas.width = PHONE_SIZE.w;
  canvas.height = PHONE_SIZE.h;
  const ctx = canvas.getContext("2d")!;
  drawFrame(ctx, faces, 0);

  const stream = canvas.captureStream(VIDEO_FPS);
  audio?.getAudioTracks().forEach((track) => stream.addTrack(track));
  const type = pickVideoType((t) => MediaRecorder.isTypeSupported(t), stream.getAudioTracks().length > 0);
  if (!type) return Promise.reject(new Error("No supported video type"));
  const recorder = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 8_000_000 });
  const chunks: Blob[] = [];
  recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);

  const total = videoDuration(faces.length);
  const starts = turnStarts(faces.length);
  let nextTurn = 0;

  return new Promise((resolve, reject) => {
    let raf = 0;
    const stopTracks = () => stream.getVideoTracks().forEach((t) => t.stop());
    recorder.onstop = () => {
      stopTracks();
      if (signal?.aborted) reject(new DOMException("Stopped", "AbortError"));
      else resolve(new Blob(chunks, { type: recorder.mimeType.split(";")[0] || type.split(";")[0] }));
    };
    recorder.onerror = () => {
      cancelAnimationFrame(raf);
      stopTracks();
      reject(new Error("Recording failed"));
    };
    signal?.addEventListener("abort", () => {
      cancelAnimationFrame(raf);
      if (recorder.state !== "inactive") recorder.stop();
    });

    recorder.start(1000);
    const start = performance.now();
    const tick = (now: number) => {
      const time = (now - start) / 1000;
      while (nextTurn < starts.length && time >= starts[nextTurn]!) {
        nextTurn++;
        onTurn?.();
      }
      drawFrame(ctx, faces, Math.min(time, total));
      onProgress?.(Math.min(1, time / total));
      if (time < total) raf = requestAnimationFrame(tick);
      else recorder.stop();
    };
    raf = requestAnimationFrame(tick);
  });
}

export function videoExtension(mime: string): "mp4" | "webm" {
  return mime.includes("mp4") ? "mp4" : "webm";
}
