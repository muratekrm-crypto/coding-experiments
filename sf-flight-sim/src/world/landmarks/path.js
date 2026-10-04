// Road/deck centreline paths for bridges: a 2D polyline (x, z) with an elevation profile by
// station (metres along the line). Used to sweep decks, place piers/lamps and emit the
// bridgePaths lanes for road traffic.

export class DeckPath {
  /**
   * @param {number[][]} pts [[x, z], …] centreline, in travel order of increasing station
   * @param {(station:number)=>number} elev road-surface height (m MSL) at a station
   */
  constructor(pts, elev = () => 0) {
    this.pts = pts;
    this.elev = elev;
    this.cum = [0];
    for (let i = 1; i < pts.length; i++) {
      this.cum.push(this.cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    }
    this.length = this.cum[this.cum.length - 1];
  }

  /**
   * Frame at station s: { x, y, z, tx, tz (unit tangent), rx, rz (unit right = tangent rotated
   * 90° clockwise seen from above), grade (dy/ds) }.
   */
  at(s, out = {}) {
    const { pts, cum } = this;
    s = Math.max(0, Math.min(this.length, s));
    let lo = 0, hi = cum.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (cum[mid] <= s) lo = mid;
      else hi = mid;
    }
    const seg = cum[hi] - cum[lo] || 1;
    const t = (s - cum[lo]) / seg;
    const a = pts[lo], b = pts[hi];
    out.x = a[0] + (b[0] - a[0]) * t;
    out.z = a[1] + (b[1] - a[1]) * t;
    // smooth tangent: blend neighbouring segment directions near vertices
    let tx = (b[0] - a[0]) / seg, tz = (b[1] - a[1]) / seg;
    out.tx = tx;
    out.tz = tz;
    out.rx = -tz;
    out.rz = tx;
    out.y = this.elev(s);
    out.grade = (this.elev(Math.min(this.length, s + 1)) - this.elev(Math.max(0, s - 1))) / 2;
    return out;
  }

  /** Point offset `v` metres to the right of the centreline at station s, at road height + dy. */
  offset(s, v, dy = 0, out = {}) {
    const f = this.at(s, _f);
    out.x = f.x + f.rx * v;
    out.y = f.y + dy;
    out.z = f.z + f.rz * v;
    return out;
  }

  /** Station of the point on the path closest to (x, z) (coarse + refine). */
  project(x, z) {
    let best = 0, bd = Infinity;
    const { pts, cum } = this;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      const dx = b[0] - a[0], dz = b[1] - a[1];
      const L2 = dx * dx + dz * dz || 1;
      let t = ((x - a[0]) * dx + (z - a[1]) * dz) / L2;
      t = Math.max(0, Math.min(1, t));
      const px = a[0] + dx * t, pz = a[1] + dz * t;
      const d = (px - x) ** 2 + (pz - z) ** 2;
      if (d < bd) {
        bd = d;
        best = cum[i] + Math.sqrt(L2) * t;
      }
    }
    return best;
  }

  /**
   * Lane polyline at lateral offset v (right of centreline, metres), sampled every `step` m,
   * at road height. reverse=true returns it in the opposite travel direction.
   */
  lane(v, { step = 20, s0 = 0, s1 = this.length, dy = 0, reverse = false } = {}) {
    const out = [];
    const n = Math.max(1, Math.ceil((s1 - s0) / step));
    for (let i = 0; i <= n; i++) {
      const s = s0 + ((s1 - s0) * i) / n;
      const p = this.offset(s, v, dy, {});
      out.push({ x: round2(p.x), y: round2(p.y), z: round2(p.z) });
    }
    return reverse ? out.reverse() : out;
  }
}

const _f = {};
const round2 = (v) => Math.round(v * 100) / 100;

/** Chaikin smoothing of an open polyline (keeps end points). */
export function chaikin(pts, iterations = 2) {
  let p = pts;
  for (let k = 0; k < iterations; k++) {
    const q = [p[0]];
    for (let i = 0; i < p.length - 1; i++) {
      const a = p[i], b = p[i + 1];
      q.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25]);
      q.push([a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
    }
    q.push(p[p.length - 1]);
    p = q;
  }
  return p;
}

/** Piecewise-linear profile through [[station, y], …] with smoothstep blending near the joints. */
export function profile(points, blend = 60) {
  const P = points.slice().sort((a, b) => a[0] - b[0]);
  const lin = (s) => {
    if (s <= P[0][0]) return P[0][1];
    for (let i = 0; i < P.length - 1; i++) {
      if (s <= P[i + 1][0]) {
        const t = (s - P[i][0]) / (P[i + 1][0] - P[i][0] || 1);
        return P[i][1] + (P[i + 1][1] - P[i][1]) * t;
      }
    }
    return P[P.length - 1][1];
  };
  if (!blend) return lin;
  // box-filter the linear profile (5 taps) to round the grade breaks into vertical curves
  return (s) => (lin(s - blend) + lin(s - blend / 2) + lin(s) + lin(s + blend / 2) + lin(s + blend)) / 5;
}

/**
 * Monotone cubic (Fritsch–Carlson / PCHIP) interpolation through [[x, y], …] — smooth, no
 * overshoot, passes through every control point. Constant beyond the ends.
 */
export function pchip(points) {
  const P = points.slice().sort((a, b) => a[0] - b[0]);
  const n = P.length;
  const xs = P.map((p) => p[0]), ys = P.map((p) => p[1]);
  const h = [], d = [];
  for (let i = 0; i < n - 1; i++) {
    h.push(xs[i + 1] - xs[i]);
    d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
  }
  const m = new Array(n).fill(0);
  m[0] = d[0] ?? 0;
  m[n - 1] = d[n - 2] ?? 0;
  for (let i = 1; i < n - 1; i++) {
    if (d[i - 1] * d[i] <= 0) m[i] = 0;
    else {
      const w1 = 2 * h[i] + h[i - 1], w2 = h[i] + 2 * h[i - 1];
      m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]);
    }
  }
  return (x) => {
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n - 1]) return ys[n - 1];
    let i = 0;
    while (i < n - 2 && x > xs[i + 1]) i++;
    const t = (x - xs[i]) / h[i];
    const t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h[i] * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h[i] * m[i + 1];
  };
}
