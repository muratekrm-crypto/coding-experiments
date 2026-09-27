// CDLOD (Strugar 2010) quadtree LOD selection + shared instanced patch geometry.
//
// One N x N grid patch is instanced for every selected node. Instance attribute
// aPatch = (x0, z0, size, lod): world origin (min corner) of the patch, its world size and
// the LOD level whose vertex spacing it must use. Full nodes use lod == their own level; the
// quadrants of a partially subdivided node are emitted with child size but the parent's lod
// (the vertex shader collapses them onto the parent grid). The vertex shader morphs odd
// vertices toward the next coarser grid over the far end of each LOD range, which makes
// neighbouring levels meet exactly (no cracks, no popping).
//
// Used by both the terrain and the water (flat) meshes.

import * as THREE from 'three';

/**
 * Grid geometry of gridN x gridN quads on the unit square (x,z in [0,1], y = 0) with a
 * consistent diagonal (required so a fully morphed fine patch equals the coarse patch).
 * Front faces point +Y.
 */
export function createPatchGeometry(gridN, maxInstances) {
  const n1 = gridN + 1;
  const pos = new Float32Array(n1 * n1 * 3);
  let k = 0;
  for (let j = 0; j <= gridN; j++) {
    for (let i = 0; i <= gridN; i++) { pos[k++] = i / gridN; pos[k++] = 0; pos[k++] = j / gridN; }
  }
  const idx = new (n1 * n1 > 65535 ? Uint32Array : Uint16Array)(gridN * gridN * 6);
  k = 0;
  for (let j = 0; j < gridN; j++) {
    for (let i = 0; i < gridN; i++) {
      const a = j * n1 + i, b = a + 1, c = a + n1, d = c + 1;
      // diagonal a-d ("\"), winding gives +Y normals
      idx[k++] = a; idx[k++] = c; idx[k++] = d;
      idx[k++] = a; idx[k++] = d; idx[k++] = b;
    }
  }
  const geo = new THREE.InstancedBufferGeometry();
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  // dummy normals (the shader computes its own) so three defines HAS_NORMAL (shadow normal bias)
  const nrm = new Float32Array(n1 * n1 * 3);
  for (let i = 1; i < nrm.length; i += 3) nrm[i] = 1;
  geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  const inst = new THREE.InstancedBufferAttribute(new Float32Array(maxInstances * 4), 4);
  inst.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('aPatch', inst);
  geo.instanceCount = 0;
  // Never used for culling (mesh.frustumCulled = false) but keeps three happy.
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e7);
  geo.boundingBox = new THREE.Box3(new THREE.Vector3(-1e7, -1e4, -1e7), new THREE.Vector3(1e7, 1e4, 1e7));
  return geo;
}

export class CDLODSelector {
  /**
   * @param {object} o
   * @param {number} o.leafSize   world size of a level-0 node (m)
   * @param {number} o.levels     number of LOD levels (root level = levels-1)
   * @param {number} o.gridN      quads per patch side
   * @param {number} o.lodK       LOD range / node size ratio (>= 2)
   * @param {(level:number,x0:number,z0:number,size:number,out:Float32Array)=>boolean} o.bounds
   *        writes [minY, maxY] into out, returns false to skip the node entirely
   * @param {number} [o.maxInstances]
   */
  constructor(o) {
    this.leafSize = o.leafSize;
    this.levels = o.levels;
    this.gridN = o.gridN;
    this.bounds = o.bounds;
    this.maxInstances = o.maxInstances || 2048;
    this.rootSize = this.leafSize * 2 ** (this.levels - 1);
    this.rootX = -this.rootSize / 2;
    this.rootZ = -this.rootSize / 2;
    this.ranges = new Float64Array(this.levels);
    this.morph = new Float32Array(16 * 4); // per lod: start, 1/(end-start), spacing, range
    this.setLodK(o.lodK || 2.5);
    this.count = 0;
    this._b = new Float32Array(2);
    this._planes = new Float32Array(24);
    this._cam = new THREE.Vector3();
  }

  setLodK(k) {
    this.lodK = k;
    for (let l = 0; l < this.levels; l++) {
      const S = this.leafSize * 2 ** l;
      const r = k * S;
      this.ranges[l] = l === this.levels - 1 ? Infinity : r;
      // Morph region: must start beyond (previous range + node diagonal) so a level borders a finer
      // level only where its own morph is still 0; must end before its range (coarser neighbour).
      const prev = l === 0 ? r * 0.5 : k * S * 0.5;
      const sPrev = S * 0.5;
      let start = prev + Math.SQRT2 * sPrev * 1.15;
      const end = r * 0.97;
      start = Math.min(start, end * 0.9);
      const o = l * 4;
      this.morph[o] = l === this.levels - 1 ? 1e12 : start;
      this.morph[o + 1] = 1 / Math.max(1e-3, end - start);
      this.morph[o + 2] = S / this.gridN; // vertex spacing of this lod
      this.morph[o + 3] = r;
    }
  }

  /** Center the root on (x, z) snapped to `snap` (for unbounded surfaces like the ocean). */
  recenter(x, z, snap) {
    const cx = Math.round(x / snap) * snap, cz = Math.round(z / snap) * snap;
    this.rootX = cx - this.rootSize / 2;
    this.rootZ = cz - this.rootSize / 2;
  }

  /**
   * Select nodes for camera position `cam` and a THREE.Frustum; writes instance data
   * (x0, z0, size, lod) into `out` (Float32Array). Returns count.
   */
  select(cam, frustum, out) {
    const pl = this._planes;
    for (let i = 0; i < 6; i++) {
      const p = frustum.planes[i];
      pl[i * 4] = p.normal.x; pl[i * 4 + 1] = p.normal.y; pl[i * 4 + 2] = p.normal.z; pl[i * 4 + 3] = p.constant;
    }
    this._cam.copy(cam);
    this.count = 0;
    this._out = out;
    this._node(this.levels - 1, this.rootX, this.rootZ);
    return this.count;
  }

  _dist2Box(x0, z0, size, y0, y1) {
    const c = this._cam;
    const dx = c.x < x0 ? x0 - c.x : c.x > x0 + size ? c.x - x0 - size : 0;
    const dz = c.z < z0 ? z0 - c.z : c.z > z0 + size ? c.z - z0 - size : 0;
    const dy = c.y < y0 ? y0 - c.y : c.y > y1 ? c.y - y1 : 0;
    return dx * dx + dy * dy + dz * dz;
  }

  _inFrustum(x0, z0, size, y0, y1) {
    const pl = this._planes;
    // small margin so patches aren't clipped by a frustum that moves slightly before render
    const m = size * 0.02 + 2;
    for (let i = 0; i < 24; i += 4) {
      const nx = pl[i], ny = pl[i + 1], nz = pl[i + 2];
      const px = nx >= 0 ? x0 + size + m : x0 - m;
      const py = ny >= 0 ? y1 + m : y0 - m;
      const pz = nz >= 0 ? z0 + size + m : z0 - m;
      if (nx * px + ny * py + nz * pz + pl[i + 3] < 0) return false;
    }
    return true;
  }

  _emit(x0, z0, size, lod) {
    if (this.count >= this.maxInstances) return;
    const o = this.count * 4, out = this._out;
    out[o] = x0; out[o + 1] = z0; out[o + 2] = size; out[o + 3] = lod;
    this.count++;
  }

  // Returns false if the node is out of its LOD range (parent must cover it).
  _node(level, x0, z0) {
    const size = this.leafSize * 2 ** level;
    const b = this._b;
    if (!this.bounds(level, x0, z0, size, b)) return true; // nothing to draw here -> handled
    const y0 = b[0], y1 = b[1];
    const r = this.ranges[level];
    const d2 = this._dist2Box(x0, z0, size, y0, y1);
    if (d2 > r * r) return false;
    if (!this._inFrustum(x0, z0, size, y0, y1)) return true;
    if (level === 0) { this._emit(x0, z0, size, 0); return true; }
    const rc = this.ranges[level - 1];
    if (d2 > rc * rc) { this._emit(x0, z0, size, level); return true; }
    const h = size / 2;
    for (let q = 0; q < 4; q++) {
      const cx = x0 + (q & 1) * h, cz = z0 + (q >> 1) * h;
      if (!this._node(level - 1, cx, cz)) {
        // child too far for its own level: draw its area with this node's lod
        if (this.bounds(level - 1, cx, cz, h, b) && this._inFrustum(cx, cz, h, b[0], b[1])) this._emit(cx, cz, h, level);
      }
    }
    return true;
  }
}
