// Geometry builder for hand-built landmarks: accumulates flat/smooth-shaded primitives into one
// BufferGeometry (position, normal, uv in metres) so each landmark part is a single merged mesh.
import * as THREE from 'three';

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _n = new THREE.Vector3();
const _ex = new THREE.Vector3(), _ey = new THREE.Vector3(), _ez = new THREE.Vector3();
const _m = new THREE.Matrix4(), _nm = new THREE.Matrix3();

export class GeoBuilder {
  constructor() { this.p = []; this.n = []; this.t = []; this.i = []; this.c = null; this.color = null; }
  get vertexCount() { return this.p.length / 3; }
  /** Optional per-vertex colour (linear RGB); set before adding primitives, null to stop. */
  setColor(r, g, b) {
    if (!this.c) { this.c = []; for (let k = 0; k < this.vertexCount; k++) this.c.push(1, 1, 1); }
    this.color = [r, g, b];
    return this;
  }
  v(x, y, z, nx, ny, nz, u, w) {
    this.p.push(x, y, z); this.n.push(nx, ny, nz); this.t.push(u, w);
    if (this.c) { const k = this.color || [1, 1, 1]; this.c.push(k[0], k[1], k[2]); }
    return this.p.length / 3 - 1;
  }
  tri(a, b, c) { this.i.push(a, b, c); }

  /** Flat quad p0..p3 (counter-clockwise seen from the front). UVs: metres along p0->p1 and p0->p3. */
  quad(p0, p1, p2, p3, uvScale = 1) {
    _a.subVectors(p1, p0); _b.subVectors(p3, p0); _n.crossVectors(_a, _b);
    if (_n.lengthSq() < 1e-12) return;
    _n.normalize();
    const la = _a.length(), lb = _b.length();
    const ua = _a.clone().divideScalar(la || 1);
    const pu = (p) => ((p.x - p0.x) * ua.x + (p.y - p0.y) * ua.y + (p.z - p0.z) * ua.z) * uvScale;
    const vb = _c.crossVectors(_n, ua).normalize();
    const pv = (p) => ((p.x - p0.x) * vb.x + (p.y - p0.y) * vb.y + (p.z - p0.z) * vb.z) * uvScale;
    const s = this.v(p0.x, p0.y, p0.z, _n.x, _n.y, _n.z, 0, 0);
    this.v(p1.x, p1.y, p1.z, _n.x, _n.y, _n.z, pu(p1), pv(p1));
    this.v(p2.x, p2.y, p2.z, _n.x, _n.y, _n.z, pu(p2), pv(p2));
    this.v(p3.x, p3.y, p3.z, _n.x, _n.y, _n.z, pu(p3), pv(p3));
    this.i.push(s, s + 1, s + 2, s, s + 2, s + 3);
    void la; void lb;
  }

  /**
   * Oriented box: centre o, orthonormal axes ex/ey/ez, half sizes hx/hy/hz.
   * faces: bitmask of faces to emit (1 +x, 2 -x, 4 +y, 8 -y, 16 +z, 32 -z), default all.
   */
  obox(o, ex, ey, ez, hx, hy, hz, faces = 63) {
    const P = (sx, sy, sz) => new THREE.Vector3(
      o.x + ex.x * hx * sx + ey.x * hy * sy + ez.x * hz * sz,
      o.y + ex.y * hx * sx + ey.y * hy * sy + ez.y * hz * sz,
      o.z + ex.z * hx * sx + ey.z * hy * sy + ez.z * hz * sz);
    const c = [P(-1, -1, -1), P(1, -1, -1), P(1, 1, -1), P(-1, 1, -1), P(-1, -1, 1), P(1, -1, 1), P(1, 1, 1), P(-1, 1, 1)];
    if (faces & 1) this.quad(c[1], c[2], c[6], c[5]);
    if (faces & 2) this.quad(c[4], c[7], c[3], c[0]);
    if (faces & 4) this.quad(c[3], c[7], c[6], c[2]);
    if (faces & 8) this.quad(c[0], c[1], c[5], c[4]);
    if (faces & 16) this.quad(c[5], c[6], c[7], c[4]);
    if (faces & 32) this.quad(c[0], c[3], c[2], c[1]);
  }
  /** Axis-aligned box from min to max corner. */
  box(x0, y0, z0, x1, y1, z1, faces = 63) {
    _ex.set(1, 0, 0); _ey.set(0, 1, 0); _ez.set(0, 0, 1);
    this.obox(new THREE.Vector3((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), _ex, _ey, _ez, Math.abs(x1 - x0) / 2, Math.abs(y1 - y0) / 2, Math.abs(z1 - z0) / 2, faces);
  }
  /** Box beam from a to b with width w (along `side`) and height h (along up'). */
  beam(a, b, w, h, upHint = UP, faces = 63) {
    const ax = _ez.subVectors(b, a); const len = ax.length(); if (len < 1e-6) return;
    ax.divideScalar(len);
    const up = Math.abs(ax.dot(upHint)) > 0.99 ? (Math.abs(ax.x) < 0.9 ? X : Z) : upHint;
    const side = _ex.crossVectors(up, ax).normalize();
    const u2 = _ey.crossVectors(ax, side).normalize();
    const o = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
    this.obox(o, side.clone(), u2.clone(), ax.clone(), w / 2, h / 2, len / 2, faces);
  }
  /** Cylinder / cone frustum from a to b, radii r0 at a and r1 at b, seg sides, smooth normals. */
  cylinder(a, b, r0, r1, seg = 12, caps = true) {
    const ax = new THREE.Vector3().subVectors(b, a); const len = ax.length(); if (len < 1e-6) return;
    ax.divideScalar(len);
    const t1 = new THREE.Vector3(); (Math.abs(ax.y) < 0.9 ? t1.set(0, 1, 0) : t1.set(1, 0, 0)).cross(ax).normalize();
    const t2 = new THREE.Vector3().crossVectors(ax, t1);
    const slope = (r0 - r1) / len;
    const base = this.vertexCount;
    for (let k = 0; k <= seg; k++) {
      const an = (k / seg) * Math.PI * 2, cs = Math.cos(an), sn = Math.sin(an);
      const dx = t1.x * cs + t2.x * sn, dy = t1.y * cs + t2.y * sn, dz = t1.z * cs + t2.z * sn;
      _n.set(dx + ax.x * slope, dy + ax.y * slope, dz + ax.z * slope).normalize();
      const u = (k / seg) * Math.PI * (r0 + r1);
      this.v(a.x + dx * r0, a.y + dy * r0, a.z + dz * r0, _n.x, _n.y, _n.z, u, 0);
      this.v(b.x + dx * r1, b.y + dy * r1, b.z + dz * r1, _n.x, _n.y, _n.z, u, len);
    }
    for (let k = 0; k < seg; k++) { const i = base + k * 2; this.i.push(i, i + 2, i + 1, i + 1, i + 2, i + 3); }
    if (caps) { if (r1 > 0) this.disc(b, ax, r1, seg, t1, t2); if (r0 > 0) this.disc(a, ax.clone().negate(), r0, seg, t1, t2); }
  }
  disc(c, nrm, r, seg, t1, t2) {
    const base = this.vertexCount;
    this.v(c.x, c.y, c.z, nrm.x, nrm.y, nrm.z, 0, 0);
    for (let k = 0; k <= seg; k++) {
      const an = (k / seg) * Math.PI * 2, cs = Math.cos(an), sn = Math.sin(an);
      const dx = t1.x * cs + t2.x * sn, dy = t1.y * cs + t2.y * sn, dz = t1.z * cs + t2.z * sn;
      this.v(c.x + dx * r, c.y + dy * r, c.z + dz * r, nrm.x, nrm.y, nrm.z, dx * r, dz * r + dy * r);
    }
    const flip = new THREE.Vector3().crossVectors(t1, t2).dot(nrm) < 0;
    for (let k = 0; k < seg; k++) flip ? this.i.push(base, base + 2 + k, base + 1 + k) : this.i.push(base, base + 1 + k, base + 2 + k);
  }
  /**
   * Surface of revolution about the vertical axis through (cx, cz). profile = [[r, y], ...] bottom->top.
   * smooth: shared normals across the profile (true) or faceted rings (false). a0/a1 = angle range.
   */
  lathe(profile, seg, cx = 0, cy = 0, cz = 0, { smooth = true, a0 = 0, a1 = Math.PI * 2, uvScale = 1 } = {}) {
    const np = profile.length;
    const nrm = [];
    for (let j = 0; j < np; j++) {
      const p = profile[Math.max(0, j - 1)], q = profile[Math.min(np - 1, j + 1)];
      let dr = q[0] - p[0], dy = q[1] - p[1]; const l = Math.hypot(dr, dy) || 1; dr /= l; dy /= l;
      nrm.push([dy, -dr]);            // outward normal in (r, y)
    }
    const full = Math.abs(a1 - a0 - Math.PI * 2) < 1e-6;
    const emitRing = (j, nr) => {
      const base = this.vertexCount; let s = 0;
      for (let k = 0; k <= seg; k++) {
        const an = a0 + ((a1 - a0) * k) / seg, cs = Math.cos(an), sn = Math.sin(an);
        const [r, y] = profile[j];
        this.v(cx + cs * r, cy + y, cz + sn * r, cs * nr[0], nr[1], sn * nr[0], (an * Math.max(r, 0.5)) * uvScale, s);
      }
      return base;
    };
    if (smooth) {
      let vacc = 0; const rings = [];
      for (let j = 0; j < np; j++) {
        if (j > 0) vacc += Math.hypot(profile[j][0] - profile[j - 1][0], profile[j][1] - profile[j - 1][1]);
        const base = this.vertexCount;
        for (let k = 0; k <= seg; k++) {
          const an = a0 + ((a1 - a0) * k) / seg, cs = Math.cos(an), sn = Math.sin(an);
          const [r, y] = profile[j];
          this.v(cx + cs * r, cy + y, cz + sn * r, cs * nrm[j][0], nrm[j][1], sn * nrm[j][0], an * Math.max(r, 0.5) * uvScale, vacc * uvScale);
        }
        rings.push(base);
      }
      for (let j = 0; j < np - 1; j++) for (let k = 0; k < seg; k++) {
        const a = rings[j] + k, b = rings[j + 1] + k;
        this.i.push(a, b, a + 1, a + 1, b, b + 1);
      }
    } else {
      for (let j = 0; j < np - 1; j++) {
        const [r0, y0] = profile[j], [r1, y1] = profile[j + 1];
        let dr = r1 - r0, dy = y1 - y0; const l = Math.hypot(dr, dy) || 1; const nr = [dy / l, -dr / l];
        const b0 = emitRing(j, nr), b1 = emitRing(j + 1, nr);
        for (let k = 0; k < seg; k++) { const a = b0 + k, b = b1 + k; this.i.push(a, b, a + 1, a + 1, b, b + 1); }
      }
    }
    void full;
  }
  /**
   * Prism: extrude a 2D polygon [[x, z], ...] (local plan) from y0 to y1. Optional transform fn(x, y, z) -> Vector3
   * for placing into a frame. caps: 1 top, 2 bottom. Side UVs in metres (u along perimeter, v up).
   */
  prism(poly, y0, y1, { caps = 3, frame = null, uvScale = 1 } = {}) {
    let pl = poly;
    if (THREE.ShapeUtils.isClockWise(pl.map(([x, z]) => new THREE.Vector2(x, -z)))) pl = pl.slice().reverse();
    // pl is now counter-clockwise when seen from above (+Y) in (x, -z) i.e. with +z south
    const T = frame || ((x, y, z) => new THREE.Vector3(x, y, z));
    const n = pl.length; let per = 0;
    for (let k = 0; k < n; k++) {
      const [ax, az] = pl[k], [bx, bz] = pl[(k + 1) % n];
      const len = Math.hypot(bx - ax, bz - az); if (len < 1e-6) continue;
      const p0 = T(ax, y0, az), p1 = T(bx, y0, bz), p2 = T(bx, y1, bz), p3 = T(ax, y1, az);
      this._sideQuad(p0, p1, p2, p3, per * uvScale, (per + len) * uvScale, y0 * uvScale, y1 * uvScale);
      per += len;
    }
    if (caps) {
      const shape = pl.map(([x, z]) => new THREE.Vector2(x, -z));
      const tris = THREE.ShapeUtils.triangulateShape(shape, []);
      if (caps & 1) {
        const p0 = T(pl[0][0], y1, pl[0][1]), p1 = T(pl[1 % n][0], y1, pl[1 % n][1]), p2 = T(pl[2 % n][0], y1, pl[2 % n][1]);
        const nn = new THREE.Vector3(0, 1, 0); if (frame) { _a.subVectors(T(0, y1 + 1, 0), T(0, y1, 0)).normalize(); nn.copy(_a); }
        void p0; void p1; void p2;
        const base = this.vertexCount;
        for (const [x, z] of pl) { const p = T(x, y1, z); this.v(p.x, p.y, p.z, nn.x, nn.y, nn.z, x * uvScale, z * uvScale); }
        for (const t of tris) this.i.push(base + t[0], base + t[1], base + t[2]);
      }
      if (caps & 2) {
        const nn = new THREE.Vector3(0, -1, 0); if (frame) { _a.subVectors(T(0, y0 - 1, 0), T(0, y0, 0)).normalize(); nn.copy(_a); }
        const base = this.vertexCount;
        for (const [x, z] of pl) { const p = T(x, y0, z); this.v(p.x, p.y, p.z, nn.x, nn.y, nn.z, x * uvScale, z * uvScale); }
        for (const t of tris) this.i.push(base + t[0], base + t[2], base + t[1]);
      }
    }
  }
  _sideQuad(p0, p1, p2, p3, u0, u1, v0, v1) {
    _a.subVectors(p1, p0); _b.subVectors(p3, p0); _n.crossVectors(_a, _b).normalize();
    const s = this.vertexCount;
    this.v(p0.x, p0.y, p0.z, _n.x, _n.y, _n.z, u0, v0);
    this.v(p1.x, p1.y, p1.z, _n.x, _n.y, _n.z, u1, v0);
    this.v(p2.x, p2.y, p2.z, _n.x, _n.y, _n.z, u1, v1);
    this.v(p3.x, p3.y, p3.z, _n.x, _n.y, _n.z, u0, v1);
    this.i.push(s, s + 1, s + 2, s, s + 2, s + 3);
  }
  /**
   * Sweep a 2D cross-section along a list of frames. section = [[x, y], ...] in (right, up) coordinates,
   * frames = [{ p: Vector3, r: Vector3 (right), u: Vector3 (up), s: arc length }]. closed: section loop.
   * smooth=false emits flat facets per section edge. V coordinate = arc length (metres).
   */
  sweep(section, frames, { closed = false, smooth = false, uScale = 1 } = {}) {
    const ns = section.length, ne = closed ? ns : ns - 1;
    const pos = (f, k) => new THREE.Vector3(f.p.x + f.r.x * section[k][0] + f.u.x * section[k][1], f.p.y + f.r.y * section[k][0] + f.u.y * section[k][1], f.p.z + f.r.z * section[k][0] + f.u.z * section[k][1]);
    let across = [0];
    for (let k = 1; k <= ns; k++) { const a = section[k - 1], b = section[k % ns]; across.push(across[k - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
    for (let e = 0; e < ne; e++) {
      const k0 = e, k1 = (e + 1) % ns;
      const dx = section[k1][0] - section[k0][0], dy = section[k1][1] - section[k0][1];
      const l = Math.hypot(dx, dy) || 1;
      const nx = dy / l, ny = -dx / l;   // right-hand normal of the section edge (outward for CCW sections)
      const base = this.vertexCount;
      for (let j = 0; j < frames.length; j++) {
        const f = frames[j];
        const nrm = new THREE.Vector3().addScaledVector(f.r, nx).addScaledVector(f.u, ny).normalize();
        const a = pos(f, k0), b = pos(f, k1);
        this.v(a.x, a.y, a.z, nrm.x, nrm.y, nrm.z, across[e] * uScale, f.s);
        this.v(b.x, b.y, b.z, nrm.x, nrm.y, nrm.z, across[e + 1] * uScale, f.s);
      }
      for (let j = 0; j < frames.length - 1; j++) {
        const i0 = base + j * 2, i1 = i0 + 2;
        this.i.push(i0, i1, i0 + 1, i1, i1 + 1, i0 + 1);
      }
    }
    void smooth;
  }
  /** Append another builder's content. */
  merge(o) {
    const base = this.vertexCount;
    this.p.push(...o.p); this.n.push(...o.n); this.t.push(...o.t);
    if (this.c || o.c) {
      if (!this.c) { this.c = []; for (let k = 0; k < base; k++) this.c.push(1, 1, 1); }
      if (o.c) this.c.push(...o.c); else for (let k = 0; k < o.vertexCount; k++) this.c.push(1, 1, 1);
    }
    for (const x of o.i) this.i.push(x + base);
  }
  /** Transform all vertices emitted since vertex index `from` by Matrix4 m. */
  transformFrom(from, m) {
    _nm.getNormalMatrix(m);
    for (let k = from; k < this.vertexCount; k++) {
      _a.fromArray(this.p, k * 3).applyMatrix4(m); _a.toArray(this.p, k * 3);
      _b.fromArray(this.n, k * 3).applyMatrix3(_nm).normalize(); _b.toArray(this.n, k * 3);
    }
  }
  get triangleCount() { return this.i.length / 3; }
  toGeometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.t, 2));
    if (this.c) g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    const nv = this.vertexCount;
    g.setIndex(nv > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1));
    g.computeBoundingSphere(); g.computeBoundingBox();
    return g;
  }
}

export const UP = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1);
export const V = (x, y, z) => new THREE.Vector3(x, y, z);

/** Matrix placing local (x = along, y = up, z = right) into a frame { p, t (tangent), u (up), r (right) }. */
export function frameMatrix(f, out = new THREE.Matrix4()) {
  return out.makeBasis(f.t, f.u, f.r).setPosition(f.p);
}
void _m; void _c;
