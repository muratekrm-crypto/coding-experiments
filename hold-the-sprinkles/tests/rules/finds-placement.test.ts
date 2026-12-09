import { describe, expect, it } from 'vitest';
import { WORLD_GEN, ZONES } from '../../src/content/zones.ts';
import { DU, GU_MASK, GU_SHIFT, R_TUBE, ROW_RING, ROW_V, tileOfCell } from '../../src/sim/geom.ts';
import { wrapPi } from '../../src/sim/dmath.ts';
import { distFromPass, generateWorld } from '../../src/sim/worldgen.ts';

// The placement rules for finds must hold on a thousand seeds (brief, verification layer 2).
// SEEDS can be lowered for the quick check; verify runs the full thousand.
const SEEDS = Number(process.env.HTS_FIND_SEEDS ?? 1000);
const SHARD = Number(process.env.HTS_SHARD ?? 0);
const SHARDS = Number(process.env.HTS_SHARDS ?? 1);

describe(`find placement on ${SEEDS} seeds (shard ${SHARD + 1}/${SHARDS})`, () => {
  it('places at least two finds per zone, spaced out, away from the Pass, wholly inside their zone', () => {
    const expected = WORLD_GEN.findsPerZone.reduce((a, b) => a + b, 0) + 1;
    for (let k = SHARD; k < SEEDS; k += SHARDS) {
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
  });
});
