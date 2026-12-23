/**
 * Seeded random numbers. A stream is four plain numbers, so it is saved together with the game.
 * Every function moves its stream on; the same stream gives the same numbers on every machine.
 * Generator: sfc32 by Chris Doty-Humphrey, public domain.
 */
import { hashText } from './hash';

export type Rng = [number, number, number, number];

/** A stream for one seed and one purpose. Different names give unrelated streams. */
export function createRng(seed: number, name = ''): Rng {
  const [a, b] = hashText(`${seed}/${name}`);
  const rng: Rng = [a | 0, b | 0, seed | 0, 1];
  for (let i = 0; i < 12; i++) random(rng);
  return rng;
}

/** 0 up to, but not including, 1. */
export function random(rng: Rng): number {
  const [a, b, c, count] = rng;
  const sum = (a + b + count) | 0;
  rng[0] = b ^ (b >>> 9);
  rng[1] = (c + (c << 3)) | 0;
  rng[2] = (((c << 21) | (c >>> 11)) + sum) | 0;
  rng[3] = (count + 1) | 0;
  return (sum >>> 0) / 4294967296;
}

/** From `min` up to, but not including, `max`. */
export function range(rng: Rng, min: number, max: number): number {
  return min + random(rng) * (max - min);
}

/** A whole number from `min` to `max`, both included. */
export function int(rng: Rng, min: number, max: number): number {
  return min + Math.floor(random(rng) * (max - min + 1));
}

/** True in `probability` of all cases: 0 never, 1 always. */
export function chance(rng: Rng, probability: number): boolean {
  return random(rng) < probability;
}

export function pick<T>(rng: Rng, items: readonly T[]): T {
  if (items.length === 0) throw new RangeError('pick: nothing to pick from');
  return items[int(rng, 0, items.length - 1)] as T;
}

/** Picks an item as often as its weight says. Weights of 0 or less are never picked. */
export function weighted<T>(rng: Rng, items: readonly T[], weightOf: (item: T) => number): T {
  const weights = items.map((item) => Math.max(0, weightOf(item)));
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  if (!(total > 0)) throw new RangeError('weighted: no item has a weight');
  let rest = random(rng) * total;
  let last = 0;
  for (let i = 0; i < items.length; i++) {
    const weight = weights[i] as number;
    if (weight === 0) continue;
    last = i;
    rest -= weight;
    if (rest < 0) break;
  }
  return items[last] as T;
}

/**
 * Bell curve around `mean`, never further away than six deviations.
 * Adds twelve plain numbers: logarithm and cosine may differ in the last digit between browsers.
 */
export function normal(rng: Rng, mean: number, deviation: number): number {
  let sum = -6;
  for (let i = 0; i < 12; i++) sum += random(rng);
  return mean + sum * deviation;
}

/** A shuffled copy. */
export function shuffle<T>(rng: Rng, items: readonly T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = int(rng, 0, i);
    [result[i], result[j]] = [result[j] as T, result[i] as T];
  }
  return result;
}
