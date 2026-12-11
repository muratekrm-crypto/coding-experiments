// The seed of a new donut for a Second Helping (docs/SPEC.md, "World and map
// generation": a Second Helping draws a new seed each time). Drawn from the
// browser's random source, here at the edge: the simulation itself never
// draws anything at random.

/** A new seed, never the house donut's. */
export function drawSeed(house: number): number {
  const a = new Uint32Array(1);
  for (;;) {
    globalThis.crypto.getRandomValues(a);
    if (a[0] !== house >>> 0) return a[0];
  }
}
