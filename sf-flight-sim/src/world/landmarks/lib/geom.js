// Procedural geometry builder used by every landmark.
//
// GeoBuilder accumulates non-indexed triangles (position, normal, uv[, extra vec4]) in a *local
// frame* (origin + 3 orthonormal axes) and produces one merged BufferGeometry. UVs are in meters
// (world scale) so tiling detail textures keep a constant texel density everywhere.
//
//   const g = new GeoBuilder();
//   g.setFrame(origin, ex, ey, ez);          // local (a, b, c) -> origin + ex*a + ey*b + ez*c
//   g.box(-1, 0, -1, 1, 10, 1);              // axis-aligned box in the local frame
//   g.prism(poly, y0, y1)                    // vertical extrusion of a 2D polygon [[a, c], ...]
//   g.loft(rings)                            // side walls between rings of equal vertex count
//   g.beam(A, B, w, h, up)                   // box member between two WORLD-ish points (in frame coords)
//   const geo = g.build();
import * as THREE from 'three';

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3();
const _n = new THREE.Vector3(), _t = new THREE.Vector3(), _u = new THREE.Vector3(), _w = new THREE.Vector3();

export class GeoBuilder {
  /** @param {{extra?: boolean}} [opts] extra: also emit a vec4 attribute `aExtra` (see setExtra) */
  constructor(opts = {}) {
    this.P = []; this.N = []; this.U = []; this.E = opts.extra ? [] : null;
    this.extra = [0, 0, 0, 0];
    this.o = new THREE.Vector3(); this.ex = new THREE.Vector3(1, 0, 0); this.ey = new THREE.Vector3(0, 1, 0); this.ez = new THREE.Vector3(0, 0, 1);
  }

  /** Local frame: point (a,b,c) maps to o + ex*a + ey*b + ez*c. Axes must be orthonormal. */
  setFrame(o, ex, ey, ez) { this.o.copy(o); this.ex.copy(ex); this.ey.copy(ey); this.ez.copy(ez); return this; }
  resetFrame() { this.o.set(0, 0, 0); this.ex.set(1, 0, 0); this.ey.set(0, 1, 0); this.ez.set(0, 0, 1); return this; }
  /** Values written to `aExtra` for the following triangles. */
  setExtra(x = 0, y = 0, z = 0, w = 0) { this.extra[0] = x; this.extra[1] = y; this.extra[2] = z; this.extra[3] = w; return this; }

  get triangleCount() { return this.P.length / 9; }

  _toWorld(a, b, c, out) {
    return out.set(this.o.x + this.ex.x * a + this.ey.x * b + this.ez.x * c,
      this.o.y + this.ex.y * a + this.ey.y * b + this.ez.y * c,
      this.o.z + this.ex.z * a + this.ey.z * b + this.ez.z * c);
  }
  _dirToWorld(a, b, c, out) {
    return out.set(this.ex.x * a + this.ey.x * b + this.ez.x * c, this.ex.y * a + this.ey.y * b + this.ez.y * c, this.ex.z * a + this.ey.z * b + this.ez.z * c);
  }

  /** Raw triangle in WORLD coordinates with explicit normals (arrays or Vector3) and uvs. */
  triW(p0, p1, p2, n0, n1, n2, u0, u1, u2) {
    const P = this.P, N = this.N, U = this.U;
    P.push(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z, p2.x, p2.y, p2.z);
    N.push(n0.x, n0.y, n0.z, n1.x, n1.y, n1.z, n2.x, n2.y, n2.z);
    U.push(u0[0], u0[1], u1[0], u1[1], u2[0], u2[1]);
    if (this.E) { const e = this.extra; for (let i = 0; i < 3; i++) this.E.push(e[0], e[1], e[2], e[3]); }
  }

  /** Flat quad in LOCAL coords (p0..p3 counter-clockwise seen from the front). uvs: 4 [u,v] pairs. */
  quadL(p0, p1, p2, p3, uv) {
    const A = this._toWorld(p0[0], p0[1], p0[2], _a), B = this._toWorld(p1[0], p1[1], p1[2], _b);
    const C = this._toWorld(p2[0], p2[1], p2[2], _c), D = this._toWorld(p3[0], p3[1], p3[2], _d);
    _t.subVectors(B, A); _u.subVectors(D, A); _n.crossVectors(_t, _u);
    if (_n.lengthSq() < 1e-12) { _t.subVectors(C, B); _u.subVectors(D, B); _n.crossVectors(_t, _u); }
    _n.normalize();
    this.triW(A, B, C, _n, _n, _n, uv[0], uv[1], uv[2]);
    this.triW(A, C, D, _n, _n, _n, uv[0], uv[2], uv[3]);
  }

  /** Flat quad in WORLD coords. */
  quadW(A, B, C, D, uv) {
    _t.subVectors(B, A); _u.subVectors(D, A); _n.crossVectors(_t, _u);
    if (_n.lengthSq() < 1e-12) { _t.subVectors(C, B); _u.subVectors(D, B); _n.crossVectors(_t, _u); }
    _n.normalize();
    this.triW(A, B, C, _n, _n, _n, uv[0], uv[1], uv[2]);
    this.triW(A, C, D, _n, _n, _n, uv[0], uv[2], uv[3]);
  }

  /** Axis-aligned box in the local frame. faces: bitmask to skip (1 -a, 2 +a, 4 -b, 8 +b, 16 -c, 32 +c). */
  box(a0, b0, c0, a1, b1, c1, skip = 0) {
    const la = a1 - a0, lb = b1 - b0, lc = c1 - c0;
    // -c face (normal -ez): seen from -c, a increases to the left -> order (a1,b0)->(a0,b0)->(a0,b1)->(a1,b1)
    if (!(skip & 16)) this.quadL([a1, b0, c0], [a0, b0, c0], [a0, b1, c0], [a1, b1, c0], [[a1, b0], [a0, b0], [a0, b1], [a1, b1]].map(([u, v]) => [-u, v]));
    if (!(skip & 32)) this.quadL([a0, b0, c1], [a1, b0, c1], [a1, b1, c1], [a0, b1, c1], [[a0, b0], [a1, b0], [a1, b1], [a0, b1]]);
    if (!(skip & 1)) this.quadL([a0, b0, c0], [a0, b0, c1], [a0, b1, c1], [a0, b1, c0], [[c0, b0], [c1, b0], [c1, b1], [c0, b1]]);
    if (!(skip & 2)) this.quadL([a1, b0, c1], [a1, b0, c0], [a1, b1, c0], [a1, b1, c1], [[-c1, b0], [-c0, b0], [-c0, b1], [-c1, b1]]);
    if (!(skip & 8)) this.quadL([a0, b1, c1], [a1, b1, c1], [a1, b1, c0], [a0, b1, c0], [[a0, c1], [a1, c1], [a1, c0], [a0, c0]]);
    if (!(skip & 4)) this.quadL([a0, b0, c0], [a1, b0, c0], [a1, b0, c1], [a0, b0, c1], [[a0, c0], [a1, c0], [a1, c1], [a0, c1]]);
    void la; void lb; void lc;
  }

  /** Box given by center + half sizes (local frame). */
  boxC(ca, cb, cc, ha, hb, hc, skip = 0) { this.box(ca - ha, cb - hb, cc - hc, ca + ha, cb + hb, cc + hc, skip); }

  /**
   * Vertical prism: polygon [[a, c], ...] (any winding) extruded from b0 to b1 (local).
   * caps: 1 bottom, 2 top (default both). Side uv: u = perimeter distance, v = b.
   */
  prism(poly, b0, b1, caps = 3) {
    const pts = ensureCCW(poly);
    const n = pts.length;
    let per = 0;
    for (let i = 0; i < n; i++) {
      const p = pts[i], q = pts[(i + 1) % n];
      const L = Math.hypot(q[0] - p[0], q[1] - p[1]);
      // CCW in (a, c) seen from +b with c pointing "down" on screen => outward normal: see ensureCCW doc
      this.quadL([p[0], b0, p[1]], [q[0], b0, q[1]], [q[0], b1, q[1]], [p[0], b1, p[1]], [[per, b0], [per + L, b0], [per + L, b1], [per, b1]]);
      per += L;
    }
    if (caps) this.cap(pts, b0, b1, caps);
  }

  /** Horizontal polygon caps at b0 (facing down) / b1 (facing up). */
  cap(poly, b0, b1, caps = 3) {
    const pts = ensureCCW(poly);
    const tris = THREE.ShapeUtils.triangulateShape(pts.map((p) => new THREE.Vector2(p[0], p[1])), []);
    for (const [i, j, k] of tris) {
      const A = pts[i], B = pts[j], C = pts[k];
      // decide orientation from the actual triangle so both caps face the right way
      const cross = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]);
      const [P0, P1, P2] = cross > 0 ? [A, B, C] : [A, C, B];
      if (caps & 2) this._triL([P0[0], b1, P0[1]], [P2[0], b1, P2[1]], [P1[0], b1, P1[1]], [[P0[0], P0[1]], [P2[0], P2[1]], [P1[0], P1[1]]]);
      if (caps & 1) this._triL([P0[0], b0, P0[1]], [P1[0], b0, P1[1]], [P2[0], b0, P2[1]], [[P0[0], P0[1]], [P1[0], P1[1]], [P2[0], P2[1]]]);
    }
  }

  _triL(p0, p1, p2, uv) {
    const A = this._toWorld(p0[0], p0[1], p0[2], _a), B = this._toWorld(p1[0], p1[1], p1[2], _b), C = this._toWorld(p2[0], p2[1], p2[2], _c);
    _t.subVectors(B, A); _u.subVectors(C, A); _n.crossVectors(_t, _u).normalize();
    this.triW(A, B, C, _n, _n, _n, uv[0], uv[1], uv[2]);
  }

  /**
   * Loft between rings. rings: [{ pts: [[a, c], ...], b }] bottom -> top, equal vertex counts,
   * all rings CCW (see ensureCCW). smooth: share normals around the ring (curved surfaces).
   * capTop / capBottom close the ends.
   */
  loft(rings, { smooth = false, capTop = true, capBottom = false, uScale = 1 } = {}) {
    if (signedArea(rings[0].pts) > 0) rings = rings.map((r) => ({ b: r.b, pts: r.pts.slice().reverse() }));
    const n = rings[0].pts.length;
    for (let r = 0; r + 1 < rings.length; r++) {
      const R0 = rings[r], R1 = rings[r + 1];
      let per = 0;
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        const p0 = R0.pts[i], p1 = R0.pts[j], q0 = R1.pts[i], q1 = R1.pts[j];
        const L = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) * uScale;
        const uv = [[per, R0.b], [per + L, R0.b], [per + L, R1.b], [per, R1.b]];
        if (!smooth) this.quadL([p0[0], R0.b, p0[1]], [p1[0], R0.b, p1[1]], [q1[0], R1.b, q1[1]], [q0[0], R1.b, q0[1]], uv);
        else {
          const A = this._toWorld(p0[0], R0.b, p0[1], new THREE.Vector3()), B = this._toWorld(p1[0], R0.b, p1[1], new THREE.Vector3());
          const C = this._toWorld(q1[0], R1.b, q1[1], new THREE.Vector3()), D = this._toWorld(q0[0], R1.b, q0[1], new THREE.Vector3());
          const nA = ringNormal(this, R0, R1, i), nB = ringNormal(this, R0, R1, j);
          this.triW(A, B, C, nA, nB, nB, uv[0], uv[1], uv[2]);
          this.triW(A, C, D, nA, nB, nA, uv[0], uv[2], uv[3]);
        }
        per += L;
      }
    }
    if (capTop) this.cap(rings[rings.length - 1].pts, 0, rings[rings.length - 1].b, 2);
    if (capBottom) this.cap(rings[0].pts, rings[0].b, 0, 1);
  }

  /** Surface of revolution around the local b axis. profile: [[r, b], ...] bottom -> top. */
  lathe(profile, segs = 24, { phase = 0, smooth = true, a = 0, c = 0 } = {}) {
    const rings = profile.map(([r, b]) => ({ b, pts: circlePts(a, c, Math.max(r, 1e-4), segs, phase) }));
    // lathe side walls only (caps where r==0 degenerate naturally)
    this.loft(rings, { smooth, capTop: false, capBottom: false });
  }

  /** Closed cylinder / cone between two local points A, B (arrays [a,b,c]) with radii rA, rB. */
  cylinder(A, B, rA, rB = rA, segs = 8, caps = true) {
    const Aw = this._toWorld(A[0], A[1], A[2], new THREE.Vector3()), Bw = this._toWorld(B[0], B[1], B[2], new THREE.Vector3());
    cylinderWorld(this, Aw, Bw, rA, rB, segs, caps);
  }

  /** Rectangular member between local points A and B: width w (along side), height h (along `upHint`-derived axis). */
  beam(A, B, w, h, upHint = [0, 1, 0]) {
    const Aw = this._toWorld(A[0], A[1], A[2], new THREE.Vector3()), Bw = this._toWorld(B[0], B[1], B[2], new THREE.Vector3());
    const upW = this._dirToWorld(upHint[0], upHint[1], upHint[2], new THREE.Vector3());
    beamWorld(this, Aw, Bw, w, h, upW);
  }

  /** Append another builder's triangles. */
  append(other) {
    for (let i = 0; i < other.P.length; i++) this.P.push(other.P[i]);
    for (let i = 0; i < other.N.length; i++) this.N.push(other.N[i]);
    for (let i = 0; i < other.U.length; i++) this.U.push(other.U[i]);
    if (this.E) { if (other.E) for (let i = 0; i < other.E.length; i++) this.E.push(other.E[i]); else for (let i = 0; i < other.P.length / 3; i++) this.E.push(0, 0, 0, 0); }
  }

  /** @returns {THREE.BufferGeometry} */
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.P), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(this.N), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(this.U), 2));
    if (this.E) g.setAttribute('aExtra', new THREE.BufferAttribute(new Float32Array(this.E), 4));
    g.computeBoundingSphere(); g.computeBoundingBox();
    return g;
  }
}

function ringNormal(g, R0, R1, i) {
  const n = R0.pts.length;
  const p = R0.pts[i], pp = R0.pts[(i - 1 + n) % n], pn = R0.pts[(i + 1) % n];
  // outward normal of the ring tangent in (a, c), tilted by the slope between the rings
  const ta = pn[0] - pp[0], tc = pn[1] - pp[1];
  let na = -tc, nc = ta; const l = Math.hypot(na, nc) || 1; na /= l; nc /= l;
  const q = R1.pts[i];
  const dr = (q[0] - p[0]) * na + (q[1] - p[1]) * nc, db = R1.b - R0.b || 1e-6;
  const nb = -dr / Math.hypot(db, dr) || 0; const s = Math.sqrt(Math.max(0, 1 - nb * nb));
  return g._dirToWorld(na * s, nb, nc * s, new THREE.Vector3()).normalize();
}

/** Polygon winding so that prism sides face outward with the (a, b=up, c) right-handed frame. */
export function ensureCCW(poly) {
  // Local frame (a -> x, b -> up, c -> z, right-handed): quadL(p, q, q', p') faces outward when the
  // polygon has NEGATIVE signed area sum(a_i*c_{i+1} - a_{i+1}*c_i). Returns such an ordering.
  return signedArea(poly) > 0 ? poly.slice().reverse() : poly;
}

export function signedArea(poly) {
  let s = 0;
  for (let i = 0; i < poly.length; i++) { const p = poly[i], q = poly[(i + 1) % poly.length]; s += p[0] * q[1] - q[0] * p[1]; }
  return s / 2;
}

export function circlePts(a, c, r, segs, phase = 0) {
  const out = [];
  for (let i = 0; i < segs; i++) { const t = phase + (i / segs) * Math.PI * 2; out.push([a + Math.cos(t) * r, c + Math.sin(t) * r]); }
  return out;
}

/** Rounded rectangle polygon centered at 0 with half sizes ha, hc and corner radius rr. */
export function roundRect(ha, hc, rr, segsPerCorner = 4) {
  const pts = [];
  const corners = [[ha - rr, hc - rr, 0], [-ha + rr, hc - rr, 1], [-ha + rr, -hc + rr, 2], [ha - rr, -hc + rr, 3]];
  for (const [ca, cc, q] of corners) for (let i = 0; i <= segsPerCorner; i++) { const t = (q + i / segsPerCorner) * Math.PI / 2; pts.push([ca + Math.cos(t) * rr, cc + Math.sin(t) * rr]); }
  return pts;
}

/** Superellipse polygon (|a/ha|^p + |c/hc|^p = 1). */
export function superEllipse(ha, hc, p, segs = 48) {
  const pts = [];
  for (let i = 0; i < segs; i++) {
    const t = (i / segs) * Math.PI * 2, ct = Math.cos(t), st = Math.sin(t);
    pts.push([ha * Math.sign(ct) * Math.pow(Math.abs(ct), 2 / p), hc * Math.sign(st) * Math.pow(Math.abs(st), 2 / p)]);
  }
  return pts;
}

export function cylinderWorld(g, A, B, rA, rB, segs = 8, caps = true) {
  const axis = _w.subVectors(B, A); const L = axis.length(); if (L < 1e-6) return;
  const d = axis.clone().divideScalar(L);
  const tmp = Math.abs(d.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
  const e1 = new THREE.Vector3().crossVectors(d, tmp).normalize(), e2 = new THREE.Vector3().crossVectors(d, e1);
  const slope = (rA - rB) / L;
  const ring = [];
  for (let i = 0; i <= segs; i++) { const t = (i / segs) * Math.PI * 2; ring.push([Math.cos(t), Math.sin(t)]); }
  const pa = new THREE.Vector3(), pb = new THREE.Vector3(), qa = new THREE.Vector3(), qb = new THREE.Vector3();
  const na = new THREE.Vector3(), nb = new THREE.Vector3();
  const circ = Math.PI * 2 * Math.max(rA, rB);
  for (let i = 0; i < segs; i++) {
    const [c0, s0] = ring[i], [c1, s1] = ring[i + 1];
    pa.copy(A).addScaledVector(e1, c0 * rA).addScaledVector(e2, s0 * rA);
    pb.copy(A).addScaledVector(e1, c1 * rA).addScaledVector(e2, s1 * rA);
    qa.copy(B).addScaledVector(e1, c0 * rB).addScaledVector(e2, s0 * rB);
    qb.copy(B).addScaledVector(e1, c1 * rB).addScaledVector(e2, s1 * rB);
    na.copy(e1).multiplyScalar(c0).addScaledVector(e2, s0).addScaledVector(d, slope).normalize();
    nb.copy(e1).multiplyScalar(c1).addScaledVector(e2, s1).addScaledVector(d, slope).normalize();
    const u0 = (i / segs) * circ, u1 = ((i + 1) / segs) * circ;
    g.triW(pa, pb, qb, na, nb, nb, [u0, 0], [u1, 0], [u1, L]);
    g.triW(pa, qb, qa, na, nb, na, [u0, 0], [u1, L], [u0, L]);
  }
  if (caps) {
    const nd = d.clone().negate();
    for (let i = 0; i < segs; i++) {
      const [c0, s0] = ring[i], [c1, s1] = ring[i + 1];
      if (rB > 1e-4) {
        qa.copy(B).addScaledVector(e1, c0 * rB).addScaledVector(e2, s0 * rB); qb.copy(B).addScaledVector(e1, c1 * rB).addScaledVector(e2, s1 * rB);
        g.triW(B, qa, qb, d, d, d, [0, 0], [c0 * rB, s0 * rB], [c1 * rB, s1 * rB]);
      }
      if (rA > 1e-4) {
        pa.copy(A).addScaledVector(e1, c0 * rA).addScaledVector(e2, s0 * rA); pb.copy(A).addScaledVector(e1, c1 * rA).addScaledVector(e2, s1 * rA);
        g.triW(A, pb, pa, nd, nd, nd, [0, 0], [c1 * rA, s1 * rA], [c0 * rA, s0 * rA]);
      }
    }
  }
}

/** Box member from A to B (world). w = size along `side`, h = size along the member's local up. */
export function beamWorld(g, A, B, w, h, upHint = new THREE.Vector3(0, 1, 0)) {
  const dir = new THREE.Vector3().subVectors(B, A); const L = dir.length(); if (L < 1e-6) return;
  dir.divideScalar(L);
  let side = new THREE.Vector3().crossVectors(dir, upHint);
  if (side.lengthSq() < 1e-8) side = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(1, 0, 0));
  side.normalize();
  const up = new THREE.Vector3().crossVectors(side, dir).normalize();
  const o = g.o.clone(), ex = g.ex.clone(), ey = g.ey.clone(), ez = g.ez.clone();
  g.setFrame(A, dir, up, side);
  g.box(0, -h / 2, -w / 2, L, h / 2, w / 2);
  g.setFrame(o, ex, ey, ez);
}

/** Merge several BufferGeometries (same attribute set, non-indexed) into one. */
export function mergeGeos(list) {
  const valid = list.filter(Boolean);
  if (!valid.length) return null;
  const names = Object.keys(valid[0].attributes);
  const out = new THREE.BufferGeometry();
  for (const name of names) {
    const item = valid[0].attributes[name].itemSize;
    let total = 0; for (const g of valid) total += g.attributes[name].array.length;
    const arr = new Float32Array(total); let off = 0;
    for (const g of valid) { arr.set(g.attributes[name].array, off); off += g.attributes[name].array.length; }
    out.setAttribute(name, new THREE.BufferAttribute(arr, item));
  }
  out.computeBoundingSphere(); out.computeBoundingBox();
  return out;
}
