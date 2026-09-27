// Polyline helpers for bridge alignments (local metres).
import { latLonToLocal } from '../../core/geo.js';

/** [[lat, lon], ...] -> [{x, z}, ...] */
export function toLocalPts(latlons) {
  return latlons.map(([lat, lon]) => latLonToLocal(lat, lon));
}

export const LL = (lat, lon) => latLonToLocal(lat, lon);

/** Arc-length parametrised 2D polyline with optional per-vertex y. */
export class Path {
  /** @param {{x:number,z:number,y?:number}[]} pts */
  constructor(pts) {
    this.pts = pts;
    this.s = [0];
    for (let i = 1; i < pts.length; i++) {
      this.s.push(this.s[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z));
    }
    this.length = this.s[this.s.length - 1];
  }

  /** Position + unit tangent at arc length t (clamped). */
  at(t, out = {}) {
    const { pts, s } = this;
    t = Math.max(0, Math.min(this.length, t));
    let lo = 0;
    let hi = s.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (s[mid] <= t) lo = mid;
      else hi = mid;
    }
    const a = pts[lo];
    const b = pts[hi];
    const seg = s[hi] - s[lo] || 1;
    const f = (t - s[lo]) / seg;
    out.x = a.x + (b.x - a.x) * f;
    out.z = a.z + (b.z - a.z) * f;
    out.y = a.y != null && b.y != null ? a.y + (b.y - a.y) * f : undefined;
    out.tx = (b.x - a.x) / seg;
    out.tz = (b.z - a.z) / seg;
    return out;
  }

  /** Nearest arc length to (x, z) (brute force; for setup only). */
  project(x, z) {
    let best = Infinity;
    let bt = 0;
    const { pts, s } = this;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1];
      const b = pts[i];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const l2 = dx * dx + dz * dz || 1;
      let f = ((x - a.x) * dx + (z - a.z) * dz) / l2;
      f = Math.max(0, Math.min(1, f));
      const px = a.x + dx * f - x;
      const pz = a.z + dz * f - z;
      const d = px * px + pz * pz;
      if (d < best) {
        best = d;
        bt = s[i - 1] + f * (s[i] - s[i - 1]);
      }
    }
    return bt;
  }

  /** Resample every `step` metres (always includes both ends). */
  resample(step) {
    const n = Math.max(1, Math.ceil(this.length / step));
    const out = [];
    for (let i = 0; i <= n; i++) {
      const t = (i / n) * this.length;
      const p = this.at(t);
      out.push({ x: p.x, z: p.z, t, tx: p.tx, tz: p.tz });
    }
    return out;
  }
}

export const smooth01 = (x) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};
