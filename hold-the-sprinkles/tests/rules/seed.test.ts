// The seed of a Second Helping's donut (docs/SPEC.md, "World and map generation": a Second Helping draws a
// new seed each time; the first shift is always the house donut). Drawn at the edge from the browser's
// random source (src/platform/seed.ts); the simulation itself never draws anything.

import { afterEach, describe, expect, it, vi } from 'vitest';
import { HOUSE_SEED } from '../../src/content/zones.ts';
import { drawSeed } from '../../src/platform/seed.ts';

afterEach(() => vi.restoreAllMocks());

describe('the seed of a Second Helping', () => {
  it('is a new 32-bit seed each time, from the random source', () => {
    const seen = new Set<number>();
    for (let i = 0; i < 64; i++) {
      const s = drawSeed(HOUSE_SEED);
      expect(Number.isInteger(s)).toBe(true);
      expect(s).toBeGreaterThanOrEqual(0);
      expect(s).toBeLessThan(2 ** 32);
      expect(s).not.toBe(HOUSE_SEED);
      seen.add(s);
    }
    // 64 draws of 32 bits all but never repeat
    expect(seen.size).toBeGreaterThan(60);
  });

  it('is never the house donut: a draw that lands on it is drawn again', () => {
    const draws = [HOUSE_SEED, HOUSE_SEED, 12345];
    const spy = vi.spyOn(globalThis.crypto, 'getRandomValues').mockImplementation(<T extends ArrayBufferView | null>(a: T): T => {
      (a as unknown as Uint32Array)[0] = draws.shift()!;
      return a;
    });
    expect(drawSeed(HOUSE_SEED)).toBe(12345);
    expect(spy).toHaveBeenCalledTimes(3);
  });
});
