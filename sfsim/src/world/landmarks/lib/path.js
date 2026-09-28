// Polyline paths with arc-length parametrisation and road frames (tangent / up / right).
import * as THREE from 'three';

const UP = new THREE.Vector3(0, 1, 0);

export class Path {
  /** pts: [[x, y, z], ...] or Vector3[] */
  constructor(pts) {
    this.p = pts.map((q) => (q.isVector3 ? q.clone() : new THREE.Vector3(q[0], q[1], q[2])));
    this.s = [0];
    for (let i = 1; i < this.p.length; i++) this.s.push(this.s[i - 1] + this.p[i].distanceTo(this.p[i - 1]));
    this.length = this.s[this.s.length - 1];
  }
  _seg(s) {
    const S = this.s; let lo = 0, hi = S.length - 1;
    if (s <= 0) return [0, 0];
    if (s >= this.length) return [S.length - 2, 1];
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (S[m] <= s) lo = m; else hi = m; }
    return [lo, (s - S[lo]) / Math.max(1e-9, S[lo + 1] - S[lo])];
  }
  at(s, out = new THREE.Vector3()) {
    const [i, f] = this._seg(s);
    if (s < 0) { const t = this.tangent(0); return out.copy(this.p[0]).addScaledVector(t, s); }
    if (s > this.length) { const t = this.tangent(this.length); return out.copy(this.p[this.p.length - 1]).addScaledVector(t, s - this.length); }
    return out.lerpVectors(this.p[i], this.p[i + 1], f);
  }
  /** Smoothed unit tangent (central difference over +-h metres). */
  tangent(s, h = 2, out = new THREE.Vector3()) {
    const a = Math.max(0, s - h), b = Math.min(this.length, s + h);
    const pa = this.at(a, new THREE.Vector3()), pb = this.at(b, new THREE.Vector3());
    return out.subVectors(pb, pa).normalize();
  }
  /** Road frame: p, t (3D tangent), u (up, perpendicular to t, no bank), r (right = t x u), th/rh (horizontal). */
  frame(s, h = 2) {
    const p = this.at(s);
    const t = this.tangent(s, h);
    const th = new THREE.Vector3(t.x, 0, t.z).normalize();
    const rh = new THREE.Vector3().crossVectors(th, UP).normalize();
    const u = new THREE.Vector3().crossVectors(rh, t).normalize();
    const r = new THREE.Vector3().crossVectors(t, u).normalize();
    return { p, t, u, r, th, rh, s };
  }
  /** Frames from s0 to s1 with a maximum step, always including both ends. */
  frames(s0, s1, step, h = 2) {
    const n = Math.max(1, Math.ceil(Math.abs(s1 - s0) / step));
    const out = [];
    for (let k = 0; k <= n; k++) out.push(this.frame(s0 + ((s1 - s0) * k) / n, h));
    return out;
  }
  /** Arc length of the point closest to (x, z) (horizontal), coarse + refine. */
  project(x, z) {
    let best = 0, bd = Infinity;
    for (let i = 0; i < this.p.length - 1; i++) {
      const a = this.p[i], b = this.p[i + 1];
      const dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz || 1;
      const f = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / l2));
      const px = a.x + dx * f, pz = a.z + dz * f, d = (px - x) ** 2 + (pz - z) ** 2;
      if (d < bd) { bd = d; best = this.s[i] + f * (this.s[i + 1] - this.s[i]); }
    }
    return best;
  }
}

/** Offset a frame point: right offset x, up offset y, along offset a (horizontal tangent). */
export function offsetPoint(f, x, y, a = 0, out = new THREE.Vector3()) {
  return out.copy(f.p).addScaledVector(f.rh, x).addScaledVector(UP, y).addScaledVector(f.th, a);
}

/** Monotone cubic (Fritsch-Carlson) interpolation through [[x, y], ...] sorted by x. */
export function pchip(points) {
  const n = points.length, xs = points.map((p) => p[0]), ys = points.map((p) => p[1]);
  const d = [], m = new Array(n).fill(0);
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]);
  return (x) => {
    if (x <= xs[0]) return ys[0] + m[0] * (x - xs[0]);
    if (x >= xs[n - 1]) return ys[n - 1] + m[n - 1] * (x - xs[n - 1]);
    let i = 0; while (x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i], t = (x - xs[i]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m[i + 1];
  };
}

/** Resample a 2D polyline [[x, z], ...] to a fixed step (returns [[x, z], ...]). */
export function resample2(line, step) {
  const s = [0];
  for (let i = 1; i < line.length; i++) s.push(s[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  const L = s[s.length - 1], n = Math.max(1, Math.round(L / step)), out = [];
  let j = 0;
  for (let k = 0; k <= n; k++) {
    const t = (L * k) / n;
    while (j < s.length - 2 && s[j + 1] < t) j++;
    const f = (t - s[j]) / Math.max(1e-9, s[j + 1] - s[j]);
    out.push([line[j][0] + (line[j + 1][0] - line[j][0]) * f, line[j][1] + (line[j + 1][1] - line[j][1]) * f]);
  }
  return out;
}
