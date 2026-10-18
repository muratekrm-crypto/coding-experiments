// Gull flocks: deterministic, and never inside the terrain (QA: gulls flew through the cliffs at
// Ocean Beach / Sausalito). Checked against the REAL terrain (loadTerrainData via the planner).
import { describe, it, expect, beforeAll } from 'vitest';
import { World } from '../core/world.js';
import { createBirds, GULL_CLEARANCE } from './birds.js';
import { loadWaterQuery } from './tools/planRoutes.mjs';

let terrain = null;
beforeAll(async () => {
  ({ terrain } = await loadWaterQuery());
}, 60000);

const mkCtx = () => {
  const world = new World();
  world.terrain = terrain;
  return { world };
};

describe('gulls', () => {
  it('stay above the terrain everywhere (cliffs, hills, islands) for an hour of flight', () => {
    const birds = createBirds(mkCtx(), { seed: 20260927 });
    expect(birds.gridsReady).toBe(true);
    const o = {};
    let n = 0;
    let low = 0;
    let worst = Infinity;
    for (let T = 0; T < 3600; T += 1.7) {
      for (let i = 0; i < birds.count; i++) {
        birds.place(i, T, o);
        const ground = Math.max(0, terrain.getHeight(o.x, o.z));
        const clear = o.y - ground;
        worst = Math.min(worst, clear);
        if (clear < GULL_CLEARANCE * 0.6) low++;
        n++;
      }
    }
    expect(n).toBeGreaterThan(150000);
    expect(worst).toBeGreaterThan(2); // never inside the ground
    expect(low / n).toBeLessThan(0.002);
    birds.dispose();
  });

  it('is deterministic (a pure function of seed and clock)', () => {
    const a = createBirds(mkCtx(), { seed: 5 });
    const b = createBirds(mkCtx(), { seed: 5 });
    const oa = {};
    const ob = {};
    for (const T of [10, 999.5, 5000]) {
      for (let i = 0; i < a.count; i += 7) {
        a.place(i, T, oa);
        b.place(i, T, ob);
        expect(oa).toEqual(ob);
      }
    }
    a.dispose();
    b.dispose();
  });
});
