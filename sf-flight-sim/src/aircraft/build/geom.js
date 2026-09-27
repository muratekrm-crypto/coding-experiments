// Procedural geometry toolkit for the aircraft models.
//
// Every surface is a parametric function fn(s, t, out) over s, t ∈ [0, 1] (t may be periodic).
// Grids are sampled from it and normals come from numerical derivatives of the SAME function, so
// separate pieces that tile one surface (left/right fuselage halves, spanwise wing panels) share
// identical seam normals → no visible seams. Creases happen only where we want them: at the edge
// of a function's domain (trailing edges, caps).
//
// Geometry is accumulated into GeoBufs (one per material). Every vertex carries ONE bone index;
// ModelBuilder turns buffers into SkinnedMeshes that share a skeleton, so all moving parts of an
// aircraft (surfaces, gear, props, doors) animate with 1 draw call per material.
import * as THREE from 'three';

const TAU = Math.PI * 2;
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _c = new THREE.Vector3();
const _d = new THREE.Vector3();
const _p = new THREE.Vector3();
const _n = new THREE.Vector3();
const _uv = [0, 0];

// ------------------------------------------------------------------------------------------
// Sampling helpers
// ------------------------------------------------------------------------------------------

/** n evenly spaced values in [a, b]. */
export function linspace(n, a = 0, b = 1) {
  const out = new Array(n);
  for (let i = 0; i < n; i++) out[i] = a + ((b - a) * i) / (n - 1);
  return out;
}

/** n values in [a, b] clustered at both ends (cosine spacing). */
export function cosspace(n, a = 0, b = 1) {
  const out = new Array(n);
  for (let i = 0; i < n; i++) out[i] = a + ((b - a) * (1 - Math.cos((Math.PI * i) / (n - 1)))) / 2;
  return out;
}

/** n values in [a, b] clustered at the start (power > 1) — for rounded noses. */
export function powspace(n, a = 0, b = 1, power = 2) {
  const out = new Array(n);
  for (let i = 0; i < n; i++) out[i] = a + (b - a) * Math.pow(i / (n - 1), power);
  return out;
}

/** Merge several sorted sample arrays (dedupe near-equal values). */
export function mergeSamples(...arrays) {
  const all = arrays.flat().sort((x, y) => x - y);
  const out = [];
  for (const v of all) if (!out.length || v - out[out.length - 1] > 1e-6) out.push(v);
  return out;
}

/**
 * Monotone cubic (Fritsch–Carlson) interpolation through [[x, y], …] (x ascending).
 * Returns f(x); clamps outside the range. No overshoot → safe for fuselage outlines.
 */
export function curve(points) {
  const n = points.length;
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  if (n === 1) return () => ys[0];
  const d = new Array(n - 1);
  const m = new Array(n);
  for (let i = 0; i < n - 1; i++) d[i] = (ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i] || 1e-9);
  m[0] = d[0];
  m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) {
      m[i] = 0;
      m[i + 1] = 0;
      continue;
    }
    const a = m[i] / d[i];
    const b = m[i + 1] / d[i];
    const h = a * a + b * b;
    if (h > 9) {
      const t = 3 / Math.sqrt(h);
      m[i] = t * a * d[i];
      m[i + 1] = t * b * d[i];
    }
  }
  let last = 0;
  return (x) => {
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n - 1]) return ys[n - 1];
    let i = last;
    if (!(x >= xs[i] && x <= xs[i + 1])) {
      let lo = 0;
      let hi = n - 1;
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        if (xs[mid] > x) hi = mid;
        else lo = mid;
      }
      i = lo;
      last = i;
    }
    const h = xs[i + 1] - xs[i];
    const t = (x - xs[i]) / h;
    const t2 = t * t;
    const t3 = t2 * t;
    return (
      (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m[i + 1]
    );
  };
}

/** Piecewise-linear interpolation through [[x, y], …]. */
export function lincurve(points) {
  const n = points.length;
  return (x) => {
    if (x <= points[0][0]) return points[0][1];
    if (x >= points[n - 1][0]) return points[n - 1][1];
    for (let i = 0; i < n - 1; i++) {
      const [x0, y0] = points[i];
      const [x1, y1] = points[i + 1];
      if (x <= x1) return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0 || 1e-9);
    }
    return points[n - 1][1];
  };
}

export const smoothstep = (a, b, x) => {
  const t = Math.min(Math.max((x - a) / (b - a), 0), 1);
  return t * t * (3 - 2 * t);
};

/** Rounded-nose factor 0 → 1 over [z0, z1]: superelliptic cap (p≈2 ellipse, larger = blunter). */
export function noseFactor(z, z0, z1, p = 2) {
  if (z <= z0) return 0;
  if (z >= z1) return 1;
  const u = 1 - (z - z0) / (z1 - z0);
  return Math.pow(Math.max(0, 1 - Math.pow(u, p)), 1 / p);
}

// ------------------------------------------------------------------------------------------
// Geometry buffer
// ------------------------------------------------------------------------------------------

export class GeoBuf {
  constructor() {
    // growable typed arrays: no per-vertex allocations / GC while building
    this.cap = 4096;
    this.n = 0; // vertices
    this.pos = new Float32Array(this.cap * 3);
    this.nrm = new Float32Array(this.cap * 3);
    this.uv = new Float32Array(this.cap * 2);
    this.bone = new Uint16Array(this.cap);
    this.icap = 8192;
    this.ni = 0; // indices
    this.idx = new Uint32Array(this.icap);
  }

  get vertexCount() {
    return this.n;
  }

  get triangleCount() {
    return this.ni / 3;
  }

  _grow() {
    const cap = this.cap * 2;
    const g = (a, k, T) => {
      const b = new T(cap * k);
      b.set(a);
      return b;
    };
    this.pos = g(this.pos, 3, Float32Array);
    this.nrm = g(this.nrm, 3, Float32Array);
    this.uv = g(this.uv, 2, Float32Array);
    this.bone = g(this.bone, 1, Uint16Array);
    this.cap = cap;
  }

  vertex(x, y, z, nx, ny, nz, u, v, bone) {
    if (this.n >= this.cap) this._grow();
    const i = this.n++;
    this.pos[i * 3] = x;
    this.pos[i * 3 + 1] = y;
    this.pos[i * 3 + 2] = z;
    this.nrm[i * 3] = nx;
    this.nrm[i * 3 + 1] = ny;
    this.nrm[i * 3 + 2] = nz;
    this.uv[i * 2] = u;
    this.uv[i * 2 + 1] = v;
    this.bone[i] = bone;
    return i;
  }

  tri(a, b, c) {
    if (this.ni + 3 > this.icap) {
      this.icap *= 2;
      const n = new Uint32Array(this.icap);
      n.set(this.idx);
      this.idx = n;
    }
    this.idx[this.ni++] = a;
    this.idx[this.ni++] = b;
    this.idx[this.ni++] = c;
  }

  /** Builds an indexed BufferGeometry with skinIndex/skinWeight (one bone per vertex). */
  toGeometry() {
    const g = new THREE.BufferGeometry();
    const n = this.n;
    g.setAttribute('position', new THREE.BufferAttribute(this.pos.slice(0, n * 3), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(this.nrm.slice(0, n * 3), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(this.uv.slice(0, n * 2), 2));
    const si = new Uint16Array(n * 4);
    const sw = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      si[i * 4] = this.bone[i];
      sw[i * 4] = 1;
    }
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
    const idx = n > 65535 ? this.idx.slice(0, this.ni) : Uint16Array.from(this.idx.subarray(0, this.ni));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    g.computeBoundingBox();
    g.computeBoundingSphere();
    return g;
  }
}

// ------------------------------------------------------------------------------------------
// Parametric surface sampling
// ------------------------------------------------------------------------------------------

/**
 * Normal of fn at (s, t) from central differences of fn itself (clamped to the domain; t wraps
 * when periodicT). Degenerate points (poles) are nudged into the domain.
 */
export function surfaceNormal(fn, s, t, out, periodicT = false, eps = 1e-4) {
  for (let attempt = 0; attempt < 4; attempt++) {
    const ss = attempt === 0 ? s : s + (s < 0.5 ? 1 : -1) * [0, 0.002, 0.01, 0.04][attempt];
    const s0 = Math.max(0, ss - eps);
    const s1 = Math.min(1, ss + eps);
    const t0 = periodicT ? t - eps : Math.max(0, t - eps);
    const t1 = periodicT ? t + eps : Math.min(1, t + eps);
    fn(s1, t, _a);
    fn(s0, t, _b);
    _a.sub(_b);
    fn(ss, t1, _c);
    fn(ss, t0, _d);
    _c.sub(_d);
    out.crossVectors(_a, _c);
    const l = out.length();
    if (l > 1e-12) return out.multiplyScalar(1 / l);
  }
  return out.set(0, 1, 0);
}

/**
 * Samples fn on ss × ts and appends vertices/triangles to buf.
 * @param {GeoBuf} buf
 * @param {(s:number,t:number,out:THREE.Vector3)=>void} fn
 * @param {number[]} ss
 * @param {number[]} ts
 * @param {{uv?:Function|number[], bone?:number, flip?:boolean, periodicT?:boolean, xform?:THREE.Matrix4}} [o]
 *   uv: (p, s, t, out[2]) => void (atlas coordinates) or a constant [u, v] (solid swatch).
 */
export function emitSurface(buf, fn, ss, ts, o = {}) {
  const { uv = [0, 0], bone = 0, periodicT = false, xform = null, expect = null } = o;
  let flip = !!o.flip;
  if (expect) {
    // auto-orientation: the normal at (expect.s, expect.t) must point along expect.dir
    const es = expect.s ?? 0.5;
    const et = expect.t ?? 0.25;
    surfaceNormal(fn, es, et, _n, periodicT);
    fn(es, et, _p);
    const dir = typeof expect.dir === 'function' ? expect.dir(_p) : _c.set(...expect.dir);
    flip = _n.dot(dir) < 0;
  }
  const base = buf.vertexCount;
  const nt = ts.length;
  const nmat = xform ? new THREE.Matrix3().getNormalMatrix(xform) : null;
  for (let i = 0; i < ss.length; i++) {
    for (let j = 0; j < nt; j++) {
      fn(ss[i], ts[j], _p);
      surfaceNormal(fn, ss[i], ts[j], _n, periodicT);
      if (flip) _n.negate();
      if (typeof uv === 'function') uv(_p, ss[i], ts[j], _uv);
      else {
        _uv[0] = uv[0];
        _uv[1] = uv[1];
      }
      if (xform) {
        _p.applyMatrix4(xform);
        _n.applyMatrix3(nmat).normalize();
      }
      buf.vertex(_p.x, _p.y, _p.z, _n.x, _n.y, _n.z, _uv[0], _uv[1], bone);
    }
  }
  const P = buf.pos;
  for (let i = 0; i < ss.length - 1; i++) {
    for (let j = 0; j < nt - 1; j++) {
      const a = base + i * nt + j;
      const b = a + nt;
      const c = b + 1;
      const d = a + 1;
      addTri(buf, P, a, b, c, flip);
      addTri(buf, P, a, c, d, flip);
    }
  }
  return { base, rows: ss.length, cols: nt };
}

function addTri(buf, P, a, b, c, flip) {
  // skip degenerate triangles (poles, collapsed edges)
  const ax = P[a * 3], ay = P[a * 3 + 1], az = P[a * 3 + 2];
  const ux = P[b * 3] - ax, uy = P[b * 3 + 1] - ay, uz = P[b * 3 + 2] - az;
  const vx = P[c * 3] - ax, vy = P[c * 3 + 1] - ay, vz = P[c * 3 + 2] - az;
  const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
  if (cx * cx + cy * cy + cz * cz < 1e-14) return;
  if (flip) buf.tri(a, c, b);
  else buf.tri(a, b, c);
}

/**
 * Flat polygon cap (fan from its centroid). pts: THREE.Vector3[] in order; normal is computed
 * from the polygon and flipped with `flip`.
 */
export function emitCap(buf, pts, { uv = [0, 0], bone = 0, flip = false, outward = null } = {}) {
  const n = pts.length;
  if (n < 3) return;
  const c = new THREE.Vector3();
  for (const p of pts) c.add(p);
  c.multiplyScalar(1 / n);
  const nrm = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const q = pts[(i + 1) % n];
    nrm.x += (p.y - q.y) * (p.z + q.z);
    nrm.y += (p.z - q.z) * (p.x + q.x);
    nrm.z += (p.x - q.x) * (p.y + q.y);
  }
  nrm.normalize();
  if (outward) flip = nrm.x * outward[0] + nrm.y * outward[1] + nrm.z * outward[2] < 0;
  if (flip) nrm.negate();
  const uvOf = (p) => {
    if (typeof uv === 'function') {
      uv(p, 0, 0, _uv);
      return [_uv[0], _uv[1]];
    }
    return uv;
  };
  const cuv = uvOf(c);
  const ci = buf.vertex(c.x, c.y, c.z, nrm.x, nrm.y, nrm.z, cuv[0], cuv[1], bone);
  const first = buf.vertexCount;
  for (const p of pts) {
    const puv = uvOf(p);
    buf.vertex(p.x, p.y, p.z, nrm.x, nrm.y, nrm.z, puv[0], puv[1], bone);
  }
  for (let i = 0; i < n; i++) {
    const a = first + i;
    const b = first + ((i + 1) % n);
    // polygon winding (Newell normal) is CCW around nrm when not flipped
    if (flip) buf.tri(ci, b, a);
    else buf.tri(ci, a, b);
  }
}

// ------------------------------------------------------------------------------------------
// Surface generators
// ------------------------------------------------------------------------------------------

/**
 * Fuselage-style loft along Z. section(z, out) fills
 *   { w (half width at max-breadth line), yc (height of max breadth), yt (top), yb (bottom),
 *     nt, nb (superellipse exponents of upper/lower halves: 2 = ellipse, 3–5 = boxy),
 *     taper (0..1: how much narrower the top is), x (lateral centre offset) }.
 * t: angle 2πt from the top (+Y) toward the right wing (+X), so [0, .5] = right half, [.5, 1] = left.
 */
export function loftFn(z0, z1, section, zOfS) {
  // small cache of evaluated sections (a row + its ±ε normal stencil use three distinct z)
  const cache = [0, 1, 2, 3].map(() => ({ z: NaN, S: { w: 1, yc: 0, yt: 1, yb: -1, nt: 2, nb: 2, taper: 0, btaper: 0, x: 0 } }));
  let next = 0;
  const get = (z) => {
    for (let i = 0; i < 4; i++) if (cache[i].z === z) return cache[i].S;
    const c = cache[next];
    next = (next + 1) & 3;
    c.z = z;
    c.S.btaper = 0;
    section(z, c.S);
    return c.S;
  };
  return (s, t, out) => {
    const z = zOfS ? zOfS(s) : z0 + (z1 - z0) * s;
    const S = get(z);
    const th = t * TAU;
    const sn = Math.sin(th);
    const cs = Math.cos(th);
    const up = cs >= 0;
    const n = up ? S.nt : S.nb;
    const ey = Math.pow(Math.abs(cs), 2 / n);
    const ex = Math.sign(sn) * Math.pow(Math.abs(sn), 2 / n);
    const y = up ? S.yc + (S.yt - S.yc) * ey : S.yc - (S.yc - S.yb) * ey;
    const k = up ? 1 - S.taper * ey : 1 - (S.btaper ?? 0) * ey;
    out.set(S.x + S.w * k * ex, y, z);
  };
}

/**
 * Surface of revolution about an axis. profile(s) → [axial, radius] (axial along `axis` from
 * `center`). radiusScale(s, theta) optionally reshapes the section (e.g. flattened nacelle bottom).
 * t ∈ [0,1) goes around starting at `ref` (default +Y) — periodic.
 */
export function revolveFn(profile, { center = [0, 0, 0], axis = [0, 0, 1], ref = [0, 1, 0], radiusScale = null } = {}) {
  const C = new THREE.Vector3(...center);
  const A = new THREE.Vector3(...axis).normalize();
  const E1 = new THREE.Vector3(...ref);
  E1.addScaledVector(A, -E1.dot(A)).normalize();
  const E2 = new THREE.Vector3().crossVectors(A, E1).normalize();
  return (s, t, out) => {
    const [ax, r0] = profile(s);
    const th = t * TAU;
    const r = radiusScale ? r0 * radiusScale(s, th) : r0;
    const c = Math.cos(th) * r;
    const sn = Math.sin(th) * r;
    out.copy(C).addScaledVector(A, ax).addScaledVector(E1, c).addScaledVector(E2, sn);
  };
}

/** Profile helper for revolveFn: polyline [[axial, radius], …] parameterised by arc length. */
export function profilePath(points, smooth = true) {
  const n = points.length;
  const len = [0];
  for (let i = 1; i < n; i++) {
    const dx = points[i][0] - points[i - 1][0];
    const dr = points[i][1] - points[i - 1][1];
    len.push(len[i - 1] + Math.hypot(dx, dr));
  }
  const L = len[n - 1] || 1;
  const u = len.map((l) => l / L);
  const fa = (smooth ? curveParam : lincurve)(u.map((x, i) => [x, points[i][0]]));
  const fr = (smooth ? curveParam : lincurve)(u.map((x, i) => [x, points[i][1]]));
  const out = [0, 0];
  const fn = (s) => {
    out[0] = fa(s);
    out[1] = Math.max(0, fr(s));
    return out;
  };
  fn.knots = u; // parameter value of every input point (useful for sampling exactly at corners)
  return fn;
}

// Catmull-Rom style (non-monotone) parametric interpolation — for closed-ish profile shapes.
function curveParam(points) {
  const n = points.length;
  return (x) => {
    if (x <= points[0][0]) return points[0][1];
    if (x >= points[n - 1][0]) return points[n - 1][1];
    let i = 0;
    while (i < n - 2 && x > points[i + 1][0]) i++;
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(n - 1, i + 2)];
    const t = (x - p1[0]) / (p2[0] - p1[0] || 1e-9);
    const h = p2[0] - p1[0];
    const m1 = ((p2[1] - p0[1]) / (p2[0] - p0[0] || 1e-9)) * h;
    const m2 = ((p3[1] - p1[1]) / (p3[0] - p1[0] || 1e-9)) * h;
    const t2 = t * t;
    const t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * p1[1] + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * p2[1] + (t3 - t2) * m2;
  };
}

/** NACA 4-digit half-thickness at x/c for thickness ratio tc (closed trailing edge). */
export function nacaThickness(x, tc) {
  const xx = x < 0 ? 0 : x > 1 ? 1 : x;
  const x2 = xx * xx;
  return 5 * tc * (0.2969 * Math.sqrt(xx) - 0.126 * xx - 0.3516 * x2 + 0.2843 * x2 * xx - 0.1036 * x2 * x2);
}

/** NACA 4-digit mean camber line (m = max camber, p = position) at x/c. */
export function nacaCamber(x, m, p) {
  if (!m) return 0;
  return x < p ? (m / (p * p)) * (2 * p * x - x * x) : (m / ((1 - p) * (1 - p))) * (1 - 2 * p + 2 * p * x - x * x);
}

/**
 * Lifting-surface stations: [{ le:[x,y,z], chord, tc, twist (rad, + = nose up), camber, up?:[x,y,z], dir?:[x,y,z] }].
 * `dir` is the chord direction (default +Z = aft), `up` the thickness direction (default +Y).
 * Returns a sampler: station(s, out) with s ∈ [0,1] along the stations (arc-length of the LE).
 */
export function stationSampler(stations) {
  const n = stations.length;
  const S = stations.map((st) => ({
    le: new THREE.Vector3(...st.le),
    chord: st.chord,
    tc: st.tc ?? 0.12,
    camber: st.camber ?? 0,
    twist: st.twist ?? 0,
    up: new THREE.Vector3(...(st.up ?? [0, 1, 0])).normalize(),
    dir: new THREE.Vector3(...(st.dir ?? [0, 0, 1])).normalize(),
  }));
  const len = [0];
  for (let i = 1; i < n; i++) len.push(len[i - 1] + S[i].le.distanceTo(S[i - 1].le));
  const L = len[n - 1] || 1;
  const u = len.map((l) => l / L);
  const tmpAxis = new THREE.Vector3();
  const q = new THREE.Quaternion();
  // tiny cache: a sample row and its ±ε normal stencil hit the same few s values
  const cache = [0, 1, 2, 3].map(() => ({ s: NaN, st: newStation() }));
  let next = 0;
  const cached = (s, out) => {
    for (let i = 0; i < 4; i++) {
      const c = cache[i];
      if (c.s === s) {
        const st = c.st;
        out.le.copy(st.le);
        out.chord = st.chord;
        out.tc = st.tc;
        out.camber = st.camber;
        out.dir.copy(st.dir);
        out.up.copy(st.up);
        return out;
      }
    }
    compute(s, out);
    const c = cache[next];
    next = (next + 1) & 3;
    c.s = s;
    c.st.le.copy(out.le);
    c.st.chord = out.chord;
    c.st.tc = out.tc;
    c.st.camber = out.camber;
    c.st.dir.copy(out.dir);
    c.st.up.copy(out.up);
    return out;
  };
  const compute = (s, out) => {
    let i = 0;
    while (i < n - 2 && s > u[i + 1]) i++;
    const a = S[i];
    const b = S[i + 1];
    const f = Math.min(Math.max((s - u[i]) / (u[i + 1] - u[i] || 1e-9), 0), 1);
    out.le.lerpVectors(a.le, b.le, f);
    out.chord = a.chord + (b.chord - a.chord) * f;
    out.tc = a.tc + (b.tc - a.tc) * f;
    out.camber = a.camber + (b.camber - a.camber) * f;
    out.dir.lerpVectors(a.dir, b.dir, f).normalize();
    out.up.lerpVectors(a.up, b.up, f);
    out.up.addScaledVector(out.dir, -out.up.dot(out.dir)).normalize();
    const tw = a.twist + (b.twist - a.twist) * f;
    if (tw) {
      // twist about the span axis (dir × up), positive = leading edge up
      tmpAxis.crossVectors(out.dir, out.up).normalize();
      q.setFromAxisAngle(tmpAxis, -tw);
      out.dir.applyQuaternion(q);
      out.up.applyQuaternion(q);
    }
    return out;
  };
  cached.knots = u;
  return cached;
}

export function newStation() {
  return { le: new THREE.Vector3(), chord: 1, tc: 0.12, camber: 0, dir: new THREE.Vector3(0, 0, 1), up: new THREE.Vector3(0, 1, 0) };
}

/**
 * Wing / tail panel surface. t ∈ [0, 1] runs around the section: upper surface from the aft edge
 * (x1) to the forward edge (x0) at t = .5, then the lower surface back to x1.
 * options: x0, x1 (chord fractions), part: 'full' | 'upper' | 'lower' | 'surface' (control
 * surface with a rounded nose at x0), camberP (camber position), offset (m along the normal).
 */
export function wingFn(sampler, { x0 = 0, x1 = 1, part = 'full', camberP = 0.4, offset = 0, thicknessScale = 1 } = {}) {
  const st = newStation();
  return (s, t, out) => {
    sampler(s, st);
    let x;
    let side; // +1 upper, -1 lower
    let y;
    if (part === 'surface') {
      // control surface: [0,.4] upper x1→x0, [.4,.6] round nose, [.6,1] lower x0→x1
      const T0 = nacaThickness(x0, st.tc) * thicknessScale;
      if (t < 0.4) {
        const u = t / 0.4;
        x = x1 + (x0 - x1) * (1 - Math.cos((u * Math.PI) / 2));
        side = 1;
      } else if (t > 0.6) {
        const u = (t - 0.6) / 0.4;
        x = x0 + (x1 - x0) * (1 - Math.cos((u * Math.PI) / 2));
        side = -1;
      } else {
        const a = ((t - 0.4) / 0.2) * Math.PI; // 0 top → π bottom around the nose
        const cy = nacaCamber(x0, st.camber, camberP);
        const chordX = x0 - (Math.sin(a) * T0) / Math.max(st.chord, 1e-6);
        y = cy + Math.cos(a) * T0;
        placeSection(st, chordX, y, out);
        return;
      }
      y = nacaCamber(x, st.camber, camberP) + side * nacaThickness(x, st.tc) * thicknessScale;
      placeSection(st, x, y, out);
      return;
    }
    let tt = t;
    if (part === 'upper') tt = t * 0.5;
    else if (part === 'lower') tt = 0.5 + t * 0.5;
    const c = (1 + Math.cos(tt * TAU)) / 2; // 1 at the aft edge, 0 at the forward edge
    x = x0 + (x1 - x0) * c;
    side = tt <= 0.5 ? 1 : -1;
    y = nacaCamber(x, st.camber, camberP) + side * nacaThickness(x, st.tc) * thicknessScale;
    placeSection(st, x, y + side * offset / Math.max(st.chord, 1e-6), out);
  };
}

function placeSection(st, x, y, out) {
  out.copy(st.le).addScaledVector(st.dir, x * st.chord).addScaledVector(st.up, y * st.chord);
}

/** Vertical closing face of a wing piece at chord fraction x (spar face / cove wall). */
export function wingSparFn(sampler, x, { camberP = 0.4, inset = 0 } = {}) {
  const st = newStation();
  return (s, t, out) => {
    sampler(s, st);
    const cy = nacaCamber(x, st.camber, camberP);
    const T = nacaThickness(x, st.tc);
    const y = cy + T * (1 - 2 * t);
    placeSection(st, x - inset / Math.max(st.chord, 1e-6), y, out);
  };
}

/** Closed outline of a wing section at s (for end caps), between chord fractions x0..x1. */
export function wingSectionOutline(sampler, s, { x0 = 0, x1 = 1, n = 16, camberP = 0.4, part = 'full', thicknessScale = 1 } = {}) {
  const fn = wingFn(sampler, { x0, x1, part, camberP, thicknessScale });
  const pts = [];
  for (let i = 0; i < n; i++) {
    const p = new THREE.Vector3();
    fn(s, i / n, p);
    pts.push(p);
  }
  return pts;
}

/**
 * Tube along a polyline path with elliptic cross-section. radius(s) → [a, b] (a along `side`).
 * side: preferred direction of the `a` axis (projected perpendicular to the path).
 */
export function tubeFn(path, radius, { side = [1, 0, 0] } = {}) {
  const pts = path.map((p) => new THREE.Vector3(...p));
  const n = pts.length;
  const len = [0];
  for (let i = 1; i < n; i++) len.push(len[i - 1] + pts[i].distanceTo(pts[i - 1]));
  const L = len[n - 1] || 1;
  const SIDE = new THREE.Vector3(...side).normalize();
  const T = new THREE.Vector3();
  const N = new THREE.Vector3();
  const B = new THREE.Vector3();
  const P = new THREE.Vector3();
  return (s, t, out) => {
    const d = s * L;
    let i = 0;
    while (i < n - 2 && d > len[i + 1]) i++;
    const f = Math.min(Math.max((d - len[i]) / (len[i + 1] - len[i] || 1e-9), 0), 1);
    P.lerpVectors(pts[i], pts[i + 1], f);
    T.subVectors(pts[i + 1], pts[i]).normalize();
    N.copy(SIDE).addScaledVector(T, -SIDE.dot(T));
    if (N.lengthSq() < 1e-8) N.set(0, 1, 0).addScaledVector(T, -T.y);
    N.normalize();
    B.crossVectors(T, N);
    const r = typeof radius === 'function' ? radius(s) : radius;
    const ra = Array.isArray(r) ? r[0] : r;
    const rb = Array.isArray(r) ? r[1] : r;
    const th = t * TAU;
    out.copy(P).addScaledVector(N, Math.cos(th) * ra).addScaledVector(B, Math.sin(th) * rb);
  };
}

/** Bilinear patch through 4 corners (p00, p10, p11, p01) — s along p00→p10, t along p00→p01. */
export function patchFn(p00, p10, p11, p01) {
  const A = new THREE.Vector3(...p00);
  const B = new THREE.Vector3(...p10);
  const C = new THREE.Vector3(...p11);
  const D = new THREE.Vector3(...p01);
  return (s, t, out) => {
    out.set(
      (1 - s) * (1 - t) * A.x + s * (1 - t) * B.x + s * t * C.x + (1 - s) * t * D.x,
      (1 - s) * (1 - t) * A.y + s * (1 - t) * B.y + s * t * C.y + (1 - s) * t * D.y,
      (1 - s) * (1 - t) * A.z + s * (1 - t) * B.z + s * t * C.z + (1 - s) * t * D.z,
    );
  };
}

/**
 * Closed box with 6 faces (hard edges), optionally transformed. size [sx, sy, sz] centred at c.
 * uv: constant swatch or mapper.
 */
export function emitBox(buf, c, size, { uv = [0, 0], bone = 0, xform = null } = {}) {
  const [cx, cy, cz] = c;
  const [hx, hy, hz] = size.map((v) => v / 2);
  const faces = [
    [[1, 0, 0], [0, 0, -1], [0, 1, 0]],
    [[-1, 0, 0], [0, 0, 1], [0, 1, 0]],
    [[0, 1, 0], [1, 0, 0], [0, 0, -1]],
    [[0, -1, 0], [1, 0, 0], [0, 0, 1]],
    [[0, 0, 1], [1, 0, 0], [0, 1, 0]],
    [[0, 0, -1], [-1, 0, 0], [0, 1, 0]],
  ];
  const h = [hx, hy, hz];
  const nm = xform ? new THREE.Matrix3().getNormalMatrix(xform) : null;
  for (const [n, u, v] of faces) {
    const base = buf.vertexCount;
    const nn = new THREE.Vector3(...n);
    if (nm) nn.applyMatrix3(nm).normalize();
    for (const [su, sv] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const p = new THREE.Vector3(
        cx + (n[0] + u[0] * su + v[0] * sv) * h[0],
        cy + (n[1] + u[1] * su + v[1] * sv) * h[1],
        cz + (n[2] + u[2] * su + v[2] * sv) * h[2],
      );
      if (xform) p.applyMatrix4(xform);
      let uu = uv[0];
      let vv = uv[1];
      if (typeof uv === 'function') {
        uv(p, 0, 0, _uv);
        uu = _uv[0];
        vv = _uv[1];
      }
      buf.vertex(p.x, p.y, p.z, nn.x, nn.y, nn.z, uu, vv, bone);
    }
    buf.tri(base, base + 1, base + 2);
    buf.tri(base, base + 2, base + 3);
  }
}

/**
 * Extrudes a flat 2D polygon (points [[a, b], …] CCW in the (U, V) plane) by `depth` along W,
 * centred on the plane. frame: { o:[x,y,z], u:[..], v:[..] } (w = u × v). Side walls are hard.
 */
export function emitPlate(buf, poly, depth, frame, { uv = [0, 0], bone = 0, bevel = 0 } = {}) {
  const O = new THREE.Vector3(...frame.o);
  const U = new THREE.Vector3(...frame.u).normalize();
  const V = new THREE.Vector3(...frame.v).normalize();
  const W = new THREE.Vector3().crossVectors(U, V).normalize();
  const to3 = (a, b, w) => O.clone().addScaledVector(U, a).addScaledVector(V, b).addScaledVector(W, w);
  const shape = poly.map(([a, b]) => new THREE.Vector2(a, b));
  const tris = THREE.ShapeUtils.triangulateShape(shape, []);
  const uvOf = (p) => {
    if (typeof uv === 'function') {
      uv(p, 0, 0, _uv);
      return [_uv[0], _uv[1]];
    }
    return uv;
  };
  for (const sgn of [1, -1]) {
    const base = buf.vertexCount;
    const nn = W.clone().multiplyScalar(sgn);
    for (const [a, b] of poly) {
      const p = to3(a, b, (sgn * depth) / 2);
      const t = uvOf(p);
      buf.vertex(p.x, p.y, p.z, nn.x, nn.y, nn.z, t[0], t[1], bone);
    }
    for (const [a, b, c] of tris) {
      if (sgn > 0) buf.tri(base + a, base + b, base + c);
      else buf.tri(base + a, base + c, base + b);
    }
  }
  const n = poly.length;
  // winding of the polygon decides which way the walls face
  let area = 0;
  for (let i = 0; i < n; i++) area += poly[i][0] * poly[(i + 1) % n][1] - poly[(i + 1) % n][0] * poly[i][1];
  const ccw = area > 0;
  for (let i = 0; i < n; i++) {
    const [a0, b0] = poly[i];
    const [a1, b1] = poly[(i + 1) % n];
    const e = new THREE.Vector2(a1 - a0, b1 - b0);
    const nrm2 = ccw ? new THREE.Vector2(e.y, -e.x) : new THREE.Vector2(-e.y, e.x);
    nrm2.normalize();
    const nn = U.clone().multiplyScalar(nrm2.x).addScaledVector(V, nrm2.y).normalize();
    const base = buf.vertexCount;
    const quad = [to3(a0, b0, depth / 2), to3(a1, b1, depth / 2), to3(a1, b1, -depth / 2), to3(a0, b0, -depth / 2)];
    for (const p of quad) {
      const t = uvOf(p);
      buf.vertex(p.x, p.y, p.z, nn.x, nn.y, nn.z, t[0], t[1], bone);
    }
    if (ccw) {
      buf.tri(base, base + 3, base + 2);
      buf.tri(base, base + 2, base + 1);
    } else {
      buf.tri(base, base + 1, base + 2);
      buf.tri(base, base + 2, base + 3);
    }
  }
  void bevel;
}

// ------------------------------------------------------------------------------------------
// Model builder: buckets + skeleton
// ------------------------------------------------------------------------------------------

/**
 * Collects geometry per material bucket and a bone hierarchy.
 * Bones are created at pivot points (body frame); bone 0 is the static root.
 */
export class ModelBuilder {
  constructor() {
    this.buffers = new Map();
    this.bones = [];
    this.boneByName = new Map();
    this.root = this.addBone('root', { pivot: [0, 0, 0] });
  }

  buf(name) {
    let b = this.buffers.get(name);
    if (!b) this.buffers.set(name, (b = new GeoBuf()));
    return b;
  }

  /**
   * Adds a bone. pivot is in BODY coordinates; parent is a bone name. axis (body frame) is the
   * hinge axis used by hinge(); stored in the bone's userData.
   */
  addBone(name, { parent = null, pivot = [0, 0, 0], axis = [1, 0, 0] } = {}) {
    const bone = new THREE.Bone();
    bone.name = name;
    const P = new THREE.Vector3(...pivot);
    const parentBone = parent ? this.boneByName.get(parent) : null;
    if (parent && !parentBone) throw new Error(`unknown parent bone ${parent}`);
    bone.userData.pivot = P.clone();
    bone.userData.axis = new THREE.Vector3(...axis).normalize();
    bone.userData.index = this.bones.length;
    if (parentBone) {
      bone.position.copy(P).sub(parentBone.userData.pivot);
      parentBone.add(bone);
    } else {
      bone.position.copy(P);
    }
    bone.userData.restPosition = bone.position.clone();
    bone.userData.restQuaternion = bone.quaternion.clone();
    this.bones.push(bone);
    this.boneByName.set(name, bone);
    return bone.userData.index;
  }

  boneIndex(name) {
    const b = this.boneByName.get(name);
    if (!b) throw new Error(`unknown bone ${name}`);
    return b.userData.index;
  }

  get stats() {
    let v = 0;
    let t = 0;
    for (const b of this.buffers.values()) {
      v += b.vertexCount;
      t += b.triangleCount;
    }
    return { vertices: v, triangles: t, bones: this.bones.length };
  }

  /**
   * Builds SkinnedMeshes (one per material bucket present in `materials`) sharing one skeleton.
   * Returns { group, meshes: {name: mesh}, skeleton, bones: {name: Bone} }.
   */
  build(materials, { castShadow = true, receiveShadow = true } = {}) {
    const group = new THREE.Group();
    const rootBone = this.bones[0];
    group.add(rootBone);
    // bone inverses are taken from the bones' CURRENT world matrices: compute them with the group at
    // the identity so they are exactly the body-frame pivots.
    group.updateMatrixWorld(true);
    const skeleton = new THREE.Skeleton(this.bones);
    const meshes = {};
    let sphere = null;
    for (const [name, buf] of this.buffers) {
      if (!buf.vertexCount) continue;
      const mat = materials[name];
      if (!mat) continue;
      const geo = buf.toGeometry();
      const mesh = new THREE.SkinnedMesh(geo, mat);
      mesh.name = name;
      mesh.castShadow = castShadow && !mat.transparent;
      mesh.receiveShadow = receiveShadow && !mat.transparent;
      group.add(mesh);
      meshes[name] = mesh;
      const s = geo.boundingSphere.clone();
      sphere = sphere ? sphere.union(s) : s;
    }
    group.updateMatrixWorld(true);
    for (const mesh of Object.values(meshes)) {
      mesh.bind(skeleton, new THREE.Matrix4());
      // moving parts stay within a couple of metres of the rest pose
      mesh.boundingSphere = sphere.clone();
      mesh.boundingSphere.radius += 2;
    }
    const bones = {};
    for (const b of this.bones) bones[b.name] = b;
    return { group, meshes, skeleton, bones, boundingSphere: sphere };
  }
}

// ------------------------------------------------------------------------------------------
// Bone posing helpers (zero allocation)
// ------------------------------------------------------------------------------------------

const _q = new THREE.Quaternion();

/** Sets a bone to its rest pose rotated by `angle` about its hinge axis (body-frame axis). */
export function hinge(bone, angle) {
  bone.quaternion.copy(bone.userData.restQuaternion);
  if (angle) bone.quaternion.multiply(_q.setFromAxisAngle(bone.userData.axis, angle));
}

/** Rotation about an arbitrary (local) axis on top of the rest pose, then translation offset. */
export function pose(bone, axis, angle, dx = 0, dy = 0, dz = 0) {
  bone.quaternion.copy(bone.userData.restQuaternion);
  if (angle) bone.quaternion.multiply(_q.setFromAxisAngle(axis, angle));
  const r = bone.userData.restPosition;
  bone.position.set(r.x + dx, r.y + dy, r.z + dz);
}
