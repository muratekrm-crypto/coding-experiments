// Geometry toolkit for procedural aircraft: monotone splines, lofted bodies built from
// superellipse cross-sections, lathe (surface of revolution) bodies, swept tubes and
// small helpers. Everything returns indexed THREE.BufferGeometry with position/normal/uv.
//
// Body frame (see src/aircraft/defs): +X right, +Y up, -Z forward (nose), origin at CG.

import * as THREE from 'three';

export const DEG = Math.PI / 180;
const _v0 = new THREE.Vector3(), _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3();

// ------------------------------------------------------------------------------------ splines

/**
 * Monotone cubic (PCHIP, Fritsch-Carlson) interpolant through [[x, y], ...] (x ascending).
 * No overshoot -> ideal for fuselage "lines" (crown, keel, half-breadth). Clamped outside.
 * @returns {(x:number)=>number}
 */
export function pchip(pts) {
  const n = pts.length;
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  if (n === 1) return () => ys[0];
  const h = [], d = [], m = new Array(n).fill(0);
  for (let i = 0; i < n - 1; i++) { h[i] = xs[i + 1] - xs[i]; d[i] = (ys[i + 1] - ys[i]) / h[i]; }
  if (n === 2) { m[0] = m[1] = d[0]; } else {
    for (let i = 1; i < n - 1; i++) {
      if (d[i - 1] * d[i] <= 0) m[i] = 0;
      else { const w1 = 2 * h[i] + h[i - 1], w2 = h[i] + 2 * h[i - 1]; m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]); }
    }
    const end = (h0, h1, d0, d1) => {
      let s = ((2 * h0 + h1) * d0 - h0 * d1) / (h0 + h1);
      if (Math.sign(s) !== Math.sign(d0)) s = 0; else if (Math.sign(d0) !== Math.sign(d1) && Math.abs(s) > Math.abs(3 * d0)) s = 3 * d0;
      return s;
    };
    m[0] = end(h[0], h[1], d[0], d[1]);
    m[n - 1] = end(h[n - 2], h[n - 3], d[n - 2], d[n - 3]);
  }
  return (x) => {
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n - 1]) return ys[n - 1];
    let lo = 0, hi = n - 1;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (xs[mid] <= x) lo = mid; else hi = mid; }
    const t = (x - xs[lo]) / h[lo], t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[lo] + (t3 - 2 * t2 + t) * h[lo] * m[lo] + (-2 * t3 + 3 * t2) * ys[lo + 1] + (t3 - t2) * h[lo] * m[lo + 1];
  };
}

/** Points on a quarter ellipse from (z0,v0) (vertical tangent: blunt nose) to (z1,v1) (horizontal tangent). */
export function quarterEllipse(z0, v0, z1, v1, n = 8, pow = 1) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const th = (i / n) * Math.PI * 0.5;
    out.push([z0 + (z1 - z0) * (1 - Math.cos(th)), v0 + (v1 - v0) * Math.pow(Math.sin(th), pow)]);
  }
  return out;
}

/** Ring stations: [{a, b, n, cluster:'a'|'b'|'ab'|null}] -> ascending z list (shared ends not duplicated). */
export function stations(segs) {
  const out = [];
  for (const s of segs) {
    for (let i = out.length ? 1 : 0; i <= s.n; i++) {
      let t = i / s.n;
      if (s.cluster === 'a') t = 1 - Math.cos(t * Math.PI * 0.5);
      else if (s.cluster === 'b') t = Math.sin(t * Math.PI * 0.5);
      else if (s.cluster === 'ab') t = 0.5 - 0.5 * Math.cos(t * Math.PI);
      out.push(s.a + (s.b - s.a) * t);
    }
  }
  return out;
}

export const smoothstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);

// ------------------------------------------------------------------------------------ loft

/** Superellipse section point. s = {w, yt, yb, ym, nt, nb}; phi in [-pi/2 (keel), 0 (max width), pi/2 (crown)], right side. */
export function sectionPoint(s, phi, out = { x: 0, y: 0 }) {
  const up = phi >= 0;
  const n = up ? s.nt : s.nb;
  const c = Math.max(0, Math.cos(phi)), sn = Math.abs(Math.sin(phi));
  out.x = s.w * Math.pow(c, 2 / n);
  out.y = s.ym + (up ? (s.yt - s.ym) : -(s.ym - s.yb)) * Math.pow(sn, 2 / n);
  return out;
}

/**
 * Lofted body (fuselage, nacelle fairing, canopy, wheel pant...).
 * @param {object} o
 * @param {number[]} o.zs ring stations (ascending z)
 * @param {(z:number)=>{w,yt,yb,ym,nt,nb}} o.section cross-section parameters at z
 * @param {number} [o.seg=12] segments per quarter (ring = 4*seg)
 * @param {object} [o.uv] side-projection livery mapping {z0,z1,y0,y1,left:[u,v,w,h],right:[u,v,w,h]}
 *        (left panel: nose at the left edge; right panel: nose at the right edge -> text reads correctly)
 * @param {boolean} [o.capStart] [o.capEnd] flat caps
 * @param {(x,y,z)=>number} [o.keep] optional ring-half filter (not used)
 */
export function loft(o) {
  const zs = o.zs, R = zs.length, Q = o.seg || 12, N = 4 * Q;
  const P = new Float64Array(R * N * 3);
  const secs = [];
  const K = 48, qx = new Float64Array(K + 1), qy = new Float64Array(K + 1), ql = new Float64Array(K + 1);
  const tmp = { x: 0, y: 0 };
  for (let r = 0; r < R; r++) {
    const z = zs[r], s = o.section(z);
    secs.push(s);
    for (let q = 0; q < 2; q++) {
      const a0 = q === 0 ? -Math.PI / 2 : 0, a1 = q === 0 ? 0 : Math.PI / 2;
      ql[0] = 0;
      for (let k = 0; k <= K; k++) {
        sectionPoint(s, a0 + (a1 - a0) * (k / K), tmp);
        qx[k] = tmp.x; qy[k] = tmp.y;
        if (k) ql[k] = ql[k - 1] + Math.hypot(qx[k] - qx[k - 1], qy[k] - qy[k - 1]);
      }
      const L = ql[K];
      let kk = 0;
      for (let i = 0; i <= Q; i++) {
        const idx = q * Q + i;
        let x, y;
        if (L < 1e-9) { x = qx[0]; y = qy[0]; } else {
          const target = (i / Q) * L;
          while (kk < K - 1 && ql[kk + 1] < target) kk++;
          const f = Math.min(1, Math.max(0, (target - ql[kk]) / Math.max(1e-12, ql[kk + 1] - ql[kk])));
          x = qx[kk] + (qx[kk + 1] - qx[kk]) * f; y = qy[kk] + (qy[kk + 1] - qy[kk]) * f;
        }
        const b = (r * N + idx) * 3;
        P[b] = x; P[b + 1] = y; P[b + 2] = z;
      }
    }
    for (let k = 2 * Q + 1; k < N; k++) { // left half mirrored
      const m = (r * N + (N - k)) * 3, b = (r * N + k) * 3;
      P[b] = -P[m]; P[b + 1] = P[m + 1]; P[b + 2] = P[m + 2];
    }
  }
  const get = (r, k, out) => { k = ((k % N) + N) % N; const b = (r * N + k) * 3; return out.set(P[b], P[b + 1], P[b + 2]); };
  // normals on the closed grid
  const NRM = new Float64Array(R * N * 3);
  let sign = 0;
  for (let pass = 0; pass < 2; pass++) {
    for (let r = 0; r < R; r++) {
      for (let k = 0; k < N; k++) {
        if (pass === 0 && !(r === (R >> 1) && k === Q)) continue;
        get(r, k + 1, _v0).sub(get(r, k - 1, _v1));                      // around
        get(Math.min(R - 1, r + 1), k, _v1).sub(get(Math.max(0, r - 1), k, _v2)); // along
        _v2.crossVectors(_v1, _v0);
        if (pass === 0) { sign = _v2.x >= 0 ? 1 : -1; continue; }
        if (_v2.lengthSq() < 1e-16) { _v2.copy(_v1).multiplyScalar(r === 0 ? -1 : 1); if (_v2.lengthSq() < 1e-16) _v2.set(0, 0, r === 0 ? -1 : 1); _v2.multiplyScalar(sign); }
        _v2.normalize().multiplyScalar(sign);
        const b = (r * N + k) * 3;
        NRM[b] = _v2.x; NRM[b + 1] = _v2.y; NRM[b + 2] = _v2.z;
      }
    }
  }
  const pos = [], nor = [], uvs = [], idx = [];
  const uv = o.uv;
  const mapUV = (x, y, z, side) => {
    if (!uv) return [(z - zs[0]) / (zs[R - 1] - zs[0] || 1), 0.5 + 0.5 * y];
    const p = side < 0 ? uv.left : uv.right;
    const fz = (z - uv.z0) / (uv.z1 - uv.z0), fy = (uv.y1 - y) / (uv.y1 - uv.y0);
    return [p[0] + (side < 0 ? fz : 1 - fz) * p[2], p[1] + fy * p[3]];
  };
  const HV = 2 * Q + 1; // verts per half ring
  for (let r = 0; r < R; r++) {
    for (let half = 0; half < 2; half++) {
      for (let i = 0; i <= 2 * Q; i++) {
        const k = (half === 0 ? i : 2 * Q + i) % N;
        const b = (r * N + k) * 3;
        pos.push(P[b], P[b + 1], P[b + 2]);
        nor.push(NRM[b], NRM[b + 1], NRM[b + 2]);
        const t = mapUV(P[b], P[b + 1], P[b + 2], half === 0 ? 1 : -1);
        uvs.push(t[0], t[1]);
      }
    }
  }
  const vi = (r, half, i) => (r * 2 + half) * HV + i;
  // winding: test one quad
  const rm = R >> 1, a = vi(rm, 0, Q), bq = vi(rm + 1 < R ? rm + 1 : rm - 1, 0, Q), c = vi(rm, 0, Q + 1);
  _v0.fromArray(pos, a * 3); _v1.fromArray(pos, bq * 3).sub(_v0); _v2.fromArray(pos, c * 3).sub(_v0);
  _v3.crossVectors(_v1, _v2);
  let flip = _v3.dot(_v0.fromArray(nor, a * 3)) < 0;
  if (!(rm + 1 < R)) flip = !flip;
  for (let r = 0; r < R - 1; r++) {
    for (let half = 0; half < 2; half++) {
      for (let i = 0; i < 2 * Q; i++) {
        const p00 = vi(r, half, i), p10 = vi(r + 1, half, i), p01 = vi(r, half, i + 1), p11 = vi(r + 1, half, i + 1);
        if (!flip) idx.push(p00, p10, p01, p01, p10, p11); else idx.push(p00, p01, p10, p01, p11, p10);
      }
    }
  }
  const cap = (r, dir) => {
    const s = secs[r];
    if (s.w < 1e-4) return;
    const z = zs[r];
    for (let half = 0; half < 2; half++) {
      const base = pos.length / 3;
      const cy = (s.yt + s.yb) / 2;
      pos.push(0, cy, z); nor.push(0, 0, dir);
      let t = mapUV(0, cy, z, half === 0 ? 1 : -1); uvs.push(t[0], t[1]);
      for (let i = 0; i <= 2 * Q; i++) {
        const k = (half === 0 ? i : 2 * Q + i) % N, b = (r * N + k) * 3;
        pos.push(P[b], P[b + 1], P[b + 2]); nor.push(0, 0, dir);
        t = mapUV(P[b], P[b + 1], P[b + 2], half === 0 ? 1 : -1); uvs.push(t[0], t[1]);
      }
      for (let i = 0; i < 2 * Q; i++) {
        const A = base + 1 + i, B = base + 2 + i;
        _v0.fromArray(pos, base * 3); _v1.fromArray(pos, A * 3).sub(_v0); _v2.fromArray(pos, B * 3).sub(_v0);
        _v3.crossVectors(_v1, _v2);
        if (_v3.z * dir >= 0) idx.push(base, A, B); else idx.push(base, B, A);
      }
    }
  };
  if (o.capStart) cap(0, -1);
  if (o.capEnd) cap(R - 1, 1);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx);
  return g;
}

/** Build a section function from profile curves: {top, bot, half, mid?, nt, nb} each [[z,v],...] or number. */
export function sectionFromLines(lines) {
  const f = (k) => (typeof lines[k] === 'number' ? () => lines[k] : lines[k] ? pchip(lines[k]) : null);
  const top = f('top'), bot = f('bot'), half = f('half'), mid = f('mid'), nt = f('nt'), nb = f('nb');
  return (z) => {
    const yt = top(z), yb = bot(z);
    const ym = mid ? yb + (yt - yb) * mid(z) : (yt + yb) / 2;
    return { w: Math.max(0, half(z)), yt, yb, ym, nt: nt ? nt(z) : 2, nb: nb ? nb(z) : 2 };
  };
}

// ------------------------------------------------------------------------------------ lathe

/**
 * Surface of revolution around local +Z. profile = [[r, z, crease?], ...].
 * crease=true splits normals at that profile point (sharp edge).
 * opts: {segs=32, a0=0, a1=2pi, uv:(x,y,z,angle,s)=>[u,v], matrix: Matrix4}
 */
export function lathe(profile, opts = {}) {
  const segs = opts.segs || 32, a0 = opts.a0 ?? 0, a1 = opts.a1 ?? Math.PI * 2;
  const full = Math.abs(a1 - a0 - Math.PI * 2) < 1e-6;
  // split profile into smooth runs at creases
  const runs = [];
  let cur = [];
  for (let i = 0; i < profile.length; i++) {
    cur.push(profile[i]);
    if (profile[i][2] && i > 0 && i < profile.length - 1) { runs.push(cur); cur = [profile[i]]; }
  }
  runs.push(cur);
  const pos = [], nor = [], uvs = [], idx = [];
  let sAcc = 0;
  for (const run of runs) {
    const n = run.length;
    const s = [0];
    for (let i = 1; i < n; i++) s[i] = s[i - 1] + Math.hypot(run[i][0] - run[i - 1][0], run[i][1] - run[i - 1][1]);
    const base = pos.length / 3;
    for (let j = 0; j <= segs; j++) {
      const a = a0 + (a1 - a0) * (j / segs), ca = Math.cos(a), sa = Math.sin(a);
      for (let i = 0; i < n; i++) {
        const [r, z] = run[i];
        const ip = Math.max(0, i - 1), inx = Math.min(n - 1, i + 1);
        let dr = run[inx][0] - run[ip][0], dz = run[inx][1] - run[ip][1];
        const L = Math.hypot(dr, dz) || 1; dr /= L; dz /= L;
        // profile tangent (dr, dz) -> outward normal (dz, -dr) in (r, z)
        let nr = dz, nz = -dr;
        const x = r * ca, y = r * sa;
        pos.push(x, y, z);
        nor.push(nr * ca, nr * sa, nz);
        const t = opts.uv ? opts.uv(x, y, z, a, sAcc + s[i]) : [j / segs, sAcc + s[i]];
        uvs.push(t[0], t[1]);
      }
    }
    for (let j = 0; j < segs; j++) {
      for (let i = 0; i < n - 1; i++) {
        const A = base + j * n + i, B = base + (j + 1) * n + i, C = A + 1, D = B + 1;
        idx.push(A, B, C, C, B, D);
      }
    }
    sAcc += s[n - 1];
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx);
  fixWinding(g);
  if (opts.matrix) g.applyMatrix4(opts.matrix);
  void full;
  return g;
}

/** Flip triangle order where the face normal disagrees with the vertex normals (per triangle). */
export function fixWinding(g) {
  const p = g.attributes.position.array, nm = g.attributes.normal.array, ix = g.index.array;
  for (let t = 0; t < ix.length; t += 3) {
    const a = ix[t], b = ix[t + 1], c = ix[t + 2];
    _v0.set(p[a * 3], p[a * 3 + 1], p[a * 3 + 2]);
    _v1.set(p[b * 3] - _v0.x, p[b * 3 + 1] - _v0.y, p[b * 3 + 2] - _v0.z);
    _v2.set(p[c * 3] - _v0.x, p[c * 3 + 1] - _v0.y, p[c * 3 + 2] - _v0.z);
    _v3.crossVectors(_v1, _v2);
    if (_v3.lengthSq() < 1e-20) continue;
    const d = _v3.x * (nm[a * 3] + nm[b * 3] + nm[c * 3]) + _v3.y * (nm[a * 3 + 1] + nm[b * 3 + 1] + nm[c * 3 + 1]) + _v3.z * (nm[a * 3 + 2] + nm[b * 3 + 2] + nm[c * 3 + 2]);
    if (d < 0) { ix[t + 1] = c; ix[t + 2] = b; }
  }
  return g;
}

/** Matrix placing local +Z along `dir` at `pos` (local +Y toward `up`). */
export function frameMatrix(pos, dir, up = [0, 1, 0]) {
  const z = new THREE.Vector3(...dir).normalize();
  let y = new THREE.Vector3(...up);
  if (Math.abs(y.dot(z)) > 0.999) y = new THREE.Vector3(1, 0, 0);
  const x = new THREE.Vector3().crossVectors(y, z).normalize();
  y.crossVectors(z, x).normalize();
  return new THREE.Matrix4().makeBasis(x, y, z).setPosition(pos[0], pos[1], pos[2]);
}

// ------------------------------------------------------------------------------------ tubes & misc

/**
 * Tube swept along a polyline. `radius` number or (t)=>[rx, ry] (elliptic, rx along the side axis).
 * `side` optional fixed vector for the frame (default: parallel transport from world up).
 */
export function tube(points, radius, opts = {}) {
  const segs = opts.segs || 12;
  const pts = points.map((p) => new THREE.Vector3(...p));
  const n = pts.length;
  const pos = [], nor = [], uvs = [], idx = [];
  let len = 0;
  const T = [], S = [], U = [];
  for (let i = 0; i < n; i++) {
    const t = new THREE.Vector3().subVectors(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)]).normalize();
    T.push(t);
  }
  let side = opts.side ? new THREE.Vector3(...opts.side) : new THREE.Vector3(0, 1, 0).cross(T[0]);
  if (side.lengthSq() < 1e-6) side = new THREE.Vector3(1, 0, 0).cross(T[0]);
  for (let i = 0; i < n; i++) {
    const s = side.clone().sub(T[i].clone().multiplyScalar(side.dot(T[i]))).normalize();
    const u = new THREE.Vector3().crossVectors(T[i], s).normalize();
    S.push(s); U.push(u); side = s;
  }
  for (let i = 0; i < n; i++) {
    if (i) len += pts[i].distanceTo(pts[i - 1]);
    const f = n > 1 ? i / (n - 1) : 0;
    const rr = typeof radius === 'function' ? radius(f) : [radius, radius];
    for (let j = 0; j <= segs; j++) {
      const a = (j / segs) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
      const px = pts[i].x + S[i].x * ca * rr[0] + U[i].x * sa * rr[1];
      const py = pts[i].y + S[i].y * ca * rr[0] + U[i].y * sa * rr[1];
      const pz = pts[i].z + S[i].z * ca * rr[0] + U[i].z * sa * rr[1];
      pos.push(px, py, pz);
      // ellipse normal: (ca/rx, sa/ry)
      const nx = ca / Math.max(1e-6, rr[0]), ny = sa / Math.max(1e-6, rr[1]);
      const v = new THREE.Vector3().addScaledVector(S[i], nx).addScaledVector(U[i], ny).normalize();
      nor.push(v.x, v.y, v.z);
      uvs.push(j / segs, len);
    }
  }
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < segs; j++) {
    const A = i * (segs + 1) + j, B = A + segs + 1;
    idx.push(A, B, A + 1, A + 1, B, B + 1);
  }
  if (opts.caps) {
    for (const [i, d] of [[0, -1], [n - 1, 1]]) {
      const c = pos.length / 3;
      const nn = T[i].clone().multiplyScalar(d);
      pos.push(pts[i].x, pts[i].y, pts[i].z); nor.push(nn.x, nn.y, nn.z); uvs.push(0.5, 0.5);
      const rr = typeof radius === 'function' ? radius(i ? 1 : 0) : [radius, radius];
      for (let j = 0; j <= segs; j++) {
        const a = (j / segs) * Math.PI * 2;
        const p = pts[i].clone().addScaledVector(S[i], Math.cos(a) * rr[0]).addScaledVector(U[i], Math.sin(a) * rr[1]);
        pos.push(p.x, p.y, p.z); nor.push(nn.x, nn.y, nn.z); uvs.push(0.5 + Math.cos(a) * 0.5, 0.5 + Math.sin(a) * 0.5);
      }
      for (let j = 0; j < segs; j++) idx.push(c, c + 1 + j, c + 2 + j);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx);
  return fixWinding(g);
}

/** Box (flat shaded) with center, size and optional rotation matrix. */
export function box(center, size, rot) {
  const g = new THREE.BoxGeometry(size[0], size[1], size[2]);
  if (rot) g.applyMatrix4(rot);
  g.translate(center[0], center[1], center[2]);
  return g;
}

/** Rounded box via a superellipsoid-ish loft (smooth). */
export function roundedBox(center, size, n = 6, seg = 6) {
  const [sx, sy, sz] = size;
  const zs = stations([{ a: -sz / 2, b: sz / 2, n: 2 * seg, cluster: 'ab' }]);
  const g = loft({
    zs, seg,
    section: (z) => {
      const f = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(2 * z / sz), n)), 1 / n);
      return { w: (sx / 2) * f, yt: (sy / 2) * f, yb: -(sy / 2) * f, ym: 0, nt: n, nb: n };
    },
  });
  g.translate(center[0], center[1], center[2]);
  return g;
}

/** Ellipsoid (smooth) centered at c with radii r. */
export function ellipsoid(c, r, ws = 20, hs = 12) {
  const g = new THREE.SphereGeometry(1, ws, hs);
  g.scale(r[0], r[1], r[2]);
  // fix normals for non-uniform scale
  const p = g.attributes.position, nm = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    _v0.set(p.getX(i) / (r[0] * r[0]), p.getY(i) / (r[1] * r[1]), p.getZ(i) / (r[2] * r[2])).normalize();
    nm.setXYZ(i, _v0.x, _v0.y, _v0.z);
  }
  g.translate(c[0], c[1], c[2]);
  return g;
}

/** Cylinder between two points. */
export function cylinder(a, b, r0, r1 = r0, segs = 16, caps = true) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
  const L = A.distanceTo(B);
  const g = new THREE.CylinderGeometry(r1, r0, L, segs, 1, !caps);
  // Cylinder axis is +Y, from -L/2 (r0 side = bottom radius) to +L/2
  g.translate(0, L / 2, 0);
  const d = B.clone().sub(A).normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d);
  g.applyQuaternion(q);
  g.translate(A.x, A.y, A.z);
  return g;
}

/** Tyre + wheel hub around local X axis at center c. Returns {tire, hub}. */
export function wheel(c, radius, width, opts = {}) {
  const r = radius, w = width / 2;
  const rim = opts.rim ?? r * 0.62;
  const sh = opts.shoulder ?? Math.min(w * 0.55, r * 0.18);
  const tp = [];
  // tyre cross-section (r, x) from inner bead (one side) over the tread to the other bead
  const bead = rim * 1.02;
  const prof = [
    [bead, -w * 0.82], [rim + (r - rim) * 0.35, -w * 0.98], [r - sh * 0.9, -w], [r - sh * 0.35, -w * 0.93],
    [r - sh * 0.05, -w * 0.72], [r, -w * 0.45], [r, 0], [r, w * 0.45], [r - sh * 0.05, w * 0.72], [r - sh * 0.35, w * 0.93],
    [r - sh * 0.9, w], [rim + (r - rim) * 0.35, w * 0.98], [bead, w * 0.82],
  ];
  for (const p of prof) tp.push([p[0], p[1]]);
  const m = new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(c[0], c[1], c[2]);
  const tire = lathe(tp, { segs: opts.segs || 36, matrix: m, uv: (x, y, z, a, s) => [a / (Math.PI * 2) * 24, s * 8] });
  const hubR = rim * 1.02;
  const hp = opts.hubProfile || [
    [hubR * 0.97, -w * 0.84, true], [hubR, -w * 0.8], [hubR * 0.98, -w * 0.62, true], [hubR * 0.72, -w * 0.55], [hubR * 0.45, -w * 0.62, true],
    [hubR * 0.4, -w * 0.72], [hubR * 0.18, -w * 0.78, true], [0.001, -w * 0.8],
  ];
  const hub = lathe(hp, { segs: opts.segs || 36, matrix: m });
  const hp2 = hp.map((p) => [p[0], -p[1], p[2]]).reverse();
  const hub2 = lathe(hp2, { segs: opts.segs || 36, matrix: m });
  return { tire, hub: mergeGeoms([hub, hub2]) };
}

/** Merge geometries (position/normal/uv, indexed). */
export function mergeGeoms(list) {
  const pos = [], nor = [], uvs = [], idx = [];
  for (const g0 of list) {
    if (!g0) continue;
    const g = g0.index ? g0 : g0.setIndex([...Array(g0.attributes.position.count).keys()]);
    const base = pos.length / 3;
    const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i));
      if (n) nor.push(n.getX(i), n.getY(i), n.getZ(i)); else nor.push(0, 1, 0);
      if (u) uvs.push(u.getX(i), u.getY(i)); else uvs.push(0, 0);
    }
    const ix = g.index.array;
    for (let i = 0; i < ix.length; i++) idx.push(ix[i] + base);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx);
  return g;
}

/** Mirror a geometry across X=0 (fixes winding and normals). */
export function mirrorX(g0) {
  const g = g0.clone();
  const p = g.attributes.position, n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) { p.setX(i, -p.getX(i)); if (n) n.setX(i, -n.getX(i)); }
  const ix = g.index.array;
  for (let t = 0; t < ix.length; t += 3) { const b = ix[t + 1]; ix[t + 1] = ix[t + 2]; ix[t + 2] = b; }
  return g;
}

/** Override uv of a geometry with a constant (points into a flat-colour atlas cell). */
export function setUV(g, u, v) {
  const a = g.attributes.uv;
  for (let i = 0; i < a.count; i++) a.setXY(i, u, v);
  return g;
}

/** Planar projection uv: axis 'x'|'y'|'z' dropped; maps the two others through fn(a,b)->[u,v]. */
export function projectUV(g, fn) {
  const p = g.attributes.position, a = g.attributes.uv;
  for (let i = 0; i < p.count; i++) { const t = fn(p.getX(i), p.getY(i), p.getZ(i), i); a.setXY(i, t[0], t[1]); }
  return g;
}
