import { describe, it, expect } from 'vitest';
import { pointInRing, ringArea2, ringArea, distSqPointRing, discOverlapsRing, pointInPolygon, hash01 } from './geom2d.js';
import { createObstacleGrid } from './obstacles.js';
import { createTileGrid, bucketize, distToBox, isTall, TILE_SIZE } from './tiling.js';
import { normalizeExclusions, exclusionClaims, markExcluded, exclusionKey } from './exclusions.js';
import { buildTileGeometry, H_SCALE, H_OFFSET, POS_SCALE, FLAG_SMALL } from './buildingMesh.js';
import { chooseStyle, KIND, STYLE, STYLES, PALETTE, PALETTE_RANGE, stylesGLSL } from './styles.js';
import { litFractions, kindCodes, makeNameOf } from './index.js';

/** Buildings arrays from a list of rings [[x,z],…] (+ heights). */
function makeBuildings(rings, heights) {
  const xs = [];
  const zs = [];
  const start = [];
  const length = [];
  for (const r of rings) {
    start.push(xs.length);
    length.push(r.length);
    for (const [x, z] of r) {
      xs.push(x);
      zs.push(z);
    }
  }
  const count = rings.length;
  return {
    count,
    xs: Float32Array.from(xs),
    zs: Float32Array.from(zs),
    start: Uint32Array.from(start),
    length: Uint32Array.from(length),
    height: Float32Array.from(heights ?? rings.map(() => 10)),
    kind: new Uint8Array(count),
    roof: new Uint8Array(count * 3).fill(180),
  };
}

const square = (x, z, s) => [
  [x, z],
  [x + s, z],
  [x + s, z + s],
  [x, z + s],
];

describe('geom2d', () => {
  const L = makeBuildings([
    [
      [0, 0],
      [10, 0],
      [10, 4],
      [4, 4],
      [4, 10],
      [0, 10],
    ],
  ]);
  it('point in an L-shaped (concave) ring', () => {
    expect(pointInRing(2, 2, L.xs, L.zs, 0, 6)).toBe(true);
    expect(pointInRing(8, 2, L.xs, L.zs, 0, 6)).toBe(true);
    expect(pointInRing(2, 8, L.xs, L.zs, 0, 6)).toBe(true);
    expect(pointInRing(8, 8, L.xs, L.zs, 0, 6)).toBe(false); // the notch
    expect(pointInRing(-1, 5, L.xs, L.zs, 0, 6)).toBe(false);
  });
  it('works with both windings and a closing duplicate vertex', () => {
    const cw = makeBuildings([[...square(0, 0, 10)].reverse().concat([[0, 10]])]);
    expect(pointInRing(5, 5, cw.xs, cw.zs, 0, 5)).toBe(true);
    expect(pointInRing(15, 5, cw.xs, cw.zs, 0, 5)).toBe(false);
  });
  it('areas and distances', () => {
    expect(ringArea(L.xs, L.zs, 0, 6)).toBeCloseTo(64);
    expect(Math.sign(ringArea2(L.xs, L.zs, 0, 6))).toBe(1);
    expect(Math.sqrt(distSqPointRing(12, 2, L.xs, L.zs, 0, 6))).toBeCloseTo(2);
    expect(discOverlapsRing(11.5, 2, 2, L.xs, L.zs, 0, 6)).toBe(true);
    expect(discOverlapsRing(13, 2, 2, L.xs, L.zs, 0, 6)).toBe(false);
    expect(pointInPolygon(1, 1, square(0, 0, 2))).toBe(true);
    expect(pointInPolygon(3, 1, square(0, 0, 2))).toBe(false);
  });
  it('hash01 is deterministic and in [0,1)', () => {
    const v = hash01(123, 456);
    expect(v).toBe(hash01(123, 456));
    expect(v).toBeGreaterThanOrEqual(0);
    expect(v).toBeLessThan(1);
  });
});

describe('obstacle grid', () => {
  // 40 × 40 blocks of 20 m buildings on a 30 m pitch
  const rings = [];
  for (let i = 0; i < 40; i++) for (let j = 0; j < 40; j++) rings.push(square(i * 30, j * 30, 20));
  const B = makeBuildings(rings);
  const n = B.count;
  const base = new Float32Array(n).fill(0);
  const top = new Float32Array(n).map((_, i) => 10 + (i % 7) * 10);
  const skip = new Uint8Array(n);
  skip[5] = 1;
  const grid = createObstacleGrid(B, { base, top, skip, nameOf: (i) => (i === 0 ? 'Tower Zero' : undefined) });

  it('hits inside a footprint below the roof, misses above it and in streets', () => {
    const hit = grid.test(10, 5, 10, 1);
    expect(hit).toEqual({ name: 'building', label: 'Tower Zero', index: 0 });
    expect(grid.test(10, 12, 10, 1)).toBeNull(); // top[0] = 10
    expect(grid.test(25, 5, 10, 1)).toBeNull(); // in the 10 m street
    expect(grid.test(25, 5, 10, 6)).not.toBeNull(); // sphere reaches the wall
  });
  it('sphere touching the roof from above', () => {
    expect(grid.test(10, 10.8, 10, 1)).not.toBeNull();
    expect(grid.test(10, 11.2, 10, 1)).toBeNull();
    // above the edge: needs the 3D distance
    expect(grid.test(21, 10.5, 10, 1.2)).not.toBeNull();
    expect(grid.test(21, 11, 10, 1.2)).toBeNull();
  });
  it('skipped (excluded) buildings are not obstacles', () => {
    const i = 5; // square(0*30, 5*30)
    expect(grid.test(10, 5, 5 * 30 + 10, 1)).toBeNull();
    expect(top[i]).toBeGreaterThan(5);
  });
  it('outside the grid returns null', () => {
    expect(grid.test(-500, 5, -500, 5)).toBeNull();
    expect(grid.test(5000, 5, 5000, 5)).toBeNull();
  });
  it('is fast (≤ 2 µs per query)', () => {
    const N = 200000;
    let hits = 0;
    const t0 = performance.now();
    for (let k = 0; k < N; k++) {
      const x = (k * 7.31) % 1200;
      const z = (k * 3.77) % 1200;
      if (grid.query(x, 8, z, 3) >= 0) hits++;
    }
    const us = ((performance.now() - t0) * 1000) / N;
    expect(hits).toBeGreaterThan(0);
    expect(us).toBeLessThan(2);
  });
});

describe('tiling', () => {
  it('super tiles and sub tiles partition the bounds', () => {
    const g = createTileGrid({ minX: -100, maxX: 6000, minZ: -3000, maxZ: 10 });
    expect(g.superSize).toBe(TILE_SIZE * 4);
    const s = g.superOf(1000, -1000);
    const b = g.superBounds(s);
    expect(1000).toBeGreaterThanOrEqual(b.minX);
    expect(1000).toBeLessThan(b.maxX);
    const sub = g.subOf(s, 1000, -1000);
    const sb = g.subBounds(s, sub);
    expect(1000).toBeGreaterThanOrEqual(sb.minX);
    expect(-1000).toBeLessThan(sb.maxZ);
    expect(g.superOf(-1e6, 1e6)).toBeGreaterThanOrEqual(0); // clamped
  });
  it('bucketize is a stable CSR partition', () => {
    const keys = [2, 0, -1, 2, 1, 0];
    const { start, items } = bucketize(keys.length, 3, (i) => keys[i]);
    expect(Array.from(start)).toEqual([0, 2, 3, 5]);
    expect(Array.from(items)).toEqual([1, 5, 4, 0, 3]);
  });
  it('distToBox and tall classification', () => {
    const b = { minX: 0, maxX: 10, minZ: 0, maxZ: 10 };
    expect(distToBox(5, 5, b)).toBe(0);
    expect(distToBox(13, 14, b)).toBeCloseTo(5);
    expect(isTall(30, 100)).toBe(true);
    expect(isTall(10, 100)).toBe(false);
    expect(isTall(10, 5000)).toBe(true);
  });
});

describe('exclusions', () => {
  const B = makeBuildings([square(0, 0, 20), square(100, 0, 20), square(38, 0, 20), square(-500, -500, 400)]);
  const bbox = new Float32Array(B.count * 4);
  for (let i = 0; i < B.count; i++) {
    const r = [B.xs[4 * i], B.xs[4 * i + 2], B.zs[4 * i], B.zs[4 * i + 2]];
    bbox.set([Math.min(r[0], r[1]), Math.max(r[0], r[1]), Math.min(r[2], r[3]), Math.max(r[2], r[3])], 4 * i);
  }
  it('normalises discs, polygons and lat/lon entries; drops junk', () => {
    const list = normalizeExclusions([
      { id: 'a', x: 10, z: 10, r: 15 },
      { id: 'b', polygon: [[90, -5], [125, -5], [125, 25], [90, 25]] },
      { id: 'c', lat: 37.8, lon: -122.4, r: 50 },
      { id: 'bad', x: 1 },
      null,
    ]);
    expect(list.map((e) => e.type)).toEqual(['disc', 'poly', 'disc']);
    expect(exclusionKey(list)).toContain('a:');
  });
  it('claims footprints whose centroid is inside, keeps ones that only clip the zone', () => {
    const [disc] = normalizeExclusions([{ id: 'hero', x: 10, z: 10, r: 15 }]);
    const bb = (i) => ({ minX: bbox[4 * i], maxX: bbox[4 * i + 1], minZ: bbox[4 * i + 2], maxZ: bbox[4 * i + 3] });
    expect(exclusionClaims(disc, B.xs, B.zs, 0, 4, 10, 10, bb(0))).toBe(true);
    expect(exclusionClaims(disc, B.xs, B.zs, 8, 4, 48, 10, bb(2))).toBe(false); // neighbour clipping the disc
    // a huge footprint containing the hero's centre is claimed
    const [small] = normalizeExclusions([{ id: 'x', x: -300, z: -300, r: 5 }]);
    expect(exclusionClaims(small, B.xs, B.zs, 12, 4, -300, -300, bb(3))).toBe(true);
  });
  it('markExcluded marks only the claimed buildings', () => {
    const out = new Uint8Array(B.count);
    const list = normalizeExclusions([{ id: 'hero', x: 10, z: 10, r: 15 }, { id: 'poly', polygon: [[90, -5], [125, -5], [125, 25], [90, 25]] }]);
    const m = markExcluded(B, list, out, bbox);
    expect(m).toBe(2);
    expect(Array.from(out)).toEqual([1, 1, 0, 0]);
  });
});

describe('building geometry', () => {
  const rings = [
    square(0, 0, 10), // area2 > 0 in (x,z)
    [...square(20, 0, 10)].reverse(), // opposite winding
    [
      [40, 0],
      [60, 0],
      [60, 8],
      [48, 8],
      [48, 20],
      [40, 20],
      [40, 0],
    ], // concave, closing duplicate
  ];
  const B = makeBuildings(rings, [10, 12, 30]);
  const job = {
    originX: 30,
    originZ: 10,
    indices: Uint32Array.from([0, 1, 2]),
    base: Float32Array.from([-1, 0, 2]),
    top: Float32Array.from([9, 12, 32]),
    ground: Float32Array.from([1, 0, 2]),
    flags: Uint8Array.from([1, 1 | (1 << 1), 0]),
    subCount: 4,
    details: false,
  };
  const res = buildTileGeometry(B, job);

  /** metres (xyz triplets) from the quantised aPos */
  const metres = (part) => {
    const out = new Float64Array(part.vertexCount * 3);
    for (let v = 0; v < part.vertexCount; v++) for (let c = 0; c < 3; c++) out[3 * v + c] = part.pos[4 * v + c] / POS_SCALE;
    return out;
  };
  function facesOk(part) {
    const p = metres(part);
    const idx = part.index;
    let walls = 0;
    let roofs = 0;
    for (let t = 0; t < idx.length; t += 3) {
      const a = idx[t] * 3;
      const b = idx[t + 1] * 3;
      const c = idx[t + 2] * 3;
      const ux = p[b] - p[a];
      const uy = p[b + 1] - p[a + 1];
      const uz = p[b + 2] - p[a + 2];
      const vx = p[c] - p[a];
      const vy = p[c + 1] - p[a + 1];
      const vz = p[c + 2] - p[a + 2];
      const nx = uy * vz - uz * vy;
      const ny = uz * vx - ux * vz;
      const nz = ux * vy - uy * vx;
      const len = Math.hypot(nx, ny, nz);
      if (len < 1e-9) continue;
      if (ny / len > 0.99) {
        roofs++;
        continue;
      }
      expect(Math.abs(ny / len)).toBeLessThan(1e-3); // no downward faces
      // wall normal must point away from the building centre
      const mx = (p[a] + p[b] + p[c]) / 3;
      const mz = (p[a + 2] + p[b + 2] + p[c + 2]) / 3;
      const cx = part.centre[0];
      const cz = part.centre[1];
      expect(nx * (mx - cx) + nz * (mz - cz)).toBeGreaterThan(0);
      walls++;
    }
    return { walls, roofs };
  }

  it('splits small buildings into sub-tile parts and tall ones into the tall part', () => {
    expect(res.small[0].buildings).toBe(1);
    expect(res.small[1].buildings).toBe(1);
    expect(res.small[2]).toBeNull();
    expect(res.tall.buildings).toBe(1);
  });
  it('walls face outwards and roofs face up for both windings', () => {
    res.small[0].centre = [5 - 30, 5 - 10];
    res.small[1].centre = [25 - 30, 5 - 10];
    const a = facesOk(res.small[0]);
    const b = facesOk(res.small[1]);
    expect(a).toEqual({ walls: 8, roofs: 2 });
    expect(b).toEqual({ walls: 8, roofs: 2 });
  });
  it('triangulates concave roofs (earcut) with the right area', () => {
    const t = res.tall;
    const p = metres(t);
    let area = 0;
    for (let k = 0; k < t.index.length; k += 3) {
      const a = t.index[k] * 3;
      const b = t.index[k + 1] * 3;
      const c = t.index[k + 2] * 3;
      if (p[a + 1] < 31.9 || p[b + 1] < 31.9 || p[c + 1] < 31.9) continue;
      area += Math.abs((p[b] - p[a]) * (p[c + 2] - p[a + 2]) - (p[c] - p[a]) * (p[b + 2] - p[a + 2])) / 2;
    }
    expect(area).toBeCloseTo(20 * 8 + 8 * 12, 1);
  });
  it('encodes window cells, heights and flags', () => {
    const s = res.small[0];
    // tops/bottoms alternate; bottom vertex (base -1, street level +1): hb = -2, ht = H
    expect(s.cell[0]).toBe((-2 + H_OFFSET) * H_SCALE);
    expect(s.cell[1]).toBe(10 * H_SCALE);
    expect(s.cell[2]).toBe((8 + H_OFFSET) * H_SCALE);
    expect(s.cell[3]).toBe(0);
    expect(s.style[2] & FLAG_SMALL).toBe(FLAG_SMALL);
    // positions are 1/POS_SCALE m fixed point relative to the origin (30, 10)
    expect(s.pos[0] / POS_SCALE).toBeCloseTo(0 - 30, 3);
    expect(s.pos[1] / POS_SCALE).toBeCloseTo(-1, 3);
    // cells are integers accumulated round the ring; last (closing) vertex carries the total
    const perVertexU = [];
    for (let v = 0; v < s.vertexCount; v += 2) perVertexU.push(s.pos[v * 4 + 3]);
    expect(perVertexU[0]).toBe(0);
    const cellW = STYLES[s.style[0]].cell;
    expect(perVertexU[4]).toBe(4 * Math.round(10 / cellW));
  });
  it('adds rooftop boxes and aviation lights when asked', () => {
    const big = makeBuildings([square(0, 0, 60)], [120]);
    const r = buildTileGeometry(big, { originX: 0, originZ: 0, indices: [0], base: [0], top: [120], flags: [0], subCount: 4, details: true });
    expect(r.tall.buildings).toBe(1);
    expect(r.tall.vertexCount).toBeGreaterThan(10 + 8); // prism + ≥1 box
    expect(r.lights.length).toBeGreaterThanOrEqual(6);
    expect(r.lights[1]).toBeGreaterThan(120);
  });
});

describe('styles', () => {
  it('chooses plausible styles', () => {
    expect(chooseStyle(KIND.COMMERCIAL, 200, 2000, 0.1)).toBe(STYLE.GLASS);
    expect(chooseStyle(KIND.RESIDENTIAL, 9, 180, 0.5)).toBe(STYLE.VICTORIAN);
    expect(chooseStyle(KIND.INDUSTRIAL, 9, 5000, 0.5)).toBe(STYLE.INDUSTRIAL);
    expect(chooseStyle(KIND.RESIDENTIAL, 25, 800, 0.5)).toBe(STYLE.RES_MID);
  });
  it('palette ranges cover the palette; GLSL tables are generated', () => {
    let total = 0;
    for (const s of STYLES) total += PALETTE_RANGE[s.id][1];
    expect(total).toBe(PALETTE.length);
    const g = stylesGLSL();
    expect(g).toContain(`CITY_PALETTE[${PALETTE.length}]`);
    expect(g).toContain('STYLE_FLOOR');
  });
});

describe('index helpers', () => {
  it('night lit fractions follow the clock', () => {
    const late = litFractions(2);
    const evening = litFractions(20);
    expect(evening[0]).toBeGreaterThan(late[0]);
    expect(litFractions(24)[0]).toBeCloseTo(litFractions(0)[0]);
  });
  it('maps kind names and building names', () => {
    const B = { count: 3, kind: Uint8Array.from([0, 1, 2]), kindNames: ['unknown', 'residential', 'office'], names: ['', 'Coit', ''] };
    expect(Array.from(kindCodes(B))).toEqual([KIND.UNKNOWN, KIND.RESIDENTIAL, KIND.COMMERCIAL]);
    expect(makeNameOf(B)(1)).toBe('Coit');
    expect(makeNameOf(B)(0)).toBeUndefined();
  });
});

import { createRibbonBuilder, roadWidth, RC, LIFT } from './roadGeometry.js';
import { roadClassCodes } from './roads.js';

describe('road ribbons', () => {
  const line = (pts) => ({ xs: Float32Array.from(pts.map((p) => p[0])), zs: Float32Array.from(pts.map((p) => p[1])) });

  it('a straight road on flat ground needs no intermediate vertices', () => {
    const b = createRibbonBuilder({ heightAt: () => 5 });
    const { xs, zs } = line([
      [0, 0],
      [300, 0],
    ]);
    b.add(xs, zs, 0, 2, { width: 10, cls: RC.RESIDENTIAL });
    const r = b.finish();
    expect(r.vertexCount).toBe(4);
    expect(r.triangleCount).toBe(2);
    // width, lift, u/v
    expect(Math.abs(r.position[2] - r.position[5])).toBeCloseTo(10, 4);
    expect(r.position[1]).toBeCloseTo(5 + LIFT[RC.RESIDENTIAL], 5);
    expect([r.road[0], r.road[4]]).toEqual([1, -1]);
    expect(r.road[9]).toBeCloseTo(300, 3); // v at the end
    expect(r.road[3]).toBe(RC.RESIDENTIAL * 16);
  });

  it('follows hilly terrain within tolerance and faces up', () => {
    const H = (x, z) => 20 * Math.sin(x / 40) + 0.05 * z;
    const b = createRibbonBuilder({ heightAt: H });
    const { xs, zs } = line([
      [0, 0],
      [400, 30],
      [420, 200],
    ]);
    b.add(xs, zs, 0, 3, { width: 12, cls: RC.PRIMARY, lanes: 4, lift: 0.4, tol: 0.25 });
    const r = b.finish();
    expect(r.vertexCount).toBeGreaterThan(20);
    for (let v = 0; v < r.vertexCount; v++) {
      // on the ground (+lift); the downhill edge may be held up to 1.5 m above a steep cross-slope
      const d = r.position[3 * v + 1] - 0.4 - H(r.position[3 * v], r.position[3 * v + 2]);
      expect(d).toBeGreaterThan(-0.01);
      expect(d).toBeLessThan(1.6);
    }
    // mid-segment points between kept vertices stay within tolerance of the terrain
    for (let v = 0; v + 2 < r.vertexCount; v += 2) {
      const x = (r.position[3 * v] + r.position[3 * v + 6]) / 2;
      const z = (r.position[3 * v + 2] + r.position[3 * v + 8]) / 2;
      const y = (r.position[3 * v + 1] + r.position[3 * v + 7]) / 2 - 0.4;
      expect(y - H(x, z)).toBeGreaterThan(-0.6);
    }
    for (let t = 0; t < r.index.length; t += 3) {
      const [a, b2, c] = [r.index[t] * 3, r.index[t + 1] * 3, r.index[t + 2] * 3];
      const ux = r.position[b2] - r.position[a];
      const uz = r.position[b2 + 2] - r.position[a + 2];
      const vx = r.position[c] - r.position[a];
      const vz = r.position[c + 2] - r.position[a + 2];
      expect(uz * vx - ux * vz).toBeGreaterThan(0); // normal.y > 0
    }
  });

  it('drops segments under water and returns null when nothing is drawable', () => {
    const b = createRibbonBuilder({ heightAt: () => -12 });
    const { xs, zs } = line([
      [0, 0],
      [100, 0],
    ]);
    expect(b.add(xs, zs, 0, 2, { width: 8, cls: RC.RESIDENTIAL })).toBe(0);
    expect(b.finish()).toBeNull();
  });

  it('widths and class mapping', () => {
    expect(roadWidth(RC.MOTORWAY, 3, 0)).toBeCloseTo(3 * 3.7 + 3.2);
    expect(roadWidth(RC.RESIDENTIAL, 0, 0)).toBeGreaterThan(roadWidth(RC.SERVICE, 0, 0));
    expect(roadWidth(RC.MOTORWAY, 3, 1)).toBeLessThan(roadWidth(RC.MOTORWAY, 3, 0));
    const R = { count: 3, cls: Uint8Array.from([0, 1, 2]), clsNames: ['residential', 'motorway', 'footway'] };
    expect(Array.from(roadClassCodes(R))).toEqual([RC.RESIDENTIAL, RC.MOTORWAY, RC.PATH]);
  });
});

import { fnv1a32 } from './exclusions.js';
describe('exclusions by Overture id and pavement', () => {
  it('fnv1a32 matches the pipeline hash', () => {
    // python: fnv1a32('a') = 0xe40c292c, fnv1a32('') = 0x811c9dc5
    expect(fnv1a32('')).toBe(0x811c9dc5);
    expect(fnv1a32('a')).toBe(0xe40c292c);
    expect(fnv1a32('foobar')).toBe(0xbf9cf968);
  });
  it('excludes buildings listed by id even outside the zone', () => {
    const B = { count: 2, xs: Float32Array.from([0, 5, 5, 0, 100, 105, 105, 100]), zs: Float32Array.from([0, 0, 5, 5, 0, 0, 5, 5]), start: Uint32Array.from([0, 4]), length: Uint32Array.from([4, 4]), id: Uint32Array.from([1, fnv1a32('08b2-some-gers-id')]) };
    const bbox = Float32Array.from([0, 5, 0, 5, 100, 105, 0, 5]);
    const out = new Uint8Array(2);
    const list = normalizeExclusions([{ id: 't', polygon: [[-1, -1], [6, -1], [6, 6], [-1, 6]], overtureIds: ['08b2-some-gers-id'] }]);
    expect(markExcluded(B, list, out, bbox)).toBe(2);
    expect(Array.from(out)).toEqual([1, 1]);
  });
  it('road ribbons break on airport pavement', () => {
    const b = createRibbonBuilder({ heightAt: () => 4, skipAt: (x) => x > 100 && x < 200 });
    const xs = Float32Array.from([0, 300]);
    const zs = Float32Array.from([0, 0]);
    b.add(xs, zs, 0, 2, { width: 8, cls: RC.SERVICE });
    const r = b.finish();
    for (let t = 0; t < r.index.length; t += 3) {
      const cx = (r.position[3 * r.index[t]] + r.position[3 * r.index[t + 1]] + r.position[3 * r.index[t + 2]]) / 3;
      expect(cx < 100 || cx > 200).toBe(true);
    }
    expect(r.triangleCount).toBeGreaterThanOrEqual(4);
  });
});
