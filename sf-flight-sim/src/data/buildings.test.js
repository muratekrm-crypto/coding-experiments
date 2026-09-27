import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { loadBuildings, BUILDING_KIND } from './buildings.js';
import { WORLD_BOUNDS, latLonToLocal } from '../core/geo.js';

const file = (name) => fileURLToPath(new URL(`../../public/data/${name}`, import.meta.url));

/** Tallest building whose centroid is within r metres of (lat, lon). */
function tallestNear(b, lat, lon, r) {
  const p = latLonToLocal(lat, lon);
  let best = -1;
  for (let i = 0; i < b.count; i++) {
    const dx = b.cx[i] - p.x, dz = b.cz[i] - p.z;
    if (dx * dx + dz * dz < r * r && (best < 0 || b.height[i] > b.height[best])) best = i;
  }
  return best;
}

describe('buildings.bin', () => {
  let b;
  beforeAll(async () => {
    b = await loadBuildings(readFileSync(file('buildings.bin')));
  });

  it('respects the size/count budget', () => {
    expect(statSync(file('buildings.bin')).size).toBeLessThanOrEqual(12 * 1024 * 1024);
    expect(b.count).toBeGreaterThan(150000);
    expect(b.count).toBeLessThanOrEqual(260000);
    const meta = JSON.parse(readFileSync(file('buildings.json'), 'utf8'));
    expect(meta.count).toBe(b.count);
  });

  it('has consistent arrays', () => {
    expect(b.height.length).toBe(b.count);
    expect(b.minHeight.length).toBe(b.count);
    expect(b.kind.length).toBe(b.count);
    expect(b.start[b.count - 1] + b.length[b.count - 1]).toBe(b.xs.length);
    for (let i = 0; i < b.count; i++) {
      if (b.length[i] < 3) throw new Error(`degenerate ring at ${i}`);
      if (!(b.height[i] > b.minHeight[i] && b.height[i] < 400)) throw new Error(`bad height at ${i}`);
      if (b.kind[i] > BUILDING_KIND.OTHER) throw new Error(`bad kind at ${i}`);
    }
  });

  it('stays inside WORLD_BOUNDS', () => {
    const m = 3000; // footprints may overhang the edge slightly; centroids are inside
    expect(b.bounds.minX).toBeGreaterThan(WORLD_BOUNDS.minX - m);
    expect(b.bounds.maxX).toBeLessThan(WORLD_BOUNDS.maxX + m);
    expect(b.bounds.minZ).toBeGreaterThan(WORLD_BOUNDS.minZ - m);
    expect(b.bounds.maxZ).toBeLessThan(WORLD_BOUNDS.maxZ + m);
    for (let i = 0; i < b.count; i++) {
      if (b.cx[i] < WORLD_BOUNDS.minX || b.cx[i] > WORLD_BOUNDS.maxX || b.cz[i] < WORLD_BOUNDS.minZ || b.cz[i] > WORLD_BOUNDS.maxZ) {
        throw new Error(`centroid outside bounds at ${i}`);
      }
    }
  });

  it('winds every ring counter-clockwise seen from above (negative signed area in x,z)', () => {
    let bad = 0;
    for (let i = 0; i < b.count; i++) {
      const s = b.start[i], n = b.length[i];
      let a = 0;
      for (let k = 0; k < n; k++) {
        const k1 = k + 1 < n ? k + 1 : 0;
        a += (b.xs[s + k] - b.xs[s]) * (b.zs[s + k1] - b.zs[s]) - (b.xs[s + k1] - b.xs[s]) * (b.zs[s + k] - b.zs[s]);
      }
      if (!(a < 0)) bad++;
    }
    expect(bad).toBe(0);
  });

  it('has Salesforce Tower (~326 m) and the Transamerica Pyramid (~260 m)', () => {
    const sf = tallestNear(b, 37.7897, -122.3972, 80);
    expect(sf).toBeGreaterThanOrEqual(0);
    expect(b.height[sf]).toBeGreaterThan(300);
    expect(b.height[sf]).toBeLessThan(340);
    expect(b.names.get(sf)).toMatch(/Salesforce/);
    const ta = tallestNear(b, 37.7952, -122.4028, 60);
    expect(b.height[ta]).toBeGreaterThan(245);
    expect(b.height[ta]).toBeLessThan(270);
  });

  it('includes buildings at SFO', () => {
    let n = 0;
    for (let i = 0; i < b.count; i++) {
      if (Math.abs(b.cx[i]) < 2500 && Math.abs(b.cz[i]) < 2500 && b.kind[i] === BUILDING_KIND.TRANSPORT) n++;
    }
    expect(n).toBeGreaterThan(20);
  });
});
