import { describe, it, expect } from 'vitest';
import { pointInRing, pointInPolygon, ringDistSq, BuildingGrid } from './spatial.js';
import { prepareBuildings } from './data.js';
import { buildBuildingGeometry, pickStyle } from './buildingGeometry.js';
import { splitPolylineByGrid, resample, drapePiece, appendRibbon, RibbonBuffer, placeLights, mulberry32, MASK } from './roadGeometry.js';
import { compileExclusions, applyExclusions, compileRunwayClearance } from './exclusions.js';
import { bucketBuildings, distToRect, computeBase, PIER_DECK, BASE_SKIRT } from './buildings.js';
import { mockBuildings, mockRoads } from './mock.js';
import { normalizeBuildings, normalizeRoads } from './sources.js';
import { generateBlock } from './trees.js';
import { WORLD_BOUNDS } from '../../core/geo.js';
import { RF, ROAD, KIND, STYLE, BRIDGE } from './config.js';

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
    const u0 = process.cpuUsage();
    let hits = 0;
    for (let i = 0; i < N; i++) if (g.query(pts[3 * i], pts[3 * i + 1], pts[3 * i + 2], 10) >= 0) hits++;
    const du = process.cpuUsage(u0);
    const us = (du.user + du.system) / N; // CPU µs per query (robust on a shared machine)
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
  it('also excludes buildings ≥ 30 % inside a corridor even when the centroid is outside', () => {
    // corridor z ∈ [0, 20]; building A: z ∈ [12, 32] → 40 % inside, centroid z = 22 (outside);
    // building B: z ∈ [14, 44] → 20 % inside (kept); building C: far away
    const B = makeSet([square(0, 12, 20), square(100, 14, 30), square(300, 100, 10)], [22, 22, 10]);
    const ex = compileExclusions([{ polygon: [[-50, 0], [500, 0], [500, 20], [-50, 20]] }]);
    expect(ex[0].test(B.cx[0], B.cz[0])).toBe(false); // centroid z = 22: outside
    expect(applyExclusions(B, ex)).toEqual([0]);
    expect(B.excluded[1]).toBe(0);
    expect(B.excluded[2]).toBe(0);
  });
});

describe('runway clearance (no trees in runway strips / approach zones)', () => {
  const rws = [
    { threshold: { x: 0, z: 0 }, end: { x: 3000, z: 0 } },
    { threshold: { x: 3000, z: 0 }, end: { x: 0, z: 0 } }, // reciprocal: same strip
  ];
  const rc = compileRunwayClearance(rws);
  it('covers the strip and both ends, merges reciprocal runways', () => {
    expect(rc.count).toBe(1);
    expect(rc.test(1500, 81)).toBe(true); // QA case: 28 m tree 81 m from 01R
    expect(rc.test(1500, -190)).toBe(true);
    expect(rc.test(1500, 237)).toBe(true); // airfield shore east of SFO 01R (25 m trees at 237 m)
    expect(rc.test(-500, 50)).toBe(true); // approach zone
    expect(rc.test(3550, -120)).toBe(true);
    expect(rc.test(1500, 320)).toBe(false);
    expect(rc.test(-500, 280)).toBe(false);
    expect(rc.test(-700, 0)).toBe(false);
  });
  it('tolerates missing / malformed runway lists', () => {
    expect(compileRunwayClearance(null).test(0, 0)).toBe(false);
    expect(compileRunwayClearance([{ threshold: { x: 0, z: 0 } }]).count).toBe(0);
  });
  it('keeps the real SFO / OAK trees out of the runway areas', async () => {
    const { RUNWAYS } = await import('../airports/runways.js');
    const real = compileRunwayClearance(RUNWAYS);
    for (const [x, z] of [[976, -703], [887, -595], [13842, -13267], [13524, -11814]]) expect(real.test(x, z)).toBe(true);
    const dt = latLonToLocal(37.7925, -122.4005); // downtown
    expect(real.test(dt.x, dt.z)).toBe(false);
  });
});

describe('road ribbons', () => {
  it('resamples long segments', () => {
    const r = resample([0, 0, 100, 0], 14);
    expect(r.length / 2).toBe(9);
    expect(r[r.length - 2]).toBe(100);
  });
  it('drapes on the terrain and cuts water / tunnels; creek bridges stay, open-water spans are cut', () => {
    const h = (x) => x * 0.1;
    const runs = drapePiece([0, 0, 100, 0], ROAD.RESIDENTIAL, 0, h, null);
    expect(runs.length).toBe(1);
    const run = runs[0];
    for (let i = 0; i < run.length; i += 3) expect(run[i + 1]).toBeCloseTo(run[i] * 0.1 + 0.32, 4);
    const water = (x) => (x > 40 && x < 60 ? MASK.WATER : 0);
    expect(drapePiece([0, 0, 100, 0], ROAD.RESIDENTIAL, 0, h, water).length).toBe(2); // not a bridge: cut
    // a bridge over a 20 m creek is ONE deck across the water (QA: I-280 over Mission Creek was dropped)
    const creek = drapePiece([0, 0, 100, 0], ROAD.MOTORWAY, RF.BRIDGE, h, water);
    expect(creek.length).toBe(1);
    expect(creek[0][0]).toBe(0);
    expect(creek[0][creek[0].length - 3]).toBe(100);
    // an open-water run longer than WATER_SPAN_MAX is cut; the land approaches stay
    const bay = (x) => (x > 200 && x < 800 ? MASK.WATER : 0);
    const span = drapePiece([0, 0, 1000, 0], ROAD.MOTORWAY, RF.BRIDGE, () => 3, bay);
    expect(span.length).toBe(2);
    expect(span[0][span[0].length - 3]).toBeLessThanOrEqual(200);
    expect(span[1][0]).toBeGreaterThanOrEqual(800);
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
  it('bridge lights stand on the deck the ribbon draws, also over creeks; none over open-water spans', () => {
    // overpass across a 20 m deep valley: deck straight between the ends at 20 m
    const valley = (x) => 20 - 20 * Math.sin((Math.max(0, Math.min(400, x)) / 400) * Math.PI);
    const out = [];
    placeLights([0, 0, 400, 0], ROAD.PRIMARY, 12, RF.BRIDGE, valley, null, mulberry32(5), out);
    expect(out.length / 4).toBeGreaterThan(5);
    const deck = drapePiece([0, 0, 400, 0], ROAD.PRIMARY, RF.BRIDGE, valley, null)[0];
    for (let i = 0; i < out.length; i += 4) {
      expect(out[i + 1]).toBeGreaterThan(20 + 9); // pole on the deck, not down in the valley
      expect(out[i + 1]).toBeCloseTo(deck[1] + 9.5, 1);
    }
    // 100 m creek under the bridge (seabed −8 m): poles on the deck, also over the water
    const water = (x) => (x > 150 && x < 250 ? MASK.WATER : 0);
    const wet = [];
    placeLights([0, 0, 400, 0], ROAD.PRIMARY, 12, RF.BRIDGE, (x) => (water(x) ? -8 : 3), water, mulberry32(5), wet);
    expect(wet.length / 4).toBeGreaterThan(5);
    const overWater = [];
    for (let i = 0; i < wet.length; i += 4) {
      expect(wet[i + 1]).toBeGreaterThanOrEqual(3 + 0.45 + 9.5 - 1e-3); // straight deck between the 3 m banks
      if (water(wet[i])) overWater.push(wet[i]);
    }
    expect(overWater.length).toBeGreaterThan(0);
    // open water over 600 m: no poles in the cut span, poles on both approaches
    const bay = (x) => (x > 200 && x < 800 ? MASK.WATER : 0);
    const span = [];
    placeLights([0, 0, 1000, 0], ROAD.PRIMARY, 12, RF.BRIDGE, () => 3, bay, mulberry32(5), span);
    const xs = [];
    for (let i = 0; i < span.length; i += 4) xs.push(span[i]);
    expect(xs.some((x) => x < 200)).toBe(true);
    expect(xs.some((x) => x > 800)).toBe(true);
    expect(xs.every((x) => x <= 200 || x >= 800)).toBe(true);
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

// ---------------------------------------------------------------------------------------------
// v3 additions: far LOD boxes, explicit normals, hipped roofs, sidewalks, airfield exclusion
import { orientedBox, boxedJob, pitchedRoofs, buildTile } from './buildingGeometry.js';
import { loadAirfields } from './exclusions.js';
import { latLonToLocal } from '../../core/geo.js';

const area2 = (xz, s, e) => {
  let a = 0;
  for (let i = s, j = e - 1; i < e; j = i++) a += xz[2 * j] * xz[2 * i + 1] - xz[2 * i] * xz[2 * j + 1];
  return a / 2;
};

describe('far LOD (oriented boxes)', () => {
  it('keeps a rotated rectangle exactly and preserves the winding', () => {
    const c = Math.cos(0.4), s = Math.sin(0.4);
    const rect = [];
    for (const [x, z] of [[0, 0], [20, 0], [20, 8], [0, 8]]) rect.push(100 + x * c - z * s, 50 + x * s + z * c);
    // insert a collinear vertex: 5 vertices, still the same rectangle
    rect.splice(2, 0, 100 + 10 * c, 50 + 10 * s);
    const xz = Float32Array.from(rect);
    const out = new Float64Array(8);
    expect(orientedBox(xz, 0, 5, out)).toBe(true);
    expect(Math.abs(area2(out, 0, 4))).toBeCloseTo(160, 1);
    expect(Math.sign(area2(out, 0, 4))).toBe(Math.sign(area2(xz, 0, 5)));
  });
  it('shrinks L shapes toward their real area', () => {
    const L = Float32Array.from([0, 0, 30, 0, 30, 10, 10, 10, 10, 30, 0, 30]); // area 500, box 900
    const out = new Float64Array(8);
    orientedBox(L, 0, 6, out);
    const a = Math.abs(area2(out, 0, 4));
    expect(a).toBeLessThan(900 * 0.75);
    expect(a).toBeGreaterThan(500);
  });
  it('boxedJob turns every footprint into ≤ 4 vertices', () => {
    const B = prepareBuildings(mockBuildings({ radius: 600 }));
    const job = { origin: [0, 0], xz: B.xz, ringStart: B.ringStart, height: B.height, base: new Float32Array(B.count), ids: Uint32Array.from({ length: B.count }, (_, i) => i) };
    const bj = boxedJob(job);
    for (let b = 0; b < B.count; b++) expect(bj.ringStart[b + 1] - bj.ringStart[b]).toBeLessThanOrEqual(4);
    const near = buildBuildingGeometry(job);
    const far = buildBuildingGeometry(bj);
    expect(far.triangles).toBeLessThanOrEqual(near.triangles);
  });
});

describe('building normals and roofs', () => {
  const triNormal = (p, a, b, c) => {
    const ux = p[3 * b] - p[3 * a], uy = p[3 * b + 1] - p[3 * a + 1], uz = p[3 * b + 2] - p[3 * a + 2];
    const vx = p[3 * c] - p[3 * a], vy = p[3 * c + 1] - p[3 * a + 1], vz = p[3 * c + 2] - p[3 * a + 2];
    return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
  };
  it('explicit normals agree with the triangle winding (front faces outward / up)', () => {
    const L = Float32Array.from([0, 0, 30, 0, 30, 10, 10, 10, 10, 30, 0, 30]);
    for (const ring of [L, Float32Array.from([...L].map((v, i, a) => a[(a.length - 2 - (i & ~1)) + (i & 1)]))]) {
      const r = buildBuildingGeometry({ origin: [0, 0], xz: ring, ringStart: Uint32Array.from([0, 6]), height: Float32Array.from([15]), base: Float32Array.from([2]), ids: Uint32Array.from([3]) });
      for (let t = 0; t < r.index.length; t += 3) {
        const [a, b, c] = [r.index[t], r.index[t + 1], r.index[t + 2]];
        const n = triNormal(r.position, a, b, c);
        const dot = n[0] * r.normal[3 * a] + n[1] * r.normal[3 * a + 1] + n[2] * r.normal[3 * a + 2];
        expect(dot).toBeGreaterThan(0);
      }
    }
  });
  it('hipped roofs face up and reach the full height; suburbs only', () => {
    const sub = latLonToLocal(37.69, -122.47); // Daly City
    const sf = latLonToLocal(37.76, -122.44); // Noe Valley
    const mk = (o) => Float32Array.from([o.x, o.z, o.x + 12, o.z, o.x + 12, o.z + 9, o.x, o.z + 9]);
    const xz = Float32Array.from([...mk(sub), ...mk(sf)]);
    const job = { origin: [sub.x, sub.z], xz, ringStart: Uint32Array.from([0, 4, 8]), height: Float32Array.from([8, 8]), base: Float32Array.from([10, 10]), kind: Uint8Array.from([KIND.RESIDENTIAL, KIND.RESIDENTIAL]), ids: Uint32Array.from([11, 12]) };
    const pitched = pitchedRoofs(job);
    expect(Array.from(pitched)).toEqual([1, 0]);
    const r = buildBuildingGeometry({ ...job, xz: xz.slice(0, 8), ringStart: Uint32Array.from([0, 4]), pitched: Uint8Array.from([1]) });
    let top = -Infinity;
    for (let i = 0; i < r.vertices; i++) top = Math.max(top, r.position[3 * i + 1]);
    expect(top).toBeCloseTo(18, 3);
    expect(r.triangles).toBe(8 + 6);
    for (let t = 0; t < r.index.length; t += 3) {
      const n = triNormal(r.position, r.index[t], r.index[t + 1], r.index[t + 2]);
      if (Math.abs(n[1]) > 1e-6) expect(n[1]).toBeGreaterThan(0);
    }
  });
  it('buildTile produces near and far products', () => {
    const job = { origin: [0, 0], xz: Float32Array.from([0, 0, 30, 0, 30, 10, 10, 10, 10, 30, 0, 30]), ringStart: Uint32Array.from([0, 6]), height: Float32Array.from([15]), base: Float32Array.from([0]), ids: Uint32Array.from([1]) };
    const near = buildTile({ ...job, lod: 'near', houses: true }).geometry;
    const far = buildTile({ ...job, lod: 'far' }).geometry;
    expect(near.triangles).toBe(12 + 4);
    expect(far.triangles).toBe(8 + 2);
    expect(near.normal.length).toBe(near.vertices * 3);
  });
  it('tile bounds come from the worker and match three’s own computation', async () => {
    const THREE = await import('three');
    const job = { origin: [500, -300], xz: Float32Array.from([480, -320, 560, -320, 560, -250, 480, -250, 600, -200, 640, -200, 640, -150]), ringStart: Uint32Array.from([0, 4, 7]), height: Float32Array.from([42, 9]), base: Float32Array.from([3, 11]), ids: Uint32Array.from([1, 2]) };
    const r = buildTile({ ...job, lod: 'near' }).geometry;
    expect(r.bounds).toBeInstanceOf(Float32Array);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(r.position, 3));
    g.computeBoundingBox();
    g.computeBoundingSphere();
    expect([...r.bounds.slice(0, 3)]).toEqual(g.boundingBox.min.toArray());
    expect([...r.bounds.slice(3, 6)]).toEqual(g.boundingBox.max.toArray());
    expect(r.bounds[9]).toBeCloseTo(g.boundingSphere.radius, 2);
    expect(r.bounds[7]).toBeCloseTo(g.boundingSphere.center.y, 3);
  });
});

describe('sidewalks and airfields', () => {
  it('sidewalks widen the ribbon beyond the carriageway', () => {
    const buf = new RibbonBuffer(4);
    appendRibbon(buf, Float32Array.from([0, 1, 0, 10, 1, 0]), 8, ROAD.RESIDENTIAL, 2, RF.SIDEWALK, 0, 0, 0, 2.5);
    const r = buf.result();
    expect(Math.hypot(r.position[0] - r.position[3], r.position[2] - r.position[5])).toBeCloseTo(13, 3);
    expect(r.info[3]).toBe(32); // carriageway width × 4 stays 8 m
    expect(r.info[2] & RF.SIDEWALK).toBeTruthy();
  });
  it('airfield polygons keep trees off SFO', async () => {
    const af = compileExclusions(await loadAirfields());
    expect(af.length).toBeGreaterThan(0);
    const inAf = (x, z) => af.some((a) => a.test(x, z));
    expect(inAf(1000, 500)).toBe(true); // SFO runways
    expect(inAf(-1583, -18699)).toBe(false); // downtown
    const lc = { sample: (x, z, o) => Object.assign(o, { water: 0, tree: 0.9, built: 0, grass: 0.5 }) };
    const blk = generateBlock(4, 2, { landcover: lc, heightAt: () => 4, blocked: inAf });
    for (let i = 0; i < blk.length; i += 8) expect(inAf(blk[i], blk[i + 2])).toBe(false);
  });
});

describe('building base heights', () => {
  const sq = (x, z, s) => square(x, z, s);
  it('land: lowest terrain point under the footprint minus the skirt (SF hills)', () => {
    const B = makeSet([sq(0, 0, 20)], [12]);
    const slope = (x) => 10 + x * 0.5; // 10 m … 20 m across the footprint
    const b = computeBase(B, 0, slope, () => false);
    expect(b).toBeCloseTo(10 - BASE_SKIRT);
    expect(B.height[0]).toBe(12);
  });
  it('over water: stands on a pier deck, walls reach into the water, roof at deck + data height', () => {
    const B = makeSet([sq(0, 0, 60)], [13]);
    const b = computeBase(B, 0, () => -9.7, () => true); // seabed under Pier 27
    expect(b).toBeLessThan(0); // walls reach below the water line
    expect(b).toBeGreaterThan(-1.5);
    const top = b + B.height[0];
    expect(top).toBeGreaterThanOrEqual(13); // never sunk: full data height above the water
    expect(top).toBeCloseTo(PIER_DECK - BASE_SKIRT + 13);
  });
  it('seawall: half on land at 3 m, half over the seabed → land reference, no sinking', () => {
    const B = makeSet([sq(0, 0, 40)], [10]);
    const h = (x) => (x < 20 ? 3 : -6);
    const b = computeBase(B, 0, h, (x) => x >= 20);
    expect(b + B.height[0]).toBeCloseTo(3 - BASE_SKIRT + 10);
    expect(b).toBeLessThan(0);
  });
  it('below sea level counts as seabed even where the land cover says land (piers mapped as land)', () => {
    const B = makeSet([sq(0, 0, 40)], [19.7]);
    const h = (x) => (x < 20 ? 3.4 : -4.6);
    const b = computeBase(B, 0, h, () => false);
    expect(b + B.height[0]).toBeGreaterThanOrEqual(19.7 + 2);
  });
  it('flags pier buildings; the geometry carries the pier bit (8) on walls and roofs', () => {
    const B = makeSet([sq(0, 0, 40), sq(100, 0, 20)], [10, 8]);
    computeBase(B, 0, () => -6, () => true);
    computeBase(B, 1, () => 4, () => false);
    expect(B.pier[0]).toBe(1);
    expect(B.pier[1]).toBe(0);
    const job = {
      origin: [0, 0],
      xz: B.xz,
      ringStart: B.ringStart,
      height: B.height,
      base: B.base,
      pier: B.pier,
      ids: Uint32Array.from([0, 1]),
    };
    const g = buildBuildingGeometry(job);
    const flags = new Set();
    const land = new Set();
    // building 0's vertices come first: 4 walls × 4 + 4 roof vertices
    for (let v = 0; v < 20; v++) flags.add(g.bld[4 * v] & 8);
    for (let v = 20; v < g.vertices; v++) land.add(g.bld[4 * v] & 8);
    expect([...flags]).toEqual([8]);
    expect([...land]).toEqual([0]);
  });
  it('is cached: a second call neither resamples nor grows the height again', () => {
    const B = makeSet([sq(0, 0, 30)], [8]);
    let calls = 0;
    const h = () => (calls++, -5);
    computeBase(B, 0, h, () => true);
    const n = calls;
    const h1 = B.height[0];
    computeBase(B, 0, h, () => true);
    expect(calls).toBe(n);
    expect(B.height[0]).toBe(h1);
  });
});

describe('real data (when public/data is present)', async () => {
  const fs = await import('node:fs');
  const url = new URL('../../../public/data/buildings.bin', import.meta.url);
  const have = fs.existsSync(url);
  // decoding + gridding 255k footprints takes ~0.5 s idle, several seconds on a loaded test machine
  it.skipIf(!have)('obstacle queries over the real 255k buildings stay ≤ 2 µs', { timeout: 120000 }, async () => {
    const { loadBuildings } = await import('../../data/buildings.js');
    const B = prepareBuildings(normalizeBuildings(loadBuildings(fs.readFileSync(url))));
    const grid = new BuildingGrid(B, WORLD_BOUNDS, 64, (i) => (B.base[i] === B.base[i] ? B.base[i] : (B.base[i] = 0)));
    // Salesforce Tower is hit; a point high above downtown is not
    const st = latLonToLocal(37.78975, -122.39695);
    const hit = grid.query(st.x, 100, st.z, 5);
    expect(hit).toBeGreaterThanOrEqual(0);
    expect(grid.query(st.x, 500, st.z, 5)).toBe(-1);
    const rnd = mulberry32(7);
    const N = 200000;
    const pts = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      // SF core, low altitude (worst case: inside the roof band)
      pts[3 * i] = -9000 + rnd() * 9000;
      pts[3 * i + 1] = rnd() * 60;
      pts[3 * i + 2] = -22000 + rnd() * 12000;
    }
    for (let i = 0; i < 20000; i++) grid.query(pts[3 * i], pts[3 * i + 1], pts[3 * i + 2], 8);
    // CPU time (not wall clock: the test machine is shared), best of 3
    const cpuMs = () => {
      const u = process.cpuUsage();
      return (u.user + u.system) / 1000;
    };
    let us = Infinity;
    let hits = 0;
    for (let rep = 0; rep < 3; rep++) {
      const t = cpuMs();
      hits = 0;
      for (let i = 0; i < N; i++) if (grid.query(pts[3 * i], pts[3 * i + 1], pts[3 * i + 2], 8) >= 0) hits++;
      us = Math.min(us, ((cpuMs() - t) * 1000) / N);
    }
    expect(hits).toBeGreaterThan(N * 0.05);
    expect(us).toBeLessThan(2);
  });
});

describe('materials patch the r186 shader chunks', async () => {
  const THREE = await import('three');
  const { createFacadeMaterial } = await import('./facadeMaterial.js');
  const { createRoadMaterial } = await import('./roadMaterial.js');
  const patch = (mat) => {
    const shader = { vertexShader: THREE.ShaderLib.physical.vertexShader, fragmentShader: THREE.ShaderLib.physical.fragmentShader, uniforms: {} };
    mat.onBeforeCompile(shader, null);
    return shader;
  };
  it('facade: attributes, window code, emissive and roughness hooks are all injected', () => {
    const sh = patch(createFacadeMaterial());
    expect(sh.vertexShader).toContain('attribute vec4 aBld');
    expect(sh.vertexShader).toContain('vFac = fac');
    expect(sh.fragmentShader).toContain('float fStyle');
    expect(sh.fragmentShader).toContain('float fPier'); // pier sheds: substructure below the deck
    expect(sh.fragmentShader).toContain('float yb = vFac.y - deckH');
    expect(sh.fragmentShader).toContain('roughnessFactor = fRough');
    expect(sh.fragmentShader).toContain('totalEmissiveRadiance += fEmis');
    expect(sh.uniforms.uNight).toBeDefined();
  });
  it('trees: instancing, sway and the impostor sphere normal are injected', async () => {
    const { createTreeMaterial, createImpostorMaterial } = await import('./trees.js');
    const u = { uTreeTime: { value: 0 }, uWind: { value: 1 } };
    const t = patch(createTreeMaterial(u));
    expect(t.vertexShader).toContain('attribute vec4 iPos');
    expect(t.vertexShader).toContain('treeSway(transformed');
    const im = patch(createImpostorMaterial(u));
    expect(im.vertexShader).toContain('vec3 camR');
    expect(im.fragmentShader).toContain('sphere normal of the crown');
    expect(im.fragmentShader).toContain('discard');
  });
  it('roads: ribbon data, sidewalk depth override and the log-depth bias are injected', () => {
    const sh = patch(createRoadMaterial());
    expect(sh.vertexShader).toContain('attribute vec4 aRoad');
    expect(sh.fragmentShader).toContain('uniform float uDepthBias');
    expect(sh.fragmentShader).toContain('rSide > 0.5');
    expect(sh.fragmentShader).toContain('totalEmissiveRadiance += rEmis');
    expect(sh.uniforms.uDepthBias.value).toBeGreaterThan(0);
  });
});

// ---------------------------------------------------------------------------------------------
// Bridge decks: one profile per polyline, levels, landmark coverage, RoadSystem deck queries
import { bridgeProfile, profileY, inCuts } from './roadGeometry.js';
import { buildLaneCoverage } from './coverage.js';
import { RoadSystem } from './roads.js';
import { LOD } from './config.js';

describe('bridge decks (one profile per polyline)', () => {
  // 600 m overpass across a valley, split at a tile border at x = 300 where the valley floor is
  const valley = (x) => 20 - 18 * Math.sin((Math.max(0, Math.min(600, x)) / 600) * Math.PI);
  it('is straight between the polyline END vertices across tile borders (no dip at the border)', () => {
    const xz = Float32Array.from([0, 0, 600, 0]);
    const prof = bridgeProfile(xz, 0, 2, ROAD.PRIMARY, valley, null);
    expect(prof.L).toBeCloseTo(600, 3);
    expect(profileY(prof, 300)).toBeCloseTo(20.45, 2);
    const pieces = [];
    splitPolylineByGrid(xz, 0, 2, 400, -100, -150, (tx, tz, pts) => pieces.push([...pts])); // border at x = 300
    expect(pieces.length).toBe(2);
    let s0 = 0;
    const ends = [];
    for (const pts of pieces) {
      const runs = drapePiece(pts, ROAD.PRIMARY, RF.BRIDGE, valley, null, { profile: prof, s0 });
      expect(runs.length).toBe(1);
      for (let i = 0; i < runs[0].length; i += 3) expect(runs[0][i + 1]).toBeCloseTo(20.45, 1);
      ends.push(runs[0][1], runs[0][runs[0].length - 2]);
      s0 += pts[pts.length - 2] - pts[0];
    }
    expect(ends[1]).toBeCloseTo(ends[2], 4); // continuous at the tile border
  });
  it('creek runs stay (deck >= WATER_DECK over the water), open-water runs are cut', () => {
    const xz = Float32Array.from([0, 0, 2000, 0]);
    const wet = (x) => ((x > 300 && x < 380) || (x > 900 && x < 1500) ? MASK.WATER : 0);
    const prof = bridgeProfile(xz, 0, 2, ROAD.MOTORWAY, (x) => (wet(x) ? -6 : 0.4), wet);
    expect(prof.cuts.length).toBe(2);
    expect(prof.water).toBeGreaterThan(590);
    expect(inCuts(prof, 340)).toBe(false);
    expect(inCuts(prof, 1200)).toBe(true);
    expect(inCuts(prof, 1600)).toBe(false);
    expect(profileY(prof, 340)).toBeGreaterThanOrEqual(BRIDGE.WATER_DECK);
    expect(profileY(prof, 100)).toBeCloseTo(0.95, 2); // land: terrain 0.4 + motorway lift
  });
  it('z-order levels raise the deck, ramping toward lower neighbours only', () => {
    const xz = Float32Array.from([0, 0, 1000, 0]);
    const flat = () => 5;
    const H = BRIDGE.LEVEL_HEIGHT;
    const off = bridgeProfile(xz, 0, 2, ROAD.MOTORWAY, flat, null, { level: 2, levelStart: 0, levelEnd: 0 });
    expect(profileY(off, 500)).toBeCloseTo(5.55, 3); // not elevated unless asked
    const p = bridgeProfile(xz, 0, 2, ROAD.MOTORWAY, flat, null, { elevate: true, level: 2, levelStart: 0, levelEnd: 2 });
    expect(profileY(p, 0)).toBeCloseTo(5.55, 3); // meets the at-grade road
    expect(profileY(p, 500)).toBeCloseTo(5.55 + 2 * H, 3);
    expect(profileY(p, 1000)).toBeCloseTo(5.55 + 2 * H, 3); // continues on a level-2 neighbour
    let prev = -Infinity;
    for (let s = 0; s <= BRIDGE.LEVEL_RAMP; s += 10) {
      const y = profileY(p, s);
      expect(y).toBeGreaterThanOrEqual(prev - 1e-6);
      prev = y;
    }
    // levels below ground are drawn at grade
    expect(profileY(bridgeProfile(xz, 0, 2, ROAD.MOTORWAY, flat, null, { elevate: true, level: -1 }), 500)).toBeCloseTo(5.55, 3);
  });
});

describe('landmark deck coverage', () => {
  const bp = { test: { lanes: [[{ x: 0, y: 30, z: 0 }, { x: 500, y: 30, z: 0 }, { x: 1000, y: 30, z: 0 }]], lanesPerDirection: 3, laneWidth: 3.6 } };
  const cov = buildLaneCoverage(bp);
  it('covers map roads running along a modelled deck, not crossing streets or streets under it', () => {
    expect(cov.segments).toBe(2);
    expect(cov.boxes.length).toBe(1);
    expect(cov.covered(400, 3, 1, 0, 2, true)).toBe(true); // structural (freeway at grade in the map)
    expect(cov.covered(400, 3, -1, 0, 2, true)).toBe(true); // other direction
    expect(cov.covered(400, 3, 0, 1, 2, true)).toBe(false); // cross street under the viaduct
    expect(cov.covered(400, 30, 1, 0, 2, true)).toBe(false); // beyond the deck half width
    expect(cov.covered(400, 3, 1, 0, 2, false)).toBe(false); // local street 28 m under the deck
    expect(cov.covered(400, 3, 1, 0, 28.5, false)).toBe(true); // local street at deck height: duplicate
    expect(cov.covered(1300, 0, 1, 0, 30, true)).toBe(false); // past the end of the deck
  });
  it('is null without lanes; drapePiece / placeLights skip covered samples', () => {
    expect(buildLaneCoverage({})).toBeNull();
    expect(buildLaneCoverage({ x: { lanes: [[{ x: 0, z: 0 }]] } })).toBeNull();
    const runs = drapePiece([-300, 2, 1300, 2], ROAD.MOTORWAY, 0, () => 1, null, { covered: cov.covered, structural: true });
    expect(runs.length).toBe(2);
    expect(runs[0][runs[0].length - 3]).toBeLessThan(0);
    expect(runs[1][0]).toBeGreaterThan(1000);
    const out = [];
    placeLights([-300, 2, 1300, 2], ROAD.MOTORWAY, 14, 0, () => 1, null, mulberry32(2), out, 0.5, { covered: cov.covered, structural: true });
    for (let i = 0; i < out.length; i += 4) expect(out[i] < 0 || out[i] > 1000).toBe(true);
    expect(out.length).toBeGreaterThan(0);
  });
});

describe('RoadSystem decks', async () => {
  const THREE = await import('three');
  // one level-2 bridge polyline crossing coarse tile borders, a level-0 road continuing at its start
  const ox = WORLD_BOUNDS.minX;
  const oz = WORLD_BOUNDS.minZ;
  const x0 = ox + 3000;
  const z0 = oz + 2000;
  const R = {
    count: 2,
    xz: Float32Array.from([x0 - 500, z0, x0, z0, x0, z0, x0 + 3000, z0]),
    start: Uint32Array.from([0, 2, 4]),
    cls: Uint8Array.from([ROAD.MOTORWAY, ROAD.MOTORWAY]),
    flags: Uint8Array.from([0, RF.BRIDGE]),
    lanes: Uint8Array.from([3, 3]),
    level: Int8Array.from([0, 2]),
  };
  const valley = (x) => 10 - 9 * Math.sin((Math.max(0, Math.min(3000, x - x0)) / 3000) * Math.PI);
  const mat = new THREE.MeshBasicMaterial();
  const mk = (elevatedDecks) => new RoadSystem({ scene: new THREE.Scene() }, R, { lod: LOD.high, material: mat, lightMaterial: mat, heightAt: valley, maskAt: null, elevatedDecks });
  it('pieces carry their arc offset along the polyline; the deck is straight across tiles', () => {
    const rs = mk(false);
    const pieces = [...rs.major.values()].flatMap((t) => t.pieces).filter((p) => p.id === 1).sort((a, b) => a.s0 - b.s0);
    expect(pieces.length).toBeGreaterThan(1);
    let s = 0;
    for (const p of pieces) {
      expect(p.s0).toBeCloseTo(s, 3);
      s += Math.hypot(p.pts[p.pts.length - 2] - p.pts[0], p.pts[p.pts.length - 1] - p.pts[1]);
    }
    expect(rs.deckHeightAt(1, 1500)).toBeCloseTo(10.55, 2); // ends at 10 m: straight, not in the valley
    expect(rs.deckHeight(1, x0 + 1500, z0 + 3)).toBeCloseTo(10.55, 2);
    expect(rs.deckHeight(0, x0 - 250, z0)).toBeCloseTo(10.55, 2); // at-grade road: terrain + lift
    expect(rs.profile(0)).toBeNull();
  });
  it('isDrawnAt: tunnels, open-water cuts and landmark-covered stretches are not drawn', () => {
    const rs = mk(false);
    expect(rs.isDrawnAt(1, 1500)).toBe(true);
    expect(rs.isDrawnAt(0, 250)).toBe(true);
    // a landmark deck along the bridge between 1000 and 2000 m (structural road: covered at any height)
    rs.setCoverage(buildLaneCoverage({ x: { lanes: [[{ x: x0 + 1000, y: 40, z: z0 }, { x: x0 + 2000, y: 40, z: z0 }]], lanesPerDirection: 3 } }));
    expect(rs.isDrawnAt(1, 1500)).toBe(false);
    expect(rs.isDrawnAt(1, 500)).toBe(true);
    expect(rs.isDrawnAt(1, 2600)).toBe(true);
  });
  it('elevated decks: level 2 ramps up from the at-grade neighbour', () => {
    const rs = mk(true);
    expect(rs.elevate).toBe(true);
    expect(rs.deckHeightAt(1, 0)).toBeCloseTo(10.55, 2); // joins the level-0 road
    expect(rs.deckHeightAt(1, 1500)).toBeCloseTo(10.55 + 2 * BRIDGE.LEVEL_HEIGHT, 2);
    expect(rs.deckHeightAt(1, 3000)).toBeCloseTo(10.55, 2); // dead end: back to grade
  });
});

describe('slender structures (smokestacks, bell towers)', async () => {
  const { markSolidStructures } = await import('./data.js');
  const { buildBBoxIndex } = await import('./spatial.js');
  it('free-standing slender footprints become SOLID; thin slices of taller towers keep their windows', () => {
    // 0: Potrero stack 91 m on 9×9 m next to a 20 m plant building (1); 2: 151 m 20×20 m slice of a
    // 154 m tower (3); 4: an ordinary 30 m building; 5: a 12 m kiosk (too low)
    const B = makeSet(
      [square(0, 0, 9), square(9.5, 0, 30), square(500, 0, 20), square(520.5, 0, 50), square(900, 0, 25), square(1200, 0, 4)],
      [91, 20, 151, 154, 30, 12],
    );
    for (const index of [null, buildBBoxIndex(B)]) {
      expect(markSolidStructures(B, index)).toBe(1);
      expect([...B.solid]).toEqual([1, 0, 0, 0, 0, 0]);
    }
    expect(pickStyle(KIND.UNKNOWN, 91, 81, 12345, true)).toBe(STYLE.SOLID);
    expect(pickStyle(KIND.COMMERCIAL, 94, 109, 12345, false)).not.toBe(STYLE.SOLID);
  });
  it('the geometry carries STYLE.SOLID; aviation lights stay on tall structures', () => {
    const job = {
      origin: [0, 0],
      xz: Float32Array.from([...square(0, 0, 9), ...square(40, 0, 9)]),
      ringStart: Uint32Array.from([0, 4, 8]),
      height: Float32Array.from([91, 91]),
      base: Float32Array.from([0, 0]),
      solid: Uint8Array.from([1, 0]),
      ids: Uint32Array.from([1, 2]),
      aviationHeight: 85,
    };
    const g = buildBuildingGeometry(job);
    const styles = new Set();
    for (let v = 0; v < 20; v++) styles.add(g.bld[4 * v] & 7);
    expect([...styles]).toEqual([STYLE.SOLID]);
    expect(g.bld[4 * 20] & 7).not.toBe(STYLE.SOLID);
    expect(g.aviation.length).toBe(8); // both keep their obstruction light
  });
  it('the facade shader has the windowless branch', async () => {
    const THREE = await import('three');
    const { createFacadeMaterial } = await import('./facadeMaterial.js');
    const mat = createFacadeMaterial();
    const shader = { vertexShader: THREE.ShaderLib.physical.vertexShader, fragmentShader: THREE.ShaderLib.physical.fragmentShader, uniforms: {} };
    mat.onBeforeCompile(shader, null);
    expect(shader.fragmentShader).toContain('valid *= (1.0 - crown) * (1.0 - solid)');
  });
});

describe('bridge structure under decks (fascia, soffit, piers)', async () => {
  const { appendDeckStructure } = await import('./roadGeometry.js');
  const triNormal = (p, a, b, c) => {
    const ux = p[3 * b] - p[3 * a], uy = p[3 * b + 1] - p[3 * a + 1], uz = p[3 * b + 2] - p[3 * a + 2];
    const vx = p[3 * c] - p[3 * a], vy = p[3 * c + 1] - p[3 * a + 1], vz = p[3 * c + 2] - p[3 * a + 2];
    return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
  };
  it('only where the deck is clear of the ground; piers at fixed arc-length stations; faces match their normals', () => {
    // 300 m deck at 12 m over a dip: ground 11.5 m for x < 60 (no structure), then 0 (water)
    const run = new Float32Array(3 * 31);
    for (let i = 0; i <= 30; i++) run.set([i * 10, 12, 0], 3 * i);
    run.s0 = 1000;
    const ground = (x) => (x < 60 ? 11.5 : 0);
    const buf = new RibbonBuffer(64);
    const tris = appendDeckStructure(buf, run, 12, ROAD.MOTORWAY, ground, 0, 0);
    expect(tris).toBeGreaterThan(0);
    const r = buf.result();
    // every vertex is flagged as deck structure; walls / soffits / piers face along their normal
    for (let v = 0; v < r.vertices; v++) expect(r.info[4 * v + 2] & RF.DECK).toBeTruthy();
    for (let t = 0; t < r.index.length; t += 3) {
      const [a, b, c] = [r.index[t], r.index[t + 1], r.index[t + 2]];
      const n = triNormal(r.position, a, b, c);
      const dot = n[0] * r.normal[3 * a] + n[1] * r.normal[3 * a + 1] + n[2] * r.normal[3 * a + 2];
      expect(dot).toBeGreaterThan(0);
    }
    // nothing over the high ground (clearance 0.5 m)
    for (let v = 0; v < r.vertices; v++) expect(r.position[3 * v]).toBeGreaterThanOrEqual(50 - 1e-3);
    // piers every PIER_SPACING m of polyline ARC LENGTH (run.s0 = 1000): stations over the water only
    // (none at x = 54, where the ground is still 11.5 m), each from below the water line to the fascia
    const piers = new Map();
    for (let v = 0; v < r.vertices; v++) {
      if (r.position[3 * v + 1] > -0.5) continue;
      const k = Math.round((r.position[3 * v] + 1000) / BRIDGE.PIER_SPACING);
      piers.set(k, (piers.get(k) ?? 0) + 1);
    }
    const expected = [];
    for (let k = Math.ceil(1000 / BRIDGE.PIER_SPACING); k * BRIDGE.PIER_SPACING <= 1300; k++) if (k * BRIDGE.PIER_SPACING - 1000 > 60) expected.push(k);
    expect([...piers.keys()].sort((a, b) => a - b)).toEqual(expected);
    let lowest = Infinity;
    for (let v = 0; v < r.vertices; v++) lowest = Math.min(lowest, r.position[3 * v + 1]);
    expect(lowest).toBeCloseTo(-0.6, 3);
  });
  it('a deck lying on the ground gets no structure', () => {
    const run = Float32Array.from([0, 3.5, 0, 50, 3.5, 0, 100, 3.5, 0]);
    const buf = new RibbonBuffer(8);
    expect(appendDeckStructure(buf, run, 10, ROAD.PRIMARY, () => 3, 0, 0)).toBe(0);
    expect(buf.vertexCount).toBe(0);
  });
  it('the road shader paints the structure as concrete with explicit normals', async () => {
    const THREE = await import('three');
    const { createRoadMaterial } = await import('./roadMaterial.js');
    const shader = { vertexShader: THREE.ShaderLib.physical.vertexShader, fragmentShader: THREE.ShaderLib.physical.fragmentShader, uniforms: {} };
    createRoadMaterial().onBeforeCompile(shader, null);
    expect(shader.vertexShader).toContain('vec3 objectNormal = aNrm;');
    expect(shader.fragmentShader).toContain('if (rDeck > 0.5)');
  });
});
