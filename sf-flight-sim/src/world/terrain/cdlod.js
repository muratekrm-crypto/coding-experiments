// CDLOD quadtree (Strugar 2009, "Continuous Distance-Dependent Level of Detail"): every frame the
// quadtree is walked from the root and a list of nodes is selected, each drawn with ONE shared
// N x N grid mesh (instanced: a single draw call). Vertices morph smoothly toward the next coarser
// grid as their distance approaches the node's LOD range, so adjacent nodes (whose levels differ by
// at most one) always meet exactly: no cracks, no popping, no skirts.
//
// Pure JS (no three.js) so the selection and the morph can be unit-tested in Node. The GLSL twin of
// morphVertex() lives in shaders.js — keep them identical.

export const LOD_DEFAULTS = Object.freeze({
  rootX: -262144, // quadtree root: 524 km square centred on the origin (FAR data spans +-123 km)
  rootZ: -262144,
  rootSize: 524288,
  leafSize: 128, // finest node (m); with N = 32 the finest vertex spacing is 4 m
  gridN: 32,
  rangeFactor: 3, // LOD range of level L = rangeFactor * nodeSize(L)
  morphRatio: 0.3, // morph over the last 30 % of each range
  maxNodes: 2048,
});

/**
 * @param {object} [opts] see LOD_DEFAULTS, plus
 *   bounds(x0, z0, size, out) -> out = [minY, maxY] conservative height range of the node area
 */
export function createLodSelector(opts = {}) {
  const o = { ...LOD_DEFAULTS, ...opts };
  const { rootX, rootZ, rootSize, leafSize, gridN: N, rangeFactor, morphRatio, maxNodes } = o;
  const bounds = o.bounds ?? ((x, z, s, out) => ((out[0] = 0), (out[1] = 0), out));
  const top = Math.round(Math.log2(rootSize / leafSize));
  const ranges = new Float64Array(top + 1);
  const morphStart = new Float64Array(top + 1);
  const morphEnd = new Float64Array(top + 1);
  for (let L = 0; L <= top; L++) {
    ranges[L] = L === top ? Infinity : rangeFactor * leafSize * 2 ** L;
    if (L === top) {
      morphStart[L] = 1e30;
      morphEnd[L] = 2e30;
    } else {
      const prev = L > 0 ? ranges[L - 1] : 0;
      morphEnd[L] = ranges[L];
      morphStart[L] = ranges[L] - morphRatio * (ranges[L] - prev);
    }
  }

  /** Per node: [x0, z0, size, sigma, morphStart, morphEnd, level, half]. `half` = 1: a quadrant of a
   *  level-L node drawn at level L's vertex spacing (sigma = 2 * size / N) with the (N/2)² mesh. */
  const nodes = new Float32Array(maxNodes * 8);
  let count = 0;
  let halfCount = 0;
  let overflow = 0;
  let visited = 0;
  let cx = 0;
  let cy = 0;
  let cz = 0;
  let planes = null;
  const mm = [0, 0];

  function sphereHits(r, x0, z0, size, y0, y1) {
    if (r === Infinity) return true;
    const dx = cx < x0 ? x0 - cx : cx > x0 + size ? cx - x0 - size : 0;
    const dz = cz < z0 ? z0 - cz : cz > z0 + size ? cz - z0 - size : 0;
    const dy = cy < y0 ? y0 - cy : cy > y1 ? cy - y1 : 0;
    return dx * dx + dy * dy + dz * dz <= r * r;
  }

  function inFrustum(x0, z0, size, y0, y1) {
    if (!planes) return true;
    for (let i = 0; i < planes.length; i++) {
      const p = planes[i];
      const n = p.normal;
      const px = n.x > 0 ? x0 + size : x0;
      const py = n.y > 0 ? y1 : y0;
      const pz = n.z > 0 ? z0 + size : z0;
      if (n.x * px + n.y * py + n.z * pz + p.constant < 0) return false;
    }
    return true;
  }

  function emit(x0, z0, size, sigma, L, half) {
    if (count >= maxNodes) {
      overflow++;
      return;
    }
    const k = count * 8;
    nodes[k] = x0;
    nodes[k + 1] = z0;
    nodes[k + 2] = size;
    nodes[k + 3] = sigma;
    nodes[k + 4] = morphStart[L];
    nodes[k + 5] = morphEnd[L];
    nodes[k + 6] = L;
    nodes[k + 7] = half;
    if (half) halfCount++;
    count++;
  }

  function visit(L, x0, z0, size) {
    visited++;
    bounds(x0, z0, size, mm);
    const y0 = mm[0];
    const y1 = mm[1];
    if (!sphereHits(ranges[L], x0, z0, size, y0, y1)) return false;
    if (!inFrustum(x0, z0, size, y0, y1)) return true; // in range but invisible: handled
    if (L === 0 || !sphereHits(ranges[L - 1], x0, z0, size, y0, y1)) {
      emit(x0, z0, size, size / N, L, 0);
      return true;
    }
    const h = size / 2;
    for (let q = 0; q < 4; q++) {
      const qx = x0 + (q & 1) * h;
      const qz = z0 + (q >> 1) * h;
      if (!visit(L - 1, qx, qz, h)) {
        // the child is out of its own range: draw that quadrant at THIS level's density/morph
        bounds(qx, qz, h, mm);
        if (inFrustum(qx, qz, h, mm[0], mm[1])) emit(qx, qz, h, size / N, L, 1);
      }
    }
    return true;
  }

  return {
    nodes,
    ranges,
    morphStart,
    morphEnd,
    top,
    gridN: N,
    rootX,
    rootZ,
    rootSize,
    get count() {
      return count;
    },
    /** nodes drawn with the half-density mesh (quadrants of a node whose child is out of range) */
    get halfCount() {
      return halfCount;
    },
    get overflow() {
      return overflow;
    },
    get visited() {
      return visited;
    },
    /**
     * Selects the node list for a camera at (x, y, z).
     * @param {{normal:{x:number,y:number,z:number}, constant:number}[]|null} frustumPlanes null = no culling
     * @returns {number} node count
     */
    select(x, y, z, frustumPlanes = null) {
      cx = x;
      cy = y;
      cz = z;
      planes = frustumPlanes;
      count = 0;
      halfCount = 0;
      overflow = 0;
      visited = 0;
      visit(top, rootX, rootZ, rootSize);
      return count;
    },
  };
}

/**
 * JS twin of the vertex shader morph (shaders.js). Grid vertex (gx, gz) in 0..N of node record k.
 * @param {Float32Array} nodes selector.nodes
 * @param {number} k node index
 * @param {(x:number, z:number) => number} heightFn
 * @returns {{x:number,y:number,z:number,k:number}}
 */
export function morphVertex(nodes, k, gx, gz, N, cam, heightFn, rootX, rootZ, out = { x: 0, y: 0, z: 0, k: 0 }) {
  const o = k * 8;
  const x0 = nodes[o];
  const z0 = nodes[o + 1];
  const size = nodes[o + 2];
  const sigma = nodes[o + 3];
  const ms = nodes[o + 4];
  const me = nodes[o + 5];
  // Math.fround mimics the GPU's float32 arithmetic for the lattice snap
  const px = Math.fround(x0 + Math.fround((gx / N) * size));
  const pz = Math.fround(z0 + Math.fround((gz / N) * size));
  const ix = Math.floor(Math.fround((px - rootX) / sigma) + 0.25);
  const iz = Math.floor(Math.fround((pz - rootZ) / sigma) + 0.25);
  const ex = rootX + ix * sigma;
  const ez = rootZ + iz * sigma;
  const h = heightFn(ex, ez);
  const d = Math.hypot(ex - cam.x, h - cam.y, ez - cam.z);
  let m = (d - ms) / (me - ms);
  m = m < 0 ? 0 : m > 1 ? 1 : m;
  out.x = ex - (ix & 1) * sigma * m;
  out.z = ez - (iz & 1) * sigma * m;
  out.y = heightFn(out.x, out.z);
  out.k = m;
  return out;
}
