// Tiny procedural geometry kit for the ambient vehicles (airliners, boats, cars, gulls).
//
// Every vertex carries, besides position/normal/colour:
//   aPart   — what it is (PART.*): the shared vehicle shader animates gear, flaps, rotors, sails, wings
//   aPivot  — hinge/pivot point of that part (gear collapses into it; flaps/rotors/sails rotate about it)
//   aParam  — per-part scalar (flap deflection scale, rotor rate, dither coverage, car/truck variant…)
//   aAccent — 0..1 blend from the vertex colour to the per-instance livery colour (instanceColor)
// Geometry is non-indexed with per-face colours so colour bands stay crisp on few polygons.
import * as THREE from 'three';

export const PART = Object.freeze({
  BODY: 0,
  GEAR: 1,
  FLAP: 2,
  ROTOR: 3,
  SAIL: 4,
  WINDOW: 5,
  DISC: 6, // dithered see-through disc (propeller / rotor blur); aParam = coverage 0..1
  WING: 7, // flapping bird wing
  TAILROTOR: 8,
  HEADLAMP: 9,
  TAILLAMP: 10,
});

const _c = new THREE.Color();

/** Linear-space RGB triple from an sRGB hex (three converts on set). */
export function rgb(hex) {
  _c.set(hex);
  return [_c.r, _c.g, _c.b];
}

export class GeoBuilder {
  constructor() {
    this.pos = [];
    this.nrm = [];
    this.col = [];
    this.part = [];
    this.pivot = [];
    this.param = [];
    this.accent = [];
    this.cur = { color: [1, 1, 1], part: PART.BODY, pivot: [0, 0, 0], param: 0, accent: 0 };
  }

  /** Sets the attribute state for the following primitives. color: hex or [r,g,b] (linear). */
  set({ color, part, pivot, param, accent } = {}) {
    if (color !== undefined) this.cur.color = Array.isArray(color) ? color : rgb(color);
    if (part !== undefined) this.cur.part = part;
    if (pivot !== undefined) this.cur.pivot = pivot;
    if (param !== undefined) this.cur.param = param;
    if (accent !== undefined) this.cur.accent = accent;
    return this;
  }

  /** Resets part/pivot/param/accent to defaults (keeps colour). */
  reset() {
    return this.set({ part: PART.BODY, pivot: [0, 0, 0], param: 0, accent: 0 });
  }

  _vert(p, n, color) {
    const c = this.cur;
    this.pos.push(p[0], p[1], p[2]);
    this.nrm.push(n[0], n[1], n[2]);
    const col = color ?? c.color;
    this.col.push(col[0], col[1], col[2]);
    this.part.push(c.part);
    this.pivot.push(c.pivot[0], c.pivot[1], c.pivot[2]);
    this.param.push(c.param);
    this.accent.push(c.accent);
  }

  /** Triangle with a flat normal (counter-clockwise = front). Optional per-vertex normals. */
  tri(a, b, c, na, nb, nc, color) {
    if (!na) {
      const ux = b[0] - a[0];
      const uy = b[1] - a[1];
      const uz = b[2] - a[2];
      const vx = c[0] - a[0];
      const vy = c[1] - a[1];
      const vz = c[2] - a[2];
      let nx = uy * vz - uz * vy;
      let ny = uz * vx - ux * vz;
      let nz = ux * vy - uy * vx;
      const l = Math.hypot(nx, ny, nz) || 1;
      nx /= l;
      ny /= l;
      nz /= l;
      na = nb = nc = [nx, ny, nz];
    }
    this._vert(a, na, color);
    this._vert(b, nb, color);
    this._vert(c, nc, color);
    return this;
  }

  /** Triangle with a flat normal and a separate pivot per vertex (hinged parts along a swept hinge line). */
  triP(a, b, c, pa, pb, pc, color) {
    const start = this.pos.length;
    this.tri(a, b, c, null, null, null, color);
    const pv = [pa, pb, pc];
    for (let k = 0; k < 3; k++) {
      const o = start + k * 3;
      this.pivot[o] = pv[k][0];
      this.pivot[o + 1] = pv[k][1];
      this.pivot[o + 2] = pv[k][2];
    }
    return this;
  }

  /**
   * Hinged flap: quad from the hinge line (a → b) to the trailing edge (d ← c), double-sided, each vertex
   * pivoting about its own point on the hinge line. Uses the current part/param/colour.
   */
  flap(a, b, c, d) {
    this.triP(a, d, c, a, a, b);
    this.triP(a, c, b, a, b, b);
    this.triP(a, c, d, a, b, a);
    this.triP(a, b, c, a, b, b);
    return this;
  }

  /** Quad a-b-c-d (counter-clockwise). */
  quad(a, b, c, d, color) {
    this.tri(a, b, c, null, null, null, color);
    this.tri(a, c, d, null, null, null, color);
    return this;
  }

  /** Double-sided quad (sails, fins seen from both sides). */
  quad2(a, b, c, d, color) {
    this.quad(a, b, c, d, color);
    this.quad(d, c, b, a, color);
    return this;
  }

  tri2(a, b, c, color) {
    this.tri(a, b, c, null, null, null, color);
    this.tri(c, b, a, null, null, null, color);
    return this;
  }

  /**
   * Box from 8 corners given as a lower (y0) and upper (y1) quad, each [x0,x1] × [z0,z1] with optional
   * separate top extents (for tapered boxes). Axis aligned when top* are omitted.
   */
  box(x0, x1, y0, y1, z0, z1, { top, colors, skip } = {}) {
    const t = top ?? { x0, x1, z0, z1 };
    const B = [
      [x0, y0, z0],
      [x1, y0, z0],
      [x1, y0, z1],
      [x0, y0, z1],
    ];
    const T = [
      [t.x0, y1, t.z0],
      [t.x1, y1, t.z0],
      [t.x1, y1, t.z1],
      [t.x0, y1, t.z1],
    ];
    const col = (k) => (colors && colors[k] ? (Array.isArray(colors[k]) ? colors[k] : rgb(colors[k])) : undefined);
    const skipped = (k) => skip && skip.includes(k);
    if (!skipped('top')) this.quad(T[0], T[3], T[2], T[1], col('top')); // top (+y)
    if (!skipped('bottom')) this.quad(B[0], B[1], B[2], B[3], col('bottom')); // bottom
    if (!skipped('front')) this.quad(B[0], T[0], T[1], B[1], col('front')); // -z (front)
    if (!skipped('back')) this.quad(B[2], T[2], T[3], B[3], col('back')); // +z
    if (!skipped('left')) this.quad(B[3], T[3], T[0], B[0], col('left')); // -x
    if (!skipped('right')) this.quad(B[1], T[1], T[2], B[2], col('right')); // +x
    return this;
  }

  /**
   * Tube along Z through elliptical rings {z, rx, ry, cy, cx?}. Smooth normals, per-face colours from
   * colorFn(zMid, angleMid) where angle 0 = top, +π/2 = right (+x), π = bottom. Ends capped to a point
   * when the first/last ring radius is ~0.
   */
  tube(rings, seg, colorFn) {
    const P = [];
    const N = [];
    for (const r of rings) {
      const pr = [];
      const nr = [];
      for (let j = 0; j <= seg; j++) {
        const a = (j / seg) * Math.PI * 2;
        const sx = Math.sin(a);
        const cy = Math.cos(a);
        pr.push([(r.cx ?? 0) + sx * r.rx, r.cy + cy * r.ry, r.z]);
        // ellipse normal
        const nx = sx / Math.max(r.rx, 1e-4);
        const ny = cy / Math.max(r.ry, 1e-4);
        const l = Math.hypot(nx, ny) || 1;
        nr.push([nx / l, ny / l, 0]);
      }
      P.push(pr);
      N.push(nr);
    }
    // tilt the normals by the ring-to-ring radius change (so tapered nose/tail shade correctly)
    for (let i = 0; i < rings.length; i++) {
      const a = rings[Math.max(0, i - 1)];
      const b = rings[Math.min(rings.length - 1, i + 1)];
      const dz = b.z - a.z || 1e-4;
      const dr = (b.rx + b.ry) / 2 - (a.rx + a.ry) / 2;
      const slope = -dr / dz; // normal z component per unit radial
      for (let j = 0; j <= seg; j++) {
        const n = N[i][j];
        const l = Math.hypot(n[0], n[1], slope) || 1;
        N[i][j] = [n[0] / l, n[1] / l, slope / l];
      }
    }
    for (let i = 0; i < rings.length - 1; i++) {
      const zMid = (rings[i].z + rings[i + 1].z) / 2;
      for (let j = 0; j < seg; j++) {
        const aMid = ((j + 0.5) / seg) * Math.PI * 2;
        const color = colorFn ? colorFn(zMid, aMid, i, j) : undefined;
        const col = color === undefined ? undefined : Array.isArray(color) ? color : rgb(color);
        const p00 = P[i][j];
        const p01 = P[i][j + 1];
        const p10 = P[i + 1][j];
        const p11 = P[i + 1][j + 1];
        // ring i is further forward (smaller z) than ring i+1; outward-facing winding
        this.tri(p00, p10, p11, N[i][j], N[i + 1][j], N[i + 1][j + 1], col);
        this.tri(p00, p11, p01, N[i][j], N[i + 1][j + 1], N[i][j + 1], col);
      }
    }
    return this;
  }

  /** Cylinder along the X axis (wheels). */
  cylX(cx, cy, cz, radius, width, seg = 8, color) {
    const x0 = cx - width / 2;
    const x1 = cx + width / 2;
    for (let j = 0; j < seg; j++) {
      const a0 = (j / seg) * Math.PI * 2;
      const a1 = ((j + 1) / seg) * Math.PI * 2;
      const y0 = cy + Math.cos(a0) * radius;
      const z0 = cz + Math.sin(a0) * radius;
      const y1 = cy + Math.cos(a1) * radius;
      const z1 = cz + Math.sin(a1) * radius;
      this.quad([x0, y0, z0], [x0, y1, z1], [x1, y1, z1], [x1, y0, z0], color);
      this.tri([x0, cy, cz], [x0, y1, z1], [x0, y0, z0], null, null, null, color);
      this.tri([x1, cy, cz], [x1, y0, z0], [x1, y1, z1], null, null, null, color);
    }
    return this;
  }

  /** Vertical cylinder (masts, rotor hubs). */
  cylY(cx, cz, y0, y1, radius, seg = 6, color) {
    for (let j = 0; j < seg; j++) {
      const a0 = (j / seg) * Math.PI * 2;
      const a1 = ((j + 1) / seg) * Math.PI * 2;
      const p0 = [cx + Math.sin(a0) * radius, 0, cz - Math.cos(a0) * radius];
      const p1 = [cx + Math.sin(a1) * radius, 0, cz - Math.cos(a1) * radius];
      this.quad([p0[0], y0, p0[2]], [p0[0], y1, p0[2]], [p1[0], y1, p1[2]], [p1[0], y0, p1[2]], color);
      this.tri([cx, y1, cz], [p1[0], y1, p1[2]], [p0[0], y1, p0[2]], null, null, null, color);
    }
    return this;
  }

  /**
   * Tapered, swept lifting surface (wing / stabiliser) from root to tip. Each station: {x, y, z (leading
   * edge), c (chord), t (thickness)}. `mirror` adds the left (−x) copy. Returns nothing; uses current state.
   */
  surface(root, tip, { mirror = true, colorTop, colorBottom, vertical = false } = {}) {
    const build = (sx) => {
      const R = { ...root, x: root.x * sx };
      const Tp = { ...tip, x: tip.x * sx };
      const pts = (st) => {
        const h = st.t / 2;
        if (vertical) {
          // fin: thickness along x, span along y
          return {
            le: [st.x, st.y, st.z],
            teL: [st.x - h * 0.3, st.y, st.z + st.c],
            upL: [st.x - h, st.y, st.z + st.c * 0.35],
            upR: [st.x + h, st.y, st.z + st.c * 0.35],
            teR: [st.x + h * 0.3, st.y, st.z + st.c],
          };
        }
        return {
          le: [st.x, st.y, st.z],
          up: [st.x, st.y + h, st.z + st.c * 0.3],
          dn: [st.x, st.y - h * 0.6, st.z + st.c * 0.3],
          te: [st.x, st.y, st.z + st.c],
        };
      };
      const a = pts(R);
      const b = pts(Tp);
      const flip = sx < 0;
      const q = (p0, p1, p2, p3, color) => (flip ? this.quad(p3, p2, p1, p0, color) : this.quad(p0, p1, p2, p3, color));
      const ct = colorTop ? (Array.isArray(colorTop) ? colorTop : rgb(colorTop)) : undefined;
      const cb = colorBottom ? (Array.isArray(colorBottom) ? colorBottom : rgb(colorBottom)) : undefined;
      if (vertical) {
        q(a.le, a.upL, b.upL, b.le, ct); // left front
        q(a.upL, a.teL, b.teL, b.upL, ct); // left rear
        q(a.le, b.le, b.upR, a.upR, ct); // right front
        q(a.upR, b.upR, b.teR, a.teR, ct); // right rear
        q(a.teL, a.teR, b.teR, b.teL, ct); // trailing edge
        this.tri2(b.le, b.upR, b.upL, ct); // tip (double-sided, tiny)
        this.tri2(b.upL, b.upR, b.teR, ct);
        this.tri2(b.upL, b.teR, b.teL, ct);
        return;
      }
      q(a.le, a.up, b.up, b.le, ct); // upper front
      q(a.up, a.te, b.te, b.up, ct); // upper rear
      q(a.le, b.le, b.dn, a.dn, cb); // lower front
      q(a.dn, b.dn, b.te, a.te, cb); // lower rear
      // tip cap
      if (flip) {
        this.tri(b.le, b.te, b.up, null, null, null, ct);
        this.tri(b.le, b.dn, b.te, null, null, null, cb);
      } else {
        this.tri(b.le, b.up, b.te, null, null, null, ct);
        this.tri(b.le, b.te, b.dn, null, null, null, cb);
      }
    };
    build(1);
    if (mirror) build(-1);
    return this;
  }

  /**
   * Planform prism: polygon [[x,z]…] extruded from y0 to y1. Order the polygon counter-clockwise in the
   * (x right, z up) plane — i.e. clockwise on a north-up map (NW, NE, SE, SW) — and star-shaped.
   */
  prism(poly, y0, y1, { topColor, sideColor, bottom = false } = {}) {
    const n = poly.length;
    const tc = topColor ? (Array.isArray(topColor) ? topColor : rgb(topColor)) : undefined;
    const sc = sideColor ? (Array.isArray(sideColor) ? sideColor : rgb(sideColor)) : undefined;
    // top: fan (polygon must be convex-ish / star-shaped from its centroid)
    let cx = 0;
    let cz = 0;
    for (const [x, z] of poly) {
      cx += x / n;
      cz += z / n;
    }
    for (let i = 0; i < n; i++) {
      const [ax, az] = poly[i];
      const [bx, bz] = poly[(i + 1) % n];
      this.tri([cx, y1, cz], [bx, y1, bz], [ax, y1, az], null, null, null, tc);
      if (bottom) this.tri([cx, y0, cz], [ax, y0, az], [bx, y0, bz], null, null, null, tc);
      this.quad([ax, y0, az], [ax, y1, az], [bx, y1, bz], [bx, y0, bz], sc);
    }
    return this;
  }

  /** Appends another builder's geometry transformed by a Matrix4 (normals by its rotation). */
  merge(other, matrix) {
    const v = new THREE.Vector3();
    const nm = new THREE.Matrix3().getNormalMatrix(matrix);
    for (let i = 0; i < other.pos.length; i += 3) {
      v.set(other.pos[i], other.pos[i + 1], other.pos[i + 2]).applyMatrix4(matrix);
      this.pos.push(v.x, v.y, v.z);
      v.set(other.nrm[i], other.nrm[i + 1], other.nrm[i + 2]).applyMatrix3(nm).normalize();
      this.nrm.push(v.x, v.y, v.z);
      v.set(other.pivot[i], other.pivot[i + 1], other.pivot[i + 2]).applyMatrix4(matrix);
      this.pivot.push(v.x, v.y, v.z);
      this.col.push(other.col[i], other.col[i + 1], other.col[i + 2]);
    }
    this.part.push(...other.part);
    this.param.push(...other.param);
    this.accent.push(...other.accent);
    return this;
  }

  get vertexCount() {
    return this.pos.length / 3;
  }

  /** Builds the BufferGeometry. */
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nrm, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('aPart', new THREE.Float32BufferAttribute(this.part, 1));
    g.setAttribute('aPivot', new THREE.Float32BufferAttribute(this.pivot, 3));
    g.setAttribute('aParam', new THREE.Float32BufferAttribute(this.param, 1));
    g.setAttribute('aAccent', new THREE.Float32BufferAttribute(this.accent, 1));
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }
}
