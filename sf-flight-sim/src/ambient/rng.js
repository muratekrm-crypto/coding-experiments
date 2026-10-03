// Deterministic pseudo-random helpers for ambient life. Everything the ambient system does is a
// function of (seed, ambient clock), so captures and tests are reproducible.

/** mulberry32: small, fast, good-enough 32-bit PRNG. Returns () => float in [0, 1). */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function rand() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Stateless integer hash of (a, b, c) -> float in [0, 1). Used for per-slot schedule jitter. */
export function hash3(a, b = 0, c = 0) {
  let h = Math.imul((a | 0) ^ 0x9e3779b9, 0x85ebca6b);
  h ^= Math.imul((b | 0) + 0x7f4a7c15, 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 13), 0x27d4eb2f);
  h ^= Math.imul((c | 0) + 0x165667b1, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}

/** Picks an element of `arr` from a uniform number u in [0, 1). */
export function pick(arr, u) {
  return arr[Math.min(arr.length - 1, Math.floor(u * arr.length))];
}
