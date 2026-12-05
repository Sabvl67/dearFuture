// Geometry for the wishing jar animation. Pure so it can be tested without a browser.
// All positions are percentages of the jar box (viewBox 200 x 260), so the SVG and the papers line up at any size.

export const JAR_VIEWBOX = { w: 200, h: 260 } as const;
const PAPER = { w: 26, h: 16 };
/** Inside of the jar body where papers can rest. */
const FLOOR_Y = 236;
const CEILING_Y = 104;
const LEFT_X = 38;
const RIGHT_X = 162;
const PER_ROW = 5;
/** Paper tints: warm white, stone, pale sage, mist. Calm and close to the site palette. */
export const PAPER_TINTS = ["#fbf8f1", "#efe9dd", "#e7eee8", "#e8ecef"] as const;

export interface PaperSpot {
  /** Top-left corner, % of jar width / height. */
  left: number;
  top: number;
  width: number;
  height: number;
  /** Resting rotation in degrees. */
  rotate: number;
  /** Rotation while falling. */
  startRotate: number;
  /** Horizontal offset at the start of the fall, % of jar width, so every paper enters through the mouth. */
  dx: number;
  /** How far the paper falls, % of jar height. */
  fall: number;
  tint: (typeof PAPER_TINTS)[number];
}

/** Stable pseudo-random number in [0, 1) for a given index and salt. */
function rand(i: number, salt: number): number {
  const v = Math.sin((i + 1) * 12.9898 + salt * 78.233) * 43758.5453;
  return v - Math.floor(v);
}

/** Where paper `index` lands in a jar that will hold `total` papers. The pile packs tighter as total grows. */
export function paperSpot(index: number, total: number): PaperSpot {
  const rows = Math.max(1, Math.ceil(Math.max(total, 1) / PER_ROW));
  const rowStep = Math.min(11, (FLOOR_Y - CEILING_Y - PAPER.h) / rows);
  const row = Math.floor(index / PER_ROW);
  const col = index % PER_ROW;
  const span = RIGHT_X - LEFT_X - PAPER.w;
  const offset = row % 2 ? 0.5 : 0;
  const cx = LEFT_X + PAPER.w / 2 + ((((col + offset) / PER_ROW) * span + (rand(index, 1) - 0.5) * 10 + span) % span);
  const cy = FLOOR_Y - PAPER.h / 2 - row * rowStep - rand(index, 2) * 3;
  const x = Math.min(RIGHT_X - PAPER.w / 2, Math.max(LEFT_X + PAPER.w / 2, cx));
  const left = ((x - PAPER.w / 2) / JAR_VIEWBOX.w) * 100;
  const top = ((cy - PAPER.h / 2) / JAR_VIEWBOX.h) * 100;
  const mouthX = 100 / 2 + (rand(index, 3) - 0.5) * 12;
  return {
    left,
    top,
    width: (PAPER.w / JAR_VIEWBOX.w) * 100,
    height: (PAPER.h / JAR_VIEWBOX.h) * 100,
    rotate: Math.round((rand(index, 4) - 0.5) * 50),
    startRotate: Math.round((rand(index, 5) - 0.5) * 120),
    dx: mouthX - (left + (PAPER.w / JAR_VIEWBOX.w) * 50),
    fall: top + 8,
    tint: PAPER_TINTS[index % PAPER_TINTS.length]!,
  };
}

/** Time between papers, in ms. Small batches drop slowly, big batches speed up so the jar never drags on. */
export function dropInterval(total: number): number {
  return Math.round(Math.min(320, Math.max(70, 2600 / Math.max(total, 1))));
}
