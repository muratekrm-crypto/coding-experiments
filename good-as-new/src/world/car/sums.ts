/** Small sums that several parts of the car view need. */

export const clamp = (x: number, low = 0, high = 1): number => (x < low ? low : x > high ? high : x);
export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

/** 0 below `from`, 1 above `to`, soft in between. Works the other way round, too. */
export function smooth(from: number, to: number, x: number): number {
  const t = clamp((x - from) / (to - from));
  return t * t * (3 - 2 * t);
}

/** Straight instead of soft. */
export const ramp = (from: number, to: number, x: number): number => clamp((x - from) / (to - from));

export const wrap = (x: number, round = 1): number => x - Math.floor(x / round) * round;

/** Moves `now` towards `goal`: after `time` seconds a third of the way is left. */
export const ease = (now: number, goal: number, dt: number, time: number): number => goal + (now - goal) * Math.exp(-dt / time);

function corner(x: number, y: number, z: number): number {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Soft noise in space, 0 to 1, always the same. */
export function wander(x: number, y: number, z: number): number {
  const [i, j, k] = [Math.floor(x), Math.floor(y), Math.floor(z)];
  const [a, b, c] = [smooth(0, 1, x - i), smooth(0, 1, y - j), smooth(0, 1, z - k)];
  const edge = (dy: number, dz: number) => mix(corner(i, j + dy, k + dz), corner(i + 1, j + dy, k + dz), a);
  return mix(mix(edge(0, 0), edge(1, 0), b), mix(edge(0, 1), edge(1, 1), b), c);
}

/** A number from 0 to 1 for a name, always the same: which way a bolt leans, when a lid shivers. */
export function chance(name: string, salt = 0): number {
  let h = 2166136261 ^ salt;
  for (let i = 0; i < name.length; i++) h = Math.imul(h ^ name.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}
