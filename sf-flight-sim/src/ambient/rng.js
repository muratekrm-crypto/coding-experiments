// Deterministic, allocation-free hashing / random numbers for the ambient traffic scheduler.
// Everything the ambient system spawns is a pure function of (seed, stream, index, time), so tests
// and screenshots are reproducible and nothing depends on frame timing.

/** 32-bit integer hash of up to three integers (lowbias32-style mixing). */
export function hash32(a, b = 0, c = 0) {
  let h = Math.imul((a | 0) ^ 0x9e3779b9, 0x85ebca6b);
  h ^= h >>> 15;
  h = Math.imul(h ^ (b | 0), 0xc2b2ae35);
  h ^= h >>> 13;
  h = Math.imul(h ^ ((c | 0) + 0x27d4eb2f), 0x165667b1);
  h ^= h >>> 16;
  h = Math.imul(h, 0x7feb352d);
  h ^= h >>> 15;
  h = Math.imul(h, 0x846ca68b);
  h ^= h >>> 16;
  return h >>> 0;
}

/** Deterministic float in [0, 1) from up to three integers. */
export function hash01(a, b = 0, c = 0) {
  return hash32(a, b, c) / 4294967296;
}

/** Stable integer id for a string (FNV-1a) — used to turn stream names into hash inputs. */
export function strHash(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Small seeded PRNG (mulberry32) for init-time generation (models, car placement). */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
