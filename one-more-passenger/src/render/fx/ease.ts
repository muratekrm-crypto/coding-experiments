export const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const outCubic = (t: number): number => 1 - (1 - t) ** 3;
export const smooth = (t: number): number => {
  const k = clamp01(t);
  return k * k * (3 - 2 * k);
};
/** Shoots past 1 and comes back. */
export const outBack = (t: number, over = 1.9): number => 1 + (over + 1) * (t - 1) ** 3 + over * (t - 1) ** 2;
