// Terrain data: decoding public/data/terrain.bin, airport flatten zones, fast height / water queries.
// No three.js dependency — runs in node (vitest) as well as in the browser.
//
// terrain.bin holds three nested, node-centred height grids (see tools/terrain/build_terrain.py):
//   far  : ~246 km square around the Bay, ~480 m spacing (horizon ring, real data)
//   base : WORLD_BOUNDS, ~30 m spacing
//   hi   : SF / Golden Gate / Marin Headlands / SFO core, ~15 m spacing
// Sample (i, j) of a level sits at x = minX + i*dx, z = minZ + j*dz (row 0 = north = minZ).
// Grids are hierarchically aligned and blended at their borders, so "bilinear on the finest level
// that contains the point" is continuous everywhere.

/**
 * @typedef {object} TerrainLevel
 * @property {string} name        'far' | 'base' | 'hi'
 * @property {number} width       samples per row
 * @property {number} height      rows
 * @property {number} minX
 * @property {number} minZ
 * @property {number} maxX
 * @property {number} maxZ
 * @property {number} dx          sample spacing (m) along x
 * @property {number} dz          sample spacing (m) along z
 * @property {Float32Array} data  heights in meters MSL, row-major
 */

const LEVEL_ORDER = ['far', 'base', 'hi'];

/** Inflate a gzip ArrayBuffer (browser + node >= 18 via DecompressionStream). */
async function gunzip(buffer) {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('terrain.bin is gzip-compressed but DecompressionStream is unavailable');
  }
  const stream = new Blob([buffer]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Response(stream).arrayBuffer();
}

/**
 * Decode terrain.bin (+ parsed terrain.json) into float height levels.
 * Accepts either the gzip file as served or an already-inflated buffer (a static host may have
 * transparently decompressed it).
 * @param {ArrayBuffer} buffer
 * @param {object} meta parsed terrain.json
 * @returns {Promise<{meta: object, levels: TerrainLevel[], far: TerrainLevel, base: TerrainLevel, hi: TerrainLevel}>}
 */
export async function decodeTerrain(buffer, meta) {
  let raw = buffer;
  const head = new Uint8Array(buffer, 0, Math.min(2, buffer.byteLength));
  if (head[0] === 0x1f && head[1] === 0x8b) raw = await gunzip(buffer);
  if (meta.rawByteLength && raw.byteLength !== meta.rawByteLength) {
    throw new Error(`terrain.bin size ${raw.byteLength} != expected ${meta.rawByteLength}`);
  }
  const scale = meta.scale ?? 0.1;
  const offset = meta.offset ?? 0;
  const rowDelta = String(meta.encoding || '').includes('rowdelta');
  const levels = meta.levels.map((lv) => {
    const n = lv.width * lv.height;
    const src = new Int16Array(raw, lv.byteOffset, n);
    const data = new Float32Array(n);
    for (let j = 0; j < lv.height; j++) {
      const row = j * lv.width;
      let acc = 0;
      for (let i = 0; i < lv.width; i++) {
        acc = rowDelta ? acc + src[row + i] : src[row + i];
        data[row + i] = acc * scale + offset;
      }
    }
    return { name: lv.name, width: lv.width, height: lv.height, minX: lv.minX, minZ: lv.minZ, maxX: lv.maxX, maxZ: lv.maxZ, dx: lv.dx, dz: lv.dz, data };
  });
  levels.sort((a, b) => LEVEL_ORDER.indexOf(a.name) - LEVEL_ORDER.indexOf(b.name));
  const by = Object.fromEntries(levels.map((l) => [l.name, l]));
  return { meta, levels, far: by.far, base: by.base, hi: by.hi };
}

// ---------------------------------------------------------------------------------------------
// Flatten zones (src/world/airports/flatten.js): polygon interior forced to `height`, smooth blend
// over `blend` meters outside the edge.

function pointInPolygon(x, z, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0];
    const zi = poly[i][1];
    const xj = poly[j][0];
    const zj = poly[j][1];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

function distToPolygon(x, z, poly) {
  let best = Infinity;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const ax = poly[j][0];
    const az = poly[j][1];
    const ex = poly[i][0] - ax;
    const ez = poly[i][1] - az;
    const len2 = ex * ex + ez * ez || 1e-9;
    let t = ((x - ax) * ex + (z - az) * ez) / len2;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const px = ax + ex * t - x;
    const pz = az + ez * t - z;
    const d2 = px * px + pz * pz;
    if (d2 < best) best = d2;
  }
  return Math.sqrt(best);
}

/** Flatten weight (1 inside, smoothstep to 0 at `blend` m outside) of zone at (x, z). */
export function flattenWeight(zone, x, z) {
  if (pointInPolygon(x, z, zone.polygon)) return 1;
  const blend = zone.blend ?? 0;
  if (blend <= 0) return 0;
  const d = distToPolygon(x, z, zone.polygon);
  if (d >= blend) return 0;
  const t = 1 - d / blend;
  return t * t * (3 - 2 * t);
}

function zoneBox(zone) {
  let minX = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxZ = -Infinity;
  for (const [x, z] of zone.polygon) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }
  const b = zone.blend ?? 0;
  return { minX: minX - b, minZ: minZ - b, maxX: maxX + b, maxZ: maxZ + b };
}

/**
 * Apply flatten zones in place to every level.
 * @param {TerrainLevel[]} levels
 * @param {{name?:string, height:number, blend:number, polygon:number[][]}[]} zones
 */
export function applyFlattenZones(levels, zones = []) {
  for (const zone of zones) {
    if (!zone?.polygon || zone.polygon.length < 3) continue;
    const box = zoneBox(zone);
    for (const lv of levels) {
      const i0 = Math.max(0, Math.floor((box.minX - lv.minX) / lv.dx));
      const i1 = Math.min(lv.width - 1, Math.ceil((box.maxX - lv.minX) / lv.dx));
      const j0 = Math.max(0, Math.floor((box.minZ - lv.minZ) / lv.dz));
      const j1 = Math.min(lv.height - 1, Math.ceil((box.maxZ - lv.minZ) / lv.dz));
      for (let j = j0; j <= j1; j++) {
        const z = lv.minZ + j * lv.dz;
        for (let i = i0; i <= i1; i++) {
          const w = flattenWeight(zone, lv.minX + i * lv.dx, z);
          if (w > 0) {
            const k = j * lv.width + i;
            lv.data[k] = w >= 1 ? zone.height : lv.data[k] + (zone.height - lv.data[k]) * w;
          }
        }
      }
    }
  }
}

// ---------------------------------------------------------------------------------------------
// Height sampler

/**
 * Build the zero-allocation height query functions.
 * getHeight: bilinear on the finest level containing (x, z); beyond the far grid the edge value is
 * extended (open Pacific to the west, land elsewhere).
 * @param {{far: TerrainLevel, base: TerrainLevel, hi: TerrainLevel}} t
 */
export function createHeightSampler({ far, base, hi }) {
  const H = hi.data, hW = hi.width, hMX = hi.width - 1, hMZ = hi.height - 1;
  const hX0 = hi.minX, hZ0 = hi.minZ, hIX = 1 / hi.dx, hIZ = 1 / hi.dz;
  const B = base.data, bW = base.width, bMX = base.width - 1, bMZ = base.height - 1;
  const bX0 = base.minX, bZ0 = base.minZ, bIX = 1 / base.dx, bIZ = 1 / base.dz;
  const F = far.data, fW = far.width, fMX = far.width - 1, fMZ = far.height - 1;
  const fX0 = far.minX, fZ0 = far.minZ, fIX = 1 / far.dx, fIZ = 1 / far.dz;

  function getHeight(x, z) {
    let gx = (x - hX0) * hIX;
    let gz = (z - hZ0) * hIZ;
    if (gx >= 0 && gz >= 0 && gx <= hMX && gz <= hMZ) {
      let ix = gx | 0;
      let iz = gz | 0;
      if (ix >= hMX) ix = hMX - 1;
      if (iz >= hMZ) iz = hMZ - 1;
      const fx = gx - ix;
      const fz = gz - iz;
      const k = iz * hW + ix;
      const a = H[k] + (H[k + 1] - H[k]) * fx;
      const b = H[k + hW] + (H[k + hW + 1] - H[k + hW]) * fx;
      return a + (b - a) * fz;
    }
    gx = (x - bX0) * bIX;
    gz = (z - bZ0) * bIZ;
    if (gx >= 0 && gz >= 0 && gx <= bMX && gz <= bMZ) {
      let ix = gx | 0;
      let iz = gz | 0;
      if (ix >= bMX) ix = bMX - 1;
      if (iz >= bMZ) iz = bMZ - 1;
      const fx = gx - ix;
      const fz = gz - iz;
      const k = iz * bW + ix;
      const a = B[k] + (B[k + 1] - B[k]) * fx;
      const b = B[k + bW] + (B[k + bW + 1] - B[k + bW]) * fx;
      return a + (b - a) * fz;
    }
    gx = (x - fX0) * fIX;
    gz = (z - fZ0) * fIZ;
    if (!(gx > 0)) gx = 0; // also catches NaN
    else if (gx > fMX) gx = fMX;
    if (!(gz > 0)) gz = 0;
    else if (gz > fMZ) gz = fMZ;
    let ix = gx | 0;
    let iz = gz | 0;
    if (ix >= fMX) ix = fMX - 1;
    if (iz >= fMZ) iz = fMZ - 1;
    const fx = gx - ix;
    const fz = gz - iz;
    const k = iz * fW + ix;
    const a = F[k] + (F[k + 1] - F[k]) * fx;
    const b = F[k + fW] + (F[k + fW + 1] - F[k + fW]) * fx;
    return a + (b - a) * fz;
  }

  /** Local sample spacing (m) of the finest level at (x, z). */
  function spacingAt(x, z) {
    if (x >= hi.minX && x <= hi.maxX && z >= hi.minZ && z <= hi.maxZ) return hi.dx;
    if (x >= base.minX && x <= base.maxX && z >= base.minZ && z <= base.maxZ) return base.dx;
    return far.dx;
  }

  /** Unit surface normal at (x, z) (central differences at the local data spacing). */
  function getNormal(x, z, out = { x: 0, y: 1, z: 0 }) {
    const e = spacingAt(x, z);
    const dhdx = (getHeight(x + e, z) - getHeight(x - e, z)) / (2 * e);
    const dhdz = (getHeight(x, z + e) - getHeight(x, z - e)) / (2 * e);
    const inv = 1 / Math.sqrt(dhdx * dhdx + 1 + dhdz * dhdz);
    out.x = -dhdx * inv;
    out.y = inv;
    out.z = -dhdz * inv;
    return out;
  }

  return { getHeight, getNormal, spacingAt };
}

// ---------------------------------------------------------------------------------------------
// Water mask

/**
 * @typedef {object} Landcover
 * @property {number} width
 * @property {number} height
 * @property {{minX:number,maxX:number,minZ:number,maxZ:number}} bounds  pixel-area bounds (row 0 = minZ)
 * @property {Uint8Array|Uint8ClampedArray} [rgba]  width*height*4 bytes (R water, G vegetation, B urban)
 * @property {Uint8Array|Uint8ClampedArray} [data]  same as rgba (src/data/landcover.js naming)
 */

/**
 * Water mask (1 = open water) over WORLD_BOUNDS. Uses landcover R (>= 128) when available,
 * otherwise height <= 0.5 m. Flatten-zone interiors are always land.
 * Outside the mask area, water = height <= 0.
 * @param {{base: TerrainLevel}} t
 * @param {(x:number,z:number)=>number} getHeight
 * @param {Landcover|null} landcover
 * @param {object[]} zones flatten zones
 */
export function createWaterMask({ base }, getHeight, landcover, zones = []) {
  let W, Hh, minX, minZ, cw, ch;
  const mask = (() => {
    if (landcover) {
      W = landcover.width;
      Hh = landcover.height;
      ({ minX, minZ } = landcover.bounds);
      cw = (landcover.bounds.maxX - minX) / W;
      ch = (landcover.bounds.maxZ - minZ) / Hh;
      const m = new Uint8Array(W * Hh);
      const px = landcover.rgba ?? landcover.data;
      for (let k = 0; k < W * Hh; k++) m[k] = px[k * 4] >= 128 ? 1 : 0;
      return m;
    }
    // fallback: cells centred on base samples
    W = base.width;
    Hh = base.height;
    cw = base.dx;
    ch = base.dz;
    minX = base.minX - cw / 2;
    minZ = base.minZ - ch / 2;
    const m = new Uint8Array(W * Hh);
    for (let k = 0; k < W * Hh; k++) m[k] = base.data[k] <= 0.5 ? 1 : 0;
    return m;
  })();
  for (const zone of zones) {
    if (!zone?.polygon || zone.polygon.length < 3) continue;
    const box = zoneBox({ ...zone, blend: 0 });
    const i0 = Math.max(0, Math.floor((box.minX - minX) / cw));
    const i1 = Math.min(W - 1, Math.ceil((box.maxX - minX) / cw));
    const j0 = Math.max(0, Math.floor((box.minZ - minZ) / ch));
    const j1 = Math.min(Hh - 1, Math.ceil((box.maxZ - minZ) / ch));
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        if (pointInPolygon(minX + (i + 0.5) * cw, minZ + (j + 0.5) * ch, zone.polygon)) mask[j * W + i] = 0;
      }
    }
  }
  const invW = 1 / cw;
  const invH = 1 / ch;
  function isWater(x, z) {
    const i = Math.floor((x - minX) * invW);
    const j = Math.floor((z - minZ) * invH);
    if (i >= 0 && j >= 0 && i < W && j < Hh) return mask[j * W + i] === 1;
    return getHeight(x, z) <= 0;
  }
  return { isWater, mask, width: W, height: Hh, minX, minZ, cellX: cw, cellZ: ch };
}

// ---------------------------------------------------------------------------------------------

/**
 * Everything non-visual in one call: decode, flatten, sampler, water mask.
 * @param {ArrayBuffer} buffer terrain.bin contents
 * @param {object} meta terrain.json
 * @param {{flattenZones?: object[], landcover?: Landcover|null}} [opts]
 */
export async function createTerrainData(buffer, meta, { flattenZones = [], landcover = null } = {}) {
  const t = await decodeTerrain(buffer, meta);
  applyFlattenZones(t.levels, flattenZones);
  const sampler = createHeightSampler(t);
  const water = createWaterMask(t, sampler.getHeight, landcover, flattenZones);
  const bounds = Object.freeze({ minX: t.base.minX, maxX: t.base.maxX, minZ: t.base.minZ, maxZ: t.base.maxZ });
  return { ...t, ...sampler, isWater: water.isWater, water, bounds, landcover };
}
