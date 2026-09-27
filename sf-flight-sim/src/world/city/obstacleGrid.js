// Uniform-grid obstacle index over building footprints (ctx.world.addObstacle provider).
//
// Every building is inserted into each grid cell its footprint bbox overlaps (CSR layout:
// cellStart[c]..cellStart[c+1] index into cellItems). test() visits only the cells under the
// query sphere, so it costs a handful of bbox checks + at most a few point-in-polygon tests —
// cheap enough for the physics rate.
import { circleHitsPolygon } from './geom2d.js';

const HIT = Object.freeze({ name: 'building' });

/**
 * @param {object} p
 * @param {number} p.count
 * @param {Float32Array|number[]} p.xs      footprint x coords (all buildings, flat)
 * @param {Float32Array|number[]} p.zs
 * @param {Uint32Array|number[]} p.start   first vertex of building i
 * @param {Uint32Array|Uint16Array|number[]} p.len  vertex count of building i (open ring)
 * @param {Float32Array|number[]} p.base   bottom (m MSL)
 * @param {Float32Array|number[]} p.top    roof (m MSL)
 * @param {Uint8Array} [p.skip]            1 = not solid (excluded)
 * @param {number} [p.cellSize=64]
 * @param {(i:number)=>({name:string})} [p.hitFor] optional custom hit object per building
 */
export function createObstacleGrid({ count, xs, zs, start, len, base, top, skip, cellSize = 64, hitFor }) {
  // bbox per building + global bounds
  const bb = new Float32Array(count * 4);
  let minX = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxZ = -Infinity;
  let maxTop = -Infinity;
  for (let i = 0; i < count; i++) {
    const s = start[i];
    const n = len[i];
    let x0 = Infinity;
    let z0 = Infinity;
    let x1 = -Infinity;
    let z1 = -Infinity;
    for (let k = 0; k < n; k++) {
      const x = xs[s + k];
      const z = zs[s + k];
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (z < z0) z0 = z;
      if (z > z1) z1 = z;
    }
    bb[i * 4] = x0;
    bb[i * 4 + 1] = z0;
    bb[i * 4 + 2] = x1;
    bb[i * 4 + 3] = z1;
    if (skip?.[i] || n < 3) continue;
    if (x0 < minX) minX = x0;
    if (z0 < minZ) minZ = z0;
    if (x1 > maxX) maxX = x1;
    if (z1 > maxZ) maxZ = z1;
    if (top[i] > maxTop) maxTop = top[i];
  }
  if (!Number.isFinite(minX)) {
    return { test: () => null, maxTop: -Infinity, cells: 0, count: 0 };
  }
  const nx = Math.max(1, Math.ceil((maxX - minX) / cellSize) + 1);
  const nz = Math.max(1, Math.ceil((maxZ - minZ) / cellSize) + 1);
  const cellCount = new Uint32Array(nx * nz + 1);
  const inv = 1 / cellSize;
  const cx0 = (i) => Math.max(0, Math.min(nx - 1, Math.floor((bb[i * 4] - minX) * inv)));
  const cz0 = (i) => Math.max(0, Math.min(nz - 1, Math.floor((bb[i * 4 + 1] - minZ) * inv)));
  const cx1 = (i) => Math.max(0, Math.min(nx - 1, Math.floor((bb[i * 4 + 2] - minX) * inv)));
  const cz1 = (i) => Math.max(0, Math.min(nz - 1, Math.floor((bb[i * 4 + 3] - minZ) * inv)));
  for (let i = 0; i < count; i++) {
    if (skip?.[i] || len[i] < 3) continue;
    const a0 = cx0(i);
    const a1 = cx1(i);
    const b0 = cz0(i);
    const b1 = cz1(i);
    for (let cz = b0; cz <= b1; cz++) for (let cx = a0; cx <= a1; cx++) cellCount[cz * nx + cx + 1]++;
  }
  for (let c = 1; c <= nx * nz; c++) cellCount[c] += cellCount[c - 1];
  const cellStart = cellCount; // prefix sums
  const fill = new Uint32Array(nx * nz);
  const items = new Uint32Array(cellStart[nx * nz]);
  for (let i = 0; i < count; i++) {
    if (skip?.[i] || len[i] < 3) continue;
    const a0 = cx0(i);
    const a1 = cx1(i);
    const b0 = cz0(i);
    const b1 = cz1(i);
    for (let cz = b0; cz <= b1; cz++) {
      for (let cx = a0; cx <= a1; cx++) {
        const c = cz * nx + cx;
        items[cellStart[c] + fill[c]++] = i;
      }
    }
  }

  /** Index of the first building hit by the sphere, or -1. */
  function query(x, y, z, r) {
    if (y - r > maxTop) return -1;
    const qa0 = Math.floor((x - r - minX) * inv);
    const qa1 = Math.floor((x + r - minX) * inv);
    const qb0 = Math.floor((z - r - minZ) * inv);
    const qb1 = Math.floor((z + r - minZ) * inv);
    if (qa1 < 0 || qb1 < 0 || qa0 >= nx || qb0 >= nz) return -1;
    const a0 = qa0 < 0 ? 0 : qa0;
    const b0 = qb0 < 0 ? 0 : qb0;
    const a1 = qa1 >= nx ? nx - 1 : qa1;
    const b1 = qb1 >= nz ? nz - 1 : qb1;
    for (let cz = b0; cz <= b1; cz++) {
      for (let cx = a0; cx <= a1; cx++) {
        const c = cz * nx + cx;
        for (let k = cellStart[c], e = cellStart[c + 1]; k < e; k++) {
          const i = items[k];
          if (y - r > top[i] || y + r < base[i]) continue;
          const o = i * 4;
          if (x + r < bb[o] || x - r > bb[o + 2] || z + r < bb[o + 1] || z - r > bb[o + 3]) continue;
          if (circleHitsPolygon(x, z, r, xs, zs, start[i], len[i])) return i;
        }
      }
    }
    return -1;
  }

  return {
    name: 'buildings',
    maxTop,
    cells: nx * nz,
    count: items.length,
    query,
    test(x, y, z, r) {
      const i = query(x, y, z, r);
      if (i < 0) return null;
      return hitFor ? hitFor(i) : HIT;
    },
  };
}
