// CDLOD selection invariants on the real terrain: full coverage without overlaps, neighbours differ
// by at most one level, crack-free morphing across level changes, detail/triangle budgets.
import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { buildTerrain } from './build.js';
import { createHeightfield } from './heightfield.js';
import { createMinMaxQuery, CDLODSelector, QUAD_QUADS, SPACING0, validateRanges, createRanges, pyramidRelief } from './lod.js';
import { LOD_R0, FLYABLE_REGION } from './index.js';
import { FLATTEN_ZONES } from '../airports/flatten.js';

const dataPath = (f) => fileURLToPath(new URL(`../../../public/data/${f}`, import.meta.url));

let hf;
let minmax;
let extent;

beforeAll(async () => {
  const meta = JSON.parse(readFileSync(dataPath('terrain.json'), 'utf8'));
  const built = await buildTerrain(readFileSync(dataPath('terrain.bin')), meta, FLATTEN_ZONES, { normals: false });
  hf = createHeightfield(built.grids, { zones: FLATTEN_ZONES });
  minmax = createMinMaxQuery(built.minmax);
  const far = built.grids[2];
  extent = { minX: far.x0, minZ: far.z0, maxX: far.x0 + (far.nx - 1) * far.dx, maxZ: far.z0 + (far.nz - 1) * far.dx };
}, 60000);

/** Camera helper: position + look-at -> frustum planes. */
function view(x, y, z, tx, ty, tz, fov = 65) {
  const cam = new THREE.PerspectiveCamera(fov, 16 / 9, 0.1, 150000);
  cam.position.set(x, y, z);
  cam.lookAt(tx, ty, tz);
  cam.updateMatrixWorld();
  const m = new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
  return { pos: cam.position, planes: new THREE.Frustum().setFromProjectionMatrix(m).planes };
}

function quads(sel) {
  const out = [];
  for (let k = 0; k < sel.count; k++) {
    const o = k * 4;
    const sp = sel.instances[o + 2];
    out.push({ x0: sel.instances[o], z0: sel.instances[o + 1], size: sp * QUAD_QUADS, sp, L: sel.instances[o + 3] });
  }
  return out;
}

const CAMERAS = [
  ['SFO runway, 8 m', 1930, 12, 862, 0, 0, -3000],
  ['Golden Gate, 250 m', -8000, 250, -21000, -8766, 60, -22042],
  ['Twin Peaks, 40 m AGL', -6065, 320, -14700, -3000, 150, -18000],
  ['Downtown, 1500 m', -1600, 1500, -12000, -1600, 0, -19000],
  ['High, 9000 m', 0, 9000, 0, 5000, 0, -40000],
  ['Pacific, 600 m', -60000, 600, -10000, -20000, 0, -15000],
];

describe('CDLOD ranges', () => {
  it('every quality setting satisfies the crack-free morph condition (real relief)', () => {
    const relief = pyramidRelief(minmax, { region: FLYABLE_REGION });
    expect(relief(0)).toBeGreaterThan(150); // steep slopes exist (Montara Mtn, Mt Tam, Mt Diablo)
    expect(relief(0)).toBeLessThan(600);
    for (const r0 of Object.values(LOD_R0)) expect(validateRanges(createRanges(r0, 11), relief)).toEqual([]);
  });
});

describe('min/max pyramid', () => {
  it('is conservative for random rectangles', { timeout: 60000 }, () => {
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const out = [0, 0];
    for (let t = 0; t < 200; t++) {
      const size = 50 + rnd() * 20000;
      const x0 = -60000 + rnd() * 100000;
      const z0 = -70000 + rnd() * 100000;
      minmax.query(x0, z0, x0 + size, z0 + size, out);
      const step = size / 24;
      for (let j = 0; j <= 24; j++) {
        for (let i = 0; i <= 24; i++) {
          const h = hf.getHeight(x0 + i * step, z0 + j * step);
          expect(h).toBeGreaterThanOrEqual(out[0] - 1e-3);
          expect(h).toBeLessThanOrEqual(out[1] + 1e-3);
        }
      }
    }
  });
});

describe('CDLOD selection', () => {
  for (const [name, x, y, z, tx, ty, tz] of CAMERAS) {
    it(`${name}: coverage, adjacency, crack-free morph, budgets`, { timeout: 60000 }, () => {
      const sel = new CDLODSelector(minmax, extent, { r0: LOD_R0.high, levels: 11, maxInstances: 16384 });
      const cam = view(x, y, z, tx, ty, tz);
      // --- without culling: the quadrants tile the terrain extent exactly once
      sel.select(cam.pos, null);
      expect(sel.overflow).toBe(false);
      const all = quads(sel);
      let seed = 11;
      const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
      for (let t = 0; t < 4000; t++) {
        // bias samples towards the camera where small quadrants live
        const r = t % 2 ? rnd() * 3000 : rnd() * 120000;
        const a = rnd() * Math.PI * 2;
        const px = Math.min(Math.max(x + Math.cos(a) * r, extent.minX + 1), extent.maxX - 1);
        const pz = Math.min(Math.max(z + Math.sin(a) * r, extent.minZ + 1), extent.maxZ - 1);
        let hits = 0;
        for (const q of all) if (px >= q.x0 && px < q.x0 + q.size && pz >= q.z0 && pz < q.z0 + q.size) hits++;
        expect(hits).toBe(1);
      }
      // --- neighbours: <= 1 level apart; at level changes the fine side is fully morphed and the
      // coarse side not morphing (vertices coincide -> no cracks, no T-junction gaps)
      const R = sel.ranges;
      const dist = (px, pz) => Math.hypot(px - cam.pos.x, hf.getHeight(px, pz) - cam.pos.y, pz - cam.pos.z);
      // index quadrants by edges on a coarse hash to find neighbours quickly
      const byEdge = new Map();
      const key = (a, b) => `${Math.round(a * 2)}|${Math.round(b * 2)}`;
      for (const q of all) {
        for (const k of [key(q.x0, NaN), key(q.x0 + q.size, NaN)]) byEdge.set(k, (byEdge.get(k) ?? []).concat([q]));
      }
      let levelChanges = 0;
      for (const a of all) {
        // east neighbour(s): quadrants whose west edge is at a.x0 + a.size and overlap in z
        const cands = byEdge.get(key(a.x0 + a.size, NaN)) ?? [];
        for (const b of cands) {
          if (b.x0 !== a.x0 + a.size) continue;
          const z0 = Math.max(a.z0, b.z0);
          const z1 = Math.min(a.z0 + a.size, b.z0 + b.size);
          if (z1 <= z0) continue;
          expect(Math.abs(a.L - b.L)).toBeLessThanOrEqual(1);
          if (a.L === b.L) continue;
          levelChanges++;
          const [fine, coarse] = a.L < b.L ? [a, b] : [b, a];
          const ex = a.x0 + a.size;
          for (let zz = z0; zz <= z1 + 1e-6; zz += fine.sp) {
            expect(dist(ex, zz)).toBeGreaterThanOrEqual(R.morphEnd[fine.L] - 1e-6);
          }
          for (let zz = z0; zz <= z1 + 1e-6; zz += coarse.sp) {
            expect(dist(ex, zz)).toBeLessThanOrEqual(R.morphStart[coarse.L] + 1e-6);
          }
        }
      }
      expect(levelChanges).toBeGreaterThan(0);
      // --- the ground under a low camera gets the finest level
      if (y - hf.getHeight(x, z) < 60) {
        const under = all.find((q) => x >= q.x0 && x < q.x0 + q.size && z >= q.z0 && z < q.z0 + q.size);
        expect(under.sp).toBeLessThanOrEqual(15);
        expect(under.L).toBe(0);
      }
      // --- with frustum culling: well inside the 1.5 M triangle budget
      const n = sel.select(cam.pos, cam.planes);
      const tris = n * QUAD_QUADS * QUAD_QUADS * 2;
      expect(tris).toBeLessThan(1.5e6);
      expect(n).toBeGreaterThan(0);
      expect(all.length * QUAD_QUADS * QUAD_QUADS * 2).toBeLessThan(1.5e6); // even unculled (shadow/reflection passes)
    });
  }

  it('vertex spacing near the camera is <= 15 m and grows with distance', () => {
    const sel = new CDLODSelector(minmax, extent, { r0: LOD_R0.low, levels: 11 });
    const cam = view(-6065, 330, -14700, -3000, 150, -18000);
    sel.select(cam.pos, null);
    for (const q of quads(sel)) {
      const cx = Math.min(Math.max(cam.pos.x, q.x0), q.x0 + q.size);
      const cz = Math.min(Math.max(cam.pos.z, q.z0), q.z0 + q.size);
      const d = Math.hypot(cx - cam.pos.x, cz - cam.pos.z);
      if (d < 300) expect(q.sp).toBeLessThanOrEqual(15);
      expect(q.sp).toBeLessThanOrEqual(SPACING0 * 2 ** 10);
    }
  });

  it('culls everything behind the camera', () => {
    const sel = new CDLODSelector(minmax, extent, { r0: LOD_R0.high, levels: 11 });
    const cam = view(0, 500, 0, 0, 500, -1000); // looking north, level
    sel.select(cam.pos, cam.planes);
    for (const q of quads(sel)) expect(q.z0).toBeLessThan(2000); // nothing far to the south
  });
});
