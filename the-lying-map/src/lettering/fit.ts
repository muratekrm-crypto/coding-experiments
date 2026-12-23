// How close two letters may stand. The space between them is measured, not looked up: what an eye calls even is an even
// amount of paper between the letters, whatever their shapes.
import type { Stroke } from './strokes.ts';

const LOW = -40;
const HIGH = 125;
const STEP = 5;
const BANDS = (HIGH - LOW) / STEP;

/** One letter at rest: its strokes, and how far it reaches to both sides at every height. */
export interface Glyph {
  strokes: readonly Stroke[];
  /** ink from here to here */
  x0: number;
  x1: number;
  /** by band, from below upwards; Infinity and -Infinity where there is no ink */
  left: number[];
  right: number[];
}

export function glyphOf(strokes: readonly Stroke[]): Glyph {
  const left = new Array<number>(BANDS).fill(Infinity);
  const right = new Array<number>(BANDS).fill(-Infinity);
  let x0 = Infinity;
  let x1 = -Infinity;
  const mark = (x: number, y: number) => {
    const b = Math.min(BANDS - 1, Math.max(0, Math.floor((y - LOW) / STEP)));
    if (x < left[b]) left[b] = x;
    if (x > right[b]) right[b] = x;
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
  };
  for (const s of strokes) {
    for (const e of [s.a, s.b]) {
      for (let i = 0; i < e.length; i += 2) {
        mark(e[i], e[i + 1]);
        if (i + 3 >= e.length) continue;
        const n = Math.floor(Math.abs(e[i + 3] - e[i + 1]) / STEP);
        for (let j = 1; j <= n; j++) mark(e[i] + ((e[i + 2] - e[i]) * j) / (n + 1), e[i + 1] + ((e[i + 3] - e[i + 1]) * j) / (n + 1));
      }
    }
  }
  if (x0 > x1) x0 = x1 = 0;
  return { strokes, x0, x1, left, right };
}

export interface Fit {
  /** paper between two letters, averaged over their height, in hundredths of the cap height */
  air: number;
  /** the least distance between them anywhere */
  least: number;
  /** a hollow deeper than this counts no further: an L is open above, but not for ever */
  deep: number;
  /** heights that count: from the baseline up to here fully, half as much beyond */
  tall: number;
}

/** How far to move `b` so that it stands well behind `a`, both with their own zero. */
export function distance(a: Glyph, b: Glyph, { air, least, deep, tall }: Fit): number {
  let sum = 0;
  let weight = 0;
  let closest = Infinity;
  for (let i = 0; i < BANDS; i++) {
    const y = LOW + (i + 0.5) * STEP;
    const w = y > 0 && y < tall ? 1 : y > -20 && y < tall * 1.5 ? 0.25 : 0;
    // Room beside each letter at this height, from its own outermost point.
    const r = Math.min(deep, a.x1 - a.right[i]);
    const l = Math.min(deep, b.left[i] - b.x0);
    sum += w * Math.min(deep * 1.35, r + l);
    weight += w;
    for (let j = Math.max(0, i - 1); j <= Math.min(BANDS - 1, i + 1); j++) closest = Math.min(closest, a.x1 - a.right[i] + b.left[j] - b.x0);
  }
  const gap = Math.max(air - sum / weight, least - closest);
  return a.x1 + gap - b.x0;
}
