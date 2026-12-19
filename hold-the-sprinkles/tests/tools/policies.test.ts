// The policies (tools/balance/policies.ts).
// - Their perk tastes: the players that take perks in their own order name only
//   real perks, each once, and every perk that is built, so a perk added later is
//   not silently left untaken by the balance runs (PACE-053 reads which perks the
//   matrix takes).
// - Their coin: deterministic, and every seed and draw of the matrix flips its own
//   from the first flip on (D232; LG-7).

import { describe, expect, it } from 'vitest';
import { PERKS } from '../../src/content/perks.ts';
import { HOUSE_SEED } from '../../src/content/zones.ts';
import { PERK_TASTE, coinFor, fmix32 } from '../../tools/balance/policies.ts';
import { coinSeed } from '../../tools/balance/sim-run.ts';

describe('perk tastes', () => {
  it('name only perks, each once', () => {
    const ids = new Set(PERKS.map((p) => p.id));
    for (const [who, list] of Object.entries(PERK_TASTE)) {
      for (const id of list) expect(ids.has(id), `${who}: ${id}`).toBe(true);
      expect(new Set(list).size, who).toBe(list.length);
    }
  });

  it('list every built perk, and no planned one, for each player that keeps a list', () => {
    const built = PERKS.filter((p) => !p.planned).map((p) => p.id).sort();
    expect(built.length).toBeGreaterThan(15);
    for (const [who, list] of Object.entries(PERK_TASTE)) expect([...list].sort(), who).toEqual(built);
  });
});

describe("the policies' coin (D232; LG-7)", () => {
  /** The first flips of the reference's coin on a seed and draw, as the matrix seeds it. */
  const flips = (seed: number, draw: number, n: number): number[] => {
    const c = coinFor('steady', coinSeed(seed, draw));
    return Array.from({ length: n }, () => c.next());
  };
  /** The seeding before LG-7, xorshift32 started from the seed itself: kept here to show that the checks below see it bunch. */
  const oldFirst = (seed: number, draw: number): number => {
    let x = ((coinSeed(seed, draw) * 31 + 'steady'.length) ^ 0x2545f491) >>> 0 || 1;
    x ^= x << 13;
    x >>>= 0;
    x ^= x >>> 17;
    x ^= x << 5;
    return (x >>> 0) / 4294967296;
  };
  const corr = (a: number[], b: number[]): number => {
    const ma = a.reduce((x, y) => x + y, 0) / a.length;
    const mb = b.reduce((x, y) => x + y, 0) / b.length;
    let ab = 0;
    let aa = 0;
    let bb = 0;
    for (let i = 0; i < a.length; i++) {
      ab += (a[i] - ma) * (b[i] - mb);
      aa += (a[i] - ma) ** 2;
      bb += (b[i] - mb) ** 2;
    }
    return ab / Math.sqrt(aa * bb);
  };
  const meanGap = (a: number[], b: number[]): number => a.reduce((m, x, i) => m + Math.abs(x - b[i]), 0) / a.length;
  const SEEDS = Array.from({ length: 4000 }, (_, i) => i + 1);

  it("mixes the seed with MurmurHash3's finaliser (fmix32)", () => {
    expect(fmix32(0)).toBe(0);
    expect(fmix32(1)).toBe(0x514e28b7);
    expect(fmix32(0xdeadbeef)).toBe(0x0de5c6a9);
  });

  it('is deterministic: the same seed and draw flip the same, each flip in [0, 1)', () => {
    for (const seed of [HOUSE_SEED, 11, 44]) {
      for (const draw of [0, 1, 2]) {
        const a = flips(seed, draw, 64);
        expect(flips(seed, draw, 64)).toEqual(a);
        for (const x of a) expect(x >= 0 && x < 1).toBe(true);
      }
    }
    // the first flip of each seed and draw of the matrix (the reference's first choice of a level: under 0.8 its best payback)
    const first = [0, 1, 2].map((draw) => [HOUSE_SEED, 11, 22, 33, 44].map((seed) => +flips(seed, draw, 1)[0].toFixed(3)));
    expect(first).toEqual([
      [0.709, 0.731, 0.157, 0.046, 0.089],
      [0.146, 0.622, 0.963, 0.079, 0.664],
      [0.734, 0.486, 0.122, 0.249, 0.612],
    ]);
  });

  it('gives nearby seeds and the draws of a seed unrelated flips from the first one (the seeding before LG-7 did not)', () => {
    // the matrix's seeds lie 11 apart; independent flips correlate about 0 and differ by a third on average
    for (const k of [1, 2, 3]) {
      const a = SEEDS.map((s) => flips(s, 0, k)[k - 1]);
      const b = SEEDS.map((s) => flips(s + 11, 0, k)[k - 1]);
      const d1 = SEEDS.map((s) => flips(s, 1, k)[k - 1]);
      expect(Math.abs(corr(a, b)), `flip ${k}, seeds 11 apart`).toBeLessThan(0.05);
      expect(meanGap(a, b), `flip ${k}, seeds 11 apart`).toBeGreaterThan(0.3);
      expect(Math.abs(corr(a, d1)), `flip ${k}, draws 0 and 1`).toBeLessThan(0.05);
      expect(meanGap(a, d1), `flip ${k}, draws 0 and 1`).toBeGreaterThan(0.3);
    }
    // the old seeding's first flips of seeds 11 apart correlated 0.88 and differed by 0.07 on average: one run
    const oa = SEEDS.map((s) => oldFirst(s, 0));
    const ob = SEEDS.map((s) => oldFirst(s + 11, 0));
    expect(corr(oa, ob)).toBeGreaterThan(0.8);
    expect(meanGap(oa, ob)).toBeLessThan(0.1);
  });

  it('no longer flips alike on seeds 11, 22, 33 and 44: their first flips spread over the coin at every draw', () => {
    for (const draw of [0, 1, 2]) {
      const mine = [11, 22, 33, 44].map((seed) => flips(seed, draw, 1)[0]);
      const old = [11, 22, 33, 44].map((seed) => oldFirst(seed, draw));
      // before LG-7 they lay within 0.07 of each other at draws 0 and 1 (0.89 to 0.96; 0.54 to 0.63)
      if (draw < 2) expect(Math.max(...old) - Math.min(...old), `draw ${draw}, before`).toBeLessThan(0.1);
      expect(Math.max(...mine) - Math.min(...mine), `draw ${draw}`).toBeGreaterThan(0.4);
    }
  });
});
