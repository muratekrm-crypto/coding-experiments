/** How a full bus becomes a parcel, as plain numbers. Pure: tests and bots may use it. */

/** From the first strap to the parcel on the pile. */
export const FOLD_SECONDS = 2.6;
/** The load leaves the bus at this moment: from then on the bus is empty, and the outer one sighs. */
export const POP = 0.47;
/** The parcel is on the pile. */
export const LANDS = 0.94;

export type FoldPhase = 'none' | 'strap' | 'squash' | 'pop' | 'roll';

export interface FoldPose {
  phase: FoldPhase;
  /** 0..1 over FOLD_SECONDS. */
  t: number;
  /** Scale the bus with these about a point on the lane: `FoldBox.pivot`. */
  sx: number;
  sy: number;
  /** Radians, about the same point, and how far it hops. */
  rot: number;
  hop: number;
  /** Straps: how far they have come round, 0..1; how many crossings of the lace are drawn, 0..5. */
  straps: number;
  lace: number;
  /** For faces: 0..1. */
  squeeze: number;
  /** The load is out. */
  empty: boolean;
}

export const NO_FOLD: FoldPose = { phase: 'none', t: 0, sx: 1, sy: 1, rot: 0, hop: 0, straps: 0, lace: 0, squeeze: 0, empty: false };

const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
const part = (t: number, a: number, b: number): number => clamp01((t - a) / (b - a));
const back = (t: number): number => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;
/** The three heaves, and how much width is left after each. */
const HEAVES = [0.13, 0.225, 0.32] as const;
const WIDTHS = [1, 0.86, 0.72, 0.56] as const;

export function fold(t: number): FoldPose {
  if (t <= 0 || t >= 1) return NO_FOLD;
  const straps = 1 - (1 - part(t, 0, 0.11)) ** 3;
  if (t < POP) {
    let sx: number = WIDTHS[0];
    let tug = 0;
    HEAVES.forEach((h, i) => {
      const p = part(t, h, h + 0.075);
      sx += (WIDTHS[i + 1]! - WIDTHS[i]!) * back(p);
      tug += Math.sin(p * Math.PI) * (i % 2 ? -1 : 1);
    });
    // One moment of nothing at all before it pops.
    const hold = part(t, 0.4, POP);
    sx -= 0.05 * hold * hold;
    const lace = HEAVES.reduce((n, h) => n + (5 / 3) * part(t, h, h + 0.09), 0);
    return { phase: t < HEAVES[0] ? 'strap' : 'squash', t, sx, sy: 1 + (1 - sx) * 0.34, rot: 0.022 * tug, hop: -5 * Math.abs(tug), straps, lace, squeeze: clamp01((1 - sx) / 0.4), empty: false };
  }
  // Out it goes, and the bus springs back, wider than it was.
  const p = part(t, POP, 0.82);
  const ring = Math.exp(-p * 5.2) * Math.cos(p * 17);
  return {
    phase: t < 0.56 ? 'pop' : 'roll', t, sx: 1 - 0.44 * ring, sy: 1 + 0.24 * ring, rot: 0.05 * Math.sin(p * 13) * Math.exp(-p * 5), hop: -64 * Math.sin(clamp01(p * 2.6) * Math.PI) * (1 - p),
    straps: 0, lace: 0, squeeze: 0, empty: true,
  };
}

/** The way of the parcel: 0 = in the bus … 1 = on the roof of the stop … 2 = at the end of it … 3 = in its place on the pile. */
export function parcelWay(t: number): number {
  if (t < POP) return 0;
  if (t < 0.68) return part(t, POP, 0.68);
  if (t < 0.81) return 1 + part(t, 0.68, 0.81);
  return 2 + part(t, 0.81, LANDS);
}
