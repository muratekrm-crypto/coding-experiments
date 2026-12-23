/** A seeded source of chance. The same seed always tells the same story. */
export interface Random {
  /** 0 up to, but not including, 1 */
  (): number;
  between(a: number, b: number): number;
  /** `v`, give or take the share `spread` of it */
  near(v: number, spread: number): number;
  chance(p: number): boolean;
  /** a whole number from a to b, both possible */
  whole(a: number, b: number): number;
  pick<T>(list: readonly T[]): T;
  /** An independent source. Taking more numbers from one never shifts the other. */
  fork(salt: number): Random;
}

const scramble = (a: number, b: number) => Math.imul((a ^ (b + 0x9e3779b9 + (a << 6) + (a >>> 2))) | 0, 0x85ebca6b) >>> 0;

export function random(seed: number): Random {
  let s = scramble(seed >>> 0, 0x51ed);
  const next = (() => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }) as Random;
  next.between = (a, b) => a + (b - a) * next();
  next.near = (v, spread) => v * (1 + (next() * 2 - 1) * spread);
  next.chance = (p) => next() < p;
  next.whole = (a, b) => a + Math.floor(next() * (b - a + 1));
  next.pick = (list) => list[Math.floor(next() * list.length)];
  next.fork = (salt) => random(scramble(seed >>> 0, salt >>> 0));
  return next;
}

/** A number for a name, so that every picture starts from chances of its own. */
export function seedOf(name: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < name.length; i++) h = Math.imul(h ^ name.charCodeAt(i), 0x01000193);
  return h >>> 0;
}

const SIZE = 1024;
const table = (() => {
  const r = random(20);
  return Float64Array.from({ length: SIZE + 1 }, () => r() * 2 - 1);
})();
table[SIZE] = table[0];

/** Smooth noise along a line, -1 to 1. It repeats after 1024. Callers add a phase of their own. */
export function sway(x: number): number {
  const i = Math.floor(x);
  const f = x - i;
  const k = i & (SIZE - 1);
  return table[k] + (table[k + 1] - table[k]) * f * f * (3 - 2 * f);
}

/** Smooth noise over a plane, -1 to 1, repeating every `period` in both directions (a power of two, 64 at most). */
export function cloud(x: number, y: number, period = 64, salt = 0): number {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const m = period - 1;
  const at = (a: number, b: number) => table[((a & m) + (b & m) * 61 + salt * 173) & (SIZE - 1)];
  const u = (x - i) * (x - i) * (3 - 2 * (x - i));
  const v = (y - j) * (y - j) * (3 - 2 * (y - j));
  const top = at(i, j) + (at(i + 1, j) - at(i, j)) * u;
  const low = at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * u;
  return top + (low - top) * v;
}
