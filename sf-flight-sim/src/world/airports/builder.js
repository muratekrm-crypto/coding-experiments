// Tiny procedural mesh builder for the airport structures: flat-shaded quads/boxes/cylinders/lofts and
// polygon prisms with per-vertex colour, material params (roughness, metalness, glow, facade type) and
// facade coordinates (along-wall meters, height meters) consumed by the structures shader.
import * as THREE from 'three';

export const FACADE = Object.freeze({ PLAIN: 0, CURTAIN: 1, BANDS: 2, CAB: 3, ROOF: 4 });

export class MeshBuilder {
  constructor() {
    this.pos = [];
    this.nrm = [];
    this.col = [];
    this.mat = [];
    this.fac = [];
    this.idx = [];
  }

  get vertexCount() {
    return this.pos.length / 3;
  }

  vertex(p, n, c, m, f) {
    this.pos.push(p[0], p[1], p[2]);
    this.nrm.push(n[0], n[1], n[2]);
    this.col.push(c[0], c[1], c[2]);
    this.mat.push(m[0], m[1], m[2], m[3]);
    this.fac.push(f[0], f[1]);
    return this.pos.length / 3 - 1;
  }

  /**
   * Quad p0-p1-p2-p3 (counter-clockwise seen from the front). Flat normal from the corners.
   * uv: facade coordinates per corner [[u,v]…] (optional).
   */
  quad(p0, p1, p2, p3, color, mat = MAT.matte, uv = null) {
    const n = normalOf(p0, p1, p2);
    const f = uv ?? [
      [0, p0[1]],
      [1, p1[1]],
      [1, p2[1]],
      [0, p3[1]],
    ];
    const a = this.vertex(p0, n, color, mat, f[0]);
    const b = this.vertex(p1, n, color, mat, f[1]);
    const c = this.vertex(p2, n, color, mat, f[2]);
    const d = this.vertex(p3, n, color, mat, f[3]);
    this.idx.push(a, b, c, a, c, d);
  }

  tri(p0, p1, p2, color, mat = MAT.matte) {
    const n = normalOf(p0, p1, p2);
    const a = this.vertex(p0, n, color, mat, [0, p0[1]]);
    const b = this.vertex(p1, n, color, mat, [1, p1[1]]);
    const c = this.vertex(p2, n, color, mat, [0, p2[1]]);
    this.idx.push(a, b, c);
  }

  /** Oriented box: centre (x, y, z), size (sx along local X, sy, sz along local Z), yaw (rad, about +Y). */
  box(x, y, z, sx, sy, sz, yaw, color, mat = MAT.matte, { top = true, bottom = false, facade = null } = {}) {
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    const P = (lx, ly, lz) => [x + lx * c + lz * s, y + ly, z - lx * s + lz * c];
    const hx = sx / 2;
    const hy = sy / 2;
    const hz = sz / 2;
    const v = [
      P(-hx, -hy, -hz),
      P(hx, -hy, -hz),
      P(hx, -hy, hz),
      P(-hx, -hy, hz),
      P(-hx, hy, -hz),
      P(hx, hy, -hz),
      P(hx, hy, hz),
      P(-hx, hy, hz),
    ];
    const fm = facade ?? mat;
    const wall = (a, b, cc, d, w) =>
      this.quad(v[a], v[b], v[cc], v[d], color, fm, [
        [0, v[a][1]],
        [w, v[b][1]],
        [w, v[cc][1]],
        [0, v[d][1]],
      ]);
    wall(3, 2, 6, 7, sx); // +z
    wall(1, 0, 4, 5, sx); // -z
    wall(2, 1, 5, 6, sz); // +x
    wall(0, 3, 7, 4, sz); // -x
    if (top) this.quad(v[7], v[6], v[5], v[4], color, mat);
    if (bottom) this.quad(v[0], v[1], v[2], v[3], color, mat);
  }

  /** Box between two points (a beam / tube) with square-ish section w x h. */
  beam(a, b, w, h, color, mat = MAT.matte) {
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const dz = b[2] - a[2];
    const L = Math.hypot(dx, dy, dz);
    const f = [dx / L, dy / L, dz / L];
    let up = [0, 1, 0];
    let r = cross(f, up);
    if (Math.hypot(...r) < 1e-3) r = [1, 0, 0];
    r = norm(r);
    up = norm(cross(r, f));
    const corner = (p, sr, su) => [
      p[0] + (r[0] * w * sr) / 2 + (up[0] * h * su) / 2,
      p[1] + (r[1] * w * sr) / 2 + (up[1] * h * su) / 2,
      p[2] + (r[2] * w * sr) / 2 + (up[2] * h * su) / 2,
    ];
    const A = [corner(a, -1, -1), corner(a, 1, -1), corner(a, 1, 1), corner(a, -1, 1)];
    const B = [corner(b, -1, -1), corner(b, 1, -1), corner(b, 1, 1), corner(b, -1, 1)];
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      this.quad(A[i], A[j], B[j], B[i], color, mat, [
        [0, 0],
        [w, 0],
        [w, L],
        [0, L],
      ]);
    }
    this.quad(A[3], A[2], A[1], A[0], color, mat);
    this.quad(B[0], B[1], B[2], B[3], color, mat);
  }

  /** Vertical (optionally tapered) cylinder / frustum. */
  cylinder(x, z, y0, y1, r0, r1, seg, color, mat = MAT.matte, { top = true, bottom = false, facade = null } = {}) {
    const ring = (y, r) => Array.from({ length: seg }, (_, i) => {
      const a = (i / seg) * Math.PI * 2;
      return [x + Math.cos(a) * r, y, z + Math.sin(a) * r];
    });
    const A = ring(y0, r0);
    const B = ring(y1, r1);
    const circ = 2 * Math.PI * r0;
    for (let i = 0; i < seg; i++) {
      const j = (i + 1) % seg;
      this.quad(A[j], A[i], B[i], B[j], color, facade ?? mat, [
        [((i + 1) / seg) * circ, y0],
        [(i / seg) * circ, y0],
        [(i / seg) * circ, y1],
        [((i + 1) / seg) * circ, y1],
      ]);
    }
    if (top) for (let i = 1; i < seg - 1; i++) this.tri(B[0], B[i + 1], B[i], color, mat);
    if (bottom) for (let i = 1; i < seg - 1; i++) this.tri(A[0], A[i], A[i + 1], color, mat);
  }

  /**
   * Loft through horizontal rings: rings[k] = { y, pts: [[x, z]…] } all with the same point count
   * (counter-clockwise seen from above). Smooth normals around, facade coordinate = arc length.
   */
  loft(rings, color, mat, { capTop = false } = {}) {
    const n = rings[0].pts.length;
    const base = this.vertexCount;
    for (const ring of rings) {
      let arc = 0;
      for (let i = 0; i < n; i++) {
        const p = ring.pts[i];
        const pp = ring.pts[(i - 1 + n) % n];
        const pn = ring.pts[(i + 1) % n];
        if (i > 0) arc += Math.hypot(p[0] - pp[0], p[1] - pp[1]);
        // outward normal (horizontal) from neighbours; ignore the slope for simplicity
        const tx = pn[0] - pp[0];
        const tz = pn[1] - pp[1];
        const l = Math.hypot(tx, tz) || 1;
        this.vertex([p[0], ring.y, p[1]], [tz / l, 0, -tx / l], color, mat, [arc, ring.y]);
      }
    }
    for (let k = 0; k + 1 < rings.length; k++) {
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        const a = base + k * n + i;
        const b = base + k * n + j;
        const c = base + (k + 1) * n + j;
        const d = base + (k + 1) * n + i;
        this.idx.push(a, c, b, a, d, c);
      }
    }
    if (capTop) {
      const top = rings[rings.length - 1];
      const cx = top.pts.reduce((s, p) => s + p[0], 0) / n;
      const cz = top.pts.reduce((s, p) => s + p[1], 0) / n;
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        this.tri([cx, top.y, cz], [top.pts[j][0], top.y, top.pts[j][1]], [top.pts[i][0], top.y, top.pts[i][1]], color, mat);
      }
    }
  }

  /**
   * Vertical prism from a footprint polygon (outer [[x,z]…] + holes), walls from y0 to top(x, z),
   * flat or shaped roof (earcut). wallMat/roofMat material params.
   */
  prism(outer, holes, y0, top, wallColor, roofColor, wallMat, roofMat = MAT.roof, { roof = true } = {}) {
    const topAt = typeof top === 'function' ? top : () => top;
    const rings = [outer, ...holes];
    for (const ring of rings) {
      let arc = 0;
      for (let i = 0; i < ring.length; i++) {
        const a = ring[i];
        const b = ring[(i + 1) % ring.length];
        const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (L < 0.01) continue;
        const ya = topAt(a[0], a[1]);
        const yb = topAt(b[0], b[1]);
        // walls face outward: for CCW outer rings (x right, z down = south) the outward side is
        // left of travel in x/z; the quad order a,b (bottom) -> b,a (top) keeps it front-facing.
        this.quad([b[0], y0, b[1]], [a[0], y0, a[1]], [a[0], ya, a[1]], [b[0], yb, b[1]], wallColor, wallMat, [
          [arc + L, y0],
          [arc, y0],
          [arc, ya],
          [arc + L, yb],
        ]);
        arc += L;
      }
    }
    if (!roof) return;
    const contour = outer.map((p) => new THREE.Vector2(p[0], p[1]));
    const hv = holes.map((h) => h.map((p) => new THREE.Vector2(p[0], p[1])));
    const faces = THREE.ShapeUtils.triangulateShape(contour, hv);
    const all = contour.concat(...hv);
    for (const f of faces) {
      const p = f.map((k) => [all[k].x, topAt(all[k].x, all[k].y), all[k].y]);
      // make the roof face up
      const n = normalOf(p[0], p[1], p[2]);
      if (n[1] >= 0) this.tri(p[0], p[1], p[2], roofColor, roofMat);
      else this.tri(p[0], p[2], p[1], roofColor, roofMat);
    }
  }

  merge(other) {
    const base = this.vertexCount;
    this.pos.push(...other.pos);
    this.nrm.push(...other.nrm);
    this.col.push(...other.col);
    this.mat.push(...other.mat);
    this.fac.push(...other.fac);
    for (const i of other.idx) this.idx.push(i + base);
  }

  toGeometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nrm, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('aMat', new THREE.Float32BufferAttribute(this.mat, 4));
    g.setAttribute('aFacade', new THREE.Float32BufferAttribute(this.fac, 2));
    g.setIndex(this.vertexCount > 65535 ? new THREE.Uint32BufferAttribute(this.idx, 1) : new THREE.Uint16BufferAttribute(this.idx, 1));
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }
}

/** Material params: [roughness, metalness, glow (night emissive), facade type]. */
export const MAT = Object.freeze({
  matte: [0.85, 0, 0, FACADE.PLAIN],
  metal: [0.45, 0.6, 0, FACADE.PLAIN],
  roof: [0.9, 0, 0, FACADE.ROOF],
  curtain: [0.18, 0.55, 1, FACADE.CURTAIN],
  bands: [0.6, 0.1, 1, FACADE.BANDS],
  cab: [0.08, 0.7, 1, FACADE.CAB],
  glass: [0.12, 0.7, 0.4, FACADE.CURTAIN],
});

export function normalOf(a, b, c) {
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  return norm(cross(u, v));
}
function cross(a, b) {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}
function norm(v) {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}

/** sRGB hex -> linear [r, g, b]. */
export function lin(hex) {
  const c = new THREE.Color(hex);
  return [c.r, c.g, c.b];
}
