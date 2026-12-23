/** The ride from one stop to the next, as plain numbers. Pure, so tests and bots may use it. */

/** Lane units from one stop to the next. */
export const LEG = 5040;
/** Seconds for `drive` to go from 0 to 1, evenly. The easing is in here, not in the caller. */
export const TRIP_SECONDS = 2.15;

export type TripPhase = 'stopped' | 'pulling' | 'driving' | 'arriving';

export interface Trip {
  phase: TripPhase;
  /** Part of the way done, 0..1. Goes a hair beyond 1 and settles back: brakes. */
  way: number;
  /** 0..1 of top speed. */
  speed: number;
  /** Suggested offset of the bus on the screen: it surges ahead when it pulls away, hangs back when it brakes. */
  busX: number;
  /** Suggested pitch of the bus in radians: nose up on the gas, down on the brakes. */
  pitch: number;
}

// Speed: still, rises from A to B, holds, falls from C to D.
const A = 0.05;
const B = 0.4;
const C = 0.6;
const D = 0.93;
const s3 = (t: number): number => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
/** Integral of s3 from 0 to t. */
const S3 = (t: number): number => (t <= 0 ? 0 : t >= 1 ? 0.5 + (t - 1) : t * t * t - (t * t * t * t) / 2);
const run = (t: number): number => (B - A) * S3((t - A) / (B - A)) - (D - C) * S3((t - C) / (D - C));
const TOTAL = run(1);
/** Top speed in lane units per unit of `drive`. */
export const TOP_SPEED = LEG / TOTAL;

const hump = (t: number, a: number, b: number): number => {
  const k = (t - a) / (b - a);
  return k <= 0 || k >= 1 ? 0 : Math.sin(k * Math.PI) ** 2;
};

export function trip(drive: number): Trip {
  const t = Math.max(0, Math.min(1, drive));
  // The stop swings past by a little and comes back, as the springs take up the brakes.
  const settle = hump(t, 0.84, 1) * 0.0045;
  return {
    phase: t <= 0 || t >= 1 ? 'stopped' : t < B ? 'pulling' : t < C ? 'driving' : 'arriving',
    way: run(t) / TOTAL + settle,
    speed: s3((t - A) / (B - A)) - s3((t - C) / (D - C)),
    busX: 78 * hump(t, 0.02, 0.62) - 46 * hump(t, 0.58, 1),
    pitch: -0.022 * hump(t, 0.02, 0.36) + 0.026 * hump(t, 0.66, 0.98),
  };
}

/** Which of `n` dresses stop number `place` wears. Never the same twice running; every one comes by in each round. */
export function dressOf(place: number, n: number): number {
  if (n < 2) return 0;
  const p = Math.max(0, Math.floor(place));
  const round = Math.floor(p / n);
  const i = p % n;
  // Rounds walk the ring of dresses from a shifted start: the end of a round never meets itself in the next.
  return (i + round * (n > 2 ? 1 : 0)) % n;
}
