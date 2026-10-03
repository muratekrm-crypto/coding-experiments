// Terrain unit tests: codec, real-data sanity heights, flatten zones, water, throughput and the
// CDLOD crack-free invariants. Run: npx vitest run src/world/terrain
import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { inflate } from './codec.js';
import { loadTerrainData, polygonSignedDistance, bakeFlattenZones } from './heightfield.js';
import { buildBoundsPyramids, nodeBounds, computeShadingMap } from './prep.js';
import { createLodSelector, morphVertex, LOD_DEFAULTS } from './cdlod.js';
import { latLonToLocal } from '../../core/geo.js';
import { FLATTEN_ZONES } from '../airports/flatten.js';

const DATA = fileURLToPath(new URL('../../../public/data/', import.meta.url));
const hasData = existsSync(DATA + 'terrain.bin');
const local = (lat, lon) => latLonToLocal(lat, lon);

describe('inflate', () => {
  it('round-trips zlib streams of every block type', () => {
    const rnd = (n, seed) => {
      const a = new Uint8Array(n);
      let s = seed;
      for (let i = 0; i < n; i++) {
        s = (s * 1103515245 + 12345) >>> 0;
        a[i] = s >>> 24;
      }
      return a;
    };
    const text = new TextEncoder().encode('the quick brown fog rolls through the golden gate '.repeat(500));
    const smooth = new Uint8Array(200000).map((_, i) => (Math.sin(i / 50) * 40 + 128) | 0);
    for (const src of [new Uint8Array(0), rnd(70000, 1), text, smooth, rnd(10, 7)]) {
      for (const level of [0, 1, 6, 9]) {
        const z = deflateSync(src, { level });
        const out = inflate(new Uint8Array(z.buffer, z.byteOffset, z.length));
        expect(out.length).toBe(src.length);
        expect(Buffer.from(out).equals(Buffer.from(src))).toBe(true);
      }
    }
  });
});

describe.runIf(hasData)('terrain data', () => {
  let t;
  let meta;
  let buf;
  beforeAll(async () => {
    buf = readFileSync(DATA + 'terrain.bin');
    meta = JSON.parse(readFileSync(DATA + 'terrain.json', 'utf8'));
    let landcover = null;
    if (existsSync(DATA + 'landcover.png')) {
      try {
        const { loadLandcover } = await import('../../data/landcover.js');
        landcover = [];
        for (const name of ['landcover.png', 'landcover-hi.png']) {
          if (!existsSync(DATA + name)) continue;
          const m = JSON.parse(readFileSync(DATA + name.replace('.png', '.json'), 'utf8'));
          landcover.push(await loadLandcover(readFileSync(DATA + name), { meta: m, bounds: m.bounds }));
        }
      } catch (e) {
        console.warn('landcover unavailable for the test:', e.message);
      }
    }
    t = loadTerrainData(buf, meta, { landcover });
  }, 60000);

  const peak = (lat, lon, r) => {
    const c = local(lat, lon);
    let best = -Infinity;
    for (let dz = -r; dz <= r; dz += 5) for (let dx = -r; dx <= r; dx += 5) best = Math.max(best, t.getHeight(c.x + dx, c.z + dz));
    return best;
  };
  const trough = (lat, lon, r) => {
    const c = local(lat, lon);
    let best = Infinity;
    for (let dz = -r; dz <= r; dz += 10) for (let dx = -r; dx <= r; dx += 10) best = Math.min(best, t.getHeight(c.x + dx, c.z + dz));
    return best;
  };

  it('is within the 9 MB .bin budget', () => {
    expect(buf.length).toBeLessThanOrEqual(9 * 1024 * 1024);
    expect(meta.grids.map((g) => g.name).sort()).toEqual(['base', 'far', 'hi']);
  });

  it('has real heights at known landmarks', () => {
    expect(peak(37.752, -122.4475, 300)).toBeGreaterThan(265); // Twin Peaks ~280
    expect(peak(37.752, -122.4475, 300)).toBeLessThan(295);
    expect(peak(37.7383, -122.4545, 200)).toBeGreaterThan(268); // Mt Davidson ~283
    expect(peak(37.9293, -122.5776, 250)).toBeGreaterThan(740); // Mt Tam East Peak ~780
    expect(peak(37.6855, -122.4335, 600)).toBeGreaterThan(370); // San Bruno Mtn ~400
    expect(peak(37.8817, -121.9142, 600)).toBeGreaterThan(1000); // Mt Diablo (FAR grid)
    expect(trough(37.817, -122.478, 600)).toBeLessThan(-80); // Golden Gate channel ~-100
    const bay = local(37.72, -122.32);
    expect(t.getHeight(bay.x, bay.z)).toBeLessThan(-3);
    expect(t.getHeight(bay.x, bay.z)).toBeGreaterThan(-20);
    const pacific = local(37.75, -122.8); // west of the map
    expect(t.getHeight(pacific.x, pacific.z)).toBeLessThan(-15);
  });

  it('bakes the airport flatten zones (exactly flat, dry)', () => {
    for (const zone of FLATTEN_ZONES) {
      // a grid of points well inside the polygon
      let n = 0;
      let xs = 0;
      let zs = 0;
      for (const [x, z] of zone.polygon) {
        xs += x;
        zs += z;
        n++;
      }
      const cx = xs / n;
      const cz = zs / n;
      if (polygonSignedDistance(zone.polygon, cx, cz) > -50) continue;
      for (let i = -3; i <= 3; i++) {
        for (let j = -3; j <= 3; j++) {
          const x = cx + i * 37;
          const z = cz + j * 29;
          if (polygonSignedDistance(zone.polygon, x, z) > -1) continue;
          expect(t.getHeight(x, z)).toBeCloseTo(zone.height, 3);
          expect(t.isWater(x, z)).toBe(false);
        }
      }
    }
    const sfo = local(37.6213, -122.379);
    expect(t.getHeight(sfo.x, sfo.z)).toBeGreaterThan(1.5);
    expect(t.getHeight(sfo.x, sfo.z)).toBeLessThan(5.5);
    expect(t.isWater(sfo.x, sfo.z)).toBe(false);
  });

  it('seawall blend: no dry strip around a Bay-fill zone', () => {
    // synthetic zone on open water: just outside the dilated core the ground must drop below the sea
    const g = { minX: 0, minZ: 0, spacing: 10, width: 200, height: 200, data: new Float32Array(200 * 200).fill(-3) };
    bakeFlattenZones(g, [{ polygon: [[500, 500], [1500, 500], [1500, 1500], [500, 1500]], height: 4, blend: 150 }]);
    const at = (x, z) => g.data[Math.floor(z / 10) * 200 + Math.floor(x / 10)];
    expect(at(1000, 1000)).toBe(4);
    expect(at(1505, 1000)).toBe(4); // dilated core (1.5 texels)
    expect(at(1545, 1000)).toBeLessThan(0); // < 3 texels outside: under water already
    expect(at(1700, 1000)).toBeLessThan(-1.4);
  });

  it('answers isWater from land cover / height', () => {
    const bay = local(37.72, -122.32);
    expect(t.isWater(bay.x, bay.z)).toBe(true);
    const tp = local(37.752, -122.4475);
    expect(t.isWater(tp.x, tp.z)).toBe(false);
    const gg = local(37.817, -122.478);
    expect(t.isWater(gg.x, gg.z)).toBe(true);
    const ocean = local(37.7, -123.3); // beyond land cover: height fallback
    expect(t.isWater(ocean.x, ocean.z)).toBe(true);
    const diablo = local(37.8817, -121.9142);
    expect(t.isWater(diablo.x, diablo.z)).toBe(false);
  });

  it('returns unit normals (up on the flat airfield)', () => {
    const n = { x: 0, y: 0, z: 0 };
    const sfo = local(37.6213, -122.379);
    t.getNormal(sfo.x, sfo.z, n);
    expect(n.y).toBeCloseTo(1, 4);
    const slope = local(37.7525, -122.4465);
    t.getNormal(slope.x, slope.z, n);
    expect(Math.hypot(n.x, n.y, n.z)).toBeCloseTo(1, 6);
    expect(n.y).toBeLessThan(0.999);
  });

  it('is continuous across grid seams', () => {
    // walk across the HI->BASE and BASE->FAR boundaries in 1 m steps: no jumps
    const hi = t.grids[0];
    const base = t.grids[1];
    for (const [x0, x1, z] of [
      [hi.minX - 400, hi.minX + 400, -15000],
      [base.minX + base.width * base.spacing - 800, base.minX + base.width * base.spacing + 200, 0],
    ]) {
      let prev = t.getHeight(x0, z);
      for (let x = x0 + 1; x <= x1; x += 1) {
        const h = t.getHeight(x, z);
        expect(Math.abs(h - prev)).toBeLessThan(5);
        prev = h;
      }
    }
  });

  it('answers >= 5 M getHeight queries per second', () => {
    const N = 2_000_000;
    const xs = new Float64Array(N);
    const zs = new Float64Array(N);
    let s = 12345;
    for (let i = 0; i < N; i++) {
      s = (s * 1664525 + 1013904223) >>> 0;
      xs[i] = -24000 + (s / 2 ** 32) * 48000;
      s = (s * 1664525 + 1013904223) >>> 0;
      zs[i] = -37000 + (s / 2 ** 32) * 56000;
    }
    let best = 0;
    let sink = 0;
    for (let run = 0; run < 4; run++) {
      const t0 = performance.now();
      for (let i = 0; i < N; i++) sink += t.getHeight(xs[i], zs[i]);
      const rate = N / ((performance.now() - t0) / 1000);
      best = Math.max(best, rate);
    }
    expect(Number.isFinite(sink)).toBe(true);
    console.log(`getHeight: ${(best / 1e6).toFixed(1)} M queries/s`);
    expect(best).toBeGreaterThan(5e6);
  });

  it('builds conservative node bounds and shading maps', () => {
    const p = buildBoundsPyramids(t.grids, { rootX: LOD_DEFAULTS.rootX, rootZ: LOD_DEFAULTS.rootZ, rootSize: LOD_DEFAULTS.rootSize, fineCell: 128, coarseCell: 1024 });
    const out = [0, 0];
    const tp = local(37.752, -122.4475);
    for (const size of [128, 256, 1024, 4096, 65536]) {
      const x0 = LOD_DEFAULTS.rootX + Math.floor((tp.x - LOD_DEFAULTS.rootX) / size) * size;
      const z0 = LOD_DEFAULTS.rootZ + Math.floor((tp.z - LOD_DEFAULTS.rootZ) / size) * size;
      nodeBounds(p, x0, z0, size, out);
      for (let i = 0; i < 200; i++) {
        const h = t.getHeight(x0 + Math.random() * size, z0 + Math.random() * size);
        expect(h).toBeGreaterThanOrEqual(out[0] - 1e-3);
        expect(h).toBeLessThanOrEqual(out[1] + 1e-3);
      }
    }
    const far = t.grids[t.grids.length - 1];
    const sm = computeShadingMap({ ...far });
    expect(sm.length).toBe(far.width * far.height * 4);
  });

  describe('CDLOD selection', () => {
    let p;
    beforeAll(() => {
      p = buildBoundsPyramids(t.grids, { rootX: LOD_DEFAULTS.rootX, rootZ: LOD_DEFAULTS.rootZ, rootSize: LOD_DEFAULTS.rootSize, fineCell: 128, coarseCell: 1024 });
    });

    const cams = [
      { name: 'SFO runway', ...local(37.6135, -122.3571), y: 6 },
      { name: 'Golden Gate 100 m', ...local(37.8199, -122.4783), y: 100 },
      { name: 'Twin Peaks 320 m', ...local(37.752, -122.4475), y: 320 },
      { name: 'Marin cliffs 150 m', ...local(37.8275, -122.499), y: 150 },
      { name: 'downtown 600 m', ...local(37.79, -122.40), y: 600 },
      { name: 'Mt Tam 900 m', ...local(37.9293, -122.5776), y: 900 },
      { name: 'cruise 3000 m', x: 5000, z: -10000, y: 3000 },
      { name: 'outside the map', x: 60000, z: 30000, y: 500 },
    ];

    it.each(cams)('is crack-free and covers the root ($name)', (cam) => {
      const sel = createLodSelector({ bounds: (x, z, s, out) => nodeBounds(p, x, z, s, out) });
      const n = sel.select(cam.x, cam.y, cam.z, null);
      expect(sel.overflow).toBe(0);
      const nodes = sel.nodes;
      const N = sel.gridN;
      // coverage: areas sum to the root, no overlaps
      let area = 0;
      for (let i = 0; i < n; i++) area += nodes[i * 8 + 2] ** 2;
      expect(area / sel.rootSize ** 2).toBeCloseTo(1, 9);
      for (let i = 0; i < n; i++) {
        for (let j = i + 1; j < n; j++) {
          const ax = nodes[i * 8], az = nodes[i * 8 + 1], as = nodes[i * 8 + 2];
          const bx = nodes[j * 8], bz = nodes[j * 8 + 1], bs = nodes[j * 8 + 2];
          const ox = Math.min(ax + as, bx + bs) - Math.max(ax, bx);
          const oz = Math.min(az + as, bz + bs) - Math.max(az, bz);
          expect(ox > 1e-6 && oz > 1e-6).toBe(false);
        }
      }
      // shared edges: identical morphed vertex sets (no T-junctions / cracks); levels differ <= 1
      const hf = (x, z) => t.getHeight(x, z);
      const v = { x: 0, y: 0, z: 0, k: 0 };
      const edgeVerts = (k, vertical, line, lo, hi) => {
        const o = k * 8;
        const x0 = nodes[o], z0 = nodes[o + 1], s = nodes[o + 2];
        const pts = new Map();
        for (let g = 0; g <= N; g++) {
          const gx = vertical ? (Math.abs(line - x0) < 1e-6 ? 0 : N) : g;
          const gz = vertical ? g : Math.abs(line - z0) < 1e-6 ? 0 : N;
          morphVertex(nodes, k, gx, gz, N, cam, hf, sel.rootX, sel.rootZ, v);
          const tpos = vertical ? v.z : v.x;
          if (tpos < lo - 1e-6 || tpos > hi + 1e-6) continue;
          pts.set(tpos.toFixed(4), v.y);
        }
        void s;
        return pts;
      };
      let shared = 0;
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < n; j++) {
          if (i === j) continue;
          const ax = nodes[i * 8], az = nodes[i * 8 + 1], as = nodes[i * 8 + 2];
          const bx = nodes[j * 8], bz = nodes[j * 8 + 1], bs = nodes[j * 8 + 2];
          // a's right edge == b's left edge
          if (Math.abs(ax + as - bx) < 1e-6) {
            const lo = Math.max(az, bz);
            const hi = Math.min(az + as, bz + bs);
            if (hi - lo > 1e-6) {
              shared++;
              expect(Math.abs(nodes[i * 8 + 6] - nodes[j * 8 + 6])).toBeLessThanOrEqual(1);
              const pa = edgeVerts(i, true, ax + as, lo, hi);
              const pb = edgeVerts(j, true, bx, lo, hi);
              expect([...pa.keys()].sort()).toEqual([...pb.keys()].sort());
              for (const [key, y] of pa) expect(Math.abs(y - pb.get(key))).toBeLessThan(1e-6);
            }
          }
          // a's bottom (south) edge == b's top edge
          if (Math.abs(az + as - bz) < 1e-6) {
            const lo = Math.max(ax, bx);
            const hi = Math.min(ax + as, bx + bs);
            if (hi - lo > 1e-6) {
              shared++;
              expect(Math.abs(nodes[i * 8 + 6] - nodes[j * 8 + 6])).toBeLessThanOrEqual(1);
              const pa = edgeVerts(i, false, az + as, lo, hi);
              const pb = edgeVerts(j, false, bz, lo, hi);
              expect([...pa.keys()].sort()).toEqual([...pb.keys()].sort());
              for (const [key, y] of pa) expect(Math.abs(y - pb.get(key))).toBeLessThan(1e-6);
            }
          }
        }
      }
      expect(shared).toBeGreaterThan(10);
      // triangle budget (whole 360° selection, before frustum culling)
      expect(n * N * N * 2).toBeLessThan(1_500_000 * 2.5);
    }, 120000);
  });
});
