// Building obstacle provider for ctx.world.addObstacle(): a uniform grid (CSR layout) over the
// building footprints; a query tests only the few cells the sphere touches, rejects by height,
// then by bounding box, then does an exact point-in-polygon / edge-distance test.
// Typical query: well under 1 µs (see obstacles.test.js).
import { pointInRing, distSqPointRing } from './geom2d.js';

/**
 * @param {object} b building arrays: { count, xs, zs, start, length }
 * @param {object} o
 * @param {Float32Array} o.base  per building: bottom (m MSL); may be refined later in place
 * @param {Float32Array} o.top   per building: roof (m MSL); may be refined later in place
 * @param {Uint8Array} [o.skip]  per building: 1 = not an obstacle (excluded / no geometry)
 * @param {(i:number)=>string|undefined} [o.nameOf] human label of building i
 * @param {number} [o.cellSize=64]
 * @param {Float32Array} [o.bbox] precomputed per-building [minX, maxX, minZ, maxZ]
 * @param {(i:number)=>void} [o.ensure] called before building i's base/top are read (lazy heights)
 */
export function createObstacleGrid(b, { base, top, skip = null, nameOf = () => undefined, cellSize = 64, bbox = null, ensure = null }) {
  const n = b.count;
  const haveBox = !!bbox;
  bbox ??= new Float32Array(n * 4); // minX, maxX, minZ, maxZ
  let gMinX = Infinity;
  let gMaxX = -Infinity;
  let gMinZ = Infinity;
  let gMaxZ = -Infinity;
  for (let i = 0; i < n; i++) {
    if (!haveBox) {
      let minX = Infinity;
      let maxX = -Infinity;
      let minZ = Infinity;
      let maxZ = -Infinity;
      const s = b.start[i];
      for (let k = s, e = s + b.length[i]; k < e; k++) {
        const x = b.xs[k];
        const z = b.zs[k];
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (z < minZ) minZ = z;
        if (z > maxZ) maxZ = z;
      }
      bbox[4 * i] = minX;
      bbox[4 * i + 1] = maxX;
      bbox[4 * i + 2] = minZ;
      bbox[4 * i + 3] = maxZ;
    }
    const minX = bbox[4 * i];
    const maxX = bbox[4 * i + 1];
    const minZ = bbox[4 * i + 2];
    const maxZ = bbox[4 * i + 3];
    if (skip && skip[i]) continue;
    if (minX < gMinX) gMinX = minX;
    if (maxX > gMaxX) gMaxX = maxX;
    if (minZ < gMinZ) gMinZ = minZ;
    if (maxZ > gMaxZ) gMaxZ = maxZ;
  }
  if (!(gMaxX > gMinX)) {
    gMinX = gMinZ = 0;
    gMaxX = gMaxZ = 1;
  }
  const nx = Math.max(1, Math.ceil((gMaxX - gMinX) / cellSize));
  const nz = Math.max(1, Math.ceil((gMaxZ - gMinZ) / cellSize));
  const inv = 1 / cellSize;
  const cellStart = new Uint32Array(nx * nz + 1);
  const clampX = (v) => (v < 0 ? 0 : v >= nx ? nx - 1 : v);
  const clampZ = (v) => (v < 0 ? 0 : v >= nz ? nz - 1 : v);
  const forCells = (i, fn) => {
    const x0 = clampX(Math.floor((bbox[4 * i] - gMinX) * inv));
    const x1 = clampX(Math.floor((bbox[4 * i + 1] - gMinX) * inv));
    const z0 = clampZ(Math.floor((bbox[4 * i + 2] - gMinZ) * inv));
    const z1 = clampZ(Math.floor((bbox[4 * i + 3] - gMinZ) * inv));
    for (let cz = z0; cz <= z1; cz++) for (let cx = x0; cx <= x1; cx++) fn(cz * nx + cx);
  };
  for (let i = 0; i < n; i++) {
    if (skip && skip[i]) continue;
    forCells(i, (c) => cellStart[c + 1]++);
  }
  for (let c = 0; c < nx * nz; c++) cellStart[c + 1] += cellStart[c];
  const items = new Uint32Array(cellStart[nx * nz]);
  const fill = cellStart.slice(0, nx * nz);
  for (let i = 0; i < n; i++) {
    if (skip && skip[i]) continue;
    forCells(i, (c) => (items[fill[c]++] = i));
  }

  const { xs, zs, start, length } = b;
  const hit = (i) => ({ name: 'building', label: nameOf(i) || undefined, index: i });

  /** First building (index) the sphere intersects, or -1. */
  function query(x, y, z, r) {
    const x0 = Math.floor((x - r - gMinX) * inv);
    const x1 = Math.floor((x + r - gMinX) * inv);
    const z0 = Math.floor((z - r - gMinZ) * inv);
    const z1 = Math.floor((z + r - gMinZ) * inv);
    if (x1 < 0 || z1 < 0 || x0 >= nx || z0 >= nz) return -1;
    const r2 = r * r;
    for (let cz = z0 < 0 ? 0 : z0, ez = z1 >= nz ? nz - 1 : z1; cz <= ez; cz++) {
      for (let cx = x0 < 0 ? 0 : x0, ex = x1 >= nx ? nx - 1 : x1; cx <= ex; cx++) {
        const c = cz * nx + cx;
        for (let k = cellStart[c], e = cellStart[c + 1]; k < e; k++) {
          const i = items[k];
          const o = 4 * i;
          if (x + r < bbox[o] || x - r > bbox[o + 1] || z + r < bbox[o + 2] || z - r > bbox[o + 3]) continue;
          if (ensure) ensure(i);
          const t = top[i];
          const bt = base[i];
          const dy = y > t ? y - t : y < bt ? bt - y : 0;
          if (dy > r) continue;
          const s = start[i];
          const len = length[i];
          if (pointInRing(x, z, xs, zs, s, len)) return i;
          const rh2 = r2 - dy * dy;
          if (rh2 > 0 && distSqPointRing(x, z, xs, zs, s, len) <= rh2) return i;
        }
      }
    }
    return -1;
  }

  return {
    name: 'city-buildings',
    query,
    /** world.addObstacle() provider API */
    test(x, y, z, r) {
      const i = query(x, y, z, r);
      return i < 0 ? null : hit(i);
    },
    stats: { cells: nx * nz, items: items.length, cellSize },
  };
}
