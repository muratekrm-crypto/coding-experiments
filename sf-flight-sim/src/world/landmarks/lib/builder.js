// MeshBuilder: fast procedural geometry accumulation for the landmarks.
//
// Every vertex carries: position, normal, color (linear RGB), uv (metres: u along the surface,
// v up — used by facade / road / lattice shaders), glow (0..1: night floodlight strength) and,
// optionally, `lattice` (vec4 shader parameters, see materials.js) and `axis` (vec4: tube axis
// point + radius, used by the cable material to enforce a minimum on-screen width).
//
// Primitives are expressed in a local frame; setFrame()/setMatrix() places them in the world, so
// e.g. a bridge can be modelled in (s along, y up, t across) coordinates.
import * as THREE from 'three';

class GrowF32 {
  constructor(n = 4096) {
    this.a = new Float32Array(n);
    this.n = 0;
  }
  reserve(k) {
    if (this.n + k <= this.a.length) return;
    let len = this.a.length * 2;
    while (len < this.n + k) len *= 2;
    const b = new Float32Array(len);
    b.set(this.a.subarray(0, this.n));
    this.a = b;
  }
  view() {
    return this.a.slice(0, this.n);
  }
}

class GrowU32 {
  constructor(n = 8192) {
    this.a = new Uint32Array(n);
    this.n = 0;
  }
  reserve(k) {
    if (this.n + k <= this.a.length) return;
    let len = this.a.length * 2;
    while (len < this.n + k) len *= 2;
    const b = new Uint32Array(len);
    b.set(this.a.subarray(0, this.n));
    this.a = b;
  }
}

const _c = new THREE.Color();

/** sRGB hex (0xRRGGBB) or [r,g,b] (linear) -> linear [r,g,b]. */
export function linearColor(c) {
  if (Array.isArray(c)) return c;
  _c.setHex(c); // three converts hex (sRGB) to the linear working space
  return [_c.r, _c.g, _c.b];
}

export class MeshBuilder {
  /** @param {{lattice?: boolean, axis?: boolean}} [opts] */
  constructor(opts = {}) {
    this.P = new GrowF32();
    this.N = new GrowF32();
    this.C = new GrowF32();
    this.UV = new GrowF32();
    this.G = new GrowF32(2048);
    this.L = opts.lattice ? new GrowF32() : null;
    this.A = opts.axis ? new GrowF32() : null;
    this.I = new GrowU32();
    this.vcount = 0;
    this.col = [1, 1, 1];
    this.glowValue = 0;
    this.lat = [0, 0, 0, 0];
    this.axisValue = [0, 0, 0, 0];
    // affine transform (column-major like THREE.Matrix4.elements) + normal matrix
    this.m = new Float64Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
    this.nm = new Float64Array([1, 0, 0, 0, 1, 0, 0, 0, 1]);
    this.identity = true;
    this._stack = [];
  }

  get triangleCount() {
    return this.I.n / 3;
  }

  // ------------------------------------------------------------------ state
  color(c) {
    this.col = linearColor(c);
    return this;
  }
  glow(v) {
    this.glowValue = v;
    return this;
  }
  lattice(a, b, c, d) {
    this.lat = [a, b, c, d];
    return this;
  }

  /** Sets the local->world transform from a THREE.Matrix4 (or resets it with null). */
  setMatrix(mat) {
    if (!mat) {
      this.m.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
      this.nm.set([1, 0, 0, 0, 1, 0, 0, 0, 1]);
      this.identity = true;
      return this;
    }
    this.m.set(mat.elements);
    const n3 = new THREE.Matrix3().getNormalMatrix(mat);
    this.nm.set(n3.elements);
    this.identity = false;
    return this;
  }

  /**
   * Local frame: origin + three axis vectors ({x,y,z}); local (a, b, c) maps to
   * origin + a*ax + b*ay + c*az. Axes should be orthonormal (normals use the same matrix).
   */
  setFrame(origin, ax, ay, az) {
    const m = new THREE.Matrix4().set(
      ax.x, ay.x, az.x, origin.x,
      ax.y, ay.y, az.y, origin.y,
      ax.z, ay.z, az.z, origin.z,
      0, 0, 0, 1,
    );
    return this.setMatrix(m);
  }

  /** Convenience: translate + rotate about Y (three.js convention) + optional uniform scale. */
  setPlacement(x, y, z, rotY = 0, scale = 1) {
    const m = new THREE.Matrix4().makeRotationY(rotY);
    if (scale !== 1) m.scale(new THREE.Vector3(scale, scale, scale));
    m.setPosition(x, y, z);
    return this.setMatrix(m);
  }

  push() {
    this._stack.push([this.m.slice(), this.nm.slice(), this.identity]);
    return this;
  }
  pop() {
    const [m, nm, id] = this._stack.pop();
    this.m.set(m);
    this.nm.set(nm);
    this.identity = id;
    return this;
  }

  // ------------------------------------------------------------------ raw
  /** Adds one vertex (local coords) and returns its index. */
  vert(x, y, z, nx, ny, nz, u = 0, v = 0) {
    const P = this.P;
    const N = this.N;
    P.reserve(3);
    N.reserve(3);
    if (this.identity) {
      P.a[P.n++] = x;
      P.a[P.n++] = y;
      P.a[P.n++] = z;
      N.a[N.n++] = nx;
      N.a[N.n++] = ny;
      N.a[N.n++] = nz;
    } else {
      const m = this.m;
      P.a[P.n++] = m[0] * x + m[4] * y + m[8] * z + m[12];
      P.a[P.n++] = m[1] * x + m[5] * y + m[9] * z + m[13];
      P.a[P.n++] = m[2] * x + m[6] * y + m[10] * z + m[14];
      const q = this.nm;
      let ax = q[0] * nx + q[3] * ny + q[6] * nz;
      let ay = q[1] * nx + q[4] * ny + q[7] * nz;
      let az = q[2] * nx + q[5] * ny + q[8] * nz;
      const l = Math.hypot(ax, ay, az) || 1;
      N.a[N.n++] = ax / l;
      N.a[N.n++] = ay / l;
      N.a[N.n++] = az / l;
    }
    const C = this.C;
    C.reserve(3);
    C.a[C.n++] = this.col[0];
    C.a[C.n++] = this.col[1];
    C.a[C.n++] = this.col[2];
    const UV = this.UV;
    UV.reserve(2);
    UV.a[UV.n++] = u;
    UV.a[UV.n++] = v;
    const G = this.G;
    G.reserve(1);
    G.a[G.n++] = this.glowValue;
    if (this.L) {
      this.L.reserve(4);
      const L = this.L.a;
      let k = this.L.n;
      L[k++] = this.lat[0];
      L[k++] = this.lat[1];
      L[k++] = this.lat[2];
      L[k++] = this.lat[3];
      this.L.n = k;
    }
    if (this.A) {
      this.A.reserve(4);
      const A = this.A.a;
      let k = this.A.n;
      const av = this.axisValue;
      if (this.identity) {
        A[k++] = av[0];
        A[k++] = av[1];
        A[k++] = av[2];
      } else {
        const m = this.m;
        A[k++] = m[0] * av[0] + m[4] * av[1] + m[8] * av[2] + m[12];
        A[k++] = m[1] * av[0] + m[5] * av[1] + m[9] * av[2] + m[13];
        A[k++] = m[2] * av[0] + m[6] * av[1] + m[10] * av[2] + m[14];
      }
      A[k++] = av[3];
      this.A.n = k;
    }
    return this.vcount++;
  }

  tri(a, b, c) {
    const I = this.I;
    I.reserve(3);
    I.a[I.n++] = a;
    I.a[I.n++] = b;
    I.a[I.n++] = c;
    return this;
  }

  /** Quad from four vertex indices listed counter-clockwise (seen from the front). */
  quadIdx(a, b, c, d) {
    this.tri(a, b, c);
    this.tri(a, c, d);
    return this;
  }

  /**
   * Flat quad from four local points (CCW seen from the front); normal computed. uv: u along
   * p0->p1 (m), v along p0->p3 (m), offset by (u0, v0).
   */
  quad(p0, p1, p2, p3, u0 = 0, v0 = 0) {
    const ex = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]];
    const ey = [p3[0] - p0[0], p3[1] - p0[1], p3[2] - p0[2]];
    let nx = ex[1] * ey[2] - ex[2] * ey[1];
    let ny = ex[2] * ey[0] - ex[0] * ey[2];
    let nz = ex[0] * ey[1] - ex[1] * ey[0];
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l;
    ny /= l;
    nz /= l;
    const lu = Math.hypot(...ex);
    const lv = Math.hypot(...ey);
    const a = this.vert(p0[0], p0[1], p0[2], nx, ny, nz, u0, v0);
    const b = this.vert(p1[0], p1[1], p1[2], nx, ny, nz, u0 + lu, v0);
    const c = this.vert(p2[0], p2[1], p2[2], nx, ny, nz, u0 + lu, v0 + lv);
    const d = this.vert(p3[0], p3[1], p3[2], nx, ny, nz, u0, v0 + lv);
    this.quadIdx(a, b, c, d);
    return this;
  }

  // ------------------------------------------------------------------ primitives
  /**
   * Axis-aligned box (local) from min/max corners. `skip`: string of faces to omit
   * ('t'op, 'b'ottom, 'x' -X, 'X' +X, 'z' -Z, 'Z' +Z). UVs in metres (u horizontal, v = y).
   */
  box(x0, y0, z0, x1, y1, z1, skip = '') {
    if (!skip.includes('X')) this._face4([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], -z1, y0);
    if (!skip.includes('x')) this._face4([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], z0, y0);
    if (!skip.includes('Z')) this._face4([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], x0, y0);
    if (!skip.includes('z')) this._face4([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], -x1, y0);
    if (!skip.includes('t')) this._face4([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], x0, -z1, true);
    if (!skip.includes('b')) this._face4([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0], x0, z0, true);
    return this;
  }

  /** Box by centre + half extents. */
  boxC(cx, cy, cz, hx, hy, hz, skip = '') {
    return this.box(cx - hx, cy - hy, cz - hz, cx + hx, cy + hy, cz + hz, skip);
  }

  _face4(p0, p1, p2, p3, n, u0, v0, flat = false) {
    const lu = Math.hypot(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]);
    const lv = Math.hypot(p3[0] - p0[0], p3[1] - p0[1], p3[2] - p0[2]);
    const a = this.vert(p0[0], p0[1], p0[2], n[0], n[1], n[2], u0, v0);
    const b = this.vert(p1[0], p1[1], p1[2], n[0], n[1], n[2], u0 + lu, v0);
    const c = this.vert(p2[0], p2[1], p2[2], n[0], n[1], n[2], u0 + lu, v0 + lv);
    const d = this.vert(p3[0], p3[1], p3[2], n[0], n[1], n[2], u0, v0 + lv);
    this.quadIdx(a, b, c, d);
    void flat;
  }

  /**
   * Oriented beam (rectangular section w x h) from point a to b (local coords). `up` picks the
   * section orientation (default: world-ish +Y, or +X for vertical beams).
   */
  beam(a, b, w, h, up = null, skipEnds = false) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const len = Math.hypot(d[0], d[1], d[2]);
    if (len < 1e-6) return this;
    const fx = [d[0] / len, d[1] / len, d[2] / len];
    let u = up ?? (Math.abs(fx[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0]);
    // side = fx x u ; up' = side x fx
    let sx = [fx[1] * u[2] - fx[2] * u[1], fx[2] * u[0] - fx[0] * u[2], fx[0] * u[1] - fx[1] * u[0]];
    let sl = Math.hypot(...sx) || 1;
    sx = sx.map((v) => v / sl);
    const ux = [sx[1] * fx[2] - sx[2] * fx[1], sx[2] * fx[0] - sx[0] * fx[2], sx[0] * fx[1] - sx[1] * fx[0]];
    const hw = w / 2;
    const hh = h / 2;
    const corner = (p, s, t) => [p[0] + sx[0] * s + ux[0] * t, p[1] + sx[1] * s + ux[1] * t, p[2] + sx[2] * s + ux[2] * t];
    const A = [corner(a, -hw, -hh), corner(a, hw, -hh), corner(a, hw, hh), corner(a, -hw, hh)];
    const B = [corner(b, -hw, -hh), corner(b, hw, -hh), corner(b, hw, hh), corner(b, -hw, hh)];
    // four sides: (A0,A1,B1,B0) bottom (-up), (A1,A2,B2,B1) +side, (A2,A3,B3,B2) top, (A3,A0,B0,B3) -side
    this.quad(A[1], A[0], B[0], B[1]);
    this.quad(A[2], A[1], B[1], B[2]);
    this.quad(A[3], A[2], B[2], B[3]);
    this.quad(A[0], A[3], B[3], B[0]);
    if (!skipEnds) {
      this.quad(A[0], A[1], A[2], A[3]);
      this.quad(B[1], B[0], B[3], B[2]);
    }
    return this;
  }

  /**
   * Vertical prism: polygon ring [[x, z], …] (counter-clockwise seen from above, i.e. from +Y
   * with +X right and -Z up the page) extruded from y0 to y1. Side uv: u = perimeter metres.
   */
  prism(ring, y0, y1, { top = true, bottom = false, u0 = 0, shade = null } = {}) {
    const n = ring.length;
    let u = u0;
    const base = this.col;
    for (let i = 0; i < n; i++) {
      if (shade) this.col = [base[0] * shade[i], base[1] * shade[i], base[2] * shade[i]];
      const p = ring[i];
      const q = ring[(i + 1) % n];
      const ex = q[0] - p[0];
      const ez = q[1] - p[1];
      const len = Math.hypot(ex, ez);
      if (len < 1e-6) continue;
      // outward normal of a CCW ring (seen from +Y, x right, -z up the page): (-ez, 0, ex) / len
      const nx = -ez / len;
      const nz = ex / len;
      const a = this.vert(p[0], y0, p[1], nx, 0, nz, u, y0);
      const b = this.vert(q[0], y0, q[1], nx, 0, nz, u + len, y0);
      const c = this.vert(q[0], y1, q[1], nx, 0, nz, u + len, y1);
      const d = this.vert(p[0], y1, p[1], nx, 0, nz, u, y1);
      this.quadIdx(a, b, c, d);
      u += len;
    }
    this.col = base;
    if (top) this.cap(ring, y1, true);
    if (bottom) this.cap(ring, y0, false);
    return this;
  }

  /** Flat polygon cap at height y (earcut triangulation). up=true faces +Y. */
  cap(ring, y, up = true) {
    const pts = ring.map((p) => new THREE.Vector2(p[0], -p[1]));
    const tris = THREE.ShapeUtils.triangulateShape(pts, []);
    const base = this.vcount;
    const ny = up ? 1 : -1;
    for (const p of ring) this.vert(p[0], y, p[1], 0, ny, 0, p[0], p[1]);
    for (const t of tris) {
      if (up) this.tri(base + t[0], base + t[1], base + t[2]);
      else this.tri(base + t[0], base + t[2], base + t[1]);
    }
    return this;
  }

  /**
   * Lofts between two rings of equal length (ring0 at y0 -> ring1 at y1): tapered prisms,
   * pyramids (ring1 tiny), etc. Normals per face (flat shading).
   */
  loft(ring0, y0, ring1, y1, { top = false, bottom = false } = {}) {
    const n = ring0.length;
    let u = 0;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const p0 = [ring0[i][0], y0, ring0[i][1]];
      const p1 = [ring0[j][0], y0, ring0[j][1]];
      const p2 = [ring1[j][0], y1, ring1[j][1]];
      const p3 = [ring1[i][0], y1, ring1[i][1]];
      this.quad(p0, p1, p2, p3, u, y0);
      u += Math.hypot(p1[0] - p0[0], p1[2] - p0[2]);
    }
    if (top) this.cap(ring1, y1, true);
    if (bottom) this.cap(ring0, y0, false);
    return this;
  }

  /**
   * Surface of revolution around the local Y axis: profile [[r, y], …] from bottom to top.
   * Smooth normals. segs around. `phase`: start angle.
   */
  lathe(profile, segs = 16, { phase = 0, cx = 0, cz = 0, arc = Math.PI * 2 } = {}) {
    const rows = profile.length;
    const base = this.vcount;
    const full = Math.abs(arc - Math.PI * 2) < 1e-6;
    const cols = full ? segs : segs + 1;
    // profile normals (2D): perpendicular to the tangent
    const pn = [];
    for (let i = 0; i < rows; i++) {
      const a = profile[Math.max(0, i - 1)];
      const b = profile[Math.min(rows - 1, i + 1)];
      const dr = b[0] - a[0];
      const dy = b[1] - a[1];
      const l = Math.hypot(dr, dy) || 1;
      pn.push([dy / l, -dr / l]);
    }
    let vAcc = 0;
    for (let i = 0; i < rows; i++) {
      if (i > 0) vAcc += Math.hypot(profile[i][0] - profile[i - 1][0], profile[i][1] - profile[i - 1][1]);
      for (let k = 0; k < cols; k++) {
        const t = phase + (arc * k) / segs;
        const c = Math.cos(t);
        const s = Math.sin(t);
        const r = profile[i][0];
        this.vert(cx + r * c, profile[i][1], cz - r * s, pn[i][0] * c, pn[i][1], -pn[i][0] * s, (t * Math.max(r, 0.5)), vAcc);
      }
    }
    for (let i = 0; i < rows - 1; i++) {
      for (let k = 0; k < segs; k++) {
        const k1 = full ? (k + 1) % segs : k + 1;
        const a = base + i * cols + k;
        const b = base + i * cols + k1;
        const c = base + (i + 1) * cols + k1;
        const d = base + (i + 1) * cols + k;
        this.quadIdx(a, b, c, d);
      }
    }
    return this;
  }

  /** Vertical (tapered) cylinder with optional caps. */
  cylinder(cx, cz, r0, r1, y0, y1, segs = 12, { top = true, bottom = false, phase = 0 } = {}) {
    this.lathe([[r0, y0], [r1, y1]], segs, { phase, cx, cz });
    if (top && r1 > 0) this.cap(regularRing(r1, segs, phase, cx, cz), y1, true);
    if (bottom && r0 > 0) this.cap(regularRing(r0, segs, phase, cx, cz), y0, false);
    return this;
  }

  /**
   * Tube along a polyline of local points [[x,y,z], …] (rotation-minimising frames). When the
   * builder has the `axis` attribute, each vertex stores its axis point + radius.
   */
  tube(points, radius, segs = 8, { capStart = false, capEnd = false } = {}) {
    const n = points.length;
    if (n < 2) return this;
    const base = this.vcount;
    // tangents
    const T = [];
    for (let i = 0; i < n; i++) {
      const a = points[Math.max(0, i - 1)];
      const b = points[Math.min(n - 1, i + 1)];
      const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const l = Math.hypot(...d) || 1;
      T.push(d.map((v) => v / l));
    }
    // initial normal: any vector perpendicular to T0 (prefer horizontal-ish frames)
    let ref = Math.abs(T[0][1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    let Nn = cross(cross(T[0], ref), T[0]);
    Nn = norm(Nn);
    let vAcc = 0;
    for (let i = 0; i < n; i++) {
      if (i > 0) {
        // parallel transport: remove the tangent component
        const t = T[i];
        const dot = Nn[0] * t[0] + Nn[1] * t[1] + Nn[2] * t[2];
        Nn = norm([Nn[0] - dot * t[0], Nn[1] - dot * t[1], Nn[2] - dot * t[2]]);
        vAcc += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1], points[i][2] - points[i - 1][2]);
      }
      const B = cross(T[i], Nn);
      const p = points[i];
      if (this.A) this.axisValue = [p[0], p[1], p[2], radius];
      for (let k = 0; k < segs; k++) {
        const ang = (k / segs) * Math.PI * 2;
        const c = Math.cos(ang);
        const s = Math.sin(ang);
        const nx = Nn[0] * c + B[0] * s;
        const ny = Nn[1] * c + B[1] * s;
        const nz = Nn[2] * c + B[2] * s;
        this.vert(p[0] + nx * radius, p[1] + ny * radius, p[2] + nz * radius, nx, ny, nz, (k / segs) * radius * 6.283, vAcc);
      }
    }
    for (let i = 0; i < n - 1; i++) {
      for (let k = 0; k < segs; k++) {
        const k1 = (k + 1) % segs;
        this.quadIdx(base + i * segs + k, base + i * segs + k1, base + (i + 1) * segs + k1, base + (i + 1) * segs + k);
      }
    }
    void capStart;
    void capEnd;
    return this;
  }

  /** Appends another builder's buffers (same attribute layout) — used to merge parts. */
  append(other) {
    const off = this.vcount;
    for (const k of ['P', 'N', 'C', 'UV', 'G', 'L', 'A']) {
      if (!this[k] || !other[k]) continue;
      this[k].reserve(other[k].n);
      this[k].a.set(other[k].a.subarray(0, other[k].n), this[k].n);
      this[k].n += other[k].n;
    }
    this.I.reserve(other.I.n);
    for (let i = 0; i < other.I.n; i++) this.I.a[this.I.n++] = other.I.a[i] + off;
    this.vcount += other.vcount;
    return this;
  }

  /** Builds a THREE.BufferGeometry (null when empty). */
  toGeometry() {
    if (this.vcount === 0) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.P.view(), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(this.N.view(), 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.C.view(), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(this.UV.view(), 2));
    g.setAttribute('glow', new THREE.BufferAttribute(this.G.view(), 1));
    if (this.L) g.setAttribute('lattice', new THREE.BufferAttribute(this.L.view(), 4));
    if (this.A) g.setAttribute('axis', new THREE.BufferAttribute(this.A.view(), 4));
    const idx = this.vcount > 65535 ? this.I.a.slice(0, this.I.n) : Uint16Array.from(this.I.a.subarray(0, this.I.n));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }
}

/** Regular polygon ring (CCW seen from +Y) of radius r. */
export function regularRing(r, segs, phase = 0, cx = 0, cz = 0) {
  const out = [];
  for (let k = 0; k < segs; k++) {
    const t = phase + (k / segs) * Math.PI * 2;
    out.push([cx + r * Math.cos(t), cz - r * Math.sin(t)]);
  }
  return out;
}

/** Axis-aligned rectangle ring centred at (cx, cz), CCW seen from +Y. */
export function rectRing(cx, cz, hx, hz) {
  return [
    [cx - hx, cz + hz],
    [cx + hx, cz + hz],
    [cx + hx, cz - hz],
    [cx - hx, cz - hz],
  ];
}

/** Rounded rectangle ring (corner radius rc, k segments per corner), CCW seen from +Y. */
export function roundedRectRing(hx, hz, rc, k = 4, cx = 0, cz = 0) {
  const out = [];
  rc = Math.min(rc, hx, hz);
  const corners = [
    [hx - rc, -(hz - rc), 0], // +x, -z (north-east in local): angles 0..90
    [-(hx - rc), -(hz - rc), 0.5 * Math.PI],
    [-(hx - rc), hz - rc, Math.PI],
    [hx - rc, hz - rc, 1.5 * Math.PI],
  ];
  for (const [ox, oz, a0] of corners) {
    for (let i = 0; i <= k; i++) {
      const a = a0 + (i / k) * 0.5 * Math.PI;
      out.push([cx + ox + rc * Math.cos(a), cz + oz - rc * Math.sin(a)]);
    }
  }
  return out;
}

/** Makes a ring counter-clockwise seen from +Y (x right, -z up). */
export function ccwRing(ring) {
  let a = 0;
  for (let i = 0; i < ring.length; i++) {
    const p = ring[i];
    const q = ring[(i + 1) % ring.length];
    a += p[0] * -q[1] - q[0] * -p[1];
  }
  return a >= 0 ? ring : ring.slice().reverse();
}

export function cross(a, b) {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}
export function norm(a) {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
}
