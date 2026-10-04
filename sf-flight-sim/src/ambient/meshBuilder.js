// Tiny procedural mesh toolkit for low-poly ambient models (aircraft, boats, cars, birds).
// Produces non-indexed BufferGeometries with: position, normal, color, aPaint (material zone id),
// aAnim (vec4: animation mode + params) and aZone (vec4: per-zone parameters for procedural paint).
import * as THREE from 'three';

export class MeshBuilder {
  constructor() {
    this.pos = [];
    this.nrm = [];
    this.col = [];
    this.paint = [];
    this.anim = [];
    this.zone = [];
    this.state = { color: [1, 1, 1], paint: 0, anim: [0, 0, 0, 0], zone: [0, 0, 0, 0] };
  }

  /** Sets attributes for subsequently added vertices. color: hex or [r,g,b] (sRGB hex is converted to linear). */
  set({ color, paint, anim, zone } = {}) {
    if (color !== undefined) this.state.color = toLinear(color);
    if (paint !== undefined) this.state.paint = paint;
    if (anim !== undefined) this.state.anim = anim;
    if (zone !== undefined) this.state.zone = zone;
    return this;
  }

  _v(p, n) {
    const s = this.state;
    this.pos.push(p[0], p[1], p[2]);
    this.nrm.push(n[0], n[1], n[2]);
    this.col.push(s.color[0], s.color[1], s.color[2]);
    this.paint.push(s.paint);
    this.anim.push(s.anim[0], s.anim[1], s.anim[2], s.anim[3]);
    this.zone.push(s.zone[0], s.zone[1], s.zone[2], s.zone[3]);
  }

  /** Flat-shaded triangle (normal from winding: counter-clockwise = front). */
  tri(a, b, c) {
    const n = faceNormal(a, b, c);
    this._v(a, n);
    this._v(b, n);
    this._v(c, n);
    return this;
  }

  /** Smooth triangle with explicit normals. */
  triN(a, b, c, na, nb, nc) {
    this._v(a, na);
    this._v(b, nb);
    this._v(c, nc);
    return this;
  }

  quad(a, b, c, d) {
    return this.tri(a, b, c).tri(a, c, d);
  }

  /** Convex polygon fan. */
  poly(pts) {
    for (let i = 1; i < pts.length - 1; i++) this.tri(pts[0], pts[i], pts[i + 1]);
    return this;
  }

  /**
   * Axis-aligned box centred at (cx, cy, cz). Optional taper: top face scaled by `top` [sx, sz].
   */
  box(cx, cy, cz, sx, sy, sz, { top = [1, 1], topShift = [0, 0], bottom = true } = {}) {
    const hx = sx / 2;
    const hy = sy / 2;
    const hz = sz / 2;
    const tx = hx * top[0];
    const tz = hz * top[1];
    const b = [
      [cx - hx, cy - hy, cz - hz], [cx + hx, cy - hy, cz - hz], [cx + hx, cy - hy, cz + hz], [cx - hx, cy - hy, cz + hz],
    ];
    const t = [
      [cx - tx + topShift[0], cy + hy, cz - tz + topShift[1]], [cx + tx + topShift[0], cy + hy, cz - tz + topShift[1]],
      [cx + tx + topShift[0], cy + hy, cz + tz + topShift[1]], [cx - tx + topShift[0], cy + hy, cz + tz + topShift[1]],
    ];
    this.quad(t[0], t[3], t[2], t[1]); // top
    if (bottom) this.quad(b[0], b[1], b[2], b[3]);
    this.quad(b[0], t[0], t[1], b[1]); // -z
    this.quad(b[1], t[1], t[2], b[2]); // +x
    this.quad(b[2], t[2], t[3], b[3]); // +z
    this.quad(b[3], t[3], t[0], b[0]); // -x
    return this;
  }

  /**
   * Lathe along +Z with elliptical sections: [{z, rx, ry, yc, xc?}], smooth normals.
   * Rings go nose (first) → tail (last). Closed with a point if the end radius is 0.
   */
  lathe(sections, segs = 12, { capStart = false, capEnd = false, cx = 0, arc = [0, Math.PI * 2] } = {}) {
    const rings = sections.map((s) => {
      const ring = [];
      for (let j = 0; j <= segs; j++) {
        const th = arc[0] + ((arc[1] - arc[0]) * j) / segs;
        const c = Math.cos(th);
        const sn = Math.sin(th);
        ring.push({
          p: [cx + (s.xc ?? 0) + s.rx * c, s.yc + s.ry * sn, s.z],
          n: normalize([c / Math.max(s.rx, 1e-3), sn / Math.max(s.ry, 1e-3), 0]),
        });
      }
      return ring;
    });
    // tilt normals by the radius slope along z
    for (let i = 0; i < sections.length; i++) {
      const a = sections[Math.max(0, i - 1)];
      const b = sections[Math.min(sections.length - 1, i + 1)];
      const dz = b.z - a.z || 1;
      const dr = (b.rx + b.ry - a.rx - a.ry) / 2 / dz;
      for (const v of rings[i]) {
        v.n = normalize([v.n[0], v.n[1], -dr]);
      }
    }
    for (let i = 0; i < rings.length - 1; i++) {
      for (let j = 0; j < segs; j++) {
        const a = rings[i][j];
        const b = rings[i][j + 1];
        const c = rings[i + 1][j + 1];
        const d = rings[i + 1][j];
        this.triN(a.p, b.p, c.p, a.n, b.n, c.n);
        this.triN(a.p, c.p, d.p, a.n, c.n, d.n);
      }
    }
    if (capStart) {
      const s = sections[0];
      const ctr = [cx + (s.xc ?? 0), s.yc, s.z];
      for (let j = 0; j < segs; j++) this.tri(ctr, rings[0][j + 1].p, rings[0][j].p);
    }
    if (capEnd) {
      const s = sections[sections.length - 1];
      const last = rings[rings.length - 1];
      const ctr = [cx + (s.xc ?? 0), s.yc, s.z];
      for (let j = 0; j < segs; j++) this.tri(ctr, last[j].p, last[j + 1].p);
    }
    return this;
  }

  /**
   * Tapered lifting surface between two airfoil sections.
   * root/tip: { p: [x,y,z] leading edge, chord, thick } ; chord runs along +Z.
   * `up` is the thickness axis ([0,1,0] for wings, [1,0,0] for a vertical fin).
   */
  surface(root, tip, { up = [0, 1, 0], capTip = true } = {}) {
    // 6-point airfoil: LE, upper 25 %, upper 65 %, TE, lower 65 %, lower 25 %
    const foil = [
      [0, 0], [0.22, 0.5], [0.62, 0.32], [1, 0], [0.62, -0.22], [0.22, -0.38],
    ];
    const sec = (s) => foil.map(([c, t]) => [s.p[0] + up[0] * t * s.thick, s.p[1] + up[1] * t * s.thick, s.p[2] + c * s.chord]);
    const A = sec(root);
    const B = sec(tip);
    for (let k = 0; k < foil.length; k++) {
      const k2 = (k + 1) % foil.length;
      this.quad(A[k], A[k2], B[k2], B[k]);
    }
    if (capTip) this.poly(B);
    return this;
  }

  /** Cylinder along an axis: 'x' | 'y' | 'z', from a0 to a1 at centre (c1, c2) of the other two axes. */
  cylinder(axis, a0, a1, c1, c2, r0, r1 = r0, segs = 10, { caps = true } = {}) {
    const ring = (a, r) => {
      const out = [];
      for (let j = 0; j <= segs; j++) {
        const th = (j / segs) * Math.PI * 2;
        const u = Math.cos(th) * r;
        const v = Math.sin(th) * r;
        let p;
        let n;
        if (axis === 'x') {
          p = [a, c1 + u, c2 + v];
          n = [0, Math.cos(th), Math.sin(th)];
        } else if (axis === 'y') {
          p = [c1 + u, a, c2 + v];
          n = [Math.cos(th), 0, Math.sin(th)];
        } else {
          p = [c1 + u, c2 + v, a];
          n = [Math.cos(th), Math.sin(th), 0];
        }
        out.push({ p, n });
      }
      return out;
    };
    const A = ring(a0, r0);
    const B = ring(a1, r1);
    for (let j = 0; j < segs; j++) {
      this.triN(A[j].p, B[j].p, B[j + 1].p, A[j].n, B[j].n, B[j + 1].n);
      this.triN(A[j].p, B[j + 1].p, A[j + 1].p, A[j].n, B[j + 1].n, A[j + 1].n);
    }
    if (caps) {
      const cA = axis === 'x' ? [a0, c1, c2] : axis === 'y' ? [c1, a0, c2] : [c1, c2, a0];
      const cB = axis === 'x' ? [a1, c1, c2] : axis === 'y' ? [c1, a1, c2] : [c1, c2, a1];
      for (let j = 0; j < segs; j++) {
        this.tri(cA, A[j + 1].p, A[j].p);
        this.tri(cB, B[j].p, B[j + 1].p);
      }
    }
    return this;
  }

  /**
   * Smooth surface through a grid of points rows[i][j] ([x,y,z]); quads (i,j)-(i+1,j+1) wound so
   * the front face is on the left of +i when walking +j (flip with `flip`). Vertex normals are
   * accumulated from the faces (degenerate rows such as a ship's stem are fine).
   */
  gridSurface(rows, { flip = false } = {}) {
    const ni = rows.length;
    const nj = rows[0].length;
    const nrm = rows.map((r) => r.map(() => [0, 0, 0]));
    const addN = (i, j, n) => {
      const a = nrm[i][j];
      a[0] += n[0];
      a[1] += n[1];
      a[2] += n[2];
    };
    for (let i = 0; i < ni - 1; i++) {
      for (let j = 0; j < nj - 1; j++) {
        const a = rows[i][j];
        const b = rows[i + 1][j];
        const c = rows[i + 1][j + 1];
        const d = rows[i][j + 1];
        const raw = cross([c[0] - a[0], c[1] - a[1], c[2] - a[2]], [d[0] - b[0], d[1] - b[1], d[2] - b[2]]);
        const n = flip ? [-raw[0], -raw[1], -raw[2]] : raw;
        addN(i, j, n);
        addN(i + 1, j, n);
        addN(i + 1, j + 1, n);
        addN(i, j + 1, n);
      }
    }
    const N = nrm.map((r) => r.map(normalize));
    for (let i = 0; i < ni - 1; i++) {
      for (let j = 0; j < nj - 1; j++) {
        const a = rows[i][j];
        const b = rows[i + 1][j];
        const c = rows[i + 1][j + 1];
        const d = rows[i][j + 1];
        if (flip) {
          this.triN(a, c, b, N[i][j], N[i + 1][j + 1], N[i + 1][j]);
          this.triN(a, d, c, N[i][j], N[i][j + 1], N[i + 1][j + 1]);
        } else {
          this.triN(a, b, c, N[i][j], N[i + 1][j], N[i + 1][j + 1]);
          this.triN(a, c, d, N[i][j], N[i + 1][j + 1], N[i][j + 1]);
        }
      }
    }
    return this;
  }

  /** Thin strut (box) from p to q with square section w. */
  strut(p, q, w) {
    const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
    const L = Math.hypot(d[0], d[1], d[2]);
    const dir = [d[0] / L, d[1] / L, d[2] / L];
    const ref = Math.abs(dir[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    const u = normalize(cross(dir, ref));
    const v = normalize(cross(dir, u));
    const h = w / 2;
    const c = (o, su, sv) => [o[0] + (u[0] * su + v[0] * sv) * h, o[1] + (u[1] * su + v[1] * sv) * h, o[2] + (u[2] * su + v[2] * sv) * h];
    const P = [c(p, -1, -1), c(p, 1, -1), c(p, 1, 1), c(p, -1, 1)];
    const Q = [c(q, -1, -1), c(q, 1, -1), c(q, 1, 1), c(q, -1, 1)];
    for (let k = 0; k < 4; k++) this.quad(P[k], P[(k + 1) % 4], Q[(k + 1) % 4], Q[k]);
    return this;
  }

  /** Runs `fn(builder)` and then appends an X-mirrored copy of what it added. */
  mirrorX(fn) {
    const start = this.pos.length / 3;
    fn(this);
    const end = this.pos.length / 3;
    for (let i = start; i < end; i += 3) {
      // reverse winding so flat normals of the mirrored copy stay outward
      for (const k of [i, i + 2, i + 1]) {
        this.pos.push(-this.pos[k * 3], this.pos[k * 3 + 1], this.pos[k * 3 + 2]);
        this.nrm.push(-this.nrm[k * 3], this.nrm[k * 3 + 1], this.nrm[k * 3 + 2]);
        this.col.push(this.col[k * 3], this.col[k * 3 + 1], this.col[k * 3 + 2]);
        this.paint.push(this.paint[k]);
        const a = this.anim.slice(k * 4, k * 4 + 4);
        // mirrored animation pivots: x components flip for rotor/prop pivots
        if (a[0] === 2 || a[0] === 4) a[1] = -a[1];
        this.anim.push(a[0], a[1], a[2], a[3]);
        const z = this.zone.slice(k * 4, k * 4 + 4);
        this.zone.push(z[0], z[1], z[2], z[3]);
      }
    }
    return this;
  }

  /** Transforms vertices added after `start` (vertex index) by a Matrix4. */
  transformSince(start, m) {
    const v = new THREE.Vector3();
    const nm = new THREE.Matrix3().getNormalMatrix(m);
    for (let i = start; i < this.pos.length / 3; i++) {
      v.fromArray(this.pos, i * 3).applyMatrix4(m).toArray(this.pos, i * 3);
      v.fromArray(this.nrm, i * 3).applyMatrix3(nm).normalize().toArray(this.nrm, i * 3);
    }
    return this;
  }

  get vertexCount() {
    return this.pos.length / 3;
  }

  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nrm, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('aPaint', new THREE.Float32BufferAttribute(this.paint, 1));
    g.setAttribute('aAnim', new THREE.Float32BufferAttribute(this.anim, 4));
    g.setAttribute('aZone', new THREE.Float32BufferAttribute(this.zone, 4));
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }
}

function faceNormal(a, b, c) {
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  return normalize(cross(u, v));
}
function cross(a, b) {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}
function normalize(a) {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
}
const _c = new THREE.Color();
/** sRGB hex / [r,g,b] (sRGB 0..1) -> linear [r,g,b]. */
export function toLinear(color) {
  if (Array.isArray(color)) {
    _c.setRGB(color[0], color[1], color[2], THREE.SRGBColorSpace);
  } else {
    _c.setHex(color, THREE.SRGBColorSpace);
  }
  return [_c.r, _c.g, _c.b];
}
