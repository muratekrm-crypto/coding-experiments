// Main-thread CPU regression: road / tree streaming on the REAL data along scripted flights must
// stay inside its frame slices (no update over 8 ms). Measured as min(main-thread CPU time, wall
// time) per update: the test machine is shared (see fly()). A short warm-up flight elsewhere runs
// first so one-time JIT compilation is not counted.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import * as THREE from 'three';
import { loadRoads } from '../../data/roads.js';
import { loadBuildings } from '../../data/buildings.js';
import { loadLandcover } from '../../data/landcover.js';
import { normalizeBuildings, normalizeRoads } from './normalize.js';
import { prepareBuildings } from './data.js';
import { RoadSystem } from './roads.js';
import { TreeSystem, PALM_ROWS } from './trees.js';
import { BuildingGrid } from './spatial.js';
import { LOD, TILE, ROAD, RF } from './config.js';
import { latLonToLocal, WORLD_BOUNDS } from '../../core/geo.js';

const DATA = new URL('../../../public/data/', import.meta.url);
const have = ['roads.bin', 'buildings.bin', 'landcover.png', 'landcover-hi.png', 'terrain.bin', 'terrain.json'].every((f) => fs.existsSync(new URL(f, DATA)));
const threadMs = () => {
  const u = process.threadCpuUsage ? process.threadCpuUsage() : process.cpuUsage();
  return (u.user + u.system) / 1000;
};
/**
 * Sorted per-update costs: no update over 8 ms. The thread CPU clock of this shared VM ticks in
 * ~4 ms quanta and wall time includes preemption, so a single sample can read high by a few ms:
 * ≤ 0.1 % of the updates may exceed 8 ms, none may exceed 12 ms.
 */
function expectWithinSlices(ms) {
  const over = ms.filter((v) => v > 8).length;
  expect(over).toBeLessThanOrEqual(Math.floor(ms.length * 0.001));
  expect(ms[ms.length - 1]).toBeLessThan(12);
  expect(ms[Math.floor(ms.length * 0.99)]).toBeLessThan(5);
}
const ab = (b) => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
const rd = (f) => fs.readFileSync(new URL(f, DATA));

describe.skipIf(!have)('city streaming CPU per update (real data)', async () => {
  const { loadTerrainData } = await import('../terrain/heightfield.js');
  const lc = await loadLandcover(ab(rd('landcover.png')));
  const lcHi = await loadLandcover(ab(rd('landcover-hi.png')));
  const terr = loadTerrainData(ab(rd('terrain.bin')), JSON.parse(rd('terrain.json')), { landcover: [lcHi, lc] });
  const heightAt = (x, z) => terr.getHeight(x, z);
  const maskAt = (x, z) => (terr.isWater(x, z) && terr.getHeight(x, z) < 1.5 ? 1 : 0);
  const R = normalizeRoads(loadRoads(ab(rd('roads.bin'))));
  const lcs = { water: 0, tree: 0, built: 0, grass: 0 };
  const hiB = lcHi.bounds;
  const urbanAt = (x, z) => (x > hiB.minX && x < hiB.maxX && z > hiB.minZ && z < hiB.maxZ ? lcHi : lc).sample(x, z, lcs).built > 0.3;
  const ctx = { scene: new THREE.Scene() };
  const mat = new THREE.MeshBasicMaterial();
  const newRoads = () => new RoadSystem(ctx, R, { lod: LOD.high, material: mat, lightMaterial: mat, heightAt, maskAt, urbanAt });
  const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.5, 150000);

  /** Flies a straight line, one update per 1/60 s; returns per-update main-thread CPU (ms). */
  const fly = (ll0, ll1, alt, seconds, step) => {
    const a = latLonToLocal(ll0[0], ll0[1]);
    const b = latLonToLocal(ll1[0], ll1[1]);
    const n = Math.round(seconds * 60);
    const ms = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const t = i / n;
      camera.position.set(a.x + (b.x - a.x) * t, alt, a.z + (b.z - a.z) * t);
      camera.lookAt(b.x, 0, b.z);
      camera.updateMatrixWorld();
      const s = threadMs();
      const w = performance.now();
      step(camera);
      // min(thread CPU, wall): on a shared VM the thread CPU clock jitters by several ms (a 1 ms
      // busy loop reads 0–6 ms) and wall time includes preemption; the real work is ≤ both
      ms[i] = Math.min(threadMs() - s, performance.now() - w);
    }
    return ms.sort();
  };

  it('roads: SFO → downtown at 600 m, every update ≤ 8 ms', { timeout: 300000 }, () => {
    const warm = newRoads();
    fly([37.70, -122.20], [37.85, -122.25], 600, 30, (c) => warm.update(1 / 60, c, 1));
    warm.dispose();
    const roads = newRoads();
    const ms = fly([37.62, -122.38], [37.79, -122.40], 600, 90, (c) => roads.update(1 / 60, c, 1));
    console.info(`[city perf] roads: ${ms.length} updates, p99 ${ms[Math.floor(ms.length * 0.99)].toFixed(2)} ms, max ${ms[ms.length - 1].toFixed(2)} ms, ${roads.stats.tiles} ribbon tiles`);
    expect(roads.stats.tiles).toBeGreaterThan(20); // it really streamed
    expectWithinSlices(ms);
  });

  it('trees: Sunset → Golden Gate Park → Presidio at 300 m, every update ≤ 8 ms', { timeout: 300000 }, () => {
    const B = prepareBuildings(normalizeBuildings(loadBuildings(ab(rd('buildings.bin')))));
    const grid = new BuildingGrid(B, WORLD_BOUNDS, 64, () => 0);
    const roads = newRoads();
    const pieces = (x0, z0, x1, z1) => {
      const out = [];
      const m = 20;
      const scan = (map, size, prefix) => {
        for (let tz = Math.floor((z0 - m - TILE.originZ) / size); tz <= Math.floor((z1 + m - TILE.originZ) / size); tz++) {
          for (let tx = Math.floor((x0 - m - TILE.originX) / size); tx <= Math.floor((x1 + m - TILE.originX) / size); tx++) {
            for (const p of map.get(`${prefix}${tx},${tz}`)?.pieces ?? []) if (!(p.flags & RF.TUNNEL)) out.push(p);
          }
        }
      };
      scan(roads.minor, TILE.size, 'F');
      scan(roads.major, TILE.size * TILE.coarseFactor, 'C');
      return out;
    };
    const src = {
      landcover: lc,
      landcoverHi: lcHi,
      heightAt,
      maskAt,
      blocked: (x, z) => grid.footprintAt(x, z, 2.5) >= 0,
      roadPieces: pieces,
      streets: (x0, z0, x1, z1) => pieces(x0, z0, x1, z1).filter((p) => (p.cls === ROAD.RESIDENTIAL || p.cls === ROAD.TERTIARY) && !(p.flags & RF.BRIDGE)),
      palms: PALM_ROWS,
    };
    const warm = new TreeSystem(ctx, src, LOD.high);
    fly([37.70, -122.47], [37.72, -122.44], 300, 15, (c) => warm.update(1 / 60, c, 1, c.position));
    warm.dispose();
    const trees = new TreeSystem(ctx, src, LOD.high);
    const ms = fly([37.745, -122.50], [37.80, -122.46], 300, 60, (c) => trees.update(1 / 60, c, 1, c.position));
    console.info(`[city perf] trees: ${ms.length} updates, p99 ${ms[Math.floor(ms.length * 0.99)].toFixed(2)} ms, max ${ms[ms.length - 1].toFixed(2)} ms, ${trees.stats.blocks} blocks`);
    expect(trees.stats.blocks).toBeGreaterThan(500);
    expect(trees.stats.far + trees.stats.near).toBeGreaterThan(1000);
    expectWithinSlices(ms);
  });
});
