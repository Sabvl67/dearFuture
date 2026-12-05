// Small sound effects made with the Web Audio API, so there are no audio files to download.
// Sounds are on by default; the choice is kept in localStorage on this device only.
import { useSyncExternalStore } from "react";

export type SoundName = "flip" | "pop" | "rustle" | "drop";

const STORAGE_KEY = "dear-future-sound";
const listeners = new Set<() => void>();

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let noise: AudioBuffer | null = null;
let capture: MediaStreamAudioDestinationNode | null = null;
let lastRustle = 0;

function readOn(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) !== "off";
  } catch {
    return true;
  }
}

export function isSoundOn(): boolean {
  return typeof window !== "undefined" && readOn();
}

export function setSoundOn(on: boolean) {
  try {
    if (on) localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, "off");
  } catch {
    // Private mode can block storage. The choice then lasts only for this page.
  }
  memo = on;
  listeners.forEach((l) => l());
  if (on) unlockAudio();
}

let memo: boolean | null = null;
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
const snapshot = () => (memo ??= readOn());

export function useSoundOn(): boolean {
  return useSyncExternalStore(subscribe, snapshot, () => true);
}

function audio(): AudioContext | null {
  if (typeof window === "undefined" || !window.AudioContext) return null;
  if (!ctx) {
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = 0.7;
    master.connect(ctx.destination);
    // One second of white noise, reused by every paper sound.
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === "suspended") void ctx.resume().catch(() => undefined);
  return ctx;
}

/** Browsers only start audio after a tap or key press. Call from an input handler to get ready early. */
export function unlockAudio() {
  if (isSoundOn()) audio();
}

/** Play a sound now, or `delay` seconds from now. Does nothing when sound is off. */
export function playSound(name: SoundName, delay = 0) {
  if (!isSoundOn()) return;
  const c = audio();
  if (!c || !master || !noise || c.state === "closed") return;
  const t = c.currentTime + delay;
  if (name === "flip") flip(c, t);
  else if (name === "pop") pop(c, t);
  else if (name === "drop") drop(c, t);
  else {
    // Dragging fires many events; keep the rustle light.
    const now = performance.now();
    if (now - lastRustle < 110) return;
    lastRustle = now;
    rustle(c, t);
  }
}

/**
 * Send the sound effects into a stream too, so a recording can include them.
 * Returns null when sound is off or audio isn't available.
 */
export function startSoundCapture(): MediaStream | null {
  if (!isSoundOn()) return null;
  const c = audio();
  if (!c || !master || typeof c.createMediaStreamDestination !== "function") return null;
  capture ??= c.createMediaStreamDestination();
  master.connect(capture);
  return capture.stream;
}

export function stopSoundCapture() {
  if (master && capture) master.disconnect(capture);
}

function noiseSource(c: AudioContext, t: number, length: number) {
  const src = c.createBufferSource();
  src.buffer = noise;
  // Start at a random spot so repeats don't sound identical.
  src.start(t, Math.random() * 0.5, length);
  return src;
}

function envelope(c: AudioContext, t: number, peak: number, attack: number, length: number) {
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + length);
  g.connect(master!);
  return g;
}

/** A page turning: a swish of paper that rises and falls, then a soft landing. */
function flip(c: AudioContext, t: number) {
  const len = 0.42;
  const band = c.createBiquadFilter();
  band.type = "bandpass";
  band.Q.value = 0.9;
  band.frequency.setValueAtTime(900, t);
  band.frequency.exponentialRampToValueAtTime(2600, t + 0.16);
  band.frequency.exponentialRampToValueAtTime(700, t + len);
  noiseSource(c, t, len)
    .connect(band)
    .connect(envelope(c, t, 0.22, 0.12, len));

  const thud = c.createBiquadFilter();
  thud.type = "lowpass";
  thud.frequency.value = 500;
  noiseSource(c, t + len - 0.06, 0.09)
    .connect(thud)
    .connect(envelope(c, t + len - 0.06, 0.28, 0.006, 0.09));
}

/** A cork going into the jar: a short falling tone with a click. */
function pop(c: AudioContext, t: number) {
  const osc = c.createOscillator();
  osc.type = "sine";
  osc.frequency.setValueAtTime(520, t);
  osc.frequency.exponentialRampToValueAtTime(160, t + 0.09);
  osc.connect(envelope(c, t, 0.45, 0.004, 0.14));
  osc.start(t);
  osc.stop(t + 0.16);

  const hp = c.createBiquadFilter();
  hp.type = "highpass";
  hp.frequency.value = 2500;
  noiseSource(c, t, 0.02)
    .connect(hp)
    .connect(envelope(c, t, 0.2, 0.002, 0.02));
}

/** Paper sliding on paper, for dragging things on the page. */
function rustle(c: AudioContext, t: number) {
  const len = 0.07 + Math.random() * 0.07;
  const band = c.createBiquadFilter();
  band.type = "bandpass";
  band.Q.value = 1.2;
  band.frequency.value = 2800 + Math.random() * 2400;
  noiseSource(c, t, len)
    .connect(band)
    .connect(envelope(c, t, 0.05, 0.02, len));
}

/** A folded paper landing in the jar. */
function drop(c: AudioContext, t: number) {
  const lp = c.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 1100;
  noiseSource(c, t, 0.06)
    .connect(lp)
    .connect(envelope(c, t, 0.1, 0.005, 0.06));
}
