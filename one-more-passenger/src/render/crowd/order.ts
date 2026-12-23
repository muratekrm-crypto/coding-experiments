/**
 * The order of the crowd. Everybody has a number, k = 0 for whoever came first, and with it a place that follows from the
 * number alone: they board through the door, and move along towards the cab as others come in behind them.
 *
 *   s = (k + ½) / n       how far from the cab, 0 … 1: a share of the floor space, so that everybody has the same room
 *   t = k · 1/φ mod 1     how high in the bus, 0 = roof … 1 = floor: theirs for life
 *
 * The golden ratio is the point: these places are evenly spread for every n and under every stretching (it is how sunflowers
 * pack their seeds), so one more passenger moves everybody a little and nobody far. And exactly n people are n places.
 * The shader does the same sums on the same integers. Pure: no DOM, no Pixi.
 */

/** 2³² / φ. Heights are 32-bit fractions, so that the millionth is as exact as the first. */
export const GOLDEN = 0x9e3779b9;
/** The height of person 0. Chosen so that number 1,000,000, who is the driver, gets in at the height of the door (0.76). */
export const START = ((Math.round(0.76 * 2 ** 32) - Math.imul(999_999, GOLDEN)) >>> 0);
const U32 = 2 ** 32;

/** Height of person k as a 32-bit fraction, and as a number. */
export const heightBits = (k: number): number => (Math.imul(k, GOLDEN) + START) >>> 0;
export const heightOf = (k: number): number => heightBits(k) / U32;

/** 32 random bits that belong to person k. */
export function dice(k: number): number {
  let x = (k + 0x3c6ef372) | 0;
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d);
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b);
  return (x ^ (x >>> 16)) >>> 0;
}

/** Nobody stands exactly in line: how far they are off their place (in cells), and how much room they take. Never so far that two meet. */
export const JITTER = 0.27;
export const GIRTH = 0.08;
/** Heads are round on top and bend over the chins of those behind: how much. */
export const DOME = 0.3;
/** People keep off the wall: at the wall by `HOLD` cells, fading over `FADE`. */
export const HOLD = 0.42;
export const FADE = 0.62;

const cap = (d: number): number => JITTER * (1 - 0.25 * (((d & 1023) / 511.5 - 1) ** 2 + (((d >>> 10) & 1023) / 511.5 - 1) ** 2));
export const jitterX = (d: number): number => ((d & 1023) / 511.5 - 1) * cap(d);
export const jitterY = (d: number): number => (((d >>> 10) & 1023) / 511.5 - 1) * cap(d);
/** Added to the square of the radius, in cells². */
export const girthOf = (d: number): number => (((d >>> 20) & 255) / 127.5 - 1) * GIRTH;

/**
 * And the lines themselves are bent, or one would see them as ruled diagonals through the bus: everybody is moved by a slow wave
 * over their neighbourhood, which also gives some more room than others. `c` and `r` count cells from the cab and from the roof;
 * `[c, r, phase, how far]`, two waves for each direction. Together they stay flat enough that nobody overtakes anybody.
 */
export const WAVES = [[1.13, 0.71, 0.4, 0.16], [-1.05, 2.55, 2.1, 0.115], [0.83, -1.21, 1.7, 0.16], [2.6, 0.9, 4.4, 0.115]] as const;
/** Along the walls people stand in line: the waves begin so many cells from them. */
export const CALM = 1.8;
const off = (d: number): number => (d <= 0 ? 0 : d >= CALM ? 1 : d / CALM);

/** How far the wave carries whoever belongs at (c, r), in a bus of `cs` × `rs` cells. In cells. */
export function sway(c: number, r: number, cs: number, rs: number, o: { x: number; y: number }): void {
  const [a, b, d, e] = WAVES;
  const u = off(Math.min(c, cs - c)) * off(Math.min(r, rs - r));
  o.x = u * (a[3] * Math.sin(a[0] * c + a[1] * r + a[2]) + b[3] * Math.sin(b[0] * c + b[1] * r + b[2]));
  o.y = u * (d[3] * Math.sin(d[0] * c + d[1] * r + d[2]) + e[3] * Math.sin(e[0] * c + e[1] * r + e[2]));
}

const FIB: number[] = [0, 1];
while (FIB.length < 34) FIB.push(FIB[FIB.length - 1]! + FIB[FIB.length - 2]!);
const PHI = (1 + Math.sqrt(5)) / 2;

/** No neighbour is further away than this in the row, even with a million aboard. */
const FARTHEST = 4e6;

/** Two steps from one person to the neighbours: `ka`, `kb` further in the row, `ta`, `tb` lower. */
export interface Steps {
  ka: number;
  kb: number;
  ta: number;
  tb: number;
}

/** Any two steps that will do to begin with, where a unit of s is `ls` long and a unit of t is `lt`: neighbours are Fibonacci numbers apart. */
export function firstSteps(ls: number, lt: number, n: number, out: Steps): Steps {
  const level = Math.max(1, Math.min(31, Math.floor(Math.log((Math.sqrt(5) * n * (lt + 1e-9)) / (ls + 1e-9)) / (2 * Math.log(PHI)))));
  out.ka = FIB[level]!;
  out.kb = FIB[level + 1]!;
  out.ta = -Math.pow(-1 / PHI, level);
  out.tb = -Math.pow(-1 / PHI, level + 1);
  return out;
}

/**
 * Turns `b` into the two shortest steps to a neighbour, where one person further is the vector (sx, sy) and a unit of t is (tx, ty).
 * Quick if `b` was right next door. Returns the length of the shorter one, squared.
 * Where the floor is pressed flat there is no shortest step, and looking for it would lead to numbers too large to be exact. Then it
 * stops with steps that are long but true: a wrong one would be handed on from mesh to mesh, and nobody would be where they are.
 */
export function shorten(b: Steps, sx: number, sy: number, tx: number, ty: number): number {
  let { ka, kb, ta, tb } = b;
  let len = 1;
  for (let i = 0; i < 24; i++) {
    const ax = sx * ka + tx * ta;
    const ay = sy * ka + ty * ta;
    const bx = sx * kb + tx * tb;
    const by = sy * kb + ty * tb;
    const aa = ax * ax + ay * ay;
    const bb = bx * bx + by * by;
    len = aa < bb ? aa : bb;
    const dot = ax * bx + ay * by;
    if (dot + dot <= len && dot + dot >= -len) break;
    const m = Math.round(dot / len);
    if (!(Math.abs(m) * Math.max(Math.abs(ka), Math.abs(kb)) < FARTHEST)) break;
    if (aa <= bb) {
      kb -= m * ka;
      tb -= m * ta;
    } else {
      ka -= m * kb;
      ta -= m * tb;
    }
  }
  b.ka = ka;
  b.kb = kb;
  b.ta = ta;
  b.tb = tb;
  return len;
}
