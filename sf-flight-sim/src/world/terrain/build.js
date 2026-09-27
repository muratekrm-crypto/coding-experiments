// Pure terrain build pipeline (runs in the terrain worker, or inline as a fallback / in tests):
// decode terrain.bin -> bake flatten zones -> blend grid edges -> normal maps -> min/max pyramid.
import { decodeTerrain, bakeFlattenZones, blendGridEdges, computeNormalsRG8, rasterizeZoneMasks } from './data.js';
import { buildMinMaxLevels } from './lod.js';

/**
 * @param {ArrayBuffer|Uint8Array} buffer terrain.bin
 * @param {object} meta terrain.json
 * @param {object[]} zones FLATTEN_ZONES
 * @param {{normals?:boolean, minmax?:boolean}} [what]
 */
export async function buildTerrain(buffer, meta, zones, { normals = true, minmax = true } = {}) {
  const t0 = Date.now();
  const grids = await decodeTerrain(buffer, meta);
  const t1 = Date.now();
  const zoneMasks = rasterizeZoneMasks(grids, zones);
  bakeFlattenZones(grids, zones);
  blendGridEdges(grids);
  const t2 = Date.now();
  const nrm = normals ? grids.map(computeNormalsRG8) : null;
  const t3 = Date.now();
  const mm = minmax ? buildMinMaxLevels(grids) : null;
  const t4 = Date.now();
  return { grids, normals: nrm, minmax: mm, zoneMasks, timings: { decode: t1 - t0, bake: t2 - t1, normals: t3 - t2, minmax: t4 - t3 } };
}

/** Transferable buffers of a buildTerrain() result. */
export function terrainTransferables(r) {
  const list = r.grids.map((g) => g.h.buffer);
  if (r.normals) list.push(...r.normals.map((n) => n.buffer));
  if (r.minmax) for (const l of r.minmax.levels) list.push(l.mn.buffer, l.mx.buffer);
  if (r.zoneMasks) list.push(r.zoneMasks.data.buffer);
  return list;
}
