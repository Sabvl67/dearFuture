// A soft paper "fwip" for page turns, made with Web Audio from filtered noise.
// No audio file, so nothing to license or download. Off unless the person turns it on.

const KEY = "dear-future:page-sound";

export function soundPref(): boolean {
  try {
    return localStorage.getItem(KEY) === "on";
  } catch {
    return false;
  }
}

export function setSoundPref(on: boolean) {
  try {
    localStorage.setItem(KEY, on ? "on" : "off");
  } catch {
    // Private mode or storage blocked: the toggle still works for this visit.
  }
}

let shared: AudioContext | null = null;

function context(): AudioContext | null {
  if (typeof window === "undefined" || typeof AudioContext === "undefined") return null;
  shared ??= new AudioContext();
  // Browsers start audio suspended until a tap or click; page turns always follow one.
  if (shared.state === "suspended") void shared.resume();
  return shared;
}

function noiseBuffer(ctx: BaseAudioContext, seconds: number): AudioBuffer {
  const buf = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * seconds), ctx.sampleRate);
  const data = buf.getChannelData(0);
  // Brown-ish noise sounds more like paper than white noise.
  let last = 0;
  for (let i = 0; i < data.length; i++) {
    const white = Math.random() * 2 - 1;
    last = (last + 0.06 * white) / 1.06;
    data[i] = last * 3.5 + white * 0.15;
  }
  return buf;
}

/** Schedule one page-turn sound on `ctx` into `dest`, starting at `when` (context time). */
export function scheduleFlip(ctx: BaseAudioContext, dest: AudioNode, when = ctx.currentTime, volume = 0.5) {
  const dur = 0.42;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(ctx, dur);

  // A band that sweeps up then down, like a page sliding across another.
  const band = ctx.createBiquadFilter();
  band.type = "bandpass";
  band.Q.value = 0.9;
  band.frequency.setValueAtTime(900, when);
  band.frequency.exponentialRampToValueAtTime(3200, when + 0.16);
  band.frequency.exponentialRampToValueAtTime(1400, when + dur);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, when);
  gain.gain.exponentialRampToValueAtTime(volume, when + 0.05);
  gain.gain.exponentialRampToValueAtTime(volume * 0.35, when + 0.2);
  // A small flap as the page lands.
  gain.gain.exponentialRampToValueAtTime(volume * 0.8, when + 0.3);
  gain.gain.exponentialRampToValueAtTime(0.0001, when + dur);

  src.connect(band).connect(gain).connect(dest);
  src.start(when);
  src.stop(when + dur);
}

/** Play the page-turn sound now, if the browser allows audio. */
export function playFlip() {
  const ctx = context();
  if (ctx) scheduleFlip(ctx, ctx.destination);
}
