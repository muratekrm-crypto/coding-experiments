// Terrain data + CPU queries against the real public/data/terrain.bin (and landcover.png).
import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { buildTerrain } from './build.js';
import { createHeightfield } from './heightfield.js';
import { landcoverFromPNG } from './landcover.js';
import { unpredict, sampleGrid, pointInPolygon, polygonBounds, computeNormalsRG8, decodeTerrain, SEAWALL_BLEND } from './data.js';
import { FLATTEN_ZONES } from '../airports/flatten.js';
import { latLonToLocal, WORLD_BOUNDS, HI_BOUNDS } from '../../core/geo.js';

const dataPath = (f) => fileURLToPath(new URL(`../../../public/data/${f}`, import.meta.url));
const at = (lat, lon) => latLonToLocal(lat, lon);

let built;
let hf;
let hfNoLc;

beforeAll(async () => {
  const meta = JSON.parse(readFileSync(dataPath('terrain.json'), 'utf8'));
  const buffer = readFileSync(dataPath('terrain.bin'));
  built = await buildTerrain(buffer, meta, FLATTEN_ZONES);
  const landcover = existsSync(dataPath('landcover.png')) ? landcoverFromPNG(readFileSync(dataPath('landcover.png'))) : null;
  hf = createHeightfield(built.grids, { zones: FLATTEN_ZONES, landcover });
  hfNoLc = createHeightfield(built.grids, { zones: FLATTEN_ZONES });
}, 60000);

/** Highest terrain within `radius` m of a lat/lon (summits in the task list sit slightly off-peak). */
function summit(lat, lon, radius, step = 7.5) {
  const p = at(lat, lon);
  let best = -Infinity;
  for (let dz = -radius; dz <= radius; dz += step) {
    for (let dx = -radius; dx <= radius; dx += step) {
      if (dx * dx + dz * dz <= radius * radius) best = Math.max(best, hf.getHeight(p.x + dx, p.z + dz));
    }
  }
  return best;
}

describe('terrain.bin decoding', () => {
  it('decodes three nested grids covering the map', () => {
    const [hi, base, far] = built.grids;
    expect(hi.name).toBe('hi');
    expect(base.name).toBe('base');
    expect(far.name).toBe('far');
    expect(hi.dx).toBe(7.5);
    expect(base.dx).toBe(30);
    expect(far.dx).toBe(240);
    // coverage: hi ⊇ HI_BOUNDS, base ⊇ WORLD_BOUNDS, far ⊇ WORLD_BOUNDS ± 120 km
    const cover = (g, b, m = 0) => {
      expect(g.x0).toBeLessThanOrEqual(b.minX - m);
      expect(g.z0).toBeLessThanOrEqual(b.minZ - m);
      expect(g.x0 + (g.nx - 1) * g.dx).toBeGreaterThanOrEqual(b.maxX + m);
      expect(g.z0 + (g.nz - 1) * g.dx).toBeGreaterThanOrEqual(b.maxZ + m);
    };
    cover(hi, HI_BOUNDS);
    cover(base, WORLD_BOUNDS);
    cover(far, WORLD_BOUNDS, 119000);
    // lattices nest (x0/z0 multiples of the spacing)
    for (const g of built.grids) {
      expect(Math.abs(g.x0 / g.dx - Math.round(g.x0 / g.dx))).toBeLessThan(1e-9);
      expect(Math.abs(g.z0 / g.dx - Math.round(g.z0 / g.dx))).toBeLessThan(1e-9);
    }
    for (const g of built.grids) expect(g.h.every(Number.isFinite)).toBe(true);
  });

  it('unpredict reverses the planar predictor + zigzag coding', () => {
    // 3x2 grid, heights in decimetres: 10 12 15 / 11 14 20
    const q = [10, 12, 15, 11, 14, 20];
    const nx = 3;
    const r = q.map((v, k) => {
      const i = k % nx;
      const j = Math.floor(k / nx);
      const left = i > 0 ? q[k - 1] : 0;
      const up = j > 0 ? q[k - nx] : 0;
      const ul = i > 0 && j > 0 ? q[k - nx - 1] : 0;
      const pred = j === 0 ? left : i === 0 ? up : left + up - ul;
      return v - pred;
    });
    const planes = new Uint8Array(12);
    r.forEach((v, k) => {
      const u = ((v << 1) ^ (v >> 31)) >>> 0;
      planes[k] = u & 255;
      planes[6 + k] = u >> 8;
    });
    expect(Array.from(unpredict(planes, 3, 2)).map((v) => Math.round(v * 10))).toEqual(q);
  });
});

describe('sanity heights (real DEM)', () => {
  it('summits', () => {
    expect(summit(37.7544, -122.4477, 400)).toBeGreaterThan(265); // Twin Peaks ~281 m
    expect(summit(37.7544, -122.4477, 400)).toBeLessThan(295);
    expect(summit(37.7383, -122.4546, 300)).toBeCloseTo(283, -1.5); // Mt Davidson
    expect(summit(37.9291, -122.578, 300)).toBeGreaterThan(750); // Mt Tam East Peak ~784 m
    expect(summit(37.9291, -122.578, 300)).toBeLessThan(800);
    expect(summit(37.6878, -122.4337, 600)).toBeGreaterThan(380); // San Bruno Mtn ~400 m
    expect(summit(37.8816, -121.9142, 1500, 60)).toBeGreaterThan(1080); // Mt Diablo (far grid)
  });

  it('water depths', () => {
    const gg = at(37.8175, -122.478);
    expect(hf.getHeight(gg.x, gg.z)).toBeLessThan(-80); // Golden Gate channel ~ -100 m
    const bay = at(37.75, -122.35);
    const hb = hf.getHeight(bay.x, bay.z);
    expect(hb).toBeLessThan(-3);
    expect(hb).toBeGreaterThan(-25);
  });

  it('outside the data: deep Pacific to the west, land to the east', () => {
    expect(hf.getHeight(-400000, 0)).toBeLessThan(-50);
    expect(hf.getHeight(400000, 0)).toBeGreaterThan(0);
    expect(Number.isFinite(hf.getHeight(1e7, -1e7))).toBe(true);
  });
});

describe('flatten zones', () => {
  it('SFO airfield is baked flat at the zone height', { timeout: 30000 }, () => {
    const zone = FLATTEN_ZONES.find((z) => /SFO/i.test(z.name)) ?? FLATTEN_ZONES[0];
    const sfo = at(37.6213, -122.379);
    expect(pointInPolygon(zone.polygon, sfo.x, sfo.z)).toBe(true);
    expect(hf.getHeight(sfo.x, sfo.z)).toBeCloseTo(zone.height, 3);
    // every sample strictly inside the polygon is exactly at the zone height
    let inside = 0;
    for (const g of built.grids.slice(0, 2)) {
      for (let j = 0; j < g.nz; j += 3) {
        for (let i = 0; i < g.nx; i += 3) {
          const x = g.x0 + i * g.dx;
          const z = g.z0 + j * g.dx;
          if (!pointInPolygon(zone.polygon, x, z)) continue;
          inside++;
          expect(Math.abs(g.h[j * g.nx + i] - zone.height)).toBeLessThan(1e-4);
        }
      }
    }
    expect(inside).toBeGreaterThan(1000);
    // 28R threshold and the spawn point are on the flattened field
    for (const [x, z] of [[1930, 862], [latLonToLocal(37.61353, -122.35714).x, latLonToLocal(37.61353, -122.35714).z]]) {
      expect(hf.getHeight(x, z)).toBeCloseTo(zone.height, 1);
      expect(hf.isWater(x, z)).toBe(false);
    }
  });

  it('over water the zone ends in a short seawall (no raised strip of imagery-water)', async () => {
    const meta = JSON.parse(readFileSync(dataPath('terrain.json'), 'utf8'));
    const raw = await decodeTerrain(readFileSync(dataPath('terrain.bin')), meta); // natural heights
    const zone = FLATTEN_ZONES.find((z) => /SFO/i.test(z.name)) ?? FLATTEN_ZONES[0];
    const hi = built.grids[0];
    const rawHi = raw[0];
    const distTo = (x, z) => {
      let best = Infinity;
      const p = zone.polygon;
      for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
        const [ax, az] = p[j];
        const [bx, bz] = p[i];
        const dx = bx - ax;
        const dz = bz - az;
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
        best = Math.min(best, Math.hypot(ax + dx * t - x, az + dz * t - z));
      }
      return best;
    };
    const zb = polygonBounds(zone.polygon);
    let band = 0;
    for (let j = 0; j < hi.nz; j++) {
      for (let i = 0; i < hi.nx; i++) {
        const k = j * hi.nx + i;
        if (rawHi.h[k] > -0.5 || hi.h[k] <= 0.2) continue; // natural seabed that the bake raised above the sea
        const x = hi.x0 + i * hi.dx;
        const z = hi.z0 + j * hi.dx;
        if (x < zb.minX - 500 || x > zb.maxX + 500 || z < zb.minZ - 500 || z > zb.maxZ + 500) continue;
        if (pointInPolygon(zone.polygon, x, z)) continue;
        band++;
        // natural height <= -0.5 m: blend width <= seawall + 16 % of the land blend (smooth transition)
        expect(distTo(x, z)).toBeLessThan(SEAWALL_BLEND + 0.16 * Math.max((zone.blend ?? 100) - SEAWALL_BLEND, 0) + 1);
      }
    }
    expect(band).toBeGreaterThan(0);
    // the zone mask marks the airfield
    const zm = built.zoneMasks;
    expect(zm.tiles.length).toBe(Math.min(FLATTEN_ZONES.length, 4));
    const t = zm.tiles[FLATTEN_ZONES.indexOf(zone)];
    const at28R = [1930, 862];
    const u = Math.floor(((at28R[0] - t.minX) / (t.maxX - t.minX)) * t.uMax * zm.width);
    const v = Math.floor((t.v0 + ((at28R[1] - t.minZ) / (t.maxZ - t.minZ)) * (t.v1 - t.v0)) * zm.height);
    expect(zm.data[v * zm.width + u]).toBe(255);
    expect(zm.data[t.v0 * zm.height * zm.width]).toBe(0); // tile corner: open bay / land far from the field
  }, 60000);

  it('zones are dry land even with the height-only water test', () => {
    const sfo = at(37.6213, -122.379);
    expect(hfNoLc.isWater(sfo.x, sfo.z)).toBe(false);
  });
});

describe('isWater', () => {
  it('mid-bay is water, downtown and Twin Peaks are not', () => {
    for (const h of [hf, hfNoLc]) {
      const bay = at(37.75, -122.35);
      expect(h.isWater(bay.x, bay.z)).toBe(true);
      const gg = at(37.8175, -122.478);
      expect(h.isWater(gg.x, gg.z)).toBe(true);
      const downtown = at(37.7897, -122.3972); // Salesforce Tower
      expect(h.isWater(downtown.x, downtown.z)).toBe(false);
      const tp = at(37.7516, -122.4478);
      expect(h.isWater(tp.x, tp.z)).toBe(false);
    }
    // Pacific far west (outside landcover) falls back to heights
    expect(hf.isWater(-80000, -10000)).toBe(true);
  });

  it('landcover land is never below the sea plane (shoreline consistency baked in terrain.bin)', () => {
    if (!hf.landcover) return;
    const oak = at(37.7126, -122.2197); // Oakland airport sits on fill that the raw DEM puts below 0 m
    expect(hf.isWater(oak.x, oak.z)).toBe(false);
    expect(hf.getHeight(oak.x, oak.z)).toBeGreaterThan(0.3);
  });
});

describe('continuity and normals', () => {
  it('no steps across the hi/base and base/far grid borders', () => {
    const [hi, base] = built.grids;
    const borders = [
      // [x, z, dirX, dirZ]: walk across each border
      [hi.x0, -10000, 1, 0],
      [hi.x0 + (hi.nx - 1) * hi.dx, -8000, 1, 0],
      [-5000, hi.z0, 0, 1],
      [-5000, hi.z0 + (hi.nz - 1) * hi.dx, 0, 1],
      [base.x0, -5000, 1, 0],
      [base.x0 + (base.nx - 1) * base.dx, -20000, 1, 0],
      [0, base.z0, 0, 1],
      [10000, base.z0 + (base.nz - 1) * base.dx, 0, 1],
    ];
    for (const [x, z, dx, dz] of borders) {
      let maxJump = 0;
      let prev = hf.getHeight(x - 200 * dx, z - 200 * dz);
      for (let s = -200 + 0.5; s <= 200; s += 0.5) {
        const h = hf.getHeight(x + s * dx, z + s * dz);
        maxJump = Math.max(maxJump, Math.abs(h - prev));
        prev = h;
      }
      // 0.5 m steps: slopes of the steepest terrain give < ~0.6 m; a data step would be larger
      expect(maxJump).toBeLessThan(0.8);
    }
  });

  it('getNormal is unit length, up on flat ground, zero-alloc with out', () => {
    const out = { x: 0, y: 0, z: 0 };
    const sfo = at(37.6213, -122.379);
    const n = hf.getNormal(sfo.x, sfo.z, out);
    expect(n).toBe(out);
    expect(n.y).toBeGreaterThan(0.9999);
    const tp = at(37.7516, -122.4478);
    for (const [x, z] of [[tp.x + 60, tp.z], [tp.x, tp.z + 80], [-17568, -34000]]) {
      hf.getNormal(x, z, out);
      expect(Math.hypot(out.x, out.y, out.z)).toBeCloseTo(1, 6);
      expect(out.y).toBeGreaterThan(0.3);
    }
    // east-facing slope: normal points east
    const e = hf.getHeight(tp.x + 100, tp.z) < hf.getHeight(tp.x - 100, tp.z);
    hf.getNormal(tp.x + 60, tp.z, out);
    if (e) expect(out.x).toBeGreaterThan(0);
  });

  it('RG8 normal maps agree with getNormal', () => {
    const g = built.grids[1];
    const nrm = built.normals[1];
    const out = {};
    for (const [i, j] of [[400, 600], [900, 900], [1200, 300]]) {
      const x = g.x0 + i * g.dx;
      const z = g.z0 + j * g.dx;
      hf.getNormal(x, z, out);
      const k = (j * g.nx + i) * 2;
      expect(nrm[k] / 127.5 - 1).toBeCloseTo(out.x, 1);
      expect(nrm[k + 1] / 127.5 - 1).toBeCloseTo(out.z, 1);
    }
    expect(computeNormalsRG8({ nx: 2, nz: 2, dx: 1, h: new Float32Array([0, 0, 0, 0]) })).toEqual(new Uint8Array([128, 128, 128, 128, 128, 128, 128, 128]));
  });

  it('sampleGrid matches getHeight inside the base grid', () => {
    const base = built.grids[1];
    const p = at(37.9, -122.2); // outside hi, inside base
    expect(sampleGrid(base, p.x, p.z)).toBeCloseTo(hf.getHeight(p.x, p.z), 5);
  });
});

/**
 * Queries per second of CPU time: process CPU time (not wall time) so the test is robust when the
 * machine is shared; best of a few batches.
 */
function rate(fn, n, batches = 4) {
  const cpu = () => (typeof process !== 'undefined' && process.cpuUsage ? process.cpuUsage().user / 1000 : performance.now());
  let best = 0;
  for (let b = 0; b < batches; b++) {
    const t0 = cpu();
    const r = fn(n, b);
    const ms = Math.max(cpu() - t0, 1e-3);
    expect(Number.isFinite(r)).toBe(true);
    best = Math.max(best, n / (ms / 1000));
  }
  return best;
}

describe('performance', () => {
  it('getHeight >= 5 M queries/s', () => {
    const q = (n, b) => {
      let s = 0;
      for (let i = 0; i < n; i++) s += hf.getHeight(-20000 + ((i * 13 + b) % 45000), -35000 + ((i * 7) % 52000));
      return s;
    };
    q(200_000, 9); // warm up
    expect(rate(q, 1_000_000)).toBeGreaterThan(5e6);
  });

  it('isWater >= 2 M queries/s', () => {
    const q = (n, b) => {
      let w = 0;
      for (let i = 0; i < n; i++) w += hf.isWater(-20000 + ((i * 13 + b) % 45000), -35000 + ((i * 7) % 52000)) ? 1 : 0;
      return w;
    };
    q(100_000, 9);
    expect(rate(q, 400_000)).toBeGreaterThan(2e6);
  });
});
