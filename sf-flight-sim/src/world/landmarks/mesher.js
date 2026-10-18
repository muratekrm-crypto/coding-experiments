// Mesher: a tiny immediate-mode geometry writer for procedural landmarks.
//
// Every landmark is written into ONE non-indexed BufferGeometry per material (usually just one:
// the shared landmark material reads colour, PBR and night-emissive values per vertex), so a
// whole bridge costs a single draw call. Primitives are written in a local frame set with
// `setFrame()` (origin + basis), which lets builders think in "along the bridge / across / up"
// coordinates while the output lands in the mesh's local space (world minus the mesh origin,
// which keeps float32 vertex precision at ~1 mm even 25 km from the world origin).
//
// Per-vertex attributes:
//   position, normal (flat for prisms/boxes, smooth for tubes)
//   color  (linear RGB)                       -> diffuse
//   aPbr   (roughness, metalness, weathering, thin) -> PBR + procedural grime amount; thin > 0 marks a
//          slender member (cable, suspender, truss bar) of that half-thickness (m): the vertex shader
//          inflates it to stay ≥ ~1 px wide at any distance, so cables don't vanish into aliasing
//   aEmit  (r, g, b, windows)                 -> night emissive radiance (× env nightFactor);
//                                                windows > 0 adds a procedural lit-window grid.
//          rgb is stored sqrt-encoded (fine steps for the dim floodlight gradients), alpha linearly.
//          `emitFn` (optional) computes the rgb per vertex from position + normal (floodlighting).
// Attributes are quantised to their GPU formats as they are written (29 bytes per vertex), so the
// time-sliced packing in geometryJob() is a plain copy into exact-size arrays.

const GROW = 1.6;

/**
 * Growable typed buffer. The Mesher keeps every attribute in its final GPU format while writing
 * (float32 positions, int8 normals, uint16 colour, uint8 PBR / emissive: 29 bytes per vertex), so a
 * big landmark's build allocates (and later copies) less than half the memory of float32 staging.
 */
class TypedBuf {
  constructor(Type, itemSize, cap = 4096) {
    this.Type = Type;
    this.itemSize = itemSize;
    this.a = new Type(cap * itemSize);
    this.n = 0; // elements written
  }
  ensure(extra) {
    if (this.n + extra <= this.a.length) return;
    const b = new this.Type(Math.max(this.a.length * GROW, this.n + extra) | 0);
    b.set(this.a.subarray(0, this.n));
    this.a = b;
  }
  push3(x, y, z) {
    this.ensure(3);
    const a = this.a;
    a[this.n++] = x;
    a[this.n++] = y;
    a[this.n++] = z;
  }
  push4(x, y, z, w) {
    this.ensure(4);
    const a = this.a;
    a[this.n++] = x;
    a[this.n++] = y;
    a[this.n++] = z;
    a[this.n++] = w;
  }
}

/** Unit-range float -> int8 (normalized, rounded). */
const q8 = (v) => {
  const q = v * 127;
  return q >= 0 ? (q + 0.5) | 0 : (q - 0.5) | 0;
};
/** Linear 0..1 -> uint16 (normalized, rounded). */
const q16 = (v) => (v * 65535 + 0.5) | 0;
/** Emissive radiance -> uint8 sqrt code (× 255 / EMIT_SCALE; decoded in the shader). */
const qEmit = (v) => Math.sqrt(Math.max(0, v / EMIT_SCALE)) * 255;

/** sRGB hex -> linear RGB triple. */
export function hexToLinear(hex) {
  const c = (v) => {
    v /= 255;
    return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  return [c((hex >> 16) & 255), c((hex >> 8) & 255), c(hex & 255)];
}

export class Mesher {
  constructor() {
    this.P = new TypedBuf(Float32Array, 3);
    this.N = new TypedBuf(Int8Array, 3);
    this.C = new TypedBuf(Uint16Array, 3);
    this.R = new TypedBuf(Uint8ClampedArray, 4); // values × 255 (the clamped array rounds + clamps)
    this.E = new TypedBuf(Uint8ClampedArray, 4);
    this.col = [0.5, 0.5, 0.5]; // linear rgb (emitFns read it)
    this.colQ = this.col.map(q16);
    this.pbr = [0.7, 0.0, 0.0];
    this.thinR = 0;
    this.emit = [0, 0, 0, 0];
    this.emitQ = [0, 0, 0, 0];
    /**
     * Optional per-vertex emissive: (p [x,y,z] mesh-local, n [x,y,z] unit, mesher, out) -> out [r,g,b].
     * Overrides glow() rgb while set (the windows channel still comes from glow()).
     * @type {null | ((p:number[], n:number[], m:Mesher, out:number[]) => number[])}
     */
    this.emitFn = null;
    // frame: world = o + x*ex + y*ey + z*ez   (local x = along, y = up, z = across by convention)
    this.o = [0, 0, 0];
    this.ex = [1, 0, 0];
    this.ey = [0, 1, 0];
    this.ez = [0, 0, 1];
  }

  get vertexCount() {
    return this.P.n / 3;
  }

  /** Surface: colour (sRGB hex), roughness, metalness, weathering 0..1. */
  paint(hex, roughness = 0.7, metalness = 0.0, weathering = 0.0) {
    this.col = hexToLinear(hex);
    this.colQ = this.col.map(q16);
    this.pbr = [roughness, metalness, weathering];
    return this;
  }

  /** Marks following geometry as a slender member of half-thickness r (0 = normal geometry). */
  thin(r = 0) {
    this.thinR = r;
    return this;
  }

  /** Night emissive (linear rgb radiance, × nightFactor) and procedural windows amount. */
  glow(r = 0, g = 0, b = 0, windows = 0) {
    this.emit = [r, g, b, windows];
    this.emitQ = [qEmit(r), qEmit(g), qEmit(b), (windows / EMIT_SCALE) * 255];
    return this;
  }

  /** Sets the local frame. ex/ey/ez need not be unit (scale allowed) but should be orthogonal. */
  setFrame(o, ex = [1, 0, 0], ey = [0, 1, 0], ez = [0, 0, 1]) {
    this.o = o;
    this.ex = ex;
    this.ey = ey;
    this.ez = ez;
    return this;
  }

  /** Frame with origin (x,y,z), heading of local +x in degrees (0 = north, 90 = east). Local +z is to the right of +x. */
  setFrameHeading(x, y, z, headingDeg) {
    const h = (headingDeg * Math.PI) / 180;
    const ax = Math.sin(h);
    const az = -Math.cos(h);
    // right of the heading: rotate +90° clockwise seen from above -> (cos, sin)
    return this.setFrame([x, y, z], [ax, 0, az], [0, 1, 0], [-az, 0, ax]);
  }

  // local -> frame space
  tp(x, y, z, out) {
    const { o, ex, ey, ez } = this;
    out[0] = o[0] + x * ex[0] + y * ey[0] + z * ez[0];
    out[1] = o[1] + x * ex[1] + y * ey[1] + z * ez[1];
    out[2] = o[2] + x * ex[2] + y * ey[2] + z * ez[2];
    return out;
  }
  tn(x, y, z, out) {
    const { ex, ey, ez } = this;
    let nx = x * ex[0] + y * ey[0] + z * ez[0];
    let ny = x * ex[1] + y * ey[1] + z * ez[1];
    let nz = x * ex[2] + y * ey[2] + z * ez[2];
    // (Math.sqrt, not Math.hypot: this runs per vertex and hypot is several times slower)
    const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
    out[0] = nx / l;
    out[1] = ny / l;
    out[2] = nz / l;
    return out;
  }

  _vert(p, n) {
    this.P.push3(p[0], p[1], p[2]);
    this.N.push3(q8(n[0]), q8(n[1]), q8(n[2]));
    const c = this.colQ;
    this.C.push3(c[0], c[1], c[2]);
    const r = this.pbr;
    this.R.push4(r[0] * 255, r[1] * 255, r[2] * 255, this.thinR * 255);
    const e = this.emitQ;
    if (this.emitFn) {
      const o = this.emitFn(p, n, this, _e);
      this.E.push4(qEmit(o[0]), qEmit(o[1]), qEmit(o[2]), e[3]);
    } else this.E.push4(e[0], e[1], e[2], e[3]);
  }

  /** Sets (or clears with null) the per-vertex emissive function. */
  emitBy(fn) {
    this.emitFn = fn;
    return this;
  }

  /** Triangle in FRAME-LOCAL coordinates (arrays [x,y,z]); flat normal. CCW = front. */
  tri(a, b, c) {
    const A = this.tp(a[0], a[1], a[2], _a);
    const B = this.tp(b[0], b[1], b[2], _b);
    const C = this.tp(c[0], c[1], c[2], _c);
    const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2];
    const vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2];
    _n[0] = uy * vz - uz * vy;
    _n[1] = uz * vx - ux * vz;
    _n[2] = ux * vy - uy * vx;
    const l = Math.sqrt(_n[0] * _n[0] + _n[1] * _n[1] + _n[2] * _n[2]);
    if (l < 1e-12) return;
    _n[0] /= l;
    _n[1] /= l;
    _n[2] /= l;
    this._vert(A, _n);
    this._vert(B, _n);
    this._vert(C, _n);
  }

  /** Quad a-b-c-d (CCW seen from the front). */
  quad(a, b, c, d) {
    this.tri(a, b, c);
    this.tri(a, c, d);
  }

  /** Triangle with explicit (local) normals per vertex — for smooth surfaces. */
  triN(a, b, c, na, nb, nc) {
    this._vert(this.tp(a[0], a[1], a[2], _a), this.tn(na[0], na[1], na[2], _n));
    this._vert(this.tp(b[0], b[1], b[2], _a), this.tn(nb[0], nb[1], nb[2], _n));
    this._vert(this.tp(c[0], c[1], c[2], _a), this.tn(nc[0], nc[1], nc[2], _n));
  }

  /**
   * Axis-aligned (in frame) box from min to max corner. faces: bitmask to skip faces
   * (1 -x, 2 +x, 4 -y, 8 +y, 16 -z, 32 +z).
   */
  box(x0, y0, z0, x1, y1, z1, skip = 0) {
    this.hexa([
      [x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0],
      [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1],
    ], skip);
  }

  /**
   * Deformed box from 8 corners in box() order: [x0y0z0, x1y0z0, x1y1z0, x0y1z0, x0y0z1, x1y0z1,
   * x1y1z1, x0y1z1] (e.g. a slab whose top follows a sloping road). skip as for box().
   */
  hexa(p, skip = 0) {
    if (!(skip & 16)) this.quad(p[1], p[0], p[3], p[2]); // -z
    if (!(skip & 32)) this.quad(p[4], p[5], p[6], p[7]); // +z
    if (!(skip & 1)) this.quad(p[0], p[4], p[7], p[3]); // -x
    if (!(skip & 2)) this.quad(p[5], p[1], p[2], p[6]); // +x
    if (!(skip & 4)) this.quad(p[0], p[1], p[5], p[4]); // -y
    if (!(skip & 8)) this.quad(p[3], p[7], p[6], p[2]); // +y
  }

  /** Box centred at (cx,cy,cz) with full sizes (sx,sy,sz). */
  boxC(cx, cy, cz, sx, sy, sz, skip = 0) {
    this.box(cx - sx / 2, cy - sy / 2, cz - sz / 2, cx + sx / 2, cy + sy / 2, cz + sz / 2, skip);
  }

  /**
   * Beam: a box of cross-section w (side) × h (up-ish) from point a to b (frame-local).
   * `up` hint is the frame +y unless the beam is vertical.
   */
  beam(a, b, w, h, skipEnds = false) {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
    const L = Math.hypot(dx, dy, dz);
    if (L < 1e-6) return;
    const d = [dx / L, dy / L, dz / L];
    let up = Math.abs(d[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0];
    // s = d × up (side), u = s × d
    let s = [d[1] * up[2] - d[2] * up[1], d[2] * up[0] - d[0] * up[2], d[0] * up[1] - d[1] * up[0]];
    const sl = Math.hypot(s[0], s[1], s[2]);
    s = [s[0] / sl, s[1] / sl, s[2] / sl];
    const u = [s[1] * d[2] - s[2] * d[1], s[2] * d[0] - s[0] * d[2], s[0] * d[1] - s[1] * d[0]];
    const hw = w / 2, hh = h / 2;
    const corner = (p, ss, uu) => [p[0] + s[0] * ss + u[0] * uu, p[1] + s[1] * ss + u[1] * uu, p[2] + s[2] * ss + u[2] * uu];
    const A = [corner(a, -hw, -hh), corner(a, hw, -hh), corner(a, hw, hh), corner(a, -hw, hh)];
    const B = [corner(b, -hw, -hh), corner(b, hw, -hh), corner(b, hw, hh), corner(b, -hw, hh)];
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      this.quad(A[i], B[i], B[j], A[j]);
    }
    if (!skipEnds) {
      this.quad(A[0], A[1], A[2], A[3]);
      this.quad(B[3], B[2], B[1], B[0]);
    }
  }

  /**
   * Vertical prism: polygon (CCW seen from above, frame-local [x, z] pairs) extruded from y0 to y1.
   * caps: 1 bottom, 2 top. Optional scaleTop shrinks the top ring towards (cx, cz) (taper).
   */
  prism(poly, y0, y1, caps = 3, scaleTop = 1, cx = 0, cz = 0) {
    poly = ccw(poly);
    const n = poly.length;
    const top = poly.map(([x, z]) => [cx + (x - cx) * scaleTop, cz + (z - cz) * scaleTop]);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const [ax, az] = poly[i];
      const [bx, bz] = poly[j];
      const [tax, taz] = top[i];
      const [tbx, tbz] = top[j];
      this.quad([ax, y0, az], [tax, y1, taz], [tbx, y1, tbz], [bx, y0, bz]);
    }
    if (caps & 2) this.capEar(top, y1, true);
    if (caps & 1) this.capEar(poly, y0, false);
  }

  _cap(poly, y, up) {
    // fan triangulation (convex polygons only — callers pass convex rings or use capEar)
    poly = ccw(poly);
    const n = poly.length;
    for (let i = 1; i < n - 1; i++) {
      const a = [poly[0][0], y, poly[0][1]];
      const b = [poly[i][0], y, poly[i][1]];
      const c = [poly[i + 1][0], y, poly[i + 1][1]];
      if (up) this.tri(a, c, b);
      else this.tri(a, b, c);
    }
  }

  /** Ear-clipped horizontal cap for concave polygons (frame-local [x,z], winding as prism()). */
  capEar(poly, y, up = true) {
    poly = ccw(poly);
    const idx = earcut2(poly);
    for (let i = 0; i < idx.length; i += 3) {
      const a = poly[idx[i]], b = poly[idx[i + 1]], c = poly[idx[i + 2]];
      const A = [a[0], y, a[1]], B = [b[0], y, b[1]], C = [c[0], y, c[1]];
      if (up) this.tri(A, C, B);
      else this.tri(A, B, C);
    }
  }

  /**
   * Surface of revolution around the local y axis: profile [[r, y], …] bottom to top.
   * Smooth normals around, flat between profile rings unless smoothProfile.
   */
  lathe(profile, segments = 16, cx = 0, cz = 0, phase = 0) {
    const n = profile.length;
    const ring = (i, k) => {
      const t = phase + (k / segments) * Math.PI * 2;
      const [r, y] = profile[i];
      return [cx + Math.cos(t) * r, y, cz + Math.sin(t) * r];
    };
    for (let i = 0; i < n - 1; i++) {
      const [r0, y0] = profile[i];
      const [r1, y1] = profile[i + 1];
      const dr = r1 - r0, dy = y1 - y0;
      const L = Math.hypot(dr, dy) || 1;
      const nr = dy / L, ny = -dr / L; // outward normal in (r, y)
      for (let k = 0; k < segments; k++) {
        const t0 = phase + (k / segments) * Math.PI * 2;
        const t1 = phase + ((k + 1) / segments) * Math.PI * 2;
        const a = ring(i, k), b = ring(i, k + 1), c = ring(i + 1, k + 1), d = ring(i + 1, k);
        const na = [Math.cos(t0) * nr, ny, Math.sin(t0) * nr];
        const nb = [Math.cos(t1) * nr, ny, Math.sin(t1) * nr];
        this.triN(a, c, b, na, nb, nb);
        this.triN(a, d, c, na, na, nb);
      }
    }
  }

  /**
   * Tube along a polyline of frame-local points with a constant radius. Smooth normals.
   * Parallel-transport frames, so long cables do not twist.
   */
  tube(points, radius, radial = 8) {
    const n = points.length;
    if (n < 2) return;
    // rings in flat arrays (no per-vertex allocation: long cables are the most vertex-heavy parts
    // of the bridges and are built inside the per-frame build budget)
    const R1 = radial + 1;
    const RP = new Float64Array(n * R1 * 3);
    const RN = new Float64Array(n * R1 * 3);
    const cs = new Float64Array(R1), sn = new Float64Array(R1);
    for (let k = 0; k <= radial; k++) {
      const ang = (k / radial) * Math.PI * 2;
      cs[k] = Math.cos(ang);
      sn[k] = Math.sin(ang);
    }
    let nx = 0, ny = 1, nz = 0;
    for (let i = 0; i < n; i++) {
      const a = points[i > 0 ? i - 1 : 0], b = points[i < n - 1 ? i + 1 : n - 1];
      let tx = b[0] - a[0], ty = b[1] - a[1], tz = b[2] - a[2];
      const tl = Math.sqrt(tx * tx + ty * ty + tz * tz) || 1;
      tx /= tl;
      ty /= tl;
      tz /= tl;
      // initial normal
      if (i === 0 && Math.abs(ty) >= 0.9) {
        nx = 1;
        ny = 0;
      }
      // remove the tangent component (parallel transport approximation)
      const d = nx * tx + ny * ty + nz * tz;
      nx -= d * tx;
      ny -= d * ty;
      nz -= d * tz;
      const nl = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
      nx /= nl;
      ny /= nl;
      nz /= nl;
      const bx = ty * nz - tz * ny, by = tz * nx - tx * nz, bz = tx * ny - ty * nx;
      const p = points[i];
      for (let k = 0; k <= radial; k++) {
        const qx = nx * cs[k] + bx * sn[k], qy = ny * cs[k] + by * sn[k], qz = nz * cs[k] + bz * sn[k];
        const o = (i * R1 + k) * 3;
        RN[o] = qx;
        RN[o + 1] = qy;
        RN[o + 2] = qz;
        RP[o] = p[0] + qx * radius;
        RP[o + 1] = p[1] + qy * radius;
        RP[o + 2] = p[2] + qz * radius;
      }
    }
    for (let i = 0; i < n - 1; i++) {
      for (let k = 0; k < radial; k++) {
        const a = (i * R1 + k) * 3, b = a + 3, d = a + R1 * 3, c = d + 3;
        this._vl(RP, RN, a);
        this._vl(RP, RN, b);
        this._vl(RP, RN, c);
        this._vl(RP, RN, a);
        this._vl(RP, RN, c);
        this._vl(RP, RN, d);
      }
    }
  }

  /** Emits a vertex from flat frame-local position / normal arrays at offset o (smooth normal). */
  _vl(P, N, o) {
    this._vert(this.tp(P[o], P[o + 1], P[o + 2], _a), this.tn(N[o], N[o + 1], N[o + 2], _n));
  }

  /**
   * Lofts a stack of closed rings (frame-local [[x, z], …], all the same length, CCW like prism())
   * through heights ys. Smooth normals around the ring (flat between rings). capTop caps the last
   * ring (ear clipping).
   */
  loft(rings, ys, { smooth = true, capTop = true, capBottom = false } = {}) {
    const n = rings[0].length;
    const nrm = (ring, i, slope) => {
      const p = ring[(i + n - 1) % n], q = ring[(i + 1) % n];
      const tx = q[0] - p[0], tz = q[1] - p[1];
      const l = Math.hypot(tx, tz) || 1;
      // outward normal of a CCW (positive signed area) ring: (tz, -tx)
      return [tz / l, slope, -tx / l];
    };
    for (let r = 0; r < rings.length - 1; r++) {
      const A = ccwSame(rings[r], rings[0]), B = ccwSame(rings[r + 1], rings[0]);
      const y0 = ys[r], y1 = ys[r + 1];
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        const a = [A[i][0], y0, A[i][1]], b = [A[j][0], y0, A[j][1]];
        const c = [B[j][0], y1, B[j][1]], d = [B[i][0], y1, B[i][1]];
        if (!smooth) {
          this.quad(a, d, c, b);
          continue;
        }
        // slope term: how much the ring shrinks per metre of height
        const ri = Math.hypot(A[i][0] - B[i][0], A[i][1] - B[i][1]) / Math.max(1e-3, y1 - y0);
        const na = nrm(A, i, ri), nb = nrm(A, j, ri), nc = nrm(B, j, ri), nd = nrm(B, i, ri);
        this.triN(a, d, c, na, nd, nc);
        this.triN(a, c, b, na, nc, nb);
      }
    }
    if (capTop) this.capEar(rings[rings.length - 1], ys[ys.length - 1], true);
    if (capBottom) this.capEar(rings[0], ys[0], false);
  }

  /** Builds a THREE.BufferGeometry (bounds computed) in one go. */
  toGeometry(THREE) {
    const job = this.geometryJob(THREE, Infinity);
    let r;
    while (!(r = job.next()).done);
    return r.value;
  }

  /**
   * Time-sliceable conversion to a THREE.BufferGeometry: copies the (already compact) attributes
   * into exact-size arrays, yielding after every `slice` vertices so a large landmark's packing can
   * be spread over frames. Vertex format, 29 bytes: float32 position, int8 normal, uint16 linear
   * colour, uint8 PBR (+ thin radius in metres, ≤ 1 m) and uint8 emissive (rgb sqrt-encoded ×
   * EMIT_SCALE, windows/mode linear; decoded in the shader). Integer attributes are normalized.
   * Bounds are computed on the way.
   * @returns {Generator<undefined, import('three').BufferGeometry>}
   */
  *geometryJob(THREE, slice = 60000) {
    const n = this.P.n / 3;
    const P = new Float32Array(n * 3);
    const N = new Int8Array(n * 3);
    const C = new Uint16Array(n * 3);
    const R = new Uint8Array(n * 4);
    const E = new Uint8Array(n * 4);
    const pp = this.P.a, nn = this.N.a, cc = this.C.a, rr = this.R.a, ee = this.E.a;
    let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
    if (n > slice) yield; // allocating the output arrays of a big mesh is a step of its own
    for (let v0 = 0; v0 < n; v0 += slice) {
      const v1 = Math.min(n, v0 + slice);
      P.set(pp.subarray(v0 * 3, v1 * 3), v0 * 3);
      N.set(nn.subarray(v0 * 3, v1 * 3), v0 * 3);
      C.set(cc.subarray(v0 * 3, v1 * 3), v0 * 3);
      R.set(rr.subarray(v0 * 4, v1 * 4), v0 * 4);
      E.set(ee.subarray(v0 * 4, v1 * 4), v0 * 4);
      for (let i = v0 * 3; i < v1 * 3; i += 3) {
        const x = P[i], y = P[i + 1], z = P[i + 2];
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
        if (z < z0) z0 = z;
        if (z > z1) z1 = z;
      }
      if (v1 < n) yield;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(N, 3, true));
    g.setAttribute('color', new THREE.BufferAttribute(C, 3, true));
    g.setAttribute('aPbr', new THREE.BufferAttribute(R, 4, true));
    g.setAttribute('aEmit', new THREE.BufferAttribute(E, 4, true));
    if (n === 0) x0 = y0 = z0 = x1 = y1 = z1 = 0;
    g.boundingBox = new THREE.Box3(new THREE.Vector3(x0, y0, z0), new THREE.Vector3(x1, y1, z1));
    // sphere around the box (a little conservative, but no second pass over the vertices)
    const c = new THREE.Vector3((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    g.boundingSphere = new THREE.Sphere(c, Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2);
    return g;
  }
}

/**
 * Mesher.emitBy() function for concrete lit at night by floodlights at its base (pylons, anchorage
 * housings): a dim warm wash fading with height above `baseY`, tops and soffits dark, tinted by the
 * albedo. `relief` scales it (pilasters > 1, recessed walls < 1) so the massing reads at night.
 */
export function concreteFlood(baseY, k0 = 0.05, relief = 1, falloff = 22) {
  return (p, n, m, out) => {
    const ny = n[1];
    const face = ny < -0.5 ? 0.1 : ny > 0.5 ? 0.35 : 1;
    const k = k0 * relief * face * (0.25 + 0.75 * Math.exp(-Math.max(0, p[1] - baseY) / falloff));
    const c = m.col;
    out[0] = c[0] * 1.0 * k;
    out[1] = c[1] * 0.86 * k;
    out[2] = c[2] * 0.62 * k;
    return out;
  };
}

/** Emissive / window-mode attribute range (aEmit is stored as uint8 of value / EMIT_SCALE). */
export const EMIT_SCALE = 4;

const _a = [0, 0, 0];
const _b = [0, 0, 0];
const _c = [0, 0, 0];
const _n = [0, 0, 0];
const _e = [0, 0, 0];

/** Returns ring in the same orientation as ref (by signed area). */
function ccwSame(ring, ref) {
  return ringArea(ring) * ringArea(ref) >= 0 ? (ringArea(ref) >= 0 ? ring : ring.slice().reverse()) : ring.slice().reverse();
}

/** Rounded rectangle ring [[x, z], …] centred at (cx, cz), half sizes hx/hz, corner radius r, rotated by rot (rad). CCW (positive area). */
export function roundedRect(cx, cz, hx, hz, r, segPerCorner = 6, rot = 0) {
  r = Math.min(r, hx, hz);
  const pts = [];
  const corners = [[hx - r, hz - r, 0], [-hx + r, hz - r, Math.PI / 2], [-hx + r, -hz + r, Math.PI], [hx - r, -hz + r, 1.5 * Math.PI]];
  for (const [ox, oz, a0] of corners) {
    for (let k = 0; k <= segPerCorner; k++) {
      const a = a0 + (k / segPerCorner) * (Math.PI / 2);
      pts.push([ox + Math.cos(a) * r, oz + Math.sin(a) * r]);
    }
  }
  const c = Math.cos(rot), s = Math.sin(rot);
  const out = pts.map(([x, z]) => [cx + x * c - z * s, cz + x * s + z * c]);
  return ringArea(out) >= 0 ? out : out.reverse();
}

/** Regular polygon / circle ring, CCW. */
export function circleRing(cx, cz, r, n = 16, phase = 0) {
  const out = [];
  for (let k = 0; k < n; k++) {
    const a = phase + (k / n) * Math.PI * 2;
    out.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]);
  }
  return ringArea(out) >= 0 ? out : out.reverse();
}

/** Signed area (x·z' − x'·z) of a ring [[x,z],…]. */
export function ringArea(poly) {
  let a = 0;
  for (let i = 0, n = poly.length; i < n; i++) {
    const p = poly[i], q = poly[(i + 1) % n];
    a += p[0] * q[1] - q[0] * p[1];
  }
  return a / 2;
}

/** Ring with positive signed area (the orientation prism()/caps expect). */
export function ccw(poly) {
  return ringArea(poly) >= 0 ? poly : poly.slice().reverse();
}

/** Minimal ear clipping for simple polygons [[x,z],…] (either winding). Returns index triples. */
export function earcut2(poly) {
  const n = poly.length;
  if (n < 3) return [];
  let area = 0;
  for (let i = 0; i < n; i++) {
    const [x0, z0] = poly[i];
    const [x1, z1] = poly[(i + 1) % n];
    area += x0 * z1 - x1 * z0;
  }
  const sign = area > 0 ? 1 : -1;
  const V = [...Array(n).keys()];
  const out = [];
  const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const inside = (p, a, b, c) => {
    const d1 = cross(a, b, p) * sign, d2 = cross(b, c, p) * sign, d3 = cross(c, a, p) * sign;
    return d1 >= 0 && d2 >= 0 && d3 >= 0;
  };
  let guard = 0;
  while (V.length > 3 && guard++ < n * n) {
    let clipped = false;
    for (let i = 0; i < V.length; i++) {
      const ia = V[(i + V.length - 1) % V.length], ib = V[i], ic = V[(i + 1) % V.length];
      const a = poly[ia], b = poly[ib], c = poly[ic];
      if (cross(a, b, c) * sign <= 0) continue;
      let ok = true;
      for (const j of V) {
        if (j === ia || j === ib || j === ic) continue;
        if (inside(poly[j], a, b, c)) {
          ok = false;
          break;
        }
      }
      if (!ok) continue;
      out.push(ia, ib, ic);
      V.splice(i, 1);
      clipped = true;
      break;
    }
    if (!clipped) break;
  }
  if (V.length === 3) out.push(V[0], V[1], V[2]);
  return out;
}
