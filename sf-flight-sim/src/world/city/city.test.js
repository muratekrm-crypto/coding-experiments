import { describe, it, expect } from 'vitest';
import { pointInRing, pointInPolygon, ringDistSq, BuildingGrid } from './spatial.js';
import { prepareBuildings } from './data.js';
import { buildBuildingGeometry, pickStyle } from './buildingGeometry.js';
import { splitPolylineByGrid, resample, drapePiece, appendRibbon, RibbonBuffer, placeLights, mulberry32, MASK } from './roadGeometry.js';
import { compileExclusions, applyExclusions } from './exclusions.js';
import { bucketBuildings, distToRect } from './buildings.js';
import { mockBuildings, mockRoads } from './mock.js';
import { normalizeBuildings, normalizeRoads } from './sources.js';
import { generateBlock } from './trees.js';
import { WORLD_BOUNDS } from '../../core/geo.js';
import { RF, ROAD, KIND, STYLE } from './config.js';

const square = (x, z, s) => Float32Array.from([x, z, x + s, z, x + s, z + s, x, z + s]);

function makeSet(polys, heights) {
  const xz = [];
  const ringStart = [0];
  for (const p of polys) {
    xz.push(...p);
    ringStart.push(xz.length / 2);
  }
  return prepareBuildings({
    count: polys.length,
    xz: Float32Array.from(xz),
    ringStart: Uint32Array.from(ringStart),
    height: Float32Array.from(heights),
    roof: null,
    kind: null,
    names: ['Tower A'],
    nameIdx: Int32Array.from(polys.map((_, i) => (i === 0 ? 0 : -1))),
  });
}

describe('point in polygon', () => {
  it('handles convex and concave rings', () => {
    const sq = square(0, 0, 10);
    expect(pointInRing(sq, 0, 4, 5, 5)).toBe(true);
    expect(pointInRing(sq, 0, 4, 11, 5)).toBe(false);
    // L shape
    const L = Float32Array.from([0, 0, 10, 0, 10, 4, 4, 4, 4, 10, 0, 10]);
    expect(pointInRing(L, 0, 6, 2, 8)).toBe(true);
    expect(pointInRing(L, 0, 6, 8, 8)).toBe(false);
    expect(pointInPolygon([[0, 0], [10, 0], [10, 10], [0, 10]], 3, 3)).toBe(true);
    expect(ringDistSq(sq, 0, 4, 12, 5)).toBeCloseTo(4);
  });
});

describe('building grid / obstacles', () => {
  const B = makeSet([square(100, 100, 20), square(200, 100, 10), square(-5000, 3000, 40)], [120, 10, 30]);
  const grid = new BuildingGrid(B, WORLD_BOUNDS, 64, (i) => (B.base[i] = 5));
  it('finds hits inside footprints within the height range', () => {
    expect(grid.query(110, 50, 110, 0)).toBe(0);
    expect(grid.query(110, 130, 110, 0)).toBe(-1); // above the roof (5 + 120)
    expect(grid.query(110, 124, 110, 2)).toBe(0); // sphere touches the roof
    expect(grid.query(205, 12, 105, 0)).toBe(1);
    expect(grid.query(205, 16, 105, 0)).toBe(-1);
    expect(grid.query(150, 10, 150, 1)).toBe(-1);
    expect(grid.query(-4980, 20, 3020, 0)).toBe(2);
  });
  it('honours the radius near walls', () => {
    expect(grid.query(98, 50, 110, 1)).toBe(-1);
    expect(grid.query(98, 50, 110, 3)).toBe(0);
  });
  it('2D footprint lookup', () => {
    expect(grid.footprintAt(110, 110)).toBe(0);
    expect(grid.footprintAt(130, 110)).toBe(-1);
    expect(grid.footprintAt(121, 110, 2)).toBe(0);
  });
  it('removal works (late exclusions)', () => {
    const g2 = new BuildingGrid(B, WORLD_BOUNDS, 64, () => 5);
    g2.remove((i) => i === 0);
    expect(g2.query(110, 50, 110, 0)).toBe(-1);
  });
  it('is fast: > 500k queries/s on a dense grid', () => {
    const mb = prepareBuildings(mockBuildings());
    const g = new BuildingGrid(mb, WORLD_BOUNDS, 64, (i) => (mb.base[i] === mb.base[i] ? mb.base[i] : (mb.base[i] = 0)));
    const rnd = mulberry32(1);
    const N = 200000;
    const pts = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      pts[3 * i] = -1583 + (rnd() - 0.5) * 6000;
      pts[3 * i + 1] = rnd() * 400;
      pts[3 * i + 2] = -18699 + (rnd() - 0.5) * 6000;
    }
    for (let i = 0; i < 20000; i++) g.query(pts[3 * i], pts[3 * i + 1], pts[3 * i + 2], 10); // warm up
    const t = performance.now();
    let hits = 0;
    for (let i = 0; i < N; i++) if (g.query(pts[3 * i], pts[3 * i + 1], pts[3 * i + 2], 10) >= 0) hits++;
    const us = ((performance.now() - t) * 1000) / N;
    expect(hits).toBeGreaterThan(0);
    expect(us).toBeLessThan(2);
  });
});

describe('building geometry', () => {
  it('builds outward walls and upward roofs for both ring windings', () => {
    for (const ring of [square(0, 0, 10), Float32Array.from([0, 0, 0, 10, 10, 10, 10, 0])]) {
      const r = buildBuildingGeometry({
        origin: [0, 0],
        xz: ring,
        ringStart: Uint32Array.from([0, 4]),
        height: Float32Array.from([12]),
        base: Float32Array.from([3]),
        ids: Uint32Array.from([7]),
      });
      expect(r.triangles).toBe(8 + 2);
      const p = r.position;
      // every triangle: wall normals point away from the centre, roof normals up
      for (let t = 0; t < r.index.length; t += 3) {
        const [a, b, c] = [r.index[t], r.index[t + 1], r.index[t + 2]];
        const ax = p[3 * a], ay = p[3 * a + 1], az = p[3 * a + 2];
        const ux = p[3 * b] - ax, uy = p[3 * b + 1] - ay, uz = p[3 * b + 2] - az;
        const vx = p[3 * c] - ax, vy = p[3 * c + 1] - ay, vz = p[3 * c + 2] - az;
        const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
        const cx = (ax + p[3 * b] + p[3 * c]) / 3 - 5;
        const cz = (az + p[3 * b + 2] + p[3 * c + 2]) / 3 - 5;
        if (Math.abs(n[1]) > 1e-6) expect(n[1]).toBeGreaterThan(0);
        else expect(n[0] * cx + n[2] * cz).toBeGreaterThan(0);
      }
      // heights: base and top
      const ys = new Set(Array.from({ length: r.vertices }, (_, i) => p[3 * i + 1]));
      expect([...ys].sort()).toEqual([15, 3]);
    }
  });
  it('picks plausible styles', () => {
    expect(pickStyle(KIND.RESIDENTIAL, 9, 120, 0)).toBe(STYLE.RESIDENTIAL);
    expect(pickStyle(KIND.INDUSTRIAL, 9, 5000, 0)).toBe(STYLE.INDUSTRIAL);
    expect([STYLE.GLASS, STYLE.OFFICE]).toContain(pickStyle(KIND.COMMERCIAL, 200, 2000, 12345));
  });
  it('emits aviation lights on tall buildings only', () => {
    const r = buildBuildingGeometry({
      origin: [0, 0],
      xz: Float32Array.from([...square(0, 0, 30), ...square(100, 0, 30)]),
      ringStart: Uint32Array.from([0, 4, 8]),
      height: Float32Array.from([200, 20]),
      base: Float32Array.from([0, 0]),
      ids: Uint32Array.from([1, 2]),
      aviationHeight: 85,
    });
    expect(r.aviation.length).toBe(4);
    expect(r.aviation[1]).toBeCloseTo(201.5);
  });
});

describe('tiling', () => {
  it('buckets buildings by centroid', () => {
    const B = makeSet([square(100, 100, 20), square(1500, 100, 10)], [10, 10]);
    const b = bucketBuildings(B, 1000, 0, 0, () => true);
    expect(b.tileOf[0]).not.toBe(b.tileOf[1]);
    expect(b.items.length).toBe(2);
    expect(distToRect(0, 0, 10, 10, 20, 20)).toBeCloseTo(Math.SQRT2 * 10);
  });
  it('splits polylines exactly at tile borders', () => {
    const pieces = [];
    splitPolylineByGrid(Float32Array.from([10, 10, 2510, 10, 2510, 1510]), 0, 3, 1000, 0, 0, (tx, tz, pts) => pieces.push({ tx, tz, pts: [...pts] }));
    expect(pieces.map((p) => `${p.tx},${p.tz}`)).toEqual(['0,0', '1,0', '2,0', '2,1']);
    expect(pieces[0].pts.slice(-2)).toEqual([1000, 10]);
    expect(pieces[1].pts.slice(0, 2)).toEqual([1000, 10]);
    expect(pieces[3].pts.slice(0, 2)).toEqual([2510, 1000]);
    // total length preserved
    const len = pieces.reduce((s, p) => {
      for (let i = 2; i < p.pts.length; i += 2) s += Math.hypot(p.pts[i] - p.pts[i - 2], p.pts[i + 1] - p.pts[i - 1]);
      return s;
    }, 0);
    expect(len).toBeCloseTo(4000, 3);
  });
  it('handles diagonal crossings through corners', () => {
    const pieces = [];
    splitPolylineByGrid(Float32Array.from([500, 500, 1500, 1500]), 0, 2, 1000, 0, 0, (tx, tz) => pieces.push(`${tx},${tz}`));
    expect(pieces).toEqual(['0,0', '1,1']);
  });
});

describe('exclusions', () => {
  it('excludes buildings whose centroid is inside polygons / circles', () => {
    const B = makeSet([square(0, 0, 10), square(100, 0, 10), square(300, 0, 10)], [10, 10, 10]);
    const ex = compileExclusions([{ polygon: [[-5, -5], [20, -5], [20, 20], [-5, 20]] }, { x: 305, z: 5, r: 3 }, { polygon: [{ x: 1, z: 1 }] }, null]);
    expect(ex.length).toBe(2);
    const hit = applyExclusions(B, ex);
    expect(hit).toEqual([0, 2]);
    expect(B.excluded[1]).toBe(0);
    // idempotent
    expect(applyExclusions(B, ex)).toEqual([]);
  });
});

describe('road ribbons', () => {
  it('resamples long segments', () => {
    const r = resample([0, 0, 100, 0], 14);
    expect(r.length / 2).toBe(9);
    expect(r[r.length - 2]).toBe(100);
  });
  it('drapes on the terrain and cuts water / tunnels / water bridges', () => {
    const h = (x) => x * 0.1;
    const runs = drapePiece([0, 0, 100, 0], ROAD.RESIDENTIAL, 0, h, null);
    expect(runs.length).toBe(1);
    const run = runs[0];
    for (let i = 0; i < run.length; i += 3) expect(run[i + 1]).toBeCloseTo(run[i] * 0.1 + 0.32, 4);
    const water = (x) => (x > 40 && x < 60 ? MASK.WATER : 0);
    expect(drapePiece([0, 0, 100, 0], ROAD.RESIDENTIAL, 0, h, water).length).toBe(2);
    expect(drapePiece([0, 0, 100, 0], ROAD.MOTORWAY, RF.BRIDGE, h, water).length).toBe(0);
    expect(drapePiece([0, 0, 100, 0], ROAD.MOTORWAY, RF.TUNNEL, h, null).length).toBe(0);
    // land bridge: straight deck, never below the ground
    const valley = (x) => 20 - 20 * Math.sin((x / 100) * Math.PI);
    const deck = drapePiece([0, 0, 100, 0], ROAD.PRIMARY, RF.BRIDGE, valley, null)[0];
    for (let i = 0; i < deck.length; i += 3) expect(deck[i + 1]).toBeGreaterThanOrEqual(valley(deck[i]));
    expect(deck[1 + 3 * 3]).toBeCloseTo(20.45, 1);
  });
  it('builds up-facing ribbons of the right width', () => {
    const buf = new RibbonBuffer(4);
    const run = Float32Array.from([0, 1, 0, 10, 1, 0, 20, 1, 10]);
    appendRibbon(buf, run, 8, ROAD.PRIMARY, 2, 0, 0, 0);
    const r = buf.result();
    expect(r.vertices).toBe(6);
    expect(r.triangles).toBe(4);
    expect(Math.hypot(r.position[0] - r.position[3], r.position[2] - r.position[5])).toBeCloseTo(8, 3);
    for (let t = 0; t < r.index.length; t += 3) {
      const [a, b, c] = [r.index[t], r.index[t + 1], r.index[t + 2]];
      const p = r.position;
      const ux = p[3 * b] - p[3 * a], uz = p[3 * b + 2] - p[3 * a + 2];
      const vx = p[3 * c] - p[3 * a], vz = p[3 * c + 2] - p[3 * a + 2];
      expect(uz * vx - ux * vz).toBeGreaterThan(0); // normal.y > 0
    }
  });
  it('places street lights along lit roads only', () => {
    const out = [];
    placeLights([0, 0, 400, 0], ROAD.RESIDENTIAL, 8, 0, () => 5, null, mulberry32(3), out);
    expect(out.length / 4).toBeGreaterThan(6);
    expect(out.length / 4).toBeLessThan(13);
    for (let i = 0; i < out.length; i += 4) {
      expect(Math.abs(out[i + 2])).toBeCloseTo(5.6, 3);
      expect(out[i + 1]).toBe(13);
    }
    const none = [];
    placeLights([0, 0, 400, 0], ROAD.SERVICE, 4, 0, () => 0, null, mulberry32(3), none);
    expect(none.length).toBe(0);
  });
});

describe('normalisation', () => {
  it('passes normalised data through and converts loose shapes', () => {
    const m = mockBuildings();
    expect(normalizeBuildings(m)).toBe(m);
    const loose = normalizeBuildings({ coords: [0, 0, 1, 0, 1, 1], offsets: [0], heights: [5], classes: ['house'] });
    expect(loose.count).toBe(1);
    expect(loose.ringStart[1]).toBe(3);
    expect(loose.kind[0]).toBe(KIND.RESIDENTIAL);
    const r = normalizeRoads({ coords: [0, 0, 10, 0], offsets: [0], class: ['motorway'], bridge: [1] });
    expect(r.cls[0]).toBe(ROAD.MOTORWAY);
    expect(r.flags[0] & RF.BRIDGE).toBeTruthy();
    expect(normalizeRoads(mockRoads()).count).toBeGreaterThan(10);
  });
});

describe('trees', () => {
  it('generates deterministic trees from tree cover, avoiding water and buildings', () => {
    const lc = { sample: (x, z, o) => Object.assign(o, { water: x < 0 ? 1 : 0, tree: 0.9, built: 0, grass: 0 }) };
    const src = { landcover: lc, heightAt: () => 10, blocked: (x, z) => x > 100 && x < 150 && z > 100 && z < 150 };
    const a = generateBlock(0, 0, src);
    const b = generateBlock(0, 0, src);
    expect(a).toEqual(b);
    expect(a.length / 8).toBeGreaterThan(300);
    for (let i = 0; i < a.length; i += 8) {
      expect(a[i]).toBeGreaterThanOrEqual(0);
      expect(!(a[i] > 100 && a[i] < 150 && a[i + 2] > 100 && a[i + 2] < 150)).toBe(true);
    }
    expect(generateBlock(-1, 0, src).length).toBe(0); // all water
  });
});
