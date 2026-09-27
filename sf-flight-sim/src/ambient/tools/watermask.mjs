// Dev tool (Node only, not imported by the app): the real water mask / depth grid of the Bay from the
// terrain + landcover data, with a clearance (distance-to-land) field. Used by plan-boat-routes.mjs.
import { readFileSync } from 'node:fs';
import { loadTerrainData } from '../../world/terrain/index.js';
import { createHeightfield } from '../../world/terrain/heightfield.js';
import { loadLandcover } from '../../data/landcover.js';
import { FLATTEN_ZONES } from '../../world/airports/flatten.js';
import { latLonToLocal, localToLatLon } from '../../core/geo.js';

export async function loadWaterGrid({ root = new URL('../../../', import.meta.url).pathname, cell = 20, bounds = { minX: -26000, maxX: 24000, minZ: -40000, maxZ: 8000 } } = {}) {
  const meta = JSON.parse(readFileSync(`${root}public/data/terrain.json`, 'utf8'));
  const grids = await loadTerrainData(readFileSync(`${root}public/data/terrain.bin`), meta, { zones: FLATTEN_ZONES });
  const hf = createHeightfield(grids, { zones: FLATTEN_ZONES });
  const lcHi = loadLandcover(readFileSync(`${root}public/data/landcover-hi.png`));
  const lcBase = loadLandcover(readFileSync(`${root}public/data/landcover.png`));
  const isWater = (x, z) => {
    const lc = x > lcHi.bounds.minX && x < lcHi.bounds.maxX && z > lcHi.bounds.minZ && z < lcHi.bounds.maxZ ? lcHi : lcBase;
    return lc.isWater(x, z);
  };
  const W = Math.ceil((bounds.maxX - bounds.minX) / cell);
  const H = Math.ceil((bounds.maxZ - bounds.minZ) / cell);
  const water = new Uint8Array(W * H);
  const depth = new Float32Array(W * H);
  for (let j = 0; j < H; j++) {
    const z = bounds.minZ + (j + 0.5) * cell;
    for (let i = 0; i < W; i++) {
      const x = bounds.minX + (i + 0.5) * cell;
      const h = hf.getHeight(x, z);
      depth[j * W + i] = h;
      water[j * W + i] = isWater(x, z) && h < 0.5 ? 1 : 0;
    }
  }
  // clearance (m) to the nearest land cell: two-pass chamfer distance transform
  const INF = 1e9;
  const clear = new Float32Array(W * H);
  for (let k = 0; k < W * H; k++) clear[k] = water[k] ? INF : 0;
  const a = cell;
  const d = cell * Math.SQRT2;
  for (let j = 0; j < H; j++) {
    for (let i = 0; i < W; i++) {
      const k = j * W + i;
      if (!clear[k]) continue;
      let v = clear[k];
      if (i > 0) v = Math.min(v, clear[k - 1] + a);
      if (j > 0) {
        v = Math.min(v, clear[k - W] + a);
        if (i > 0) v = Math.min(v, clear[k - W - 1] + d);
        if (i < W - 1) v = Math.min(v, clear[k - W + 1] + d);
      }
      clear[k] = v;
    }
  }
  for (let j = H - 1; j >= 0; j--) {
    for (let i = W - 1; i >= 0; i--) {
      const k = j * W + i;
      if (!clear[k]) continue;
      let v = clear[k];
      if (i < W - 1) v = Math.min(v, clear[k + 1] + a);
      if (j < H - 1) {
        v = Math.min(v, clear[k + W] + a);
        if (i < W - 1) v = Math.min(v, clear[k + W + 1] + d);
        if (i > 0) v = Math.min(v, clear[k + W - 1] + d);
      }
      clear[k] = v;
    }
  }
  const toCell = (x, z) => [Math.floor((x - bounds.minX) / cell), Math.floor((z - bounds.minZ) / cell)];
  const toXZ = (i, j) => [bounds.minX + (i + 0.5) * cell, bounds.minZ + (j + 0.5) * cell];
  return { W, H, cell, bounds, water, depth, clear, hf, isWater, toCell, toXZ, latLonToLocal, localToLatLon };
}

/** ASCII map around a lat/lon (debugging dock positions): '#' land, '.' shallow, '~' water, '@' centre. */
export function asciiMap(G, lat, lon, halfM = 1500, stepM = 60) {
  const c = latLonToLocal(lat, lon);
  const rows = [];
  for (let z = c.z - halfM; z <= c.z + halfM; z += stepM) {
    let row = '';
    for (let x = c.x - halfM * 1.6; x <= c.x + halfM * 1.6; x += stepM * 0.8) {
      const [i, j] = G.toCell(x, z);
      if (Math.abs(x - c.x) < stepM * 0.5 && Math.abs(z - c.z) < stepM * 0.5) row += '@';
      else if (i < 0 || j < 0 || i >= G.W || j >= G.H) row += ' ';
      else {
        const k = j * G.W + i;
        row += !G.water[k] ? '#' : G.clear[k] < 60 ? ':' : G.depth[k] > -3 ? '.' : '~';
      }
    }
    rows.push(row);
  }
  return rows.join('\n');
}
