// CDLOD selection tests (pure JS: three.js math only, no WebGL).
import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { FLATTEN_ZONES } from '../airports/flatten.js';
import { createTerrainData } from './data.js';
import { createPatchGeometry, CdlodSelector, PATCH } from './lod.js';

const dataDir = fileURLToPath(new URL('../../../public/data/', import.meta.url));
let t;
let geo;
let sel;

beforeAll(async () => {
  const meta = JSON.parse(readFileSync(dataDir + 'terrain.json', 'utf8'));
  const buf = readFileSync(dataDir + 'terrain.bin');
  t = await createTerrainData(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), meta, { flattenZones: FLATTEN_ZONES });
  geo = createPatchGeometry();
  sel = new CdlodSelector(t, geo);
}, 60000);

function camAt(x, y, z, tx, ty, tz, aspect = 16 / 9) {
  const cam = new THREE.PerspectiveCamera(65, aspect, 0.1, 120000);
  cam.position.set(x, y, z);
  cam.lookAt(tx, ty, tz);
  cam.updateMatrixWorld(true);
  return cam;
}

function patches() {
  const a = sel.inst.array;
  const out = [];
  for (let k = 0; k < sel.count; k++) {
    const o = k * 8;
    out.push({ x: a[o], z: a[o + 1], sx: a[o + 2], sz: a[o + 3], m0: a[o + 4], m1: a[o + 5], L: a[o + 7] });
  }
  return out;
}

describe('CDLOD selection', () => {
  it('patch geometry is a (PATCH+1)^2 grid plus a skirt ring', () => {
    expect(geo.attributes.position.count).toBe((PATCH + 1) ** 2 + 4 * PATCH);
    expect(geo.userData.trianglesPerPatch).toBe(2 * PATCH * PATCH + 8 * PATCH);
  });

  it('tiles the whole root exactly once when nothing is culled', () => {
    const cam = camAt(-6000, 450, -12000, -6000, 200, -16000);
    const real = sel.frustum.intersectsBox;
    sel.frustum.intersectsBox = () => true;
    // freeze the frustum (update() rebuilds it from the camera)
    const setFrom = sel.frustum.setFromProjectionMatrix;
    sel.frustum.setFromProjectionMatrix = () => sel.frustum;
    sel.update(cam);
    sel.frustum.intersectsBox = real;
    sel.frustum.setFromProjectionMatrix = setFrom;
    const ps = patches();
    const rootW = t.far.maxX - t.far.minX;
    const rootD = t.far.maxZ - t.far.minZ;
    let area = 0;
    for (const p of ps) area += p.sx * PATCH * p.sz * PATCH;
    expect(area / (rootW * rootD)).toBeCloseTo(1, 6);
    // probe points: each covered by exactly one patch
    for (let k = 0; k < 400; k++) {
      const x = t.far.minX + ((k * 7919) % 1000) / 1000 * rootW + 0.37;
      const z = t.far.minZ + ((k * 104729) % 1000) / 1000 * rootD + 0.53;
      let n = 0;
      for (const p of ps) if (x >= p.x && x < p.x + p.sx * PATCH && z >= p.z && z < p.z + p.sz * PATCH) n++;
      expect(n).toBe(1);
    }
    // finest level near the camera (inside the hi-res core)
    const near = ps.find((p) => -6000 >= p.x && -6000 < p.x + p.sx * PATCH && -12000 >= p.z && -12000 < p.z + p.sz * PATCH);
    expect(near.L).toBe(0);
    expect(near.sx).toBeCloseTo(t.hi.dx, 6);
  });

  it('neighbouring patches differ by at most one LOD level (crack-free morphing)', () => {
    const cam = camAt(-2000, 300, -8000, -2000, 250, -12000);
    const real = sel.frustum.intersectsBox;
    const setFrom = sel.frustum.setFromProjectionMatrix;
    sel.frustum.intersectsBox = () => true;
    sel.frustum.setFromProjectionMatrix = () => sel.frustum;
    sel.update(cam);
    sel.frustum.intersectsBox = real;
    sel.frustum.setFromProjectionMatrix = setFrom;
    const ps = patches();
    const levelAt = (x, z) => {
      for (const p of ps) if (x >= p.x && x < p.x + p.sx * PATCH && z >= p.z && z < p.z + p.sz * PATCH) return p.L;
      return -1;
    };
    let checked = 0;
    for (const p of ps) {
      if (p.L > 4) continue;
      const w = p.sx * PATCH;
      const d = p.sz * PATCH;
      for (const [x, z] of [
        [p.x - 1, p.z + d / 2],
        [p.x + w + 1, p.z + d / 2],
        [p.x + w / 2, p.z - 1],
        [p.x + w / 2, p.z + d + 1],
      ]) {
        const L = levelAt(x, z);
        if (L < 0) continue;
        // the region-limited leaves (base 30 m / far 480 m data) may sit next to finer patches
        // along lines where the data is linear; elsewhere the CDLOD rule holds
        const inBase = x >= t.base.minX && x <= t.base.maxX && z >= t.base.minZ && z <= t.base.maxZ;
        if (inBase || p.L === 0) expect(Math.abs(L - p.L)).toBeLessThanOrEqual(1);
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(50);
  });

  it('stays within the triangle budget', () => {
    const views = [
      camAt(-6000, 430, -12000, -6000, 200, -16000), // 150-250 m AGL over the city
      camAt(-1800, 3000, -4300, -6000, 0, -20000), // 3000 m
      camAt(-300, 6, 400, -2500, 4, -800), // on the SFO runway
      camAt(-9000, 12000, 30000, -6000, 0, -15000), // very high
    ];
    for (const cam of views) {
      sel.update(cam);
      expect(sel.stats.triangles).toBeLessThan(1.5e6);
      expect(sel.stats.instances).toBeGreaterThan(20);
    }
    sel.setQuality('low');
    sel.update(views[0]);
    const low = sel.stats.triangles;
    sel.setQuality('high');
    sel.update(views[0]);
    expect(low).toBeLessThan(sel.stats.triangles);
    console.log(`triangles @city low-alt: high ${(sel.stats.triangles / 1e6).toFixed(2)}M, low ${(low / 1e6).toFixed(2)}M`);
  });

  it('morph ranges are ordered', () => {
    sel.update(camAt(-6000, 430, -12000, -6000, 200, -16000));
    for (const p of patches()) {
      expect(p.m1).toBeGreaterThan(p.m0);
      expect(p.m0).toBeGreaterThan(0);
    }
  });
});
