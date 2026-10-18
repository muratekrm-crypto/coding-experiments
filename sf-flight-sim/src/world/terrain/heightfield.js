// CPU height field: nested DEM grids (FAR 240 m ⊃ BASE 30 m ⊃ HI 10 m) with the airport flatten
// zones baked in, plus the land/water query. Exactly the same composite function as the GPU
// (shaders.js `terrainHeight`): bilinear per grid, finer grids fade in over BLEND_TEXELS texels
// inside their edges, the coarsest grid clamps to its edge beyond the data.
//
// Node-friendly (no DOM, no three.js): other agents' tools use loadTerrainData().
import { decodeTerrain } from './codec.js';
import { FLATTEN_ZONES } from '../airports/flatten.js';
import { polygonSignedDistance, polygonBox, rasterizePolygon } from './zones.js';

export { polygonSignedDistance };

/** Finer grids blend into coarser ones over this many of their own texels inside their edge. */
export const BLEND_TEXELS = 16;
/** Height below which a point counts as water when no land-cover raster covers it. */
export const WATER_LEVEL = 0.5;

const smooth = (t) => t * t * (3 - 2 * t);
const validZone = (z) => z && Array.isArray(z.polygon) && z.polygon.length >= 3 && Number.isFinite(z.height);

// ------------------------------------------------------------------------------------ zones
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
  const raster = { x0: minX, z0: minZ, dx: s, dz: s, W, H };
  for (const zone of zones) {
    if (!validZone(zone)) continue;
    const zh = zone.height;
    const blend = Math.max(zone.blend ?? 100, s);
    const core = 1.5 * s;
    const wall = Math.max(s, 8);
    // two passes: values must be computed from the ORIGINAL DEM (the callback order is row-major,
    // the blend reads only its own texel, so in-place is safe)
    rasterizePolygon(zone.polygon, raster, core + blend, (i, j, dist) => {
      const k = j * W + i;
      const d = dist < 0 ? -1 : dist - core;
      if (d <= 0) {
        data[k] = zh;
        return;
      }
      if (d >= blend) return;
      const h0 = data[k];
      const land = zh + (h0 - zh) * smooth(d / blend);
      const low = Math.min(h0, -1.5);
      const sea = d < wall ? zh + (low - zh) * (d / wall) : low + (h0 - low) * smooth((d - wall) / Math.max(blend - wall, 1e-3));
      let ww = (0.8 - h0) / 1.3; // 1 where the DEM is clearly seabed, 0 on clearly dry land
      ww = ww < 0 ? 0 : ww > 1 ? 1 : ww;
      data[k] = land + (sea - land) * ww;
    });
  }
  return grid;
}

/**
 * Water masks from land-cover rasters (R channel = open-water fraction 0..255) with the flatten
 * zones forced dry. Heavy-ish (runs in the decode worker in the browser).
 * @param {{width:number,height:number,data:ArrayLike<number>,bounds:{minX:number,maxX:number,minZ:number,maxZ:number}}[]} rasters
 * @param {object[]} [zones]
 * @returns {{width:number,height:number,mask:Uint8Array,bounds:object}[]}
 */
export function buildWaterMasks(rasters, zones = FLATTEN_ZONES) {
  const out = [];
  for (const c of rasters ?? []) {
    if (!c?.data || !c.width || !c.bounds) continue;
    const { width: W, height: H, bounds: b } = c;
    const stride = c.data.length >= W * H * 4 ? 4 : 1;
    const mask = new Uint8Array(W * H);
    for (let i = 0, o = 0; i < W * H; i++, o += stride) mask[i] = c.data[o];
    const dx = (b.maxX - b.minX) / W;
    const dz = (b.maxZ - b.minZ) / H;
    const raster = { x0: b.minX, z0: b.minZ, dx, dz, W, H };
    for (const zone of zones ?? []) {
      if (!validZone(zone)) continue;
      rasterizePolygon(zone.polygon, raster, 1.5 * Math.max(dx, dz), (i, j) => {
        mask[j * W + i] = 0;
      });
    }
    out.push({ width: W, height: H, mask, bounds: { minX: b.minX, maxX: b.maxX, minZ: b.minZ, maxZ: b.maxZ } });
  }
  return out;
}

/**
 * Coastline conformance against the loaded land cover — the same rule as the pipeline's
 * conform_coast (tools/terrain/build_terrain.py), re-applied at load time so the heights always
 * agree with whatever land-cover raster is actually used: open water below +3 m is pushed under the
 * sea surface (<= -0.3 m, deeper away from the shore), land is lifted above it (>= +0.4 m, up to
 * +1 m inland). The GPU shoreline (cut where land cover says water and h < 0.5 m, vertex lift of
 * coastal land to >= 0.3 m) and World.groundAt() (isWater && h < 0.5 m) then describe the same coast.
 * Samples are tested at their centres with the finest mask covering them (bilinear, like isWater).
 * Modifies the grids in place; grids coarser than `maxSpacing` are left alone.
 * @param {{minX:number,minZ:number,spacing:number,width:number,height:number,data:Float32Array}[]} grids
 * @param {{width:number,height:number,mask:ArrayLike<number>,bounds:object}[]} masks buildWaterMasks() output
 * @returns {{lowered:number, lifted:number}}
 */
export function conformCoast(grids, masks, { maxSpacing = 30 } = {}) {
  const covers = (masks ?? [])
    .filter((m) => m?.mask && m.width > 1 && m.height > 1 && m.bounds)
    .map(({ width: W, height: H, mask, bounds: b }) => ({ W, H, mask, b, sx: W / (b.maxX - b.minX), sz: H / (b.maxZ - b.minZ), area: (b.maxX - b.minX) * (b.maxZ - b.minZ) }))
    .sort((a, b) => a.area - b.area);
  let lowered = 0;
  let lifted = 0;
  if (!covers.length) return { lowered, lifted };
  /** water fraction 0..1 at (x, z), or -1 outside every mask */
  const water = (x, z) => {
    for (let c = 0; c < covers.length; c++) {
      const { W, H, mask: m, b, sx, sz } = covers[c];
      let fx = (x - b.minX) * sx - 0.5;
      let fz = (z - b.minZ) * sz - 0.5;
      if (!(fx >= 0 && fz >= 0 && fx <= W - 1 && fz <= H - 1)) continue;
      let ix = fx | 0;
      let iz = fz | 0;
      if (ix > W - 2) ix = W - 2;
      if (iz > H - 2) iz = H - 2;
      fx -= ix;
      fz -= iz;
      const i = iz * W + ix;
      const a = m[i] + (m[i + 1] - m[i]) * fx;
      const e = m[i + W] + (m[i + W + 1] - m[i + W]) * fx;
      return (a + (e - a) * fz) / 255;
    }
    return -1;
  };
  for (const g of grids) {
    if (!(g.spacing <= maxSpacing)) continue;
    const { minX, minZ, spacing: s, width: W, height: H, data } = g;
    for (let j = 0; j < H; j++) {
      const z = minZ + (j + 0.5) * s;
      for (let i = 0, k = j * W; i < W; i++, k++) {
        const h = data[k];
        if (h >= 3) continue; // neither rule can change it
        const w = water(minX + (i + 0.5) * s, z);
        if (w < 0) continue;
        if (w >= 0.5) {
          const lo = -0.3 - 1.2 * smooth(Math.min(1, (w - 0.5) / 0.5));
          if (h > lo) {
            data[k] = lo;
            lowered++;
          }
        } else {
          const hi = 0.4 + 0.6 * smooth(Math.min(1, (0.5 - w) / 0.5));
          if (h < hi) {
            data[k] = hi;
            lifted++;
          }
        }
      }
    }
  }
  return { lowered, lifted };
}

// ------------------------------------------------------------------------------------ field
/**
 * Builds the query API over decoded (and baked) grids.
 * @param {{name:string,minX:number,minZ:number,spacing:number,width:number,height:number,data:Float32Array}[]} grids any order
 * @param {{landcover?:object[]|object, waterMasks?:object[], flattenZones?:object[]}} [opts]
 *   landcover: raster(s) { width, height, data (RGBA bytes, R = water fraction), bounds } — finest wins;
 *   waterMasks: precomputed buildWaterMasks() output (skips the work).
 */
export function createHeightField(grids, { landcover = null, waterMasks = null, flattenZones = FLATTEN_ZONES } = {}) {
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
  const last = n - 1;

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
  const getHeightN = function getHeightN(x, z) {
    let start = last; // the coarsest grid always applies (clamped beyond its edge)
    for (let k = 0; k < last; k++) {
      // inline weight(): this is the hot path of every physics / placement query
      const fx = (x - gMinX[k]) * gInv[k] - 0.5;
      const fz = (z - gMinZ[k]) * gInv[k] - 0.5;
      let d = fx;
      if (fz < d) d = fz;
      const ex = gW[k] - 1 - fx;
      if (ex < d) d = ex;
      const ez = gH[k] - 1 - fz;
      if (ez < d) d = ez;
      if (d >= BLEND_TEXELS) {
        if (k === 0) {
          // interior of the finest grid: plain bilinear (fx, fz are inside [0, W-1])
          const W = gW[0];
          let ix = fx | 0;
          let iz = fz | 0;
          if (ix > W - 2) ix = W - 2;
          if (iz > gH[0] - 2) iz = gH[0] - 2;
          const tx = fx - ix;
          const tz = fz - iz;
          const dd = gData[0];
          const i = iz * W + ix;
          const a = dd[i];
          const b = dd[i + 1];
          const c = dd[i + W];
          const h0 = a + (b - a) * tx;
          return h0 + (c + (dd[i + W + 1] - c) * tx - h0) * tz;
        }
        start = k;
        weights[k] = 1;
        break;
      }
      weights[k] = d > 0 ? smooth(d / BLEND_TEXELS) : 0;
    }
    let h = sample(start, x, z);
    for (let k = start - 1; k >= 0; k--) {
      const w = weights[k];
      if (w > 0) h += (sample(k, x, z) - h) * w;
    }
    return h;
  };
  let getHeight = getHeightN;

  // Hand-specialised composite for the usual 3 nested grids: scalar constants in the closure and
  // unclamped bilinear in grid interiors (~1.6x the generic loop on random queries).
  if (n === 3) {
    const [A, B, C] = gs;
    const ax0 = A.minX, az0 = A.minZ, ai = 1 / A.spacing, aW = A.width, aW1 = A.width - 1, aH1 = A.height - 1, ad = A.data;
    const bx0 = B.minX, bz0 = B.minZ, bi = 1 / B.spacing, bW = B.width, bW1 = B.width - 1, bH1 = B.height - 1, bd = B.data;
    const BL = BLEND_TEXELS;
    const interior = (d, W, fx, fz) => {
      const ix = fx | 0;
      const iz = fz | 0;
      const tx = fx - ix;
      const i = iz * W + ix;
      const a = d[i];
      const h0 = a + (d[i + 1] - a) * tx;
      const c = d[i + W];
      return h0 + (c + (d[i + W + 1] - c) * tx - h0) * (fz - iz);
    };
    getHeight = function getHeight3(x, z) {
      const fax = (x - ax0) * ai - 0.5;
      const faz = (z - az0) * ai - 0.5;
      let da = fax < faz ? fax : faz;
      if (aW1 - fax < da) da = aW1 - fax;
      if (aH1 - faz < da) da = aH1 - faz;
      if (da >= BL) return interior(ad, aW, fax, faz);
      const fbx = (x - bx0) * bi - 0.5;
      const fbz = (z - bz0) * bi - 0.5;
      let db = fbx < fbz ? fbx : fbz;
      if (bW1 - fbx < db) db = bW1 - fbx;
      if (bH1 - fbz < db) db = bH1 - fbz;
      let h;
      if (db >= BL) h = interior(bd, bW, fbx, fbz);
      else {
        h = sample(2, x, z);
        if (db > 0) h += (sample(1, x, z) - h) * smooth(db / BL);
      }
      if (da > 0) h += (sample(0, x, z) - h) * smooth(da / BL);
      return h;
    };
  }

  /** Index of the finest grid with any weight at (x, z). */
  function finestGrid(x, z) {
    for (let k = 0; k < last; k++) if (weight(k, x, z) > 0) return k;
    return last;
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
  const zones = (flattenZones ?? []).filter(validZone).map((z) => ({ zone: z, box: polygonBox(z.polygon, 0) }));
  const masks = waterMasks ?? buildWaterMasks(Array.isArray(landcover) ? landcover : landcover ? [landcover] : [], flattenZones);
  const covers = masks
    .map(({ width: W, height: H, mask, bounds: b }) => ({
      W,
      H,
      mask,
      minX: b.minX,
      minZ: b.minZ,
      maxX: b.maxX,
      maxZ: b.maxZ,
      sx: W / (b.maxX - b.minX),
      sz: H / (b.maxZ - b.minZ),
      area: (b.maxX - b.minX) * (b.maxZ - b.minZ),
    }))
    .sort((a, b) => a.area - b.area); // finest (smallest) first

  function inZone(x, z) {
    for (let i = 0; i < zones.length; i++) {
      const b = zones[i].box;
      if (x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ && polygonSignedDistance(zones[i].zone.polygon, x, z) <= 0) return true;
    }
    return false;
  }

  /** Open water at sea level (Bay, Pacific, low lakes)? Flatten zones are always dry. */
  function isWater(x, z) {
    for (let c = 0; c < covers.length; c++) {
      const cv = covers[c];
      if (!(x >= cv.minX && x <= cv.maxX && z >= cv.minZ && z <= cv.maxZ)) continue;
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

  const base = n > 1 ? gs[n - 2] : gs[0];
  const far = gs[last];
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
    /** Extent of the finest grid. */
    hiBounds: extent(gs[0]),
    /** Grid descriptors, finest first ({name, minX, minZ, spacing, width, height, data}). */
    grids: gs,
    /** Index of the finest grid contributing at (x, z) (0 = HI). */
    finestGrid,
    /** Weight (0..1) of grid k at (x, z) — same function as the shader's. */
    gridWeight: weight,
    hasLandcover: covers.length > 0,
    /** generic (unspecialised) composite — tests compare it with getHeight */
    getHeightGeneric: getHeightN,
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
  const lc = opts.landcover ?? null;
  const masks = buildWaterMasks(Array.isArray(lc) ? lc : lc ? [lc] : [], zones);
  // same coastline as the browser runtime (index.js conforms to the loaded land cover too)
  if (masks.length) conformCoast(grids, masks);
  return createHeightField(grids, { waterMasks: masks, flattenZones: zones });
}
