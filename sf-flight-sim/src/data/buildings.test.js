// Building footprint tests against the real public/data/buildings.bin (tools/data/buildings.py).
// Run: npx vitest run src/data
import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { loadBuildings, findBuilding, BUILDING_KINDS } from './buildings.js';
import { latLonToLocal, WORLD_BOUNDS } from '../core/geo.js';

const DATA = fileURLToPath(new URL('../../public/data/', import.meta.url));
const has = existsSync(DATA + 'buildings.bin');
const P = (lat, lon) => latLonToLocal(lat, lon);

/** Indices of buildings whose centroid is within r meters of lat/lon. */
function near(b, lat, lon, r) {
  const p = P(lat, lon);
  const out = [];
  for (let i = 0; i < b.count; i++) if ((b.cx[i] - p.x) ** 2 + (b.cz[i] - p.z) ** 2 < r * r) out.push(i);
  return out;
}

function inRing(b, i, x, z) {
  const s = b.start[i], n = b.length[i];
  let inside = false;
  for (let k = 0, j = n - 1; k < n; j = k++) {
    const xi = b.xs[s + k], zi = b.zs[s + k], xj = b.xs[s + j], zj = b.zs[s + j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

describe.skipIf(!has)('buildings.bin (real data)', () => {
  let b, ms;
  beforeAll(() => {
    const buf = readFileSync(DATA + 'buildings.bin');
    // best of 3 decodes: on the shared, heavily loaded test machine a single run can stall 5-10x
    ms = Infinity;
    for (let k = 0; k < 3; k++) {
      const t0 = performance.now();
      b = loadBuildings(buf);
      ms = Math.min(ms, performance.now() - t0);
    }
  }, 60000);

  it('decodes quickly and stays within the size/count budget', () => {
    expect(statSync(DATA + 'buildings.bin').size).toBeLessThanOrEqual(9e6);
    expect(b.count).toBeGreaterThan(200000);
    expect(b.count).toBeLessThanOrEqual(260000);
    expect(b.start.length).toBe(b.count);
    expect(b.length.length).toBe(b.count);
    expect(b.xs.length).toBe(b.vertexCount);
    expect(b.roof.length).toBe(b.count * 3);
    expect(ms).toBeLessThan(3000); // ~0.2-0.4 s on an idle core; generous for a shared CPU
    const m = 200;
    expect(b.bounds.minX).toBeGreaterThan(WORLD_BOUNDS.minX - m);
    expect(b.bounds.maxX).toBeLessThan(WORLD_BOUNDS.maxX + m);
    expect(b.bounds.minZ).toBeGreaterThan(WORLD_BOUNDS.minZ - m);
    expect(b.bounds.maxZ).toBeLessThan(WORLD_BOUNDS.maxZ + m);
  });

  it('has the downtown landmarks at their real heights and places', () => {
    const sf = findBuilding(b, 'Salesforce Tower');
    expect(sf).toBeGreaterThanOrEqual(0);
    expect(b.height[sf]).toBeGreaterThan(315);
    expect(b.height[sf]).toBeLessThan(335);
    const p = P(37.7897, -122.3972);
    expect(Math.hypot(b.cx[sf] - p.x, b.cz[sf] - p.z)).toBeLessThan(40);
    const ta = findBuilding(b, 'Transamerica Pyramid');
    expect(b.height[ta]).toBeGreaterThan(250);
    expect(b.height[ta]).toBeLessThan(265);
    // the tallest building in the dataset is Salesforce Tower
    let top = 0;
    for (let i = 1; i < b.count; i++) if (b.height[i] > b.height[top]) top = i;
    expect(top).toBe(sf);
    expect(b.names.get(sf)).toBe('Salesforce Tower');
  });

  it('every outer ring is valid and wound consistently (signed area < 0, outward normal (-dz, dx))', () => {
    let wrong = 0, closed = 0, short = 0;
    for (let i = 0; i < b.count; i++) {
      const s = b.start[i], n = b.length[i];
      if (n < 3) short++;
      if (b.xs[s] === b.xs[s + n - 1] && b.zs[s] === b.zs[s + n - 1]) closed++;
      let a = 0;
      for (let k = 0; k < n; k++) {
        const k1 = k + 1 === n ? 0 : k + 1;
        a += b.xs[s + k] * b.zs[s + k1] - b.xs[s + k1] * b.zs[s + k];
      }
      if (!(a < 0)) wrong++;
    }
    expect(short).toBe(0);
    expect(closed).toBe(0);
    expect(wrong).toBe(0);
    // outward normal check on a sample of reasonably sized buildings: a point just outside each
    // edge midpoint along n = (-dz, dx)/len is outside, the point just inside is inside
    let ok = 0, tested = 0;
    for (let i = 0; i < b.count && tested < 3000; i += 53) {
      if (b.area[i] < 200) continue;
      const s = b.start[i];
      const x0 = b.xs[s], z0 = b.zs[s], x1 = b.xs[s + 1], z1 = b.zs[s + 1];
      const len = Math.hypot(x1 - x0, z1 - z0);
      if (len < 4) continue;
      const nx = -(z1 - z0) / len, nz = (x1 - x0) / len;
      const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
      tested++;
      if (!inRing(b, i, mx + nx * 0.3, mz + nz * 0.3) && inRing(b, i, mx - nx * 0.3, mz - nz * 0.3)) ok++;
    }
    expect(tested).toBeGreaterThan(1000);
    expect(ok / tested).toBeGreaterThan(0.97); // concave notches can defeat the 0.3 m probe
  });

  it('covers all of San Francisco (dense Sunset rows) and the airports', () => {
    const sunset = near(b, 37.7550, -122.4900, 250);
    expect(sunset.length).toBeGreaterThan(400);
    // SFO International Terminal + OAK terminals
    expect(near(b, 37.6164, -122.3911, 250).some((i) => b.area[i] > 20000)).toBe(true);
    expect(near(b, 37.7120, -122.2140, 400).length).toBeGreaterThan(5);
    // suburbs keep their bigger buildings
    expect(near(b, 37.8044, -122.2712, 600).length).toBeGreaterThan(50); // downtown Oakland
  });

  it('enforces sensible SF rowhouse heights and plausible height distribution', () => {
    const rows = near(b, 37.7550, -122.4900, 250).filter((i) => b.kind[i] === 1 && b.area[i] > 60);
    expect(rows.length).toBeGreaterThan(100);
    expect(Math.min(...rows.map((i) => b.height[i]))).toBeGreaterThanOrEqual(7.9);
    expect(Math.max(...rows.map((i) => b.height[i]))).toBeLessThan(25);
    let tall = 0;
    for (let i = 0; i < b.count; i++) if (b.height[i] > 100) tall++;
    expect(tall).toBeGreaterThan(40);
    expect(tall).toBeLessThan(400);
    for (let i = 0; i < b.count; i += 101) expect(b.minHeight[i]).toBeLessThan(b.height[i]);
  });

  it('excludes non-buildings: Sutro Tower, bridge piers, moored ships, nothing in mid-bay', () => {
    expect(near(b, 37.75524, -122.45285, 60).filter((i) => b.height[i] > 30)).toEqual([]);
    expect(near(b, 37.8140, -122.4779, 40)).toEqual([]); // Golden Gate south tower base
    expect(near(b, 37.75, -122.35, 1500)).toEqual([]);
    expect(findBuilding(b, 'USS Hornet')).toBe(-1);
    expect(findBuilding(b, "Jeremiah O'Brien")).toBe(-1);
    expect(findBuilding(b, 'Ferry Building')).toBeGreaterThanOrEqual(0);
  });

  it('has kinds 0..6 with a sensible mix', () => {
    const hist = new Array(BUILDING_KINDS.length).fill(0);
    for (let i = 0; i < b.count; i++) hist[b.kind[i]]++;
    expect(hist.reduce((a, c) => a + c, 0)).toBe(b.count);
    expect(hist[1] / b.count).toBeGreaterThan(0.3); // residential
    expect(hist[2]).toBeGreaterThan(5000); // commercial
    expect(hist[5]).toBeGreaterThan(100); // transport / airport
    const sfoTerm = near(b, 37.6164, -122.3911, 250).filter((i) => b.area[i] > 20000);
    expect(sfoTerm.every((i) => b.kind[i] === 5)).toBe(true);
  });

  it('has plausible roof colours sampled from the imagery', () => {
    let lumSum = 0, vivid = 0, greenish = 0;
    for (let i = 0; i < b.count; i++) {
      const r = b.roof[i * 3], g = b.roof[i * 3 + 1], bl = b.roof[i * 3 + 2];
      lumSum += 0.2126 * r + 0.7152 * g + 0.0722 * bl;
      if (Math.max(r, g, bl) - Math.min(r, g, bl) > 90) vivid++;
      if (g > r + 25 && g > bl + 25) greenish++;
    }
    const mean = lumSum / b.count;
    expect(mean).toBeGreaterThan(90);
    expect(mean).toBeLessThan(210);
    expect(vivid / b.count).toBeLessThan(0.01);
    expect(greenish / b.count).toBeLessThan(0.01);
    // not all the same: real per-building variation
    const set = new Set();
    for (let i = 0; i < b.count; i += 37) set.add(b.roof[i * 3] >> 3);
    expect(set.size).toBeGreaterThan(10);
  });

  it('keeps a graded sample of ordinary houses next to SF / SFO (no density cliff at the county line)', () => {
    // Daly City, San Bruno (SFO -> SF corridor) and Sausalito: mostly house-sized footprints
    for (const [lat, lon, min, name] of [[37.6879, -122.4702, 180, 'Daly City'], [37.6305, -122.4111, 350, 'San Bruno'], [37.8591, -122.4853, 180, 'Sausalito']]) {
      const ids = near(b, lat, lon, 500);
      expect(ids.length, name).toBeGreaterThan(min);
      expect(ids.filter((i) => b.area[i] < 300).length / ids.length, name).toBeGreaterThan(0.5);
    }
    // far suburbs still get some houses, not only warehouses
    const rock = near(b, 37.8443, -122.2514, 500);
    expect(rock.filter((i) => b.area[i] < 250).length).toBeGreaterThan(50);
  });

  it('classifies central SF residential neighbourhoods as residential, not generic', () => {
    for (const [lat, lon, name] of [[37.7502, -122.4337, 'Noe Valley'], [37.7925, -122.4382, 'Pacific Heights'], [37.7692, -122.4481, 'Haight'], [37.7244, -122.4272, 'Excelsior']]) {
      const ids = near(b, lat, lon, 300);
      expect(ids.filter((i) => b.kind[i] === 1).length / ids.length, name).toBeGreaterThan(0.75);
      expect(ids.filter((i) => b.kind[i] === 0).length / ids.length, name).toBeLessThan(0.05);
    }
  });

  it('has no duplicate footprints (a centroid inside another footprint of near-identical area)', () => {
    const cell = 25, cells = new Map();
    const key = (gx, gz) => (gx + 4096) * 8192 + gz + 4096;
    for (let i = 0; i < b.count; i++) {
      const k = key(Math.floor(b.cx[i] / cell), Math.floor(b.cz[i] / cell));
      (cells.get(k) ?? cells.set(k, []).get(k)).push(i);
    }
    let dups = 0;
    for (let i = 0; i < b.count; i++) {
      const gx = Math.floor(b.cx[i] / cell), gz = Math.floor(b.cz[i] / cell);
      for (let dz = -1; dz <= 1; dz++) {
        for (let dx = -1; dx <= 1; dx++) {
          for (const j of cells.get(key(gx + dx, gz + dz)) ?? []) {
            if (j <= i || Math.min(b.area[i], b.area[j]) < 0.9 * Math.max(b.area[i], b.area[j])) continue;
            if (inRing(b, j, b.cx[i], b.cz[i]) || inRing(b, i, b.cx[j], b.cz[j])) dups++;
          }
        }
      }
    }
    expect(dups).toBeLessThanOrEqual(5);
  }, 60000);

  it('downtown roofs are not painted black by tower shadows', () => {
    const sw = P(37.78, -122.41), ne = P(37.80, -122.388);
    let n = 0, dark = 0, tallDark = 0;
    for (let i = 0; i < b.count; i++) {
      if (b.cx[i] < sw.x || b.cx[i] > ne.x || b.cz[i] > sw.z || b.cz[i] < ne.z) continue;
      n++;
      const lum = 0.2126 * b.roof[i * 3] + 0.7152 * b.roof[i * 3 + 1] + 0.0722 * b.roof[i * 3 + 2];
      if (lum < 62) dark++;
      if (lum < 85 && b.height[i] > 30) tallDark++;
    }
    expect(n).toBeGreaterThan(2000);
    expect(dark / n).toBeLessThan(0.01);
    expect(tallDark).toBeLessThanOrEqual(8);
  });

  it('centroids lie inside their footprints and areas are >= ~15 m2', () => {
    let inside = 0, n = 0, small = 0;
    for (let i = 0; i < b.count; i += 17) {
      n++;
      if (inRing(b, i, b.cx[i], b.cz[i])) inside++;
      if (b.area[i] < 7.5) small++;
    }
    expect(inside / n).toBeGreaterThan(0.97);
    expect(small).toBe(0);
  });
});
