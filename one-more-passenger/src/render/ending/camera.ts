/**
 * One camera for a face and for a city. `z` = pixels of the design space for each unit of the bus, (`x`, `y`) = where its joint, on the
 * street, is in the picture. Between two shots it always zooms about one point that stands still, so that nothing swims, over any distance.
 */
export interface Shot {
  z: number;
  x: number;
  y: number;
}

/** The shot that shows the point (bx, by) of the bus at (sx, sy) of the picture. */
export const look = (bx: number, by: number, z: number, sx = 960, sy = 540): Shot => ({ z, x: sx - bx * z, y: sy - by * z });

/** Part `t` of the way from one to the other, even in the logarithm of the zoom. */
export function between(a: Shot, b: Shot, t: number): Shot {
  const r = b.z / a.z;
  const z = a.z * Math.pow(r, t);
  if (Math.abs(Math.log(r)) < 0.02) return { z, x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
  // Where the still point is.
  const px = (b.x - r * a.x) / (1 - r);
  const py = (b.y - r * a.y) / (1 - r);
  return { z, x: px + (a.x - px) * (z / a.z), y: py + (a.y - py) * (z / a.z) };
}

export const clamp01 = (t: number): number => (t < 0 ? 0 : t > 1 ? 1 : t);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
/** Slow, fast, slow. */
export const ease = (t: number): number => {
  const k = clamp01(t);
  return k * k * k * (k * (k * 6 - 15) + 10);
};
export const smooth = (a: number, b: number, x: number): number => {
  const k = clamp01((x - a) / (b - a));
  return k * k * (3 - 2 * k);
};
/** Even speed in the middle, with a soft start of `a` and a soft end of `b`, both as parts of the time. */
export function glide(t: number, a: number, b: number): number {
  const k = clamp01(t);
  const v = 1 / (1 - a / 2 - b / 2);
  if (k < a) return (v * k * k) / (2 * a);
  if (k > 1 - b) return 1 - (v * (1 - k) ** 2) / (2 * b);
  return v * (k - a / 2);
}

/** How much the street grows when the bus grows by e^u: as much as the bus further out, and much less further in, or the houses would be blots. */
const WIDTH = 0.3;
const FROM = 0.9;
const SLOW = 0.3;
const bend = (u: number): number => SLOW * u + (1 - SLOW) * (FROM - WIDTH * Math.log(1 + Math.exp((FROM - u) / WIDTH)));
/** Zoom of the street for a zoom of the bus, where at `z0` it is `s0`. */
export const streetZoom = (z: number, z0: number, s0: number): number => s0 * Math.exp(bend(Math.log(z / z0)) - bend(0));
