import { describe, it, expect } from 'vitest';
import { pointInPolygon, signedArea, circleHitsPolygon, distToPolygonEdges2 } from './geom2d.js';
import { createObstacleGrid } from './obstacleGrid.js';
import { prepareBuildings, makeExclusionTest, LOD } from './prepare.js';
import { buildGroup } from './builder.js';
import { createMockBuildings } from './mockBuildings.js';

// L-shaped footprint (concave), CCW seen from above = negative signed area in (x, z)
const L = [
  [0, 0],
  [0, 20],
  [20, 20],
  [20, 10],
  [10, 10],
  [10, 0],
];
const flat = (rings) => {
  const xs = [];
  const zs = [];
  const start = [];
  const len = [];
  for (const r of rings) {
    start.push(xs.length);
    len.push(r.length);
    for (const [x, z] of r) {
      xs.push(x);
      zs.push(z);
    }
  }
  return { xs: Float32Array.from(xs), zs: Float32Array.from(zs), start: Uint32Array.from(start), len: Uint16Array.from(len) };
};

describe('geom2d', () => {
  const { xs, zs } = flat([L]);
  it('signed area', () => {
    expect(Math.abs(signedArea(xs, zs, 0, 6))).toBeCloseTo(300);
  });
  it('point in polygon handles concave shapes', () => {
    expect(pointInPolygon(5, 5, xs, zs, 0, 6)).toBe(true);
    expect(pointInPolygon(15, 15, xs, zs, 0, 6)).toBe(true);
    expect(pointInPolygon(15, 5, xs, zs, 0, 6)).toBe(false); // the notch
    expect(pointInPolygon(-1, 5, xs, zs, 0, 6)).toBe(false);
    expect(pointInPolygon(25, 25, xs, zs, 0, 6)).toBe(false);
  });
  it('circle vs polygon uses edge distance', () => {
    expect(distToPolygonEdges2(15, 5, xs, zs, 0, 6)).toBeCloseTo(25); // 5 m from both notch edges
    expect(circleHitsPolygon(15, 5, 4, xs, zs, 0, 6)).toBe(false);
    expect(circleHitsPolygon(15, 5, 5.5, xs, zs, 0, 6)).toBe(true);
    expect(circleHitsPolygon(-3, 5, 2.5, xs, zs, 0, 6)).toBe(false);
    expect(circleHitsPolygon(-3, 5, 3.5, xs, zs, 0, 6)).toBe(true);
  });
});

describe('obstacle grid', () => {
  // building 0: L shape 0..30 m tall; building 1: 10x10 box far away, 100..150 m (floating part)
  const box = [
    [500, 500],
    [500, 510],
    [510, 510],
    [510, 500],
  ];
  const f = flat([L, box]);
  const grid = createObstacleGrid({
    count: 2,
    ...f,
    base: Float32Array.from([0, 100]),
    top: Float32Array.from([30, 150]),
    cellSize: 16,
  });
  it('hits inside the footprint below the roof', () => {
    expect(grid.test(5, 10, 5, 1)).toEqual({ name: 'building' });
    expect(grid.test(15, 29, 15, 0.5)).not.toBeNull();
  });
  it('misses above the roof, in the notch and outside', () => {
    expect(grid.test(5, 40, 5, 1)).toBeNull();
    expect(grid.test(5, 31.5, 5, 1)).toBeNull();
    expect(grid.test(15, 10, 5, 2)).toBeNull();
    expect(grid.test(100, 10, 100, 5)).toBeNull();
    expect(grid.test(-1000, 10, -1000, 5)).toBeNull();
  });
  it('sphere radius reaches over edges and roofs', () => {
    expect(grid.test(5, 31.5, 5, 2)).not.toBeNull();
    expect(grid.test(-2, 10, 5, 2.5)).not.toBeNull();
  });
  it('respects base height (fly under a floating part)', () => {
    expect(grid.test(505, 50, 505, 5)).toBeNull();
    expect(grid.test(505, 120, 505, 5)).not.toBeNull();
    expect(grid.test(505, 97, 505, 5)).not.toBeNull();
  });
  it('skips excluded buildings', () => {
    const g2 = createObstacleGrid({ count: 2, ...f, base: Float32Array.from([0, 100]), top: Float32Array.from([30, 150]), skip: Uint8Array.from([1, 0]) });
    expect(g2.test(5, 10, 5, 1)).toBeNull();
    expect(g2.test(505, 120, 505, 1)).not.toBeNull();
  });
  it('is fast enough for the physics rate', () => {
    const data = createMockBuildings({ count: 30000 });
    const n = data.count;
    const g = createObstacleGrid({
      count: n,
      xs: data.xs,
      zs: data.zs,
      start: data.start,
      len: data.length,
      base: new Float32Array(n),
      top: data.height,
    });
    const t0 = performance.now();
    let hits = 0;
    for (let k = 0; k < 100000; k++) {
      const i = k % n;
      if (g.test(data.cx[i] + ((k * 7) % 13) - 6, (k % 40) + 1, data.cz[i], 6)) hits++;
    }
    const ms = performance.now() - t0;
    expect(hits).toBeGreaterThan(1000);
    expect(ms).toBeLessThan(1500); // ~ < 15 µs per query even on slow CI
  });
});

describe('prepare + builder', () => {
  it('excludes landmark zones and places buildings on terrain', async () => {
    const data = createMockBuildings({ count: 3000 });
    const ex = { x: data.cx[0], z: data.cz[0], r: 1 };
    const prep = await prepareBuildings(data, { getHeight: () => 50, exclusions: [ex] });
    expect(prep.lod[0]).toBe(LOD.SKIP);
    expect(prep.skip[0]).toBe(1);
    expect(prep.base[1]).toBeLessThan(50);
    expect(prep.top[1]).toBeCloseTo(50 + data.height[1], 3);
  });
  it('exclusion polygons', () => {
    const t = makeExclusionTest([{ poly: [[0, 0], [0, 10], [10, 10], [10, 0]] }, { x: 100, z: 100, r: 5 }]);
    expect(t(5, 5)).toBe(true);
    expect(t(102, 101)).toBe(true);
    expect(t(50, 50)).toBe(false);
  });
  it('builds closed, upward-facing roofs and outward walls', async () => {
    const f = flat([L]);
    const data = { count: 1, xs: f.xs, zs: f.zs, start: f.start, length: f.len, height: Float32Array.from([20]), minHeight: new Float32Array(1), kind: new Uint8Array(1) };
    const prep = await prepareBuildings(data, {});
    const out = buildGroup(prep, [0], 0, 0, { roofDetails: false });
    expect(out.vertexCount).toBe(12);
    expect(out.triangles).toBe(12 + 4);
    const p = out.position;
    const I = out.index;
    let up = 0;
    for (let t = 0; t < I.length; t += 3) {
      const [a, b, c] = [I[t], I[t + 1], I[t + 2]];
      const ax = p[a * 3], ay = p[a * 3 + 1], az = p[a * 3 + 2];
      const ux = p[b * 3] - ax, uy = p[b * 3 + 1] - ay, uz = p[b * 3 + 2] - az;
      const vx = p[c * 3] - ax, vy = p[c * 3 + 1] - ay, vz = p[c * 3 + 2] - az;
      const nx = uy * vz - uz * vy;
      const ny = uz * vx - ux * vz;
      const nz = ux * vy - uy * vx;
      if (ny > 1e-6) up++;
      else {
        // wall: normal must point away from the footprint interior
        const mx = (ax + p[b * 3] + p[c * 3]) / 3;
        const mz = (az + p[b * 3 + 2] + p[c * 3 + 2]) / 3;
        const l = Math.hypot(nx, nz);
        const px = mx + (nx / l) * 0.5;
        const pz = mz + (nz / l) * 0.5;
        expect(pointInPolygon(px, pz, f.xs, f.zs, 0, 6)).toBe(false);
      }
      expect(ny).toBeGreaterThanOrEqual(-1e-6); // no downward faces
    }
    expect(up).toBe(4);
  });
});
