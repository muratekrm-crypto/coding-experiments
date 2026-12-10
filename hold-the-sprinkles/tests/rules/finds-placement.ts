// The placement rules for finds must hold on a thousand seeds (brief, verification
// layer 2). The seeds are split over four files so that vitest runs them in
// parallel, and into chunks of 25 per test so that no single test runs long.
// HTS_FIND_SEEDS lowers the count for the quick check; verify runs the full thousand.

import { describe, expect, it } from 'vitest';
import { WORLD_GEN, ZONES } from '../../src/content/zones.ts';
import { DU, GU_MASK, GU_SHIFT, R_TUBE, ROW_RING, ROW_V, tileOfCell } from '../../src/sim/geom.ts';
import { wrapPi } from '../../src/sim/dmath.ts';
import { distFromPass, generateWorld } from '../../src/sim/worldgen.ts';

export const FIND_SEEDS = Number(process.env.HTS_FIND_SEEDS ?? 1000);
export const FIND_FILES = 4;
const CHUNK = 25;

function checkSeed(k: number): void {
  const expected = WORLD_GEN.findsPerZone.reduce((a, b) => a + b, 0) + 1;
  const seed = (k * 2654435761) >>> 0;
  const w = generateWorld(seed);
  expect(w.finds.length).toBe(expected);
  const perZone = new Array<number>(ZONES.length + 1).fill(0);
  const us: number[] = [];
  const vs: number[] = [];
  w.finds.forEach((f, idx) => {
    const i = f.cell & GU_MASK;
    const j = f.cell >>> GU_SHIFT;
    const u = (i + 0.5) * DU;
    const v = ROW_V[j];
    expect(distFromPass(u, v)).toBeGreaterThanOrEqual(WORLD_GEN.findMinFromPass);
    for (let dj = -1; dj <= 1; dj++) {
      for (let di = -1; di <= 1; di++) {
        const c2 = ((j + dj) << GU_SHIFT) | ((i + di) & GU_MASK);
        expect(w.tileZone[tileOfCell(c2)]).toBe(f.zone);
        expect(w.tileFinds[tileOfCell(c2)] & (1 << idx)).not.toBe(0);
        expect(c2).not.toBe(w.lastCell);
        // every cell over a find starts with sprinkles, so every find starts buried
        expect(w.orig[c2]).not.toBe(0);
      }
    }
    if (idx < expected - 1) perZone[f.zone]++;
    for (let p = 0; p < us.length; p++) {
      const dx = ROW_RING[j] * wrapPi(u - us[p]);
      const dy = R_TUBE * (v - vs[p]);
      // spacing may relax when a small zone is crowded, but never below a few metres
      expect(Math.sqrt(dx * dx + dy * dy)).toBeGreaterThan(2.4);
    }
    us.push(u);
    vs.push(v);
  });
  for (let z = 1; z <= ZONES.length; z++) {
    expect(perZone[z]).toBe(WORLD_GEN.findsPerZone[z]);
    expect(perZone[z]).toBeGreaterThanOrEqual(2);
  }
  const hair = w.finds[w.finds.length - 1];
  expect(hair.zone).toBeGreaterThanOrEqual(6);
  expect(hair.zone).toBeLessThanOrEqual(9);
  // the last sprinkle is always a zone-1 sprinkle
  expect(w.tileZone[tileOfCell(w.lastCell)]).toBe(1);
}

/** Register the tests for one quarter of the seeds. */
export function findPlacementSuite(file: number): void {
  const mine: number[] = [];
  for (let k = file; k < FIND_SEEDS; k += FIND_FILES) mine.push(k);
  describe(`find placement, seeds ${file} mod ${FIND_FILES} of ${FIND_SEEDS}`, () => {
    for (let c = 0; c < mine.length; c += CHUNK) {
      const ks = mine.slice(c, c + CHUNK);
      it(`places at least two finds per zone, spaced out, away from the Pass, wholly inside their zone and buried (seed indices ${ks[0]}..${ks[ks.length - 1]})`, () => {
        for (const k of ks) checkSeed(k);
      });
    }
  });
}
