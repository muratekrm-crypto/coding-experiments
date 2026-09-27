// Bridge-aligned frames, polylines and elevation profiles.
import * as THREE from 'three';
import { latLonToLocal } from '../../../core/geo.js';

/** [lat, lon] -> {x, z} local metres. */
export function toXZ(ll) {
  return latLonToLocal(ll[0], ll[1], {});
}

/**
 * Straight frame through origin O along the unit direction U (x/z): local (s, y, t) ->
 * world O + s*U + y*Up + t*R, with R = (-U.z, U.x) (right of travel along +s). The matrix maps
 * local X->U, Y->up, Z->R and is a proper rotation (det +1).
 */
export class Frame {
  constructor(ox, oz, ux, uz, oy = 0) {
    const l = Math.hypot(ux, uz);
    this.ox = ox;
    this.oy = oy;
    this.oz = oz;
    this.ux = ux / l;
    this.uz = uz / l;
    this.rx = -this.uz;
    this.rz = this.ux;
  }
  static between(a, b) {
    return new Frame((a.x + b.x) / 2, (a.z + b.z) / 2, b.x - a.x, b.z - a.z);
  }
  toWorld(s, y, t, out = {}) {
    out.x = this.ox + s * this.ux + t * this.rx;
    out.y = this.oy + y;
    out.z = this.oz + s * this.uz + t * this.rz;
    return out;
  }
  /** World x/z -> {s, t}. */
  toLocal(x, z, out = {}) {
    const dx = x - this.ox;
    const dz = z - this.oz;
    out.s = dx * this.ux + dz * this.uz;
    out.t = dx * this.rx + dz * this.rz;
    return out;
  }
  /** Matrix for MeshBuilder.setMatrix: local (s, y, t) -> world. Optional extra offset along s. */
  matrix(sOffset = 0, yOffset = 0, tOffset = 0) {
    const o = this.toWorld(sOffset, yOffset, tOffset);
    return new THREE.Matrix4().set(
      this.ux, 0, this.rx, o.x,
      0, 1, 0, o.y,
      this.uz, 0, this.rz, o.z,
      0, 0, 0, 1,
    );
  }
  /** three.js Y rotation of the local +X (s) axis. */
  get rotY() {
    return Math.atan2(-this.uz, this.ux);
  }
}

/** Polyline helper with arc-length parameterisation. Points: [{x, z}]. */
export class Polyline {
  constructor(points) {
    this.p = points.map((q) => ({ x: q.x, z: q.z }));
    this.cum = [0];
    for (let i = 1; i < this.p.length; i++) {
      this.cum.push(this.cum[i - 1] + Math.hypot(this.p[i].x - this.p[i - 1].x, this.p[i].z - this.p[i - 1].z));
    }
    this.length = this.cum[this.cum.length - 1];
  }
  static fromLatLon(list) {
    return new Polyline(list.map(toXZ));
  }
  reversed() {
    return new Polyline(this.p.slice().reverse());
  }
  _seg(S) {
    const c = this.cum;
    let lo = 0;
    let hi = c.length - 1;
    if (S <= 0) return 0;
    if (S >= this.length) return c.length - 2;
    while (hi - lo > 1) {
      const m = (lo + hi) >> 1;
      if (c[m] <= S) lo = m;
      else hi = m;
    }
    return lo;
  }
  /** Point + unit tangent at arc length S (clamped, extrapolated linearly past the ends). */
  at(S, out = {}) {
    const i = this._seg(S);
    const a = this.p[i];
    const b = this.p[i + 1];
    const L = this.cum[i + 1] - this.cum[i] || 1;
    const t = (S - this.cum[i]) / L;
    out.x = a.x + (b.x - a.x) * t;
    out.z = a.z + (b.z - a.z) * t;
    out.tx = (b.x - a.x) / L;
    out.tz = (b.z - a.z) / L;
    return out;
  }
  /** Arc length of the closest point to (x, z). */
  project(x, z) {
    let best = Infinity;
    let bestS = 0;
    for (let i = 0; i < this.p.length - 1; i++) {
      const a = this.p[i];
      const b = this.p[i + 1];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const L2 = dx * dx + dz * dz || 1;
      let t = ((x - a.x) * dx + (z - a.z) * dz) / L2;
      t = Math.min(1, Math.max(0, t));
      const px = a.x + dx * t;
      const pz = a.z + dz * t;
      const d = (px - x) ** 2 + (pz - z) ** 2;
      if (d < best) {
        best = d;
        bestS = this.cum[i] + t * Math.sqrt(L2);
      }
    }
    return bestS;
  }
  /** Resamples into points every `step` metres (always includes the end). */
  sample(step, S0 = 0, S1 = this.length) {
    const out = [];
    const n = Math.max(1, Math.ceil((S1 - S0) / step));
    for (let k = 0; k <= n; k++) {
      const S = S0 + ((S1 - S0) * k) / n;
      out.push({ S, ...this.at(S) });
    }
    return out;
  }
  /** Offsets the polyline sideways (positive = right of travel) — returns plain points. */
  offsetPoints(d, step = 20) {
    return this.sample(step).map((q) => ({ x: q.x - q.tz * d, z: q.z + q.tx * d }));
  }
}

/**
 * Monotone cubic (PCHIP) interpolation through [[x, y], …] (x ascending). Clamped outside.
 * @returns {(x:number)=>number}
 */
export function pchip(points) {
  const n = points.length;
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const h = [];
  const d = [];
  for (let i = 0; i < n - 1; i++) {
    h.push(xs[i + 1] - xs[i]);
    d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
  }
  const m = new Array(n).fill(0);
  m[0] = d[0];
  m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) {
    if (d[i - 1] * d[i] <= 0) m[i] = 0;
    else {
      const w1 = 2 * h[i] + h[i - 1];
      const w2 = h[i] + 2 * h[i - 1];
      m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]);
    }
  }
  return (x) => {
    if (x <= xs[0]) return ys[0] + m[0] * (x - xs[0]) * 0; // clamp (flat) outside
    if (x >= xs[n - 1]) return ys[n - 1];
    let lo = 0;
    let hi = n - 1;
    while (hi - lo > 1) {
      const k = (lo + hi) >> 1;
      if (xs[k] <= x) lo = k;
      else hi = k;
    }
    const t = (x - xs[lo]) / h[lo];
    const t2 = t * t;
    const t3 = t2 * t;
    return (
      (2 * t3 - 3 * t2 + 1) * ys[lo] +
      (t3 - 2 * t2 + t) * h[lo] * m[lo] +
      (-2 * t3 + 3 * t2) * ys[lo + 1] +
      (t3 - t2) * h[lo] * m[lo + 1]
    );
  };
}

/** Ground height helper: terrain when loaded, else a fallback. */
export function groundAt(ctx, x, z, fallback = 0) {
  const t = ctx?.world?.terrain;
  if (t && typeof t.getHeight === 'function') {
    const h = t.getHeight(x, z);
    if (Number.isFinite(h)) return h;
  }
  return fallback;
}

/** Minimum terrain height over a set of sample offsets around (x, z). */
export function groundMin(ctx, x, z, radius, fallback = 0) {
  const t = ctx?.world?.terrain;
  if (!t) return fallback;
  let m = Infinity;
  for (let k = 0; k < 9; k++) {
    const a = (k / 8) * Math.PI * 2;
    const r = k === 8 ? 0 : radius;
    m = Math.min(m, groundAt(ctx, x + Math.cos(a) * r, z + Math.sin(a) * r, fallback));
  }
  return Number.isFinite(m) ? m : fallback;
}
