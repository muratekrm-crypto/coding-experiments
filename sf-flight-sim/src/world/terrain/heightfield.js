// CPU height field: nested DEM grids (FAR 240 m ⊃ BASE 30 m ⊃ HI 10 m) with airport flatten
// zones baked in, plus the land/water query. Exactly the same composite function as the GPU
// (see shaders.js `terrainHeight`): bilinear per grid, finer grids fade in over BLEND_TEXELS
// texels inside their edges, the coarsest grid clamps to its edge beyond the data.
//
// Node-friendly (no DOM, no three.js): other agents' tools use loadTerrainData().
import { decodeTerrain } from './codec.js';
import { FLATTEN_ZONES } from '../airports/flatten.js';

/** Finer grids blend into coarser ones over this many of their own texels inside their edge. */
export const BLEND_TEXELS = 16;
/** Height below which a point counts as water when no land-cover raster covers it. */
export const WATER_LEVEL = 0.5;

const smooth = (t) => t * t * (3 - 2 * t);

// ------------------------------------------------------------------------------------ zones
/**
 * Signed distance (m) from (x, z) to a polygon [[x, z], …]: negative inside.
 * @param {number[][]} poly
 */
export function polygonSignedDistance(poly, x, z) {
  let inside = false;
  let best = Infinity;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const ax = poly[j][0];
    const az = poly[j][1];
    const bx = poly[i][0];
    const bz = poly[i][1];
    if (bz > z !== az > z && x < ((ax - bx) * (z - bz)) / (az - bz) + bx) inside = !inside;
    const ex = bx - ax;
    const ez = bz - az;
    const l2 = ex * ex + ez * ez;
    let t = l2 > 0 ? ((x - ax) * ex + (z - az) * ez) / l2 : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const dx = ax + ex * t - x;
    const dz = az + ez * t - z;
    const d2 = dx * dx + dz * dz;
    if (d2 < best) best = d2;
  }
  const d = Math.sqrt(best);
  return inside ? -d : d;
}

function zoneBox(zone, pad = 0) {
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const [x, z] of zone.polygon) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }
  return { minX: minX - pad, maxX: maxX + pad, minZ: minZ - pad, maxZ: maxZ + pad };
}

/**
 * Bakes airport flatten zones into one grid in place.
 *
 * Inside the polygon (dilated by 1.5 texels so bilinear interpolation stays exactly flat up to the
 * edge) height = zone.height. Outside, over `blend` metres: on land a smoothstep back to the DEM;
 * over water (DEM below ~0) a SEAWALL — a steep drop below the sea surface within ~1 texel, then a
 * smooth fade into the real seabed — so no strip of fake land appears around Bay-fill airports.
 * @param {{minX:number,minZ:number,spacing:number,width:number,height:number,data:Float32Array}} grid
 * @param {{name?:string, polygon:number[][], height:number, blend?:number}[]} zones
 */
export function bakeFlattenZones(grid, zones = FLATTEN_ZONES) {
  if (!zones?.length) return grid;
  const { minX, minZ, spacing: s, width: W, height: H, data } = grid;
  for (const zone of zones) {
    if (!zone?.polygon || zone.polygon.length < 3 || !Number.isFinite(zone.height)) continue;
    const zh = zone.height;
    const blend = Math.max(zone.blend ?? 100, s);
    const core = 1.5 * s;
    const wall = Math.max(s, 8);
    const box = zoneBox(zone, core + blend + s);
    const i0 = Math.max(0, Math.floor((box.minX - minX) / s - 0.5));
    const i1 = Math.min(W - 1, Math.ceil((box.maxX - minX) / s - 0.5));
    const j0 = Math.max(0, Math.floor((box.minZ - minZ) / s - 0.5));
    const j1 = Math.min(H - 1, Math.ceil((box.maxZ - minZ) / s - 0.5));
    if (i0 > i1 || j0 > j1) continue;
    for (let j = j0; j <= j1; j++) {
      const z = minZ + (j + 0.5) * s;
      for (let i = i0; i <= i1; i++) {
        const x = minX + (i + 0.5) * s;
        const d = polygonSignedDistance(zone.polygon, x, z) - core;
        const k = j * W + i;
        if (d <= 0) {
          data[k] = zh;
          continue;
        }
        if (d >= blend) continue;
        const h0 = data[k];
        const land = zh + (h0 - zh) * smooth(d / blend);
        const low = Math.min(h0, -1.5);
        const sea = d < wall ? zh + (low - zh) * (d / wall) : low + (h0 - low) * smooth((d - wall) / Math.max(blend - wall, 1e-3));
        let ww = (0.8 - h0) / 1.3; // 1 where the DEM is clearly seabed, 0 on clearly dry land
        ww = ww < 0 ? 0 : ww > 1 ? 1 : ww;
        data[k] = land + (sea - land) * ww;
      }
    }
  }
  return grid;
}

// ------------------------------------------------------------------------------------ field
/**
 * Builds the query API over decoded (and baked) grids.
 * @param {{name:string,minX:number,minZ:number,spacing:number,width:number,height:number,data:Float32Array}[]} grids any order
 * @param {{landcover?:object[]|object, flattenZones?:object[]}} [opts]
 *   landcover: raster(s) { width, height, data (RGBA bytes, R = water fraction), bounds } — finest wins.
 */
export function createHeightField(grids, { landcover = null, flattenZones = FLATTEN_ZONES } = {}) {
  const gs = [...grids].sort((a, b) => a.spacing - b.spacing); // finest first
  const n = gs.length;
  const gMinX = new Float64Array(n);
  const gMinZ = new Float64Array(n);
  const gInv = new Float64Array(n);
  const gW = new Int32Array(n);
  const gH = new Int32Array(n);
  const gData = gs.map((g) => g.data);
  for (let k = 0; k < n; k++) {
    gMinX[k] = gs[k].minX;
    gMinZ[k] = gs[k].minZ;
    gInv[k] = 1 / gs[k].spacing;
    gW[k] = gs[k].width;
    gH[k] = gs[k].height;
  }
  const weights = new Float64Array(n);

  function sample(k, x, z) {
    const W = gW[k];
    const H = gH[k];
    let fx = (x - gMinX[k]) * gInv[k] - 0.5;
    let fz = (z - gMinZ[k]) * gInv[k] - 0.5;
    if (!(fx > 0)) fx = 0;
    else if (fx > W - 1) fx = W - 1;
    if (!(fz > 0)) fz = 0;
    else if (fz > H - 1) fz = H - 1;
    let ix = fx | 0;
    let iz = fz | 0;
    if (ix > W - 2) ix = W - 2;
    if (iz > H - 2) iz = H - 2;
    const tx = fx - ix;
    const tz = fz - iz;
    const d = gData[k];
    const i = iz * W + ix;
    const a = d[i];
    const b = d[i + 1];
    const c = d[i + W];
    const e = d[i + W + 1];
    const h0 = a + (b - a) * tx;
    const h1 = c + (e - c) * tx;
    return h0 + (h1 - h0) * tz;
  }

  /** 0 outside / at the edge texel centres, 1 deeper than BLEND_TEXELS inside. */
  function weight(k, x, z) {
    const fx = (x - gMinX[k]) * gInv[k] - 0.5;
    const fz = (z - gMinZ[k]) * gInv[k] - 0.5;
    let d = fx;
    if (fz < d) d = fz;
    const ex = gW[k] - 1 - fx;
    if (ex < d) d = ex;
    const ez = gH[k] - 1 - fz;
    if (ez < d) d = ez;
    if (!(d > 0)) return 0;
    if (d >= BLEND_TEXELS) return 1;
    return smooth(d / BLEND_TEXELS);
  }

  /** Terrain/seabed height (m MSL) at (x, z). Bilinear, zero-alloc. */
  function getHeight(x, z) {
    let start = n - 1; // the coarsest grid always applies (clamped beyond its edge)
    for (let k = 0; k < n - 1; k++) {
      const w = weight(k, x, z);
      weights[k] = w;
      if (w >= 1) {
        start = k;
        break;
      }
    }
    let h = sample(start, x, z);
    for (let k = start - 1; k >= 0; k--) {
      const w = weights[k];
      if (w > 0) h += (sample(k, x, z) - h) * w;
    }
    return h;
  }

  /** Index of the finest grid with any weight at (x, z). */
  function finestGrid(x, z) {
    for (let k = 0; k < n - 1; k++) if (weight(k, x, z) > 0) return k;
    return n - 1;
  }

  /** Unit surface normal (finite differences at half the local data spacing) into `out`. */
  function getNormal(x, z, out = { x: 0, y: 1, z: 0 }) {
    const e = 0.5 / gInv[finestGrid(x, z)];
    const dx = getHeight(x + e, z) - getHeight(x - e, z);
    const dz = getHeight(x, z + e) - getHeight(x, z - e);
    const nx = -dx;
    const ny = 2 * e;
    const nz = -dz;
    const l = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz);
    out.x = nx * l;
    out.y = ny * l;
    out.z = nz * l;
    return out;
  }

  // ---- water: land-cover R channel (finest raster wins), height fallback; flatten zones dry
  const zoneBoxes = (flattenZones ?? []).filter((z) => z?.polygon?.length >= 3).map((z) => ({ zone: z, box: zoneBox(z, 0) }));
  const covers = (Array.isArray(landcover) ? landcover : landcover ? [landcover] : [])
    .filter((c) => c?.data && c.width && c.bounds)
    .map((c) => {
      const { width: W, height: H, bounds: b } = c;
      const stride = c.data.length >= W * H * 4 ? 4 : 1;
      const mask = new Uint8Array(W * H);
      for (let i = 0; i < W * H; i++) mask[i] = c.data[i * stride];
      const sx = W / (b.maxX - b.minX);
      const sz = H / (b.maxZ - b.minZ);
      // flatten zones are always dry
      for (const { zone, box } of zoneBoxes) {
        const i0 = Math.max(0, Math.floor((box.minX - b.minX) * sx - 1));
        const i1 = Math.min(W - 1, Math.ceil((box.maxX - b.minX) * sx + 1));
        const j0 = Math.max(0, Math.floor((box.minZ - b.minZ) * sz - 1));
        const j1 = Math.min(H - 1, Math.ceil((box.maxZ - b.minZ) * sz + 1));
        const px = 1 / sx;
        for (let j = j0; j <= j1; j++) {
          for (let i = i0; i <= i1; i++) {
            const x = b.minX + (i + 0.5) / sx;
            const z = b.minZ + (j + 0.5) / sz;
            if (polygonSignedDistance(zone.polygon, x, z) <= px * 1.5) mask[j * W + i] = 0;
          }
        }
      }
      return { W, H, mask, minX: b.minX, minZ: b.minZ, maxX: b.maxX, maxZ: b.maxZ, sx, sz, area: (b.maxX - b.minX) * (b.maxZ - b.minZ) };
    })
    .sort((a, b) => a.area - b.area); // finest (smallest) first

  function inZone(x, z) {
    for (let i = 0; i < zoneBoxes.length; i++) {
      const b = zoneBoxes[i].box;
      if (x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ && polygonSignedDistance(zoneBoxes[i].zone.polygon, x, z) <= 0) return true;
    }
    return false;
  }

  /** Open water at sea level (Bay, Pacific, low lakes)? Flatten zones are always dry. */
  function isWater(x, z) {
    for (let c = 0; c < covers.length; c++) {
      const cv = covers[c];
      if (x < cv.minX || x > cv.maxX || z < cv.minZ || z > cv.maxZ) continue;
      let fx = (x - cv.minX) * cv.sx - 0.5;
      let fz = (z - cv.minZ) * cv.sz - 0.5;
      if (fx < 0) fx = 0;
      else if (fx > cv.W - 1) fx = cv.W - 1;
      if (fz < 0) fz = 0;
      else if (fz > cv.H - 1) fz = cv.H - 1;
      let ix = fx | 0;
      let iz = fz | 0;
      if (ix > cv.W - 2) ix = Math.max(cv.W - 2, 0);
      if (iz > cv.H - 2) iz = Math.max(cv.H - 2, 0);
      const tx = fx - ix;
      const tz = fz - iz;
      const m = cv.mask;
      const i = iz * cv.W + ix;
      const a = m[i] + (m[i + 1] - m[i]) * tx;
      const b = m[i + cv.W] + (m[i + cv.W + 1] - m[i + cv.W]) * tx;
      return a + (b - a) * tz >= 127.5;
    }
    if (getHeight(x, z) > WATER_LEVEL) return false;
    return !inZone(x, z);
  }

  const base = gs.length > 1 ? gs[gs.length - 2] : gs[0];
  const far = gs[gs.length - 1];
  const extent = (g) =>
    Object.freeze({ minX: g.minX, minZ: g.minZ, maxX: g.minX + g.width * g.spacing, maxZ: g.minZ + g.height * g.spacing });

  return {
    getHeight,
    getNormal,
    isWater,
    /** Extent of the BASE grid (contains WORLD_BOUNDS): where real 30 m (or better) data exists. */
    bounds: extent(base),
    /** Extent of the FAR grid (beyond it heights clamp to the edge). */
    farBounds: extent(far),
    /** Grid descriptors, finest first ({name, minX, minZ, spacing, width, height, data}). */
    grids: gs,
    /** Index of the finest grid contributing at (x, z) (0 = HI). */
    finestGrid,
    hasLandcover: covers.length > 0,
  };
}

/**
 * Node/tool entry point: decodes terrain.bin, bakes flatten zones, returns the query API
 * ({ getHeight, isWater, getNormal, bounds, farBounds, grids }). Synchronous.
 * @param {ArrayBuffer|Uint8Array} arrayBuffer terrain.bin bytes
 * @param {object} meta parsed terrain.json
 * @param {{flattenZones?:object[], landcover?:object[]|object}} [opts]
 *   landcover: { width, height, data (RGBA), bounds } raster(s), e.g. from src/data/landcover.js
 */
export function loadTerrainData(arrayBuffer, meta, opts = {}) {
  const zones = opts.flattenZones ?? FLATTEN_ZONES;
  const grids = decodeTerrain(arrayBuffer, meta);
  for (const g of grids) bakeFlattenZones(g, zones);
  return createHeightField(grids, { landcover: opts.landcover ?? null, flattenZones: zones });
}
