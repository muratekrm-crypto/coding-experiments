// CPU terrain queries (world.terrain): bilinear heights from the finest grid that contains the point,
// normals, water test. Zero allocation, no THREE dependency (runs in Vitest / workers).
import { pointInPolygon, polygonBounds } from './data.js';

/**
 * @typedef {import('./data.js').Grid} Grid
 * @typedef {{ bounds:{minX:number,maxX:number,minZ:number,maxZ:number}, isWater(x:number,z:number):boolean }} Landcover
 *   src/data/landcover.js (bilinear water fraction >= 0.5)
 */

/**
 * Creates the query object for nested grids (finest first). Heights outside every grid are the
 * clamped edge values of the coarsest grid (the far grid reaches ~120 km past the map, where the
 * Pacific is deep and the Central Valley flat).
 * @param {Grid[]} grids finest first; grid k+1 must contain grid k
 * @param {{zones?:{polygon:number[][]}[], landcover?:Landcover|null, seaLevelWater?:number}} [opts]
 */
export function createHeightfield(grids, { zones = [], landcover = null, seaLevelWater = 0.5 } = {}) {
  if (grids.length !== 3) throw new Error('createHeightfield expects [hi, base, far] grids');
  const [G0, G1, G2] = grids;
  const H0 = G0.h;
  const H1 = G1.h;
  const H2 = G2.h;
  const x00 = G0.x0;
  const z00 = G0.z0;
  const inv0 = 1 / G0.dx;
  const nx0 = G0.nx;
  const mx0 = G0.nx - 1;
  const mz0 = G0.nz - 1;
  const x01 = G1.x0;
  const z01 = G1.z0;
  const inv1 = 1 / G1.dx;
  const nx1 = G1.nx;
  const mx1 = G1.nx - 1;
  const mz1 = G1.nz - 1;
  const x02 = G2.x0;
  const z02 = G2.z0;
  const inv2 = 1 / G2.dx;
  const nx2 = G2.nx;
  const mx2 = G2.nx - 1;
  const mz2 = G2.nz - 1;

  /** Terrain height (m MSL, negative = seabed); bilinear; includes flatten zones. */
  function getHeight(x, z) {
    let fx = (x - x00) * inv0;
    let fz = (z - z00) * inv0;
    if (fx >= 0 && fz >= 0 && fx < mx0 && fz < mz0) {
      const i = fx | 0;
      const j = fz | 0;
      const tx = fx - i;
      const k = j * nx0 + i;
      const a = H0[k] + (H0[k + 1] - H0[k]) * tx;
      const b = H0[k + nx0] + (H0[k + nx0 + 1] - H0[k + nx0]) * tx;
      return a + (b - a) * (fz - j);
    }
    fx = (x - x01) * inv1;
    fz = (z - z01) * inv1;
    if (fx >= 0 && fz >= 0 && fx < mx1 && fz < mz1) {
      const i = fx | 0;
      const j = fz | 0;
      const tx = fx - i;
      const k = j * nx1 + i;
      const a = H1[k] + (H1[k + 1] - H1[k]) * tx;
      const b = H1[k + nx1] + (H1[k + nx1 + 1] - H1[k + nx1]) * tx;
      return a + (b - a) * (fz - j);
    }
    fx = (x - x02) * inv2;
    fz = (z - z02) * inv2;
    if (!(fx > 0)) fx = 0; // also maps NaN to the edge
    else if (fx > mx2) fx = mx2;
    if (!(fz > 0)) fz = 0;
    else if (fz > mz2) fz = mz2;
    let i = fx | 0;
    let j = fz | 0;
    if (i >= mx2) i = mx2 - 1;
    if (j >= mz2) j = mz2 - 1;
    const tx = fx - i;
    const k = j * nx2 + i;
    const a = H2[k] + (H2[k + 1] - H2[k]) * tx;
    const b = H2[k + nx2] + (H2[k + nx2 + 1] - H2[k + nx2]) * tx;
    return a + (b - a) * (fz - j);
  }

  /** Sample spacing (m) of the grid that serves (x, z). */
  function spacingAt(x, z) {
    for (const g of grids) {
      const fx = (x - g.x0) / g.dx;
      const fz = (z - g.z0) / g.dx;
      if (fx >= 0 && fz >= 0 && fx < g.nx - 1 && fz < g.nz - 1) return g.dx;
    }
    return G2.dx;
  }

  /** Unit surface normal at (x, z) (central differences at the local data spacing). */
  function getNormal(x, z, out = { x: 0, y: 1, z: 0 }) {
    let e = G2.dx;
    if ((x - x00) * inv0 >= 1 && (z - z00) * inv0 >= 1 && (x - x00) * inv0 < mx0 - 1 && (z - z00) * inv0 < mz0 - 1) e = G0.dx;
    else if ((x - x01) * inv1 >= 1 && (z - z01) * inv1 >= 1 && (x - x01) * inv1 < mx1 - 1 && (z - z01) * inv1 < mz1 - 1) e = G1.dx;
    const nx = getHeight(x - e, z) - getHeight(x + e, z);
    const nz = getHeight(x, z - e) - getHeight(x, z + e);
    const ny = 2 * e;
    const len = Math.sqrt(nx * nx + ny * ny + nz * nz);
    out.x = nx / len;
    out.y = ny / len;
    out.z = nz / len;
    return out;
  }

  // flatten zones are always dry land
  const dry = zones
    .filter((zn) => zn.polygon?.length >= 3)
    .map((zn) => ({ poly: zn.polygon, b: polygonBounds(zn.polygon) }));
  let lc = landcover;

  /**
   * Open water (Bay, Pacific, lakes, lagoons): landcover water fraction >= 0.5 inside the map,
   * height <= 0.5 m beyond it; airport flatten zones are always dry.
   */
  function isWater(x, z) {
    for (let d = 0; d < dry.length; d++) {
      const b = dry[d].b;
      if (x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ && pointInPolygon(dry[d].poly, x, z)) return false;
    }
    if (lc) {
      const b = lc.bounds;
      if (x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ) return lc.isWater(x, z);
    }
    return getHeight(x, z) <= seaLevelWater;
  }

  return {
    getHeight,
    getNormal,
    isWater,
    spacingAt,
    /** Sets the landcover used by isWater (src/data/landcover.js object) or null. */
    setLandcover(v) {
      lc = v;
    },
    get landcover() {
      return lc;
    },
    grids,
  };
}
