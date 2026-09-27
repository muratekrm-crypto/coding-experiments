// Karl calibration on the REAL Bay Area DEM (public/data/terrain.bin), at real landmarks.
// Encodes what each fog setting should look like (integrator QA): coastal bank at the default,
// pouring under the Golden Gate at 0.6, a central-Bay blanket with the towers poking out at 0.9.
import { describe, it, expect, beforeAll } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { buildKarlMapSync, karlTopAt, karlLevelWeights } from './karl.js';
import { latLonToLocal } from '../core/geo.js';

const DATA = fileURLToPath(new URL('../../public/data/', import.meta.url));
const HAVE_DATA = existsSync(DATA + 'terrain.bin') && existsSync(DATA + 'terrain.json');

/** Minimal decoder of terrain.bin (format in terrain.json): base (30 m) + far (240 m) grids. */
function loadRealTerrain() {
  const meta = JSON.parse(readFileSync(DATA + 'terrain.json', 'utf8'));
  const bin = readFileSync(DATA + 'terrain.bin');
  const grids = {};
  for (const g of meta.grids) {
    if (g.name === 'hi') continue;
    const raw = inflateSync(bin.subarray(g.byteOffset, g.byteOffset + g.byteLength));
    const n = g.nx * g.nz;
    const q = new Int32Array(n);
    for (let j = 0; j < g.nz; j++) {
      for (let i = 0; i < g.nx; i++) {
        const idx = j * g.nx + i;
        const u = raw[idx] | (raw[n + idx] << 8);
        const r = (u >>> 1) ^ -(u & 1);
        const pred = j === 0 ? (i > 0 ? q[idx - 1] : 0) : i === 0 ? q[idx - g.nx] : q[idx - 1] + q[idx - g.nx] - q[idx - g.nx - 1];
        q[idx] = r + pred;
      }
    }
    const h = new Float32Array(n);
    for (let k = 0; k < n; k++) h[k] = q[k] * meta.encoding.scale;
    grids[g.name] = { ...g, h };
  }
  const bil = (g, x, z) => {
    const fx = (x - g.x0) / g.dx;
    const fz = (z - g.z0) / g.dx;
    if (fx < 0 || fz < 0 || fx > g.nx - 1 || fz > g.nz - 1) return null;
    const i = Math.min(Math.floor(fx), g.nx - 2);
    const j = Math.min(Math.floor(fz), g.nz - 2);
    const tx = fx - i;
    const tz = fz - j;
    const a = g.h[j * g.nx + i] + (g.h[j * g.nx + i + 1] - g.h[j * g.nx + i]) * tx;
    const b = g.h[(j + 1) * g.nx + i] + (g.h[(j + 1) * g.nx + i + 1] - g.h[(j + 1) * g.nx + i]) * tx;
    return a + (b - a) * tz;
  };
  const getHeight = (x, z) => bil(grids.base, x, z) ?? bil(grids.far, x, z) ?? (x < 0 ? -60 : 20);
  return { getHeight, isWater: (x, z) => getHeight(x, z) < 0.3 };
}

const PLACES = {
  offshore: [37.77, -122.62],
  oceanBeach: [37.7694, -122.5107],
  outerSunset: [37.761, -122.508],
  sunset19th: [37.764, -122.477],
  innerRichmond: [37.783, -122.459],
  presidio: [37.8, -122.457],
  ggBridge: [37.8199, -122.4783],
  alcatraz: [37.8267, -122.423],
  ferryBuilding: [37.7955, -122.3937],
  treasureIsland: [37.824, -122.371],
  oakland: [37.8, -122.32],
  sfo: [37.6213, -122.379],
  twinPeaks: [37.7544, -122.4477],
};

describe.skipIf(!HAVE_DATA)('karl on the real DEM', () => {
  let terrain;
  let map;
  beforeAll(() => {
    terrain = loadRealTerrain();
    map = buildKarlMapSync(terrain);
  });
  /** fog thickness (m) above the ground/sea at a landmark for a fog setting */
  const fogAt = (name, fog) => {
    const [lat, lon] = PLACES[name];
    const p = latLonToLocal(lat, lon);
    const top = karlTopAt(map, karlLevelWeights(fog), p.x, p.z);
    return top - Math.max(terrain.getHeight(p.x, p.z), 0);
  };

  it('0.35 (default "fog on the coast"): offshore bank, Ocean Beach, a thin tongue to the bridge; city and Bay clear', () => {
    expect(fogAt('offshore', 0.35)).toBeGreaterThan(150);
    expect(fogAt('oceanBeach', 0.35)).toBeGreaterThan(80);
    expect(fogAt('outerSunset', 0.35)).toBeGreaterThan(40);
    expect(fogAt('ggBridge', 0.35)).toBeLessThan(60);
    for (const p of ['sunset19th', 'innerRichmond', 'presidio', 'alcatraz', 'ferryBuilding', 'treasureIsland', 'oakland', 'sfo']) {
      expect(fogAt(p, 0.35), p).toBeLessThan(5);
    }
  });

  it('0.6: pours under the Golden Gate (towers out), covers the Sunset/Richmond/Presidio, reaches Alcatraz; downtown and SFO clear', () => {
    const bridgeTop = fogAt('ggBridge', 0.6);
    expect(bridgeTop).toBeGreaterThan(67); // the deck is in the fog…
    expect(bridgeTop).toBeLessThan(227); // …the towers stand above it
    for (const p of ['sunset19th', 'innerRichmond', 'presidio', 'alcatraz']) expect(fogAt(p, 0.6), p).toBeGreaterThan(5);
    for (const p of ['ferryBuilding', 'treasureIsland', 'oakland', 'sfo']) expect(fogAt(p, 0.6), p).toBeLessThan(5);
  });

  it('0.9: blanket over SF and the central Bay; bridge towers, downtown towers and Twin Peaks poke through', () => {
    for (const p of ['sunset19th', 'innerRichmond', 'presidio', 'alcatraz', 'ferryBuilding', 'treasureIsland']) {
      expect(fogAt(p, 0.9), p).toBeGreaterThan(30);
    }
    expect(fogAt('ggBridge', 0.9)).toBeLessThan(215); // tower tops at 227 m
    expect(fogAt('ferryBuilding', 0.9)).toBeLessThan(150); // downtown high-rises out
    expect(fogAt('twinPeaks', 0.9)).toBeLessThan(0);
    expect(fogAt('sfo', 0.9)).toBeLessThan(5);
  });

  it('0: no fog anywhere', () => {
    for (const p of Object.keys(PLACES)) expect(fogAt(p, 0), p).toBeLessThanOrEqual(0.5);
  });
});
