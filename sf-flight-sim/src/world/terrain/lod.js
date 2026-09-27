// CDLOD terrain (Strugar 2009) on the GPU: one instanced grid patch drawn for every selected quadtree
// quadrant in a single draw call. Heights are fetched in the vertex shader (texelFetch on the float
// height grids — identical formula to data.js getHeight), vertices geomorph towards the next coarser
// level near the edge of their LOD range, so there is no popping and no cracks (skirts as backup).
import * as THREE from 'three';

export const PATCH = 32; // quads per instance side (a quadtree node = 2 x 2 instances = 64 x 64 quads)
export const ROOT_LEVEL = 8; // level-0 spacing * 64 * 2^8 ~ 246 km: the far grid
const MAX_INSTANCES = 2048;

/**
 * Instanced grid patch: (PATCH+1)^2 vertices + a skirt ring. position = (gridX, skirtFlag, gridZ).
 */
export function createPatchGeometry(n = PATCH) {
  const verts = [];
  const idx = [];
  const v = (i, j, skirt) => {
    verts.push(i, skirt, j);
    return verts.length / 3 - 1;
  };
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) v(i, j, 0);
  const g = (i, j) => j * (n + 1) + i;
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const a = g(i, j);
      const b = g(i, j + 1);
      const c = g(i + 1, j + 1);
      const d = g(i + 1, j);
      // alternate the diagonal (symmetric under morphing, nicer on ridges)
      if ((i + j) & 1) idx.push(a, b, d, b, c, d);
      else idx.push(a, b, c, a, c, d);
    }
  }
  // skirts: walk the border, each edge vertex gets a dropped twin; orient faces outward
  const border = [];
  for (let i = 0; i < n; i++) border.push([i, 0, 0, -1]); // north edge, outward -z
  for (let j = 0; j < n; j++) border.push([n, j, 1, 0]); // east edge
  for (let i = n; i > 0; i--) border.push([i, n, 0, 1]); // south edge
  for (let j = n; j > 0; j--) border.push([0, j, -1, 0]); // west edge
  const skirtIndex = new Map();
  const skirtOf = (i, j) => {
    const key = j * (n + 1) + i;
    if (!skirtIndex.has(key)) skirtIndex.set(key, v(i, j, 1));
    return skirtIndex.get(key);
  };
  const step = [
    [1, 0],
    [0, 1],
    [-1, 0],
    [0, -1],
  ];
  for (let k = 0; k < border.length; k++) {
    const [i, j, ox, oz] = border[k];
    const [si, sj] = k < n ? step[0] : k < 2 * n ? step[1] : k < 3 * n ? step[2] : step[3];
    const e0 = g(i, j);
    const e1 = g(i + si, j + sj);
    const s0 = skirtOf(i, j);
    const s1 = skirtOf(i + si, j + sj);
    // triangle (e0, e1, s0): normal = (e1-e0) x (s0-e0); s0-e0 = (0,-1,0)
    // (sx,0,sz) x (0,-1,0) = (sz, 0, -sx) ; want dot with (ox,oz) > 0
    const outwardOk = sj * ox - si * oz > 0;
    if (outwardOk) idx.push(e0, e1, s0, e1, s1, s0);
    else idx.push(e0, s0, e1, e1, s0, s1);
  }
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setIndex(idx);
  const inst = new THREE.InstancedInterleavedBuffer(new Float32Array(MAX_INSTANCES * 8), 8, 1);
  inst.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('terrainA', new THREE.InterleavedBufferAttribute(inst, 4, 0));
  geo.setAttribute('terrainB', new THREE.InterleavedBufferAttribute(inst, 4, 4));
  geo.instanceCount = 0;
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e7);
  geo.boundingBox = new THREE.Box3(new THREE.Vector3(-1e7, -1e4, -1e7), new THREE.Vector3(1e7, 1e4, 1e7));
  geo.userData.trianglesPerPatch = idx.length / 3;
  geo.userData.instanceBuffer = inst;
  return geo;
}

/**
 * Min/max height pyramid for culling. Cell k of pyramid level L covers one instance patch of LOD
 * level L (= PATCH * 2^L level-0 quads). Built straight from the height grids (conservative).
 */
export function buildMinMaxPyramid(t, root) {
  const n0 = 1 << (ROOT_LEVEL + 1); // cells per side at level 0 (512)
  const cx = root.size0X; // level-0 patch size (m)
  const cz = root.size0Z;
  const mn = new Float32Array(n0 * n0).fill(Infinity);
  const mx = new Float32Array(n0 * n0).fill(-Infinity);
  for (const lv of [t.far, t.base, t.hi]) {
    const d = lv.data;
    for (let j = 0; j < lv.height; j++) {
      const cj = Math.floor((lv.minZ + j * lv.dz - root.minZ) / cz);
      if (cj < 0 || cj >= n0) continue;
      const row = j * lv.width;
      const rowC = cj * n0;
      for (let i = 0; i < lv.width; i++) {
        const ci = Math.floor((lv.minX + i * lv.dx - root.minX) / cx);
        if (ci < 0 || ci >= n0) continue;
        const h = d[row + i];
        const k = rowC + ci;
        if (h < mn[k]) mn[k] = h;
        if (h > mx[k]) mx[k] = h;
      }
    }
  }
  // dilate by one cell: samples on/near a cell border influence the neighbour's interpolation
  const dmn = new Float32Array(n0 * n0);
  const dmx = new Float32Array(n0 * n0);
  for (let j = 0; j < n0; j++) {
    for (let i = 0; i < n0; i++) {
      let a = Infinity;
      let b = -Infinity;
      for (let dj = -1; dj <= 1; dj++) {
        const jj = j + dj;
        if (jj < 0 || jj >= n0) continue;
        for (let di = -1; di <= 1; di++) {
          const ii = i + di;
          if (ii < 0 || ii >= n0) continue;
          const k = jj * n0 + ii;
          if (mn[k] < a) a = mn[k];
          if (mx[k] > b) b = mx[k];
        }
      }
      if (a === Infinity) {
        a = 0;
        b = 0;
      }
      dmn[j * n0 + i] = a - 1;
      dmx[j * n0 + i] = b + 1;
    }
  }
  const levels = [{ n: n0, min: dmn, max: dmx }];
  for (let L = 1; L <= ROOT_LEVEL + 1; L++) {
    const prev = levels[L - 1];
    const n = prev.n >> 1;
    const min = new Float32Array(n * n);
    const max = new Float32Array(n * n);
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        const k0 = 2 * j * prev.n + 2 * i;
        const k1 = k0 + prev.n;
        min[j * n + i] = Math.min(prev.min[k0], prev.min[k0 + 1], prev.min[k1], prev.min[k1 + 1]);
        max[j * n + i] = Math.max(prev.max[k0], prev.max[k0 + 1], prev.max[k1], prev.max[k1 + 1]);
      }
    }
    levels.push({ n, min, max });
  }
  return levels;
}

/**
 * Quadtree selection. Produces instance records (origin, spacing, morph range, skirt, level).
 */
export class CdlodSelector {
  /**
   * @param {object} t terrain data (far/base/hi levels)
   * @param {THREE.InstancedBufferGeometry} geometry patch geometry (instance buffer is written here)
   */
  constructor(t, geometry) {
    this.t = t;
    this.geometry = geometry;
    this.inst = geometry.userData.instanceBuffer;
    const s0x = t.hi.dx;
    const s0z = t.hi.dz;
    this.root = {
      minX: t.far.minX,
      minZ: t.far.minZ,
      s0X: s0x,
      s0Z: s0z,
      size0X: s0x * PATCH, // level-0 patch (instance) size
      size0Z: s0z * PATCH,
    };
    this.pyramid = buildMinMaxPyramid(t, this.root);
    this.rects = {
      hi: [t.hi.minX, t.hi.minZ, t.hi.maxX, t.hi.maxZ],
      base: [t.base.minX, t.base.minZ, t.base.maxX, t.base.maxZ],
    };
    this.setQuality('high');
    this.frustum = new THREE.Frustum();
    this._m = new THREE.Matrix4();
    this._box = new THREE.Box3();
    this.count = 0;
    this.cam = new THREE.Vector3();
    this.stats = { instances: 0, triangles: 0, byLevel: new Array(ROOT_LEVEL + 1).fill(0) };
  }

  /** 'low' | 'medium' | 'high' — scales LOD distances (triangle budget). */
  setQuality(q) {
    const k = q === 'low' ? 2.05 : q === 'medium' ? 2.3 : 2.6; // range / node size (>= ~2 for crack-free morphing)
    this.morphFrac = 0.3;
    this.ranges = [];
    for (let L = 0; L <= ROOT_LEVEL; L++) {
      const nodeSize = 2 * PATCH * this.root.s0X * 2 ** L;
      this.ranges.push(k * nodeSize);
    }
  }

  _minLevel(x0, z0, x1, z1) {
    const h = this.rects.hi;
    if (x1 >= h[0] && x0 <= h[2] && z1 >= h[1] && z0 <= h[3]) return 0;
    const b = this.rects.base;
    if (x1 >= b[0] && x0 <= b[2] && z1 >= b[1] && z0 <= b[3]) return 1;
    return 5; // far grid spacing = level-5 spacing
  }

  // AABB of pyramid cell (L, i, j) into this._box; returns false if outside the root
  _cellBox(L, i, j) {
    const p = this.pyramid[L];
    const sx = this.root.size0X * 2 ** L;
    const sz = this.root.size0Z * 2 ** L;
    const k = j * p.n + i;
    const b = this._box;
    b.min.set(this.root.minX + i * sx, p.min[k], this.root.minZ + j * sz);
    b.max.set(b.min.x + sx, p.max[k], b.min.z + sz);
    return b;
  }

  _dist2(b) {
    const c = this.cam;
    const dx = Math.max(b.min.x - c.x, 0, c.x - b.max.x);
    const dy = Math.max(b.min.y - c.y, 0, c.y - b.max.y);
    const dz = Math.max(b.min.z - c.z, 0, c.z - b.max.z);
    return dx * dx + dy * dy + dz * dz;
  }

  _emit(L, i, j) {
    // instance = pyramid cell (L, i, j) drawn at LOD L
    if (this.count >= MAX_INSTANCES) return;
    const box = this._cellBox(L, i, j);
    if (!this.frustum.intersectsBox(box)) return;
    const a = this.inst.array;
    const o = this.count * 8;
    const sx = this.root.s0X * 2 ** L;
    const sz = this.root.s0Z * 2 ** L;
    const r = this.ranges[L];
    const rPrev = L > 0 ? this.ranges[L - 1] : r * 0.5;
    a[o] = box.min.x;
    a[o + 1] = box.min.z;
    a[o + 2] = sx;
    a[o + 3] = sz;
    a[o + 4] = r - (r - rPrev) * this.morphFrac; // morph start
    a[o + 5] = r * 0.985; // morph end (fully coarse a bit before the range edge)
    a[o + 6] = 3 + sx * 0.4; // skirt depth
    a[o + 7] = L;
    this.count++;
    this.stats.byLevel[L]++;
  }

  // node (L, ix, iz) covers pyramid cells (L, 2ix..2ix+1, 2iz..2iz+1) == pyramid cell (L+1, ix, iz)
  _select(L, ix, iz) {
    const box = this._cellBox(L + 1, ix, iz);
    if (this._dist2(box) > this.ranges[L] * this.ranges[L]) return false;
    if (!this.frustum.intersectsBox(box)) return true;
    const minL = this._minLevel(box.min.x, box.min.z, box.max.x, box.max.z);
    if (L <= minL || this._dist2(box) > this.ranges[L - 1] * this.ranges[L - 1]) {
      for (let q = 0; q < 4; q++) this._emit(L, 2 * ix + (q & 1), 2 * iz + (q >> 1));
      return true;
    }
    for (let q = 0; q < 4; q++) {
      const cx = 2 * ix + (q & 1);
      const cz = 2 * iz + (q >> 1);
      if (!this._select(L - 1, cx, cz)) this._emit(L, cx, cz);
    }
    return true;
  }

  /** Select patches for `camera` and upload the instance buffer. */
  update(camera) {
    camera.getWorldPosition(this.cam);
    this._m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this._m);
    this.count = 0;
    this.stats.byLevel.fill(0);
    this._select(ROOT_LEVEL, 0, 0);
    this.geometry.instanceCount = this.count;
    this.inst.addUpdateRange(0, this.count * 8);
    this.inst.needsUpdate = true;
    this.stats.instances = this.count;
    this.stats.triangles = this.count * this.geometry.userData.trianglesPerPatch;
    return this.count;
  }
}
