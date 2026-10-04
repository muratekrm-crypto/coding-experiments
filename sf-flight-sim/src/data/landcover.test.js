// Land-cover raster tests against the real files in public/data (built by tools/data/landcover.py).
// Run: npx vitest run src/data
import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { loadLandcover, createLandcover } from './landcover.js';
import { decodePNG } from './png.js';
import { latLonToLocal, WORLD_BOUNDS, HI_BOUNDS } from '../core/geo.js';

const DATA = fileURLToPath(new URL('../../public/data/', import.meta.url));
const has = existsSync(DATA + 'landcover.png') && existsSync(DATA + 'landcover-hi.png');
const P = (lat, lon) => latLonToLocal(lat, lon);

/** Mean fractions over an n x n grid of points inside a lat/lon box. */
function meanOver(lc, s, n_, w, e, n = 12) {
  const acc = { water: 0, tree: 0, built: 0, grass: 0 };
  const o = {};
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const p = P(s + ((n_ - s) * (i + 0.5)) / n, w + ((e - w) * (j + 0.5)) / n);
      lc.sample(p.x, p.z, o);
      for (const k in acc) acc[k] += o[k] / (n * n);
    }
  }
  return acc;
}

describe.skipIf(!has)('landcover rasters (real data)', () => {
  let lc, hi;
  beforeAll(async () => {
    lc = await loadLandcover(readFileSync(DATA + 'landcover.png'));
    hi = await loadLandcover(readFileSync(DATA + 'landcover-hi.png'));
  });

  it('covers WORLD_BOUNDS / HI_BOUNDS at >= 2048 px and ~20 / ~10 m', () => {
    expect(lc.width).toBeGreaterThanOrEqual(2048);
    for (const k of ['minX', 'maxX', 'minZ', 'maxZ']) {
      expect(lc.bounds[k]).toBeCloseTo(WORLD_BOUNDS[k], 3);
      expect(hi.bounds[k]).toBeCloseTo(HI_BOUNDS[k], 3);
    }
    expect((lc.bounds.maxX - lc.bounds.minX) / lc.width).toBeCloseTo(20, 0);
    expect((hi.bounds.maxX - hi.bounds.minX) / hi.width).toBeCloseTo(10, 0);
    expect(lc.data.length).toBe(lc.width * lc.height * 4);
    expect(statSync(DATA + 'landcover.png').size).toBeLessThan(12e6);
  });

  it('keeps straight (non-premultiplied) alpha: open water texels are R=255 with A=0', () => {
    const p = P(37.75, -122.35);
    const c = Math.floor(((p.x - lc.bounds.minX) / (lc.bounds.maxX - lc.bounds.minX)) * lc.width);
    const r = Math.floor(((p.z - lc.bounds.minZ) / (lc.bounds.maxZ - lc.bounds.minZ)) * lc.height);
    const i = (r * lc.width + c) * 4;
    expect(lc.data[i]).toBe(255);
    expect(lc.data[i + 3]).toBe(0);
  });

  it('mid-bay and the Pacific are open water', () => {
    for (const L of [lc, hi]) {
      const p = P(37.75, -122.35);
      expect(L.sample(p.x, p.z).water).toBeGreaterThan(0.98);
      expect(L.isWater(p.x, p.z)).toBe(true);
    }
    const o = P(37.75, -122.6);
    expect(lc.isWater(o.x, o.z)).toBe(true);
    const gate = P(37.8095, -122.4885); // Golden Gate strait west of the bridge
    expect(hi.sample(gate.x, gate.z).water).toBeGreaterThan(0.95);
  });

  it('SFO runways, Bay fill, islands and piers are land', () => {
    const pts = [
      [37.6136, -122.3577, 'SFO 28R threshold'],
      [37.6155, -122.3720, 'SFO runway intersection'],
      [37.6080, -122.3830, 'SFO 1L'],
      [37.6290, -122.3930, 'SFO 10L/R west'],
      [37.8230, -122.3710, 'Treasure Island'],
      [37.8267, -122.4230, 'Alcatraz'],
      [37.7955, -122.3935, 'Ferry Building'],
      [37.8086, -122.4098, 'Pier 39'],
    ];
    for (const [la, lo, name] of pts) {
      const p = P(la, lo);
      const w = (p.x > hi.bounds.minX && p.x < hi.bounds.maxX && p.z > hi.bounds.minZ && p.z < hi.bounds.maxZ ? hi : lc).sample(p.x, p.z).water;
      expect(w, name).toBeLessThan(0.1);
    }
    const oak = P(37.7126, -122.2197);
    expect(lc.sample(oak.x, oak.z).water).toBeLessThan(0.1);
    // runways are paved / built-up
    const r = P(37.6155, -122.372);
    expect(hi.sample(r.x, r.z).built).toBeGreaterThan(0.5);
  });

  it('has no unnamed land specks in open water (bridge-pier caps, pilings, markers)', () => {
    // former specks: Richmond-San Rafael Bridge piers, Bay Bridge west span piers, channel markers
    const pts = [[37.95946, -122.40977], [37.81622, -122.36994], [37.79036, -122.38791], [37.80558, -122.3699],
      [37.80072, -122.375], [37.79549, -122.38067]];
    for (const [la, lo] of pts) {
      const p = P(la, lo);
      const L = p.x > hi.bounds.minX && p.x < hi.bounds.maxX && p.z > hi.bounds.minZ && p.z < hi.bounds.maxZ ? hi : lc;
      expect(L.isWater(p.x, p.z), `${la},${lo}`).toBe(true);
    }
    // 8-connected land components < 2000 m2 (not touching the raster edge): only named rocks
    // (Seal Rocks, Mile Rock, ...) may remain
    for (const L of [lc, hi]) {
      const { width: W, height: H, data } = L;
      const px = ((L.bounds.maxX - L.bounds.minX) / W) * ((L.bounds.maxZ - L.bounds.minZ) / H);
      const seen = new Uint8Array(W * H);
      const stack = new Int32Array(W * H);
      let small = 0;
      for (let start = 0; start < W * H; start++) {
        if (seen[start] || data[start * 4] >= 128) continue;
        let n = 0, sp = 0, edge = false;
        stack[sp++] = start;
        seen[start] = 1;
        while (sp) {
          const i = stack[--sp];
          n++;
          const x = i % W, y = (i - x) / W;
          if (x === 0 || y === 0 || x === W - 1 || y === H - 1) edge = true;
          for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
              const xx = x + dx, yy = y + dy;
              if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
              const j = yy * W + xx;
              if (!seen[j] && data[j * 4] < 128) {
                seen[j] = 1;
                stack[sp++] = j;
              }
            }
          }
        }
        if (!edge && n * px < 2000) small++;
      }
      expect(small).toBeLessThanOrEqual(10);
    }
  }, 60000);

  it('lakes are water, covered reservoirs are not', () => {
    const merced = P(37.7175, -122.4935);
    expect(hi.sample(merced.x, merced.z).water).toBeGreaterThan(0.9);
    const sanAndreas = P(37.59, -122.42);
    expect(lc.sample(sanAndreas.x, sanAndreas.z).water).toBeGreaterThan(0.9);
    const sunsetReservoir = P(37.7505, -122.4848);
    expect(hi.sample(sunsetReservoir.x, sunsetReservoir.z).water).toBeLessThan(0.1);
  });

  it('Golden Gate Park and the Presidio are tree cover; downtown is built-up; the Headlands are grass/scrub', () => {
    const ggp = meanOver(hi, 37.7655, 37.7725, -122.508, -122.456);
    expect(ggp.tree).toBeGreaterThan(0.55);
    const ggpForest = P(37.7700, -122.4950);
    expect(hi.sample(ggpForest.x, ggpForest.z).tree).toBeGreaterThan(0.5);
    expect(meanOver(hi, 37.79, 37.80, -122.47, -122.455).tree).toBeGreaterThan(0.5);
    expect(meanOver(hi, 37.785, 37.795, -122.405, -122.395).built).toBeGreaterThan(0.75);
    expect(meanOver(hi, 37.745, 37.76, -122.50, -122.47).built).toBeGreaterThan(0.7); // Sunset rows
    const hl = meanOver(hi, 37.825, 37.84, -122.53, -122.50);
    expect(hl.grass + hl.tree).toBeGreaterThan(0.7);
    expect(hl.built).toBeLessThan(0.1);
  });

  it('channels are consistent: G + B + A <= 1 - R', () => {
    let bad = 0;
    for (let i = 0; i < lc.data.length; i += 4 * 97) {
      const d = lc.data;
      if (d[i + 1] + d[i + 2] + d[i + 3] > 255 - d[i] + 3) bad++;
    }
    expect(bad).toBe(0);
  });

  it('sample() is bilinear, clamps outside the raster and reuses `out`', () => {
    const out = { water: 0, tree: 0, built: 0, grass: 0 };
    const p = P(37.80, -122.40);
    expect(lc.sample(p.x, p.z, out)).toBe(out);
    const far = lc.sample(-1e6, -1e6);
    expect(far.water).toBeGreaterThanOrEqual(0);
    expect(Number.isFinite(far.tree)).toBe(true);
    // synthetic 2x1 raster: halfway between the texel centres -> 50 % mix
    const syn = createLandcover({ width: 2, height: 1, data: new Uint8Array([255, 0, 0, 0, 0, 0, 255, 0]), bounds: { minX: 0, maxX: 2, minZ: 0, maxZ: 1 } });
    const s = syn.sample(1, 0.5);
    expect(s.water).toBeCloseTo(0.5, 5);
    expect(s.built).toBeCloseTo(0.5, 5);
  });

  it('PNG carries its metadata (bounds) in a tEXt chunk', async () => {
    const png = await decodePNG(readFileSync(DATA + 'landcover-hi.png'));
    const meta = JSON.parse(png.text.sfsim);
    expect(meta.width).toBe(png.width);
    expect(meta.bounds.minX).toBeCloseTo(HI_BOUNDS.minX, 3);
  });

  it('sampling is fast enough for per-vertex use (>= 1 M samples/s even on a busy CPU)', () => {
    const out = {};
    const n = 100000;
    let acc = 0, dt = Infinity;
    for (let run = 0; run < 12; run++) { // best of 12 short runs: the shared test machine stalls single runs
      const t0 = performance.now();
      for (let i = 0; i < n; i++) {
        lc.sample(-20000 + (i % 1000) * 40, -30000 + Math.floor(i / 1000) * 100, out);
        acc += out.water;
      }
      dt = Math.min(dt, (performance.now() - t0) / 1000);
    }
    expect(acc).toBeGreaterThan(0);
    expect(n / dt).toBeGreaterThan(1e6);
  });
});
