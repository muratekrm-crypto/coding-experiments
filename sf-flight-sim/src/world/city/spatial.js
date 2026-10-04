// Pure geometry helpers + the building spatial grid used for obstacle queries.
// No three.js here: shared by the main thread, the worker and the unit tests.

/**
 * Even-odd point-in-polygon on a flat [x0, z0, x1, z1, …] array, vertices [start, end) (vertex indices).
 * The ring may or may not repeat its first vertex.
 */
export function pointInRing(xz, start, end, x, z) {
  let inside = false;
  for (let i = start, j = end - 1; i < end; j = i++) {
    const xi = xz[2 * i];
    const zi = xz[2 * i + 1];
    const xj = xz[2 * j];
    const zj = xz[2 * j + 1];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

/** Point-in-polygon for [[x, z], …] arrays (exclusion polygons). */
export function pointInPolygon(poly, x, z) {
  let inside = false;
  const n = poly.length;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = poly[i][0];
    const zi = poly[i][1];
    const xj = poly[j][0];
    const zj = poly[j][1];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

/**
 * Coarse CSR index of buildings by bounding box (each building listed in every cell its bbox
 * touches): { cell, nx, nz, minX, minZ, start, items }. Used by the exclusion pass; pure typed
 * arrays so the decode worker can build and transfer it.
 */
export function buildBBoxIndex(B, cell = 250) {
  const n = B.count;
  const bb = B.bbox;
  let minX = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxZ = -Infinity;
  for (let i = 0; i < n; i++) {
    if (bb[4 * i] < minX) minX = bb[4 * i];
    if (bb[4 * i + 1] < minZ) minZ = bb[4 * i + 1];
    if (bb[4 * i + 2] > maxX) maxX = bb[4 * i + 2];
    if (bb[4 * i + 3] > maxZ) maxZ = bb[4 * i + 3];
  }
  if (!n) minX = minZ = maxX = maxZ = 0;
  const nx = Math.max(1, Math.ceil((maxX - minX) / cell) + 1);
  const nz = Math.max(1, Math.ceil((maxZ - minZ) / cell) + 1);
  const inv = 1 / cell;
  const start = new Uint32Array(nx * nz + 1);
  for (let i = 0; i < n; i++) {
    const x0 = ((bb[4 * i] - minX) * inv) | 0;
    const z0 = ((bb[4 * i + 1] - minZ) * inv) | 0;
    const x1 = ((bb[4 * i + 2] - minX) * inv) | 0;
    const z1 = ((bb[4 * i + 3] - minZ) * inv) | 0;
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) start[z * nx + x + 1]++;
  }
  for (let c = 0; c < nx * nz; c++) start[c + 1] += start[c];
  const items = new Uint32Array(start[nx * nz]);
  const fill = start.slice(0, nx * nz);
  for (let i = 0; i < n; i++) {
    const x0 = ((bb[4 * i] - minX) * inv) | 0;
    const z0 = ((bb[4 * i + 1] - minZ) * inv) | 0;
    const x1 = ((bb[4 * i + 2] - minX) * inv) | 0;
    const z1 = ((bb[4 * i + 3] - minZ) * inv) | 0;
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) items[fill[z * nx + x]++] = i;
  }
  return { cell, nx, nz, minX, minZ, start, items };
}

/** Squared distance from (x, z) to the closest edge of a flat ring. */
export function ringDistSq(xz, start, end, x, z) {
  let best = Infinity;
  for (let i = start, j = end - 1; i < end; j = i++) {
    const ax = xz[2 * j];
    const az = xz[2 * j + 1];
    const dx = xz[2 * i] - ax;
    const dz = xz[2 * i + 1] - az;
    const len = dx * dx + dz * dz;
    let t = len > 0 ? ((x - ax) * dx + (z - az) * dz) / len : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const ex = ax + t * dx - x;
    const ez = az + t * dz - z;
    const d = ex * ex + ez * ez;
    if (d < best) best = d;
  }
  return best;
}

/** Signed area of a flat ring (positive = counter-clockwise in a +X right / +Z down frame seen from above, i.e. clockwise on a map). */
export function ringSignedArea(xz, start, end) {
  let a = 0;
  for (let i = start, j = end - 1; i < end; j = i++) a += xz[2 * j] * xz[2 * i + 1] - xz[2 * i] * xz[2 * j + 1];
  return a / 2;
}

/**
 * Uniform grid over building bounding boxes (CSR layout) + obstacle tests.
 * `B` is the normalised building set (see data.js): { count, ringStart, xz, height, bbox }.
 * `getBase(i)` returns the building's base height (lazily computed & cached by the caller).
 */
export class BuildingGrid {
  /**
   * @param {object} B normalised buildings
   * @param {{minX:number,minZ:number,maxX:number,maxZ:number}} bounds
   * @param {number} cell cell size (m)
   * @param {(i:number)=>number} getBase
   */
  constructor(B, bounds, cell, getBase) {
    this.B = B;
    this.cell = cell;
    this.minX = bounds.minX;
    this.minZ = bounds.minZ;
    this.nx = Math.max(1, Math.ceil((bounds.maxX - bounds.minX) / cell));
    this.nz = Math.max(1, Math.ceil((bounds.maxZ - bounds.minZ) / cell));
    this.getBase = getBase;
    const ncell = this.nx * this.nz;
    const counts = new Uint32Array(ncell + 1);
    const bb = B.bbox;
    const inv = 1 / cell;
    const cx0 = (i) => Math.max(0, Math.min(this.nx - 1, Math.floor((bb[4 * i] - this.minX) * inv)));
    const cz0 = (i) => Math.max(0, Math.min(this.nz - 1, Math.floor((bb[4 * i + 1] - this.minZ) * inv)));
    const cx1 = (i) => Math.max(0, Math.min(this.nx - 1, Math.floor((bb[4 * i + 2] - this.minX) * inv)));
    const cz1 = (i) => Math.max(0, Math.min(this.nz - 1, Math.floor((bb[4 * i + 3] - this.minZ) * inv)));
    const skip = B.excluded;
    for (let i = 0; i < B.count; i++) {
      if (skip && skip[i]) continue;
      const a = cx0(i);
      const b = cx1(i);
      const c = cz0(i);
      const d = cz1(i);
      for (let z = c; z <= d; z++) for (let x = a; x <= b; x++) counts[z * this.nx + x + 1]++;
    }
    for (let k = 0; k < ncell; k++) counts[k + 1] += counts[k];
    const items = new Uint32Array(counts[ncell]);
    const fill = counts.slice(0, ncell);
    for (let i = 0; i < B.count; i++) {
      if (skip && skip[i]) continue;
      const a = cx0(i);
      const b = cx1(i);
      const c = cz0(i);
      const d = cz1(i);
      for (let z = c; z <= d; z++) for (let x = a; x <= b; x++) items[fill[z * this.nx + x]++] = i;
    }
    this.start = counts;
    this.items = items;
    // per-cell max building top (m MSL); NaN = not computed yet (needs base heights → lazy)
    this.cellTop = new Float32Array(ncell).fill(NaN);
  }

  /** Removes buildings (by index set/predicate) from the grid, e.g. late exclusions. */
  remove(pred) {
    const { start, items } = this;
    for (let c = 0; c < start.length - 1; c++) {
      for (let k = start[c]; k < start[c + 1]; k++) if (items[k] !== 0xffffffff && pred(items[k])) items[k] = 0xffffffff;
    }
    this.cellTop.fill(NaN);
  }

  _cellTop(c) {
    let t = this.cellTop[c];
    if (t === t) return t; // not NaN
    t = -Infinity;
    const { B, items } = this;
    for (let k = this.start[c]; k < this.start[c + 1]; k++) {
      const i = items[k];
      if (i === 0xffffffff) continue;
      const top = this.getBase(i) + B.height[i];
      if (top > t) t = top;
    }
    this.cellTop[c] = t;
    return t;
  }

  /** Index of a building whose footprint (grown by `pad` m) contains (x, z), ignoring heights; or -1. */
  footprintAt(x, z, pad = 0) {
    const cx = Math.floor((x - this.minX) / this.cell);
    const cz = Math.floor((z - this.minZ) / this.cell);
    if (cx < 0 || cz < 0 || cx >= this.nx || cz >= this.nz) return -1;
    const c = cz * this.nx + cx;
    const { B, items } = this;
    const bb = B.bbox;
    for (let k = this.start[c]; k < this.start[c + 1]; k++) {
      const i = items[k];
      if (i === 0xffffffff) continue;
      if (x + pad < bb[4 * i] || x - pad > bb[4 * i + 2] || z + pad < bb[4 * i + 1] || z - pad > bb[4 * i + 3]) continue;
      const s = B.ringStart[i];
      const e = B.ringStart[i + 1];
      if (pointInRing(B.xz, s, e, x, z)) return i;
      if (pad > 0 && ringDistSq(B.xz, s, e, x, z) < pad * pad) return i;
    }
    return -1;
  }

  /**
   * First building intersecting a sphere at (x, y, z) radius r, or -1.
   * Fast path: one cell lookup + a cached max-top compare (aircraft are almost always above the roofs).
   */
  query(x, y, z, r) {
    const inv = 1 / this.cell;
    const fx0 = Math.floor((x - r - this.minX) * inv);
    const fx1 = Math.floor((x + r - this.minX) * inv);
    const fz0 = Math.floor((z - r - this.minZ) * inv);
    const fz1 = Math.floor((z + r - this.minZ) * inv);
    if (fx1 < 0 || fz1 < 0 || fx0 >= this.nx || fz0 >= this.nz) return -1;
    const { B, items } = this;
    const bb = B.bbox;
    for (let cz = Math.max(0, fz0); cz <= Math.min(this.nz - 1, fz1); cz++) {
      for (let cx = Math.max(0, fx0); cx <= Math.min(this.nx - 1, fx1); cx++) {
        const c = cz * this.nx + cx;
        if (this.start[c] === this.start[c + 1]) continue;
        if (y - r > this._cellTop(c)) continue;
        for (let k = this.start[c]; k < this.start[c + 1]; k++) {
          const i = items[k];
          if (i === 0xffffffff) continue;
          if (x + r < bb[4 * i] || x - r > bb[4 * i + 2] || z + r < bb[4 * i + 1] || z - r > bb[4 * i + 3]) continue;
          const base = this.getBase(i);
          if (y - r > base + B.height[i] || y + r < base) continue;
          const s = B.ringStart[i];
          const e = B.ringStart[i + 1];
          if (pointInRing(B.xz, s, e, x, z)) return i;
          if (r > 0 && ringDistSq(B.xz, s, e, x, z) < r * r) return i;
        }
      }
    }
    return -1;
  }
}
