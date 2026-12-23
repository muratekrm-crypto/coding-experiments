export type Random = () => number

/** Mulberry32. Sound has its own dice, so that it can never disturb the game's. */
export function dice(seed: number): Random {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const between = (random: Random, low: number, high: number): number => low + (high - low) * random()
export const pick = <T>(random: Random, from: readonly T[] | string): T => from[Math.floor(random() * from.length)] as T

/** Picks one of `count` and never the same twice in a row. */
export function turns(random: Random, count: number): () => number {
  let last = -1
  return () => {
    let next = Math.floor(random() * count)
    if (next === last) next = (next + 1) % count
    last = next
    return next
  }
}
