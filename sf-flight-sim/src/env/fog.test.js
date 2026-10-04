// Karl the Fog calibration against the REAL terrain (public/data/terrain.bin + landcover.png),
// through the same runtime path the sim uses (createFog: grid sampling, field, billows, CPU queries).
// Targets: CONTRACTS.md "Requirements learned from earlier QA rounds".
import { describe, it, expect, beforeAll } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { latLonToLocal } from '../core/geo.js';
import { createFogStruct } from './fogShader.js';
import { createFog } from './fog.js';
import { computeFogField, sampleTerrainGrid, fogLevelParams } from './fogField.js';

const DATA = fileURLToPath(new URL('../../public/data/', import.meta.url));
const haveData = existsSync(`${DATA}terrain.bin`) && existsSync(`${DATA}terrain.json`) && existsSync(`${DATA}landcover.png`);

/** name: [lat, lon, 'g' (above ground) | 'w' (above sea level), metres] */
const P = {
  offshore: [37.75, -122.62, 'w', 20],
  oceanBeach: [37.7594, -122.5107, 'g', 15],
  landsEnd: [37.787, -122.506, 'g', 15],
  straitWest: [37.8105, -122.495, 'w', 15],
  sunsetWest: [37.755, -122.504, 'g', 12],
  pacifica: [37.63, -122.495, 'w', 15],
  ggWater: [37.8199, -122.4783, 'w', 15],
  ggDeckAbove: [37.8199, -122.4783, 'w', 85],
  ggTowerMid: [37.8199, -122.4783, 'w', 140],
  ggTowerTop: [37.8199, -122.4783, 'w', 227],
  sunset: [37.753, -122.49, 'g', 15],
  richmond: [37.78, -122.48, 'g', 15],
  presidio: [37.798, -122.466, 'g', 15],
  alcatrazWater: [37.8267, -122.428, 'w', 10],
  downtown: [37.7895, -122.399, 'g', 20],
  salesforceTop: [37.7897, -122.3966, 'g', 326],
  sutroTop: [37.7552, -122.4528, 'g', 550],
  twinPeaksTop: [37.7544, -122.4477, 'w', 285],
  centralBay: [37.815, -122.39, 'w', 15],
  treasureIsland: [37.8235, -122.3707, 'g', 15],
  bayBridgeEast: [37.815, -122.33, 'w', 15],
  oakland: [37.8, -122.27, 'g', 15],
  sfo: [37.619, -122.375, 'g', 15],
  sfoFinal28: [37.6, -122.32, 'w', 150],
};

describe.skipIf(!haveData)('Karl the Fog calibration on the real terrain', () => {
  let fog;
  let struct;
  let terrain;
  const wind = new THREE.Vector3();
  const at = (name) => {
    const [lat, lon, ref, dy] = P[name];
    const { x, z } = latLonToLocal(lat, lon);
    const y = ref === 'g' ? Math.max(0, terrain.getHeight(x, z)) + dy : dy;
    return { x, y, z };
  };
  const density = (name) => {
    const p = at(name);
    return fog.marineDensityAt(p.x, p.y, p.z);
  };
  const vis = (name) => {
    const p = at(name);
    return fog.visibilityAt(p.x, p.y, p.z);
  };
  function setLevel(level, topScale = 1) {
    struct.hazeMie = 6.5e-6 + 6e-6 * level; // as index.js
    fog.setTopScale(topScale);
    fog.setLevel(level, { immediate: true });
    fog.update(0, wind);
  }

  beforeAll(async () => {
    const { loadTerrainData } = await import('../world/terrain/heightfield.js');
    const { loadLandcover } = await import('../data/landcover.js');
    const buf = readFileSync(`${DATA}terrain.bin`);
    const meta = JSON.parse(readFileSync(`${DATA}terrain.json`, 'utf8'));
    const lcMeta = existsSync(`${DATA}landcover.json`) ? JSON.parse(readFileSync(`${DATA}landcover.json`, 'utf8')) : undefined;
    const lc = await loadLandcover(readFileSync(`${DATA}landcover.png`), { meta: lcMeta });
    terrain = loadTerrainData(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), meta, { landcover: lc });
    struct = createFogStruct(THREE);
    const ctx = { settings: { fog: 0.35 }, world: { terrain }, bus: { emit() {} } };
    fog = createFog(ctx, struct, { sync: true });
    fog.update(0, wind); // samples the grid + computes the first field synchronously
  }, 60000);

  for (const scale of [0.9, 1, 1.1]) {
    it(`0.35 (x${scale}): coast only — Pacific bank, Ocean Beach, Lands End, the strait W of the bridge; Bay/downtown/SFO/East Bay clear`, () => {
      setLevel(0.35, scale);
      for (const n of ['offshore', 'oceanBeach', 'landsEnd', 'straitWest', 'pacifica']) expect(density(n), n).toBeGreaterThan(0.5);
      expect(density('sunsetWest'), 'west edge of the Sunset').toBeGreaterThan(scale < 1 ? 0.15 : 0.3);
      for (const n of ['ggDeckAbove', 'alcatrazWater', 'downtown', 'centralBay', 'treasureIsland', 'bayBridgeEast', 'oakland', 'sfo', 'sfoFinal28', 'sunset', 'presidio']) {
        expect(density(n), n).toBe(0);
      }
      for (const n of ['alcatrazWater', 'downtown', 'centralBay', 'treasureIsland', 'oakland', 'sfo']) expect(vis(n), n).toBeGreaterThan(30000);
      expect(vis('oceanBeach')).toBeLessThan(1000);
    });
  }

  for (const scale of [0.9, 1, 1.1]) {
    it(`0.6 (x${scale}): pours through the Gate under the deck (towers out), covers Sunset/Richmond/Presidio, reaches Alcatraz`, () => {
      setLevel(0.6, scale);
      for (const n of ['ggWater', 'sunset', 'richmond', 'presidio', 'alcatrazWater', 'oceanBeach']) expect(density(n), n).toBeGreaterThan(0.5);
      for (const n of ['ggDeckAbove', 'ggTowerMid', 'ggTowerTop']) expect(density(n), n).toBe(0);
      for (const n of ['downtown', 'treasureIsland', 'oakland', 'sfo', 'sfoFinal28']) expect(density(n), n).toBe(0);
      expect(vis('sfo')).toBeGreaterThan(30000);
      expect(vis('downtown')).toBeGreaterThan(30000);
    });
  }

  for (const level of [0.85, 1]) {
    for (const scale of [0.9, 1.1]) {
      it(`${level} (x${scale}): blanket over SF and the central Bay, towers poke through, SFO clear`, () => {
        setLevel(level, scale);
        for (const n of ['downtown', 'centralBay', 'sunset', 'richmond', 'presidio', 'alcatrazWater', 'ggWater']) expect(density(n), n).toBeGreaterThan(0.5);
        for (const n of ['ggTowerTop', 'salesforceTop', 'sutroTop', 'twinPeaksTop']) expect(density(n), n).toBe(0);
        expect(density('sfo')).toBe(0);
        expect(vis('sfo')).toBeGreaterThan(30000);
        expect(vis('downtown')).toBeLessThan(400);
      });
    }
  }

  it('fog off (0): no marine layer anywhere', () => {
    setLevel(0);
    for (const n of Object.keys(P)) expect(density(n), n).toBe(0);
  });

  it('levels are monotonic: more fog never uncovers a point', () => {
    const g = sampleTerrainGrid(terrain);
    const fields = [0.2, 0.35, 0.5, 0.6, 0.75, 0.85, 1].map((l) => computeFogField(g, l));
    let violations = 0;
    let checked = 0;
    for (let k = 0; k < g.n * g.n; k += 7) {
      for (let i = 1; i < fields.length; i++) {
        const a = fields[i - 1].top[k];
        const b = fields[i].top[k];
        if (a > 5) {
          checked++;
          if (b < a - 20) violations++;
        }
      }
    }
    expect(checked).toBeGreaterThan(1000);
    expect(violations / checked).toBeLessThan(0.01);
  });

  it('level parameters interpolate smoothly', () => {
    let prev = fogLevelParams(0);
    for (let l = 0.01; l <= 1; l += 0.01) {
      const p = fogLevelParams(l);
      expect(p.T0).toBeGreaterThanOrEqual(prev.T0 - 1e-9);
      prev = p;
    }
  });
});
