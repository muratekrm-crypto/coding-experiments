import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { loadRoads, ROAD_CLASS } from './roads.js';
import { WORLD_BOUNDS, latLonToLocal } from '../core/geo.js';

const file = (name) => fileURLToPath(new URL(`../../public/data/${name}`, import.meta.url));

/** Min distance from (x, z) to polylines matching `pred`. */
function nearest(r, x, z, pred) {
  let best = Infinity;
  for (let i = 0; i < r.count; i++) {
    if (!pred(i)) continue;
    for (let k = r.start[i]; k < r.start[i] + r.length[i] - 1; k++) {
      const ax = r.xs[k], az = r.zs[k];
      const dx = r.xs[k + 1] - ax, dz = r.zs[k + 1] - az;
      const L = dx * dx + dz * dz;
      const t = L > 0 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L)) : 0;
      const d = Math.hypot(ax + t * dx - x, az + t * dz - z);
      if (d < best) best = d;
    }
  }
  return best;
}

describe('roads.bin', () => {
  let r;
  beforeAll(async () => {
    r = await loadRoads(readFileSync(file('roads.bin')));
  });

  it('respects the size budget and has sane arrays', () => {
    expect(statSync(file('roads.bin')).size).toBeLessThanOrEqual(6 * 1024 * 1024);
    expect(r.count).toBeGreaterThan(3000);
    expect(r.start[r.count - 1] + r.length[r.count - 1]).toBe(r.xs.length);
    const meta = JSON.parse(readFileSync(file('roads.json'), 'utf8'));
    expect(meta.count).toBe(r.count);
    let bad = 0;
    for (let i = 0; i < r.count; i++) {
      if (r.length[i] < 2 || r.cls[i] > ROAD_CLASS.RESIDENTIAL) bad++;
    }
    expect(bad).toBe(0);
    expect(r.names.length).toBe(r.count);
  });

  it('stays inside WORLD_BOUNDS', () => {
    let out = 0;
    for (let k = 0; k < r.xs.length; k++) {
      if (r.xs[k] < WORLD_BOUNDS.minX - 1 || r.xs[k] > WORLD_BOUNDS.maxX + 1 || r.zs[k] < WORLD_BOUNDS.minZ - 1 || r.zs[k] > WORLD_BOUNDS.maxZ + 1) out++;
    }
    expect(out).toBe(0);
  });

  it('has US-101 past SFO and flags the Golden Gate Bridge as a bridge', () => {
    // US-101 (Bayshore Freeway) runs just west of SFO
    const p = latLonToLocal(37.6270, -122.4030);
    expect(nearest(r, p.x, p.z, (i) => r.cls[i] === ROAD_CLASS.MOTORWAY)).toBeLessThan(250);
    // Golden Gate Bridge mid-span ≈ (−8766, −22042)
    expect(nearest(r, -8766, -22042, (i) => r.isBridge[i] === 1)).toBeLessThan(60);
    // Market Street exists (SF)
    expect(r.names.includes('Market Street')).toBe(true);
  });

  it('keeps every class present', () => {
    const seen = new Set(r.cls);
    for (let c = 0; c <= 5; c++) expect(seen.has(c)).toBe(true);
  });
});
