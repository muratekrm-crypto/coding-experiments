// CDLOD quadtree selection over the tile pyramid (owner: T).
// Node (L,i,j) == tile (L,i,j) of ARCHITECTURE §4.1. A node is drawn as up to 4 quadrant instances of a
// G×G patch (vertex spacing S/(2G)); ranges R_L = c·S_L, morph over the last `morphFrac` of each range.
// Invariant (Strugar 2009): neighbours differ by ≤ 1 level and the finer one is fully morphed at the seam.
import * as THREE from 'three';
import { tkey, tileMeta } from './caches.js';

export class NodeInfo {
  constructor(L, i, j, root) {
    const S = root.size / (1 << L);
    this.L = L; this.i = i; this.j = j; this.key = tkey(L, i, j);
    this.S = S; this.x0 = root.x0 + i * S; this.z0 = root.z0 + j * S;
    this.minH = 0; this.maxH = 0;
    this.hL = -1;      // level of the height tile used by this node (finest at/above)
    this.imgL = -1;    // finest existing imagery tile at/above
    this.maskL = -1;   // finest existing mask tile at/above
    this.touched = 0;
  }
}

const _box = new THREE.Box3();

export class Selector {
  constructor(tiles, root, maxLevel) {
    this.tiles = tiles; this.root = root; this.maxL = maxLevel;
    this.info = new Map();
    this.range = new Float64Array(24);
    this.c = 3; this.morphFrac = 0.2;
    // output: selected nodes with quadrant masks
    this.cap = 4096;
    this.outNode = new Array(this.cap).fill(null);
    this.outMask = new Uint8Array(this.cap);
    this.count = 0;
    this.cam = new THREE.Vector3();
    this.frustum = new THREE.Frustum();
    this.useFrustum = true;
    this.frame = 0;
    const meta = tileMeta(tiles), ml = tiles?.maxLevel;
    this.hMax = Array.isArray(ml) ? ml[0] : meta.height?.maxLevel ?? 8;
    this.iMax = Array.isArray(ml) ? ml[1] : meta.imagery?.maxLevel ?? 9;
    this.mMax = Array.isArray(ml) ? ml[2] : meta.mask?.maxLevel ?? 7;
    this.margin = 0;
  }

  /** Node info (cached). Computes the finest data levels and the height range of the node. */
  get(L, i, j) {
    const k = tkey(L, i, j);
    let n = this.info.get(k);
    if (n) { n.touched = this.frame; return n; }
    n = new NodeInfo(L, i, j, this.root);
    n.touched = this.frame;
    const t = this.tiles;
    if (t) {
      n.hL = this._finest(0, L, i, j, this.hMax);
      n.imgL = this._finest(1, L, i, j, this.iMax);
      n.maskL = this._finest(2, L, i, j, this.mMax);
      this._range(n);
    }
    this.info.set(k, n);
    return n;
  }
  _finest(kind, L, i, j, maxL) {
    for (let l = Math.min(L, maxL); l >= 0; l--) { const d = L - l; if (this.tiles.has(kind, l, i >> d, j >> d)) return l; }
    return -1;
  }
  _range(n) {
    if (n.hL < 0) { n.minH = n.maxH = 0; return; }
    const d = n.L - n.hL, hi = n.i >> d, hj = n.j >> d;
    const h = this.tiles.getHeightTile(n.hL, hi, hj);
    if (!h) { n.minH = -50; n.maxH = 50; return; }
    const sub = 128 / (1 << d);
    const k0 = Math.floor((n.i - (hi << d)) * sub), l0 = Math.floor((n.j - (hj << d)) * sub);
    let mn = Infinity, mx = -Infinity;
    const k1 = Math.min(128, k0 + Math.ceil(sub) ), l1 = Math.min(128, l0 + Math.ceil(sub));
    for (let l = l0; l <= l1; l++) for (let k = k0; k <= k1; k++) { const v = h[l * 129 + k]; if (v < mn) mn = v; if (v > mx) mx = v; }
    n.minH = mn; n.maxH = mx;
  }

  /** Run the selection. c = range factor (R_L = c·S_L). */
  run(camera, c) {
    this.frame++;
    this.count = 0;
    this.c = c;
    this.cam.setFromMatrixPosition(camera.matrixWorld);
    this.frustum.setFromProjectionMatrix(_m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    for (let L = 0; L <= this.maxL + 1; L++) this.range[L] = c * this.root.size / (1 << L);
    this._sel(0, 0, 0);
    if (this.info.size > 30000) this._prune();
  }

  _box(n, x0, z0, S) {
    const m = 2 + S * 0.01;
    _box.min.set(x0, n.minH - m, z0); _box.max.set(x0 + S, n.maxH + m, z0 + S);
    return _box;
  }
  _dist2(n) {
    const m = 2 + n.S * 0.01, c = this.cam;
    const dx = c.x < n.x0 ? n.x0 - c.x : c.x > n.x0 + n.S ? c.x - n.x0 - n.S : 0;
    const dz = c.z < n.z0 ? n.z0 - c.z : c.z > n.z0 + n.S ? c.z - n.z0 - n.S : 0;
    const dy = c.y < n.minH - m ? n.minH - m - c.y : c.y > n.maxH + m ? c.y - n.maxH - m : 0;
    return dx * dx + dy * dy + dz * dz;
  }

  _sel(L, i, j) {
    const n = this.get(L, i, j);
    const d2 = this._dist2(n);
    if (L > 0 && d2 > this.range[L] * this.range[L]) return false;
    if (this.useFrustum && !this.frustum.intersectsBox(this._box(n, n.x0, n.z0, n.S))) return true;
    const r1 = this.range[L + 1];
    if (L >= this.maxL || d2 > r1 * r1) { this._emit(n, 15); return true; }
    let mask = 0;
    const ci = i * 2, cj = j * 2;
    if (!this._sel(L + 1, ci, cj)) mask |= 1;
    if (!this._sel(L + 1, ci + 1, cj)) mask |= 2;
    if (!this._sel(L + 1, ci, cj + 1)) mask |= 4;
    if (!this._sel(L + 1, ci + 1, cj + 1)) mask |= 8;
    if (mask) this._emit(n, mask);
    return true;
  }
  _emit(n, mask) {
    if (this.useFrustum) {   // cull quadrants individually
      const h = n.S * 0.5;
      for (let q = 0; q < 4; q++) {
        if (!(mask & (1 << q))) continue;
        if (!this.frustum.intersectsBox(this._box(n, n.x0 + (q & 1) * h, n.z0 + (q >> 1) * h, h))) mask &= ~(1 << q);
      }
      if (!mask) return;
    }
    if (this.count >= this.cap) return;
    this.outNode[this.count] = n; this.outMask[this.count] = mask; this.count++;
  }
  _prune() {
    const f = this.frame - 600;
    for (const [k, n] of this.info) if (n.touched < f && n.L > 3) this.info.delete(k);
  }
}
const _m = new THREE.Matrix4();
