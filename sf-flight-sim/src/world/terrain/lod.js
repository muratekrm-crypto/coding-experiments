// CDLOD (Strugar 2009) quadtree selection for the terrain mesh. Pure JS (unit-testable).
//
// Level L has vertex spacing s_L = SPACING0 * 2^L; a node is NODE_QUADS x NODE_QUADS quads
// (size S_L = NODE_QUADS * s_L) and is drawn as up to four QUADRANT instances of
// (NODE_QUADS/2)^2 quads — one shared grid geometry, one instanced draw call.
// Node lattices are anchored at x = z = 0, so every level's vertices sit on multiples of s_L and
// line up with the data lattices (7.5 m HI, 30 m BASE, 240 m FAR).
//
// Crack-free: a node of level L is selected only where its AABB meets the sphere of radius
// range[L]; the neighbour of level L+1 lies entirely beyond range[L], where the vertex shader has
// fully morphed L's odd vertices onto the L+1 lattice (morphEnd[L] < range[L]). The morph band is
// placed so that a level-L node never reaches its coarser neighbour's morph start
// (checked by validateRanges()).

export const SPACING0 = 7.5;
export const NODE_QUADS = 32;
export const QUAD_QUADS = NODE_QUADS / 2; // quads per instance side
export const MAX_LEVELS = 12;

/**
 * Conservative min/max height pyramid over 240 m cells (= level-0 node size) aligned to x = z = 0.
 * Every data sample updates each cell whose closed rectangle contains it, so any bilinear height
 * inside a cell lies within the cell's [min, max]. Returns plain typed arrays (worker-transferable);
 * wrap with createMinMaxQuery().
 * @param {import('./data.js').Grid[]} grids finest first; the coarsest defines the extent
 */
export function buildMinMaxLevels(grids, cell = SPACING0 * NODE_QUADS) {
  const far = grids[grids.length - 1];
  const cx0 = Math.floor(far.x0 / cell) * cell;
  const cz0 = Math.floor(far.z0 / cell) * cell;
  const ncx = Math.max(1, Math.ceil((far.x0 + (far.nx - 1) * far.dx - cx0) / cell));
  const ncz = Math.max(1, Math.ceil((far.z0 + (far.nz - 1) * far.dx - cz0) / cell));
  const mn = new Float32Array(ncx * ncz).fill(Infinity);
  const mx = new Float32Array(ncx * ncz).fill(-Infinity);

  for (const g of grids) {
    // Columns of samples per cell column: a sample on a cell border belongs to both neighbours.
    // Scanning contiguous row segments keeps the hot loop branch-light.
    const segStart = new Int32Array(ncx).fill(-1);
    const segEnd = new Int32Array(ncx).fill(-2);
    for (let c = 0; c < ncx; c++) {
      const xa = cx0 + c * cell;
      const xb = xa + cell;
      const i0 = Math.max(0, Math.ceil((xa - g.x0) / g.dx - 1e-9));
      const i1 = Math.min(g.nx - 1, Math.floor((xb - g.x0) / g.dx + 1e-9));
      if (i1 >= i0) {
        segStart[c] = i0;
        segEnd[c] = i1;
      }
    }
    const c0 = Math.max(0, Math.floor((g.x0 - cx0) / cell) - 1);
    const c1 = Math.min(ncx - 1, Math.floor((g.x0 + (g.nx - 1) * g.dx - cx0) / cell));
    const rowMin = new Float32Array(ncx);
    const rowMax = new Float32Array(ncx);
    for (let j = 0; j < g.nz; j++) {
      const f = (g.z0 + j * g.dx - cz0) / cell;
      const cj = Math.floor(f);
      const onZ = Math.abs(f - cj) < 1e-9;
      if (cj < -1 || cj > ncz) continue;
      const row = j * g.nx;
      const h = g.h;
      for (let c = c0; c <= c1; c++) {
        let lo = Infinity;
        let hi = -Infinity;
        const e = row + segEnd[c];
        for (let k = row + segStart[c]; k <= e; k++) {
          const v = h[k];
          if (v < lo) lo = v;
          if (v > hi) hi = v;
        }
        rowMin[c] = lo;
        rowMax[c] = hi;
      }
      for (let pass = 0; pass < (onZ ? 2 : 1); pass++) {
        const cr = cj - pass;
        if (cr < 0 || cr >= ncz) continue;
        const o = cr * ncx;
        for (let c = c0; c <= c1; c++) {
          if (rowMin[c] < mn[o + c]) mn[o + c] = rowMin[c];
          if (rowMax[c] > mx[o + c]) mx[o + c] = rowMax[c];
        }
      }
    }
  }
  // cells no sample touched (cannot happen inside the far grid, but stay safe)
  for (let k = 0; k < mn.length; k++) {
    if (mn[k] === Infinity) {
      mn[k] = -300;
      mx[k] = 3000;
    }
  }
  // pyramid
  const levels = [{ w: ncx, h: ncz, mn, mx }];
  while (levels[levels.length - 1].w > 1 || levels[levels.length - 1].h > 1) {
    const p = levels[levels.length - 1];
    const w = Math.ceil(p.w / 2);
    const h = Math.ceil(p.h / 2);
    const lmn = new Float32Array(w * h).fill(Infinity);
    const lmx = new Float32Array(w * h).fill(-Infinity);
    for (let j = 0; j < p.h; j++) {
      for (let i = 0; i < p.w; i++) {
        const s = j * p.w + i;
        const d = (j >> 1) * w + (i >> 1);
        if (p.mn[s] < lmn[d]) lmn[d] = p.mn[s];
        if (p.mx[s] > lmx[d]) lmx[d] = p.mx[s];
      }
    }
    levels.push({ w, h, mn: lmn, mx: lmx });
  }
  return { cell, cx0, cz0, ncx, ncz, levels };
}

/** Builds the pyramid and its query function in one go (tests, inline fallback). */
export function createMinMaxPyramid(grids, cell) {
  return createMinMaxQuery(buildMinMaxLevels(grids, cell));
}

/** Adds query(x0, z0, x1, z1, out) -> [min, max] to a pyramid built by buildMinMaxLevels(). */
export function createMinMaxQuery(data) {
  const { cell, cx0, cz0, ncx, ncz, levels } = data;
  const out2 = [0, 0];
  return {
    ...data,
    /**
     * Min/max height over the rectangle [x0, x1] x [z0, z1] (conservative; clamps to the data
     * extent, where heights are the clamped edge values). Returns `out` = [min, max].
     */
    query(x0, z0, x1, z1, out = out2) {
      let i0 = Math.floor((x0 - cx0) / cell);
      let i1 = Math.ceil((x1 - cx0) / cell) - 1;
      let j0 = Math.floor((z0 - cz0) / cell);
      let j1 = Math.ceil((z1 - cz0) / cell) - 1;
      i0 = Math.min(Math.max(i0, 0), ncx - 1);
      i1 = Math.min(Math.max(i1, 0), ncx - 1);
      j0 = Math.min(Math.max(j0, 0), ncz - 1);
      j1 = Math.min(Math.max(j1, 0), ncz - 1);
      let m = 0;
      while ((i1 >> m) - (i0 >> m) > 1 || (j1 >> m) - (j0 >> m) > 1) m++;
      const L = levels[Math.min(m, levels.length - 1)];
      let lo = Infinity;
      let hi = -Infinity;
      for (let j = j0 >> m; j <= j1 >> m; j++) {
        for (let i = i0 >> m; i <= i1 >> m; i++) {
          const k = j * L.w + i;
          if (L.mn[k] < lo) lo = L.mn[k];
          if (L.mx[k] > hi) hi = L.mx[k];
        }
      }
      out[0] = lo;
      out[1] = hi;
      return out;
    },
  };
}

/**
 * LOD distance ranges and morph bands.
 * @param {number} r0 range of level 0 (m): the finest (7.5 m) mesh is used up to r0
 * @param {number} levels number of levels
 * @param {number} morphFraction share of each level's distance band used for morphing
 */
export function createRanges(r0, levels, morphFraction = 0.3) {
  const range = new Float64Array(levels);
  const morphStart = new Float64Array(levels);
  const morphEnd = new Float64Array(levels);
  for (let L = 0; L < levels; L++) {
    range[L] = r0 * 2 ** L;
    const prev = L === 0 ? 0 : range[L - 1];
    morphEnd[L] = range[L] * 0.985;
    morphStart[L] = prev + (morphEnd[L] - prev) * (1 - morphFraction);
  }
  return { range, morphStart, morphEnd, levels };
}

/**
 * Largest height span inside any level-L node, from the min/max pyramid (max over 2x2 block groups,
 * which contain every node of that level whatever its alignment). Returns a function L -> metres.
 * Heights below `floor` are clamped: deep under the sea plane a hairline crack is invisible, and the
 * drop-offs next to coastal cliffs would otherwise dominate the bound.
 */
export function pyramidRelief(minmax, { floor = -30, region = null, reach = (L) => 3 * SPACING0 * NODE_QUADS * 2 ** L + 4000 * 2 ** L } = {}) {
  const cache = [];
  return (L) => {
    if (cache[L] !== undefined) return cache[L];
    const m = Math.min(L, minmax.levels.length - 1);
    const lv = minmax.levels[m];
    const bs = minmax.cell * 2 ** m; // block size at this pyramid level
    // only blocks a level-L node can occupy while the camera flies inside `region`
    let i0 = 0;
    let i1 = lv.w - 1;
    let j0 = 0;
    let j1 = lv.h - 1;
    if (region) {
      const r = reach(L);
      i0 = Math.max(0, Math.floor((region.minX - r - minmax.cx0) / bs));
      i1 = Math.min(lv.w - 1, Math.floor((region.maxX + r - minmax.cx0) / bs));
      j0 = Math.max(0, Math.floor((region.minZ - r - minmax.cz0) / bs));
      j1 = Math.min(lv.h - 1, Math.floor((region.maxZ + r - minmax.cz0) / bs));
    }
    let best = 0;
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        let lo = Infinity;
        let hi = -Infinity;
        for (let dj = 0; dj < 2 && j + dj < lv.h; dj++) {
          for (let di = 0; di < 2 && i + di < lv.w; di++) {
            const k = (j + dj) * lv.w + i + di;
            if (lv.mn[k] < lo) lo = lv.mn[k];
            if (lv.mx[k] > hi) hi = lv.mx[k];
          }
        }
        if (Math.max(hi, floor) - Math.max(lo, floor) > best) best = Math.max(hi, floor) - Math.max(lo, floor);
      }
    }
    return (cache[L] = best);
  };
}

/**
 * Checks the CDLOD crack-free condition: a level-L node selected at distance range[L] must lie fully
 * inside the non-morphing zone of level L+1 (farthest point <= morphStart[L+1]).
 * @param {(L:number)=>number} maxRelief largest height span inside one level-L node (m); see pyramidRelief()
 */
export function validateRanges(ranges, maxRelief = (L) => Math.min(300 * 2 ** L, 1500)) {
  const problems = [];
  for (let L = 0; L < ranges.levels - 1; L++) {
    const S = SPACING0 * NODE_QUADS * 2 ** L;
    const diag = Math.sqrt(2 * S * S + maxRelief(L) ** 2);
    if (ranges.range[L] + diag > ranges.morphStart[L + 1]) problems.push({ level: L, need: ranges.range[L] + diag, morphStart: ranges.morphStart[L + 1] });
  }
  return problems;
}

/**
 * The quadtree selector. `select()` fills `instances` (x0, z0, spacing, level per quadrant instance).
 */
export class CDLODSelector {
  /**
   * @param {{query:Function}} minmax pyramid from createMinMaxPyramid
   * @param {{minX:number,maxX:number,minZ:number,maxZ:number}} extent area that gets terrain
   * @param {{r0?:number, levels?:number, morphFraction?:number, maxInstances?:number}} [opts]
   */
  constructor(minmax, extent, { r0 = 640, levels = 11, morphFraction = 0.3, maxInstances = 4096 } = {}) {
    this.minmax = minmax;
    this.extent = extent;
    this.maxInstances = maxInstances;
    this.instances = new Float32Array(maxInstances * 4);
    this.count = 0;
    this.overflow = false;
    this.setRanges(r0, levels, morphFraction);
    this._mm = [0, 0];
    this._planes = null;
    this.stats = { nodesVisited: 0, instances: 0, perLevel: new Int32Array(MAX_LEVELS) };
  }

  setRanges(r0, levels = this.levels, morphFraction = 0.3) {
    this.levels = Math.min(levels, MAX_LEVELS);
    this.ranges = createRanges(r0, this.levels, morphFraction);
    this.r0 = r0;
    const top = this.levels - 1;
    const S = SPACING0 * NODE_QUADS * 2 ** top;
    const e = this.extent;
    this.roots = [];
    for (let iz = Math.floor(e.minZ / S); iz * S < e.maxZ; iz++) {
      for (let ix = Math.floor(e.minX / S); ix * S < e.maxX; ix++) this.roots.push([ix * S, iz * S]);
    }
  }

  /**
   * @param {{x:number,y:number,z:number}} cam camera position (LOD centre)
   * @param {{normal:{x:number,y:number,z:number}, constant:number}[] | null} planes frustum planes (THREE.Frustum.planes) or null
   */
  select(cam, planes = null) {
    this.count = 0;
    this.overflow = false;
    this._planes = planes;
    this.stats.nodesVisited = 0;
    this.stats.perLevel.fill(0);
    this._cx = cam.x;
    this._cy = cam.y;
    this._cz = cam.z;
    const top = this.levels - 1;
    const S = SPACING0 * NODE_QUADS * 2 ** top;
    for (const [x0, z0] of this.roots) {
      if (!this._node(x0, z0, S, top)) this._addNode(x0, z0, S, top, 15); // beyond every range: coarsest
    }
    this.stats.instances = this.count;
    return this.count;
  }

  /** Distance² from the camera to an AABB. */
  _dist2(x0, z0, S, ymin, ymax) {
    const dx = this._cx < x0 ? x0 - this._cx : this._cx > x0 + S ? this._cx - x0 - S : 0;
    const dz = this._cz < z0 ? z0 - this._cz : this._cz > z0 + S ? this._cz - z0 - S : 0;
    const dy = this._cy < ymin ? ymin - this._cy : this._cy > ymax ? this._cy - ymax : 0;
    return dx * dx + dy * dy + dz * dz;
  }

  _visible(x0, z0, S, ymin, ymax) {
    const planes = this._planes;
    if (!planes) return true;
    for (let p = 0; p < planes.length; p++) {
      const n = planes[p].normal;
      // p-vertex: the AABB corner furthest along the plane normal
      const px = n.x > 0 ? x0 + S : x0;
      const py = n.y > 0 ? ymax : ymin;
      const pz = n.z > 0 ? z0 + S : z0;
      if (n.x * px + n.y * py + n.z * pz + planes[p].constant < 0) return false;
    }
    return true;
  }

  /** Returns false when the node is out of its LOD range (the parent must cover its area). */
  _node(x0, z0, S, L) {
    this.stats.nodesVisited++;
    const e = this.extent;
    if (x0 >= e.maxX || z0 >= e.maxZ || x0 + S <= e.minX || z0 + S <= e.minZ) return true; // no terrain here
    const mm = this.minmax.query(x0, z0, x0 + S, z0 + S, this._mm);
    const ymin = mm[0];
    const ymax = mm[1];
    const r = this.ranges.range[L];
    const d2 = this._dist2(x0, z0, S, ymin, ymax);
    if (d2 > r * r) return false;
    if (!this._visible(x0, z0, S, ymin, ymax)) return true;
    if (L === 0) {
      this._addNode(x0, z0, S, 0, 15);
      return true;
    }
    const rc = this.ranges.range[L - 1];
    if (d2 > rc * rc) {
      this._addNode(x0, z0, S, L, 15);
      return true;
    }
    const h = S / 2;
    let mask = 0;
    if (!this._node(x0, z0, h, L - 1)) mask |= 1;
    if (!this._node(x0 + h, z0, h, L - 1)) mask |= 2;
    if (!this._node(x0, z0 + h, h, L - 1)) mask |= 4;
    if (!this._node(x0 + h, z0 + h, h, L - 1)) mask |= 8;
    if (mask) this._addNode(x0, z0, S, L, mask);
    return true;
  }

  /** Adds the quadrants of a node given by `mask` (bit0 NW, bit1 NE, bit2 SW, bit3 SE). */
  _addNode(x0, z0, S, L, mask) {
    const h = S / 2;
    const spacing = SPACING0 * 2 ** L;
    for (let q = 0; q < 4; q++) {
      if (!(mask & (1 << q))) continue;
      const qx = x0 + (q & 1 ? h : 0);
      const qz = z0 + (q & 2 ? h : 0);
      if (this._planes) {
        const mm = this.minmax.query(qx, qz, qx + h, qz + h, this._mm);
        if (!this._visible(qx, qz, h, mm[0], mm[1])) continue;
      }
      if (this.count >= this.maxInstances) {
        this.overflow = true;
        return;
      }
      const o = this.count * 4;
      this.instances[o] = qx;
      this.instances[o + 1] = qz;
      this.instances[o + 2] = spacing;
      this.instances[o + 3] = L;
      this.count++;
      this.stats.perLevel[L]++;
    }
  }
}
