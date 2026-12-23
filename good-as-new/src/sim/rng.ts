/**
 * Seeded chance. A stream's whole memory is one whole number that lies in the game state, so a loaded
 * game rolls on exactly where it stopped. There is one stream per purpose: a new roll in one place
 * never changes what happens in another.
 */
export interface Rng {
  /** 0 up to, but not including, 1. */
  next(): number;
  range(low: number, high: number): number;
  /** A whole number from 0 to n - 1. */
  int(n: number): number;
  chance(p: number): boolean;
  pick<T>(from: readonly T[]): T;
  /** Mostly near 0, never beyond ±1. */
  wobble(): number;
}

/** Something that holds the memory of a stream under a name: the game's `rng`, or a car's machine. */
export type Memory<Key extends string = string> = { [K in Key]: number };

/** mulberry32: small, fast, and good enough for anything a player could notice. */
export function roll<Key extends string>(memory: Memory<Key>, key: Key): number {
  const a = (memory[key] + 0x6d2b79f5) | 0;
  (memory as Memory)[key] = a;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function stream<Key extends string>(memory: Memory<Key>, key: Key): Rng {
  const next = () => roll(memory, key);
  return {
    next,
    range: (low, high) => low + (high - low) * next(),
    int: (n) => Math.floor(next() * n),
    chance: (p) => next() < p,
    pick: (from) => {
      if (from.length === 0) throw new RangeError('Nothing to pick from');
      return from[Math.floor(next() * from.length)]!;
    },
    wobble: () => (next() + next() + next()) / 1.5 - 1,
  };
}

/** Turns a seed and a name into the start of a stream, so that similar names give unrelated ones. */
export function sow(seed: number, name: string): number {
  let hash = 2166136261 ^ seed;
  for (let i = 0; i < name.length; i++) hash = Math.imul(hash ^ name.charCodeAt(i), 16777619);
  hash = Math.imul(hash ^ (hash >>> 16), 2246822507);
  hash = Math.imul(hash ^ (hash >>> 13), 3266489909);
  return (hash ^ (hash >>> 16)) | 0;
}
