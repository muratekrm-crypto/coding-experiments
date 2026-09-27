// Arc-length parametrised 2D paths (bridge deck centrelines) + small numeric helpers.
import * as THREE from 'three';

export class Path {
  /** @param {number[][]} pts [[x, z], ...] (optionally [x, y, z] -> y kept as `data y`) */
  constructor(pts) {
    this.x = []; this.z = []; this.y = []; this.s = [0];
    for (const p of pts) { this.x.push(p[0]); this.z.push(p.length > 2 ? p[2] : p[1]); this.y.push(p.length > 2 ? p[1] : 0); }
    for (let i = 1; i < this.x.length; i++) this.s.push(this.s[i - 1] + Math.hypot(this.x[i] - this.x[i - 1], this.z[i] - this.z[i - 1]));
    this.length = this.s[this.s.length - 1];
  }

  _seg(s) {
    const S = this.s; let lo = 0, hi = S.length - 1;
    if (s <= 0) return 0; if (s >= this.length) return S.length - 2;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (S[m] <= s) lo = m; else hi = m; }
    return lo;
  }

  /** Point at arc length s (Catmull-Rom between samples, linear extrapolation beyond the ends). */
  at(s, out = { x: 0, z: 0 }) {
    const n = this.x.length;
    if (s < 0 || s > this.length) {
      const i = s < 0 ? 0 : n - 2; const t = this.tangent(s < 0 ? 0 : this.length);
      const b = s < 0 ? 0 : n - 1; const d = s < 0 ? s : s - this.length;
      out.x = this.x[b] + t.x * d; out.z = this.z[b] + t.z * d; void i; return out;
    }
    const i = this._seg(s), L = this.s[i + 1] - this.s[i] || 1, t = (s - this.s[i]) / L;
    const i0 = Math.max(0, i - 1), i3 = Math.min(n - 1, i + 2);
    out.x = cr(this.x[i0], this.x[i], this.x[i + 1], this.x[i3], t);
    out.z = cr(this.z[i0], this.z[i], this.z[i + 1], this.z[i3], t);
    return out;
  }

  /** Data y (e.g. baked deck height) at s, linear. */
  dataY(s) {
    const i = this._seg(Math.max(0, Math.min(this.length, s))), L = this.s[i + 1] - this.s[i] || 1;
    const t = Math.max(0, Math.min(1, (s - this.s[i]) / L));
    return this.y[i] + (this.y[i + 1] - this.y[i]) * t;
  }

  /** Unit tangent (dx, dz) at s. */
  tangent(s, out = { x: 0, z: 0 }) {
    const e = 2.0;
    const a = this.at(Math.max(0, Math.min(this.length, s - e)), {}), b = this.at(Math.max(0, Math.min(this.length, s + e)), {});
    let dx = b.x - a.x, dz = b.z - a.z; const l = Math.hypot(dx, dz) || 1;
    out.x = dx / l; out.z = dz / l; return out;
  }

  /** Arc length of the closest point to (x, z). */
  project(x, z) {
    let best = 1e18, bs = 0;
    for (let i = 0; i + 1 < this.x.length; i++) {
      const ax = this.x[i], az = this.z[i], dx = this.x[i + 1] - ax, dz = this.z[i + 1] - az;
      const L2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2));
      const px = ax + dx * t, pz = az + dz * t, d = (px - x) ** 2 + (pz - z) ** 2;
      if (d < best) { best = d; bs = this.s[i] + t * Math.sqrt(L2); }
    }
    return bs;
  }
}

function cr(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}

/** Cubic Hermite from (x0,y0,m0) to (x1,y1,m1) evaluated at x. */
export function hermite(x, x0, y0, m0, x1, y1, m1) {
  const h = x1 - x0, t = Math.max(0, Math.min(1, (x - x0) / h)), t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * y0 + (t3 - 2 * t2 + t) * h * m0 + (-2 * t3 + 3 * t2) * y1 + (t3 - t2) * h * m1;
}

export const smoothstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const lerp = (a, b, t) => a + (b - a) * t;

/**
 * Frame helper for a straight bridge axis: origin O (x, z), heading h (deg true).
 * local (u along, y up, t lateral right) -> world.
 */
export class Axis {
  constructor(ox, oz, headingDeg) {
    this.ox = ox; this.oz = oz; this.h = headingDeg;
    const r = (headingDeg * Math.PI) / 180;
    this.ax = Math.sin(r); this.az = -Math.cos(r);      // along
    this.bx = -this.az; this.bz = this.ax;               // lateral (right of travel)
    this.ex = new THREE.Vector3(this.ax, 0, this.az); this.ey = new THREE.Vector3(0, 1, 0); this.ez = new THREE.Vector3(this.bx, 0, this.bz);
  }
  w(u, y, t, out = new THREE.Vector3()) { return out.set(this.ox + this.ax * u + this.bx * t, y, this.oz + this.az * u + this.bz * t); }
  x(u, t) { return this.ox + this.ax * u + this.bx * t; }
  z(u, t) { return this.oz + this.az * u + this.bz * t; }
  /** world (x, z) -> local u, t */
  local(x, z) { const dx = x - this.ox, dz = z - this.oz; return { u: dx * this.ax + dz * this.az, t: dx * this.bx + dz * this.bz }; }
  quat() { return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(this.ex, this.ey, this.ez)); }
}
