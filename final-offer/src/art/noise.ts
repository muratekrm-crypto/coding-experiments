// Chance that comes out the same every time.

export function random(seed: number): () => number {
  let s = seed | 0
  return () => {
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function hash(text: string): number {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619)
  return h >>> 0
}

/** Smooth wandering between -1 and 1, one bend per unit. With `period` it closes into a ring. */
export function wander(seed: number, period = 0): (t: number) => number {
  const at = (i: number) => {
    const k = period ? ((i % period) + period) % period : i
    let h = Math.imul(k ^ seed, 0x9e3779b1)
    h = Math.imul(h ^ (h >>> 15), 0x85ebca6b)
    return (((h ^ (h >>> 13)) >>> 0) / 4294967296) * 2 - 1
  }
  return (t) => {
    const i = Math.floor(t), f = t - i, u = f * f * (3 - 2 * f)
    return at(i) * (1 - u) + at(i + 1) * u
  }
}
