// Main-thread side of the city data: builds the worker init message (buildings / roads arrays,
// exclusion flags, landmark-bridge skip flags) and extracts terrain / landclass patches per job.

import { SKYLINE_MIN_H } from './config.js';

/**
 * @param {object} engine
 * @returns {{ msg: object|null, info: object }}
 */
export function prepareCityData(engine) {
  const data = engine.data;
  const B = data?.buildings, R = data?.roads;
  const info = { buildings: B?.count || 0, roads: R?.count || 0, excluded: 0, skipRoads: 0 };
  if (!B && !R) return { msg: null, info };
  const world = engine.world;
  let excluded = null;
  if (B) {
    excluded = new Uint8Array(B.count);
    if (world.exclusions.length) {
      for (let i = 0; i < B.count; i++) if (world.isBuildingExcluded(B.cx[i], B.cz[i])) { excluded[i] = 1; info.excluded++; }
    }
  }
  const zones = world.exclusions.map((z) => (z.polygon ? { poly: Float64Array.from(z.polygon.flat()) } : { x: z.x, z: z.z, r: z.radius }));

  // Road pieces that belong to the landmark bridges (Golden Gate / Bay Bridge decks) are drawn by
  // the landmarks module: skip bridge-flagged roads whose points run along a landmark deck.
  let roadSkip = null;
  const decks = [];
  const lb = data?.landmarks?.bridges;
  if (lb) for (const k of Object.keys(lb)) if (Array.isArray(lb[k]?.deck) && lb[k].deck.length > 1) decks.push(lb[k].deck);
  if (R && decks.length) {
    roadSkip = new Uint8Array(R.count);
    const segs = [];
    for (const d of decks) for (let i = 0; i + 1 < d.length; i++) segs.push(d[i][0], d[i][2], d[i + 1][0], d[i + 1][2]);
    for (let i = 0; i < R.count; i++) {
      if (!(R.flags[i] & 1)) continue;
      const s = R.start[i], n = R.npts[i];
      const k = s + (n >> 1);
      const x = R.pts[3 * k], z = R.pts[3 * k + 2];
      for (let j = 0; j < segs.length; j += 4) {
        if (distSeg(x, z, segs[j], segs[j + 1], segs[j + 2], segs[j + 3]) < 70) { roadSkip[i] = 1; info.skipRoads++; break; }
      }
    }
  }

  const pick = (o, keys) => { const r = {}; for (const k of keys) if (o[k] !== undefined) r[k] = o[k]; return r; };
  const msg = {
    b: B ? pick(B, ['count', 'ringStart', 'ringCount', 'verts', 'height', 'minHeight', 'roofHeight', 'roofShape', 'baseY', 'cls', 'levels', 'roofColor', 'wallColor', 'flags', 'cx', 'cz']) : null,
    r: R ? pick(R, ['count', 'start', 'npts', 'pts', 'cls', 'width', 'lanes', 'flags']) : null,
    excluded, zones, roadSkip,
  };
  info.skyline = 0;
  if (B) for (let i = 0; i < B.count; i++) if (B.height[i] >= SKYLINE_MIN_H && !excluded[i]) info.skyline++;
  return { msg, info };
}

function distSeg(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
  let t = l2 > 0 ? ((px - ax) * dx + (pz - az) * dz) / l2 : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  return Math.hypot(ax + dx * t - px, az + dz * t - pz);
}

/**
 * Copy the texels of a raster ({cols, rows, minX, minZ, maxX, maxZ, data}) covering [x0,x1]×[z0,z1]
 * into a patch { x0, z0 (centre of the first texel), cell, cols, rows, data } (optionally strided).
 */
export function rasterPatch(r, x0, z0, x1, z1, stride = 1) {
  if (!r?.data) return null;
  const dx = (r.maxX - r.minX) / r.cols, dz = (r.maxZ - r.minZ) / r.rows;
  let c0 = Math.floor((x0 - r.minX) / dx - 0.5), c1 = Math.ceil((x1 - r.minX) / dx - 0.5);
  let r0 = Math.floor((z0 - r.minZ) / dz - 0.5), r1 = Math.ceil((z1 - r.minZ) / dz - 0.5);
  c0 = Math.max(0, c0); r0 = Math.max(0, r0); c1 = Math.min(r.cols - 1, c1); r1 = Math.min(r.rows - 1, r1);
  if (c1 <= c0 || r1 <= r0) return null;
  const cols = Math.floor((c1 - c0) / stride) + 1, rows = Math.floor((r1 - r0) / stride) + 1;
  const out = new r.data.constructor(cols * rows);
  for (let j = 0; j < rows; j++) {
    const src = (r0 + j * stride) * r.cols + c0;
    if (stride === 1) out.set(r.data.subarray(src, src + cols), j * cols);
    else for (let i = 0; i < cols; i++) out[j * cols + i] = r.data[src + i * stride];
  }
  return { x0: r.minX + (c0 + 0.5) * dx, z0: r.minZ + (r0 + 0.5) * dz, cell: dx * stride, cols, rows, data: out };
}
