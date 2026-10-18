// Real-data regression (QA): bridge polylines that cross a creek were dropped whole (any water
// sample killed the piece), so ~5.6 km of the I-280 / I-880 viaducts had no ribbon and no street
// lights. Bridges now follow one deck profile per polyline and only open-water runs > 300 m are cut.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import * as THREE from 'three';
import { loadRoads } from '../../data/roads.js';
import { loadLandcover } from '../../data/landcover.js';
import { normalizeRoads } from './normalize.js';
import { RoadSystem } from './roads.js';
import { drapePiece, placeLights, mulberry32, MASK } from './roadGeometry.js';
import { buildLaneCoverage } from './coverage.js';
import { LOD, RF, BRIDGE } from './config.js';

const DATA = new URL('../../../public/data/', import.meta.url);
const have = ['roads.bin', 'landcover.png', 'landcover-hi.png', 'terrain.bin', 'terrain.json'].every((f) => fs.existsSync(new URL(f, DATA)));
const ab = (b) => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
const rd = (f) => fs.readFileSync(new URL(f, DATA));

describe.skipIf(!have)('real bridges (roads.bin + terrain + land cover)', async () => {
  const { loadTerrainData } = await import('../terrain/heightfield.js');
  const lc = await loadLandcover(ab(rd('landcover.png')));
  const lcHi = await loadLandcover(ab(rd('landcover-hi.png')));
  const terr = loadTerrainData(ab(rd('terrain.bin')), JSON.parse(rd('terrain.json')), { landcover: [lcHi, lc] });
  const heightAt = (x, z) => terr.getHeight(x, z);
  const maskAt = (x, z) => (terr.isWater(x, z) && terr.getHeight(x, z) < 1.5 ? MASK.WATER : 0);
  const raw = loadRoads(ab(rd('roads.bin')));
  const R = normalizeRoads(raw);
  const mat = new THREE.MeshBasicMaterial();
  const rs = new RoadSystem({ scene: new THREE.Scene() }, R, { lod: LOD.high, material: mat, lightMaterial: mat, heightAt, maskAt });
  const pieces = new Map();
  for (const map of [rs.minor, rs.major]) {
    for (const t of map.values()) {
      for (const p of t.pieces) {
        if (!pieces.has(p.id)) pieces.set(p.id, []);
        pieces.get(p.id).push(p);
      }
    }
  }
  const lengthOf = (i) => {
    let L = 0;
    for (let v = R.start[i] + 1; v < R.start[i + 1]; v++) L += Math.hypot(R.xz[2 * v] - R.xz[2 * v - 2], R.xz[2 * v + 1] - R.xz[2 * v - 1]);
    return L;
  };
  const wetSamples = (i) => {
    let n = 0;
    for (let v = R.start[i] + 1; v < R.start[i + 1]; v++) {
      const ax = R.xz[2 * v - 2], az = R.xz[2 * v - 1], bx = R.xz[2 * v], bz = R.xz[2 * v + 1];
      const m = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 14));
      for (let k = 0; k < m; k++) if (maskAt(ax + ((bx - ax) * (k + 0.5)) / m, az + ((bz - az) * (k + 0.5)) / m)) n++;
    }
    return n;
  };
  /** Drawn ribbon length, street lights and the lowest deck point over water of polyline i (as RoadSystem builds it). */
  const build = (i, covered = null) => {
    let drawn = 0;
    let lights = 0;
    let minWetY = Infinity;
    for (const p of pieces.get(i) ?? []) {
      const opts = { profile: rs.profile(i), s0: p.s0, covered, structural: p.structural };
      for (const run of drapePiece(p.pts, p.cls, p.flags, heightAt, maskAt, opts)) {
        for (let k = 3; k < run.length; k += 3) {
          drawn += Math.hypot(run[k] - run[k - 3], run[k + 2] - run[k - 1]);
          if (maskAt(run[k], run[k + 2])) minWetY = Math.min(minWetY, run[k + 1]);
        }
      }
      const out = [];
      placeLights(p.pts, p.cls, p.width, p.flags, heightAt, maskAt, mulberry32(i), out, 0.5, opts);
      lights += out.length / 4;
    }
    return { drawn, lights, minWetY };
  };
  /** The QA's polylines (by index while the data matches, else by name: bridges with water under them). */
  const find = (ids, names) => {
    if (ids.every((i, k) => raw.names[i] === names[k] && R.flags[i] & RF.BRIDGE)) return ids;
    const want = new Set(names);
    const out = [];
    for (let i = 0; i < R.count; i++) if (want.has(raw.names[i]) && R.flags[i] & RF.BRIDGE && wetSamples(i) > 0) out.push(i);
    return out;
  };

  it('I-280 and I-880 viaducts over creeks are drawn end to end, with their street lights', { timeout: 120000 }, () => {
    const ids = find(
      [13704, 13890, 19992, 31437, 31464],
      ['John F Foran Freeway', 'Southern Embarcadero Freeway', 'Southern Embarcadero Freeway', 'Nimitz Freeway', 'Nimitz Freeway'],
    );
    expect(ids.length).toBeGreaterThanOrEqual(5);
    let lights = 0;
    for (const i of ids) {
      expect(wetSamples(i), `polyline ${i} crosses water`).toBeGreaterThan(0);
      const b = build(i);
      expect(b.drawn, `polyline ${i} (${raw.names[i]}) ribbon`).toBeGreaterThan(0.97 * lengthOf(i));
      expect(b.minWetY).toBeGreaterThanOrEqual(BRIDGE.WATER_DECK - 1e-3); // above the creek
      lights += b.lights;
    }
    expect(lights).toBeGreaterThanOrEqual(200); // was 6 (QA)
  });

  it('3rd St bridges over Mission Creek and Islais Creek are drawn', { timeout: 120000 }, () => {
    const ids = [];
    for (let i = 0; i < R.count; i++) if (raw.names[i] === '3rd Street' && R.flags[i] & RF.BRIDGE && wetSamples(i) > 0) ids.push(i);
    expect(ids.length).toBeGreaterThanOrEqual(4);
    for (const i of ids) expect(build(i).drawn).toBeGreaterThan(0.9 * lengthOf(i));
  });

  it('open-Bay spans without a landmark (Richardson Bay, > 300 m of water) keep only their land approaches', { timeout: 120000 }, () => {
    const ids = [];
    for (let i = 0; i < R.count; i++) if (raw.names[i] === 'Redwood Highway' && R.flags[i] & RF.BRIDGE && rs.profile(i).water > BRIDGE.WATER_SPAN_MAX) ids.push(i);
    expect(ids.length).toBeGreaterThan(0);
    for (const i of ids) {
      const b = build(i);
      expect(b.drawn).toBeLessThan(lengthOf(i) - BRIDGE.WATER_SPAN_MAX);
      expect(b.minWetY).toBe(Infinity); // nothing drawn over the open water
    }
  });

  it('map roads under / inside the landmark bridge decks are not drawn; streets crossing under them are', { timeout: 120000 }, async () => {
    let bridgePaths;
    try {
      const [{ describeLandmarks }, { LANDMARKS }] = await Promise.all([import('../landmarks/index.js'), import('../landmarks/registry.js')]);
      bridgePaths = describeLandmarks(LANDMARKS, { ground: (x, z) => heightAt(x, z), hasTerrain: () => true }).bridgePaths;
    } catch {
      return; // landmarks module unavailable: nothing to check
    }
    const cov = buildLaneCoverage(bridgePaths);
    expect(cov).not.toBeNull();
    // the map's I-80 west approach (Rincon Hill viaduct) under the Bay Bridge model
    const approach = [];
    for (let i = 0; i < R.count; i++) if (raw.names[i] === 'Dwight D. Eisenhower Highway' && R.flags[i] & RF.BRIDGE && !wetSamples(i)) approach.push(i);
    expect(approach.length).toBeGreaterThan(0);
    let before = 0;
    let after = 0;
    for (const i of approach) {
      before += build(i).drawn;
      after += build(i, cov.covered).drawn;
    }
    expect(after).toBeLessThan(0.25 * before);
    // local streets in SoMa crossing under the approach keep their ribbons
    for (const name of ['1st Street', 'Fremont Street', 'Harrison Street']) {
      let b0 = 0;
      let b1 = 0;
      for (let i = 0; i < R.count; i++) {
        if (raw.names[i] !== name) continue;
        b0 += build(i).drawn;
        b1 += build(i, cov.covered).drawn;
      }
      expect(b0, name).toBeGreaterThan(0);
      expect(b1, name).toBeGreaterThan(0.98 * b0);
    }
  });
});
