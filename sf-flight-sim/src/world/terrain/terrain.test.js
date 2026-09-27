// Terrain data tests: real public/data/terrain.bin from disk.
import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { latLonToLocal, WORLD_BOUNDS } from '../../core/geo.js';
import { FLATTEN_ZONES } from '../airports/flatten.js';
import { createTerrainData, flattenWeight } from './data.js';
import { loadLandcover } from '../../data/landcover.js';

const dataDir = fileURLToPath(new URL('../../../public/data/', import.meta.url));
const toArrayBuffer = (buf) => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);

async function loadLc() {
  if (!existsSync(dataDir + 'landcover.png')) return null;
  const lc = await loadLandcover(readFileSync(dataDir + 'landcover.png'));
  return { width: lc.width, height: lc.height, bounds: lc.bounds, rgba: lc.data };
}

const at = (lat, lon) => latLonToLocal(lat, lon);

let t; // with landcover (if present)
let tPlain; // height-only water fallback, no flatten zones

beforeAll(async () => {
  const meta = JSON.parse(readFileSync(dataDir + 'terrain.json', 'utf8'));
  const bin = toArrayBuffer(readFileSync(dataDir + 'terrain.bin'));
  t = await createTerrainData(bin, meta, { flattenZones: FLATTEN_ZONES, landcover: await loadLc() });
  tPlain = await createTerrainData(bin.slice(0), meta, { flattenZones: [] });
}, 60000);

describe('terrain data', () => {
  it('covers WORLD_BOUNDS', () => {
    expect(t.bounds.minX).toBeCloseTo(WORLD_BOUNDS.minX, 3);
    expect(t.bounds.maxZ).toBeCloseTo(WORLD_BOUNDS.maxZ, 3);
    expect(t.far.minX).toBeLessThan(-100000);
    expect(t.far.maxX).toBeGreaterThan(100000);
  });

  const peak = (lat, lon, r = 250) => {
    const p = at(lat, lon);
    let best = -Infinity;
    for (let dz = -r; dz <= r; dz += 10) for (let dx = -r; dx <= r; dx += 10) best = Math.max(best, t.getHeight(p.x + dx, p.z + dz));
    return best;
  };

  it('has real summit heights', () => {
    expect(peak(37.7544, -122.4477, 400)).toBeGreaterThan(260); // Twin Peaks ~280
    expect(peak(37.7544, -122.4477, 400)).toBeLessThan(300);
    expect(peak(37.7383, -122.4546)).toBeGreaterThan(265); // Mt Davidson ~283
    expect(peak(37.7383, -122.4546)).toBeLessThan(300);
    expect(peak(37.9291, -122.578)).toBeGreaterThan(740); // Mt Tam East Peak ~780
    expect(peak(37.9291, -122.578)).toBeLessThan(800);
    expect(peak(37.6878, -122.4337, 600)).toBeGreaterThan(370); // San Bruno Mtn ~400
    expect(peak(37.6878, -122.4337, 600)).toBeLessThan(420);
  });

  it('has bathymetry', () => {
    const gg = at(37.8185, -122.478);
    expect(t.getHeight(gg.x, gg.z)).toBeLessThan(-80); // Golden Gate channel ~ -100
    expect(t.getHeight(gg.x, gg.z)).toBeGreaterThan(-125);
    const bay = at(37.75, -122.35);
    expect(t.getHeight(bay.x, bay.z)).toBeLessThan(-3);
    expect(t.getHeight(bay.x, bay.z)).toBeGreaterThan(-25);
    const pacific = at(37.7, -122.9); // west of the map (far grid)
    expect(t.getHeight(pacific.x, pacific.z)).toBeLessThan(-20);
    expect(t.getHeight(-500000, 0)).toBeLessThan(0); // way outside: clamped ocean edge
    expect(Number.isFinite(t.getHeight(NaN, 0))).toBe(true);
  });

  it('applies the SFO flatten zone', () => {
    const zone = FLATTEN_ZONES[0];
    const sfo = at(37.6213, -122.379);
    expect(t.getHeight(sfo.x, sfo.z)).toBeCloseTo(zone.height, 3);
    // every vertex-ish point inside the polygon is exactly flat
    let maxErr = 0;
    for (let z = sfo.z - 1500; z <= sfo.z + 1500; z += 37) {
      for (let x = sfo.x - 2000; x <= sfo.x + 2000; x += 41) {
        if (flattenWeight({ ...zone, blend: 0 }, x, z) === 1) {
          // bilinear cell corners must all be inside for exactness: stay 20 m from the edge
          const inZone = (a, b) => flattenWeight({ ...zone, blend: 0 }, a, b) === 1;
          if (inZone(x + 32, z + 32) && inZone(x - 32, z - 32) && inZone(x + 32, z - 32) && inZone(x - 32, z + 32)) {
            maxErr = Math.max(maxErr, Math.abs(t.getHeight(x, z) - zone.height));
          }
        }
      }
    }
    expect(maxErr).toBeLessThan(1e-3);
    expect(t.isWater(sfo.x, sfo.z)).toBe(false);
    expect(tPlain.getHeight(sfo.x, sfo.z)).not.toBeCloseTo(zone.height, 3);
  });

  it('knows water from land', () => {
    for (const tt of [t, tPlain]) {
      const bay = at(37.75, -122.35);
      expect(tt.isWater(bay.x, bay.z)).toBe(true);
      const downtown = at(37.7897, -122.3972); // Salesforce Tower
      expect(tt.isWater(downtown.x, downtown.z)).toBe(false);
      const pacific = at(37.75, -122.6);
      expect(tt.isWater(pacific.x, pacific.z)).toBe(true);
      const twin = at(37.7516, -122.4477);
      expect(tt.isWater(twin.x, twin.z)).toBe(false);
      expect(tt.isWater(-80000, 0)).toBe(true); // open Pacific outside the mask
    }
  });

  it('is continuous across level borders', () => {
    // walk across the hi/base and base/far borders and check there are no steps
    const lines = [
      [t.hi.minX, (t.hi.minZ + t.hi.maxZ) / 2, 1, 0],
      [t.hi.maxX, t.hi.minZ + 3000, 1, 0],
      [(t.hi.minX + t.hi.maxX) / 2 + 777, t.hi.minZ, 0, 1],
      [t.base.maxX, -10000, 1, 0],
      [-5000, t.base.minZ, 0, 1],
    ];
    for (const [x0, z0, ux, uz] of lines) {
      let prev = t.getHeight(x0 - ux * 5, z0 - uz * 5);
      for (let s = -4.9; s <= 5; s += 0.1) {
        const h = t.getHeight(x0 + ux * s, z0 + uz * s);
        expect(Math.abs(h - prev)).toBeLessThan(0.5);
        prev = h;
      }
    }
  });

  it('normals point up', () => {
    const p = at(37.7516, -122.4477);
    const n = t.getNormal(p.x + 200, p.z);
    expect(n.y).toBeGreaterThan(0.5);
    expect(Math.hypot(n.x, n.y, n.z)).toBeCloseTo(1, 5);
  });

  it('getHeight is fast (>= 5M queries/s)', () => {
    const N = 1_000_000;
    const xs = new Float64Array(4096);
    const zs = new Float64Array(4096);
    for (let i = 0; i < 4096; i++) {
      xs[i] = -30000 + Math.random() * 60000;
      zs[i] = -40000 + Math.random() * 60000;
    }
    const gh = t.getHeight;
    const iw = t.isWater;
    let acc = 0;
    for (let i = 0; i < 200000; i++) acc += gh(xs[i & 4095], zs[i & 4095]); // warm up
    // best of 5 batches (the CI box may be busy)
    let rate = 0;
    let rateW = 0;
    for (let b = 0; b < 5; b++) {
      let t0 = performance.now();
      for (let i = 0; i < N; i++) acc += gh(xs[i & 4095], zs[i & 4095]);
      rate = Math.max(rate, N / ((performance.now() - t0) / 1000));
      t0 = performance.now();
      for (let i = 0; i < N; i++) acc += iw(xs[i & 4095], zs[i & 4095]) ? 1 : 0;
      rateW = Math.max(rateW, N / ((performance.now() - t0) / 1000));
    }
    console.log(`getHeight: ${(rate / 1e6).toFixed(1)} M/s, isWater: ${(rateW / 1e6).toFixed(1)} M/s (checksum ${acc.toFixed(0)})`);
    expect(rate).toBeGreaterThan(5e6);
    expect(rateW).toBeGreaterThan(5e6);
  });
});
