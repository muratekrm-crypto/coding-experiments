// Landmark collision primitives in a coarse 2D grid, registered as ONE world collider provider.
// Primitives: oriented boxes, capsules, spheres. query(center, radius) -> { name, point, normal, depth } | null
import * as THREE from 'three';
import { closestPointOnSegment } from '../../../core/world.js';

const _v = new THREE.Vector3(), _p = new THREE.Vector3();

export class ColliderSet {
  constructor(cell = 250) { this.cell = cell; this.items = []; this.grid = new Map(); this.stamp = 0; }

  _insert(it, cx, cz, r) {
    it.cx = cx; it.cz = cz; it.r = r; it.mark = 0;
    this.items.push(it);
    const c = this.cell, i0 = Math.floor((cx - r) / c), i1 = Math.floor((cx + r) / c), j0 = Math.floor((cz - r) / c), j1 = Math.floor((cz + r) / c);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const k = i * 100003 + j; let a = this.grid.get(k); if (!a) this.grid.set(k, (a = [])); a.push(it);
    }
    return it;
  }

  /** Oriented box. q: world rotation (Quaternion) or null. */
  obb(name, center, half, q = null) {
    const it = { type: 'obb', name, c: center.clone(), h: half.clone(), q: q ? q.clone() : new THREE.Quaternion() };
    it.inv = it.q.clone().invert(); it.br = it.h.length();
    it.miny = center.y - it.br; it.maxy = center.y + it.br;
    return this._insert(it, center.x, center.z, it.br);
  }

  /** Box from local-axis frame: origin + axes (unit Vector3) + local min/max. */
  obbFrame(name, o, ex, ey, ez, a0, b0, c0, a1, b1, c1) {
    const ca = (a0 + a1) / 2, cb = (b0 + b1) / 2, cc = (c0 + c1) / 2;
    const center = o.clone().addScaledVector(ex, ca).addScaledVector(ey, cb).addScaledVector(ez, cc);
    const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(ex, ey, ez));
    return this.obb(name, center, new THREE.Vector3((a1 - a0) / 2, (b1 - b0) / 2, (c1 - c0) / 2), q);
  }

  capsule(name, a, b, r) {
    const it = { type: 'capsule', name, a: a.clone(), b: b.clone(), rad: r };
    it.miny = Math.min(a.y, b.y) - r; it.maxy = Math.max(a.y, b.y) + r;
    const cx = (a.x + b.x) / 2, cz = (a.z + b.z) / 2;
    return this._insert(it, cx, cz, Math.hypot(a.x - b.x, a.z - b.z) / 2 + r);
  }

  sphere(name, c, r) {
    const it = { type: 'sphere', name, c: c.clone(), rad: r, miny: c.y - r, maxy: c.y + r };
    return this._insert(it, c.x, c.z, r);
  }

  query(center, radius) {
    const c = this.cell, i0 = Math.floor((center.x - radius) / c), i1 = Math.floor((center.x + radius) / c);
    const j0 = Math.floor((center.z - radius) / c), j1 = Math.floor((center.z + radius) / c);
    const st = ++this.stamp;
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const list = this.grid.get(i * 100003 + j); if (!list) continue;
      for (const it of list) {
        if (it.mark === st) continue; it.mark = st;
        if (center.y + radius < it.miny || center.y - radius > it.maxy) continue;
        const dx = center.x - it.cx, dz = center.z - it.cz, rr = it.r + radius;
        if (dx * dx + dz * dz > rr * rr) continue;
        const hit = test(it, center, radius);
        if (hit) return hit;
      }
    }
    return null;
  }
}

function test(it, center, radius) {
  if (it.type === 'obb') {
    _v.copy(center).sub(it.c).applyQuaternion(it.inv);
    const h = it.h;
    const px = Math.max(-h.x, Math.min(h.x, _v.x)), py = Math.max(-h.y, Math.min(h.y, _v.y)), pz = Math.max(-h.z, Math.min(h.z, _v.z));
    const dx = _v.x - px, dy = _v.y - py, dz = _v.z - pz, d2 = dx * dx + dy * dy + dz * dz;
    if (d2 >= radius * radius) return null;
    const p = new THREE.Vector3(px, py, pz).applyQuaternion(it.q).add(it.c);
    const n = center.clone().sub(p); const d = n.length();
    if (d < 1e-6) n.set(0, 1, 0); else n.divideScalar(d);
    return { name: it.name, point: p, normal: n, depth: radius - d };
  }
  if (it.type === 'capsule') {
    closestPointOnSegment(center, it.a, it.b, _p);
    const d = center.distanceTo(_p);
    if (d >= radius + it.rad) return null;
    const n = center.clone().sub(_p); if (d > 1e-6) n.divideScalar(d); else n.set(0, 1, 0);
    return { name: it.name, point: _p.clone(), normal: n, depth: radius + it.rad - d };
  }
  const d = center.distanceTo(it.c);
  if (d >= radius + it.rad) return null;
  const n = center.clone().sub(it.c); if (d > 1e-6) n.divideScalar(d); else n.set(0, 1, 0);
  return { name: it.name, point: it.c.clone(), normal: n, depth: radius + it.rad - d };
}
