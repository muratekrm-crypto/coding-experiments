// Kinematic "tracks": dense polylines with a speed profile and per-sample channels, sampled by TIME.
//
// Every AI vehicle (airliner on the ILS, ferry, sailboat, GA loop…) follows a Track built once at init.
// A Track stores, per sample i: position (x, y, z), cumulative horizontal distance s, speed v, an
// optional dwell time `hold` and named Float32 channels (gear, flaps, aoa, fade…). Between samples the
// vehicle moves with CONSTANT ACCELERATION (v² varies linearly with distance), so time <-> distance
// is exact and cheap. `sample(tau, out)` is allocation-free and can be called for many vehicles that
// share one Track at different times.

const DEG = Math.PI / 180;
const G = 9.81;

/** Wrap an angle difference in degrees to (-180, 180]. */
export function wrap180(a) {
  a = ((a + 180) % 360 + 360) % 360 - 180;
  return a === -180 ? 180 : a;
}

/** Heading (deg, 0 = north/-Z, 90 = east/+X) of a local (dx, dz) direction. */
export function headingOf(dx, dz) {
  const h = Math.atan2(dx, -dz) / DEG;
  return h < 0 ? h + 360 : h;
}

/**
 * Dense 2-D path through waypoints with circular fillets at the corners (a Dubins-like ground track).
 * @param {Array<[number, number]>} pts waypoints [x, z] (local meters)
 * @param {number | number[]} radius fillet radius (m) — a number, or one entry per waypoint (ends ignored)
 * @param {number} step max spacing of the output samples (m)
 * @returns {{x: number[], z: number[]}}
 */
export function filletPath(pts, radius, step = 25) {
  const xs = [];
  const zs = [];
  const n = pts.length;
  if (n === 0) return { x: xs, z: zs };
  const push = (x, z) => {
    const m = xs.length;
    if (m && Math.abs(xs[m - 1] - x) < 1e-6 && Math.abs(zs[m - 1] - z) < 1e-6) return;
    xs.push(x);
    zs.push(z);
  };
  const lineTo = (x, z) => {
    const m = xs.length;
    const x0 = xs[m - 1];
    const z0 = zs[m - 1];
    const len = Math.hypot(x - x0, z - z0);
    const k = Math.max(1, Math.ceil(len / step));
    for (let i = 1; i <= k; i++) push(x0 + ((x - x0) * i) / k, z0 + ((z - z0) * i) / k);
  };
  push(pts[0][0], pts[0][1]);
  for (let i = 1; i < n - 1; i++) {
    const [ax, az] = pts[i - 1];
    const [bx, bz] = pts[i];
    const [cx, cz] = pts[i + 1];
    const l1 = Math.hypot(bx - ax, bz - az);
    const l2 = Math.hypot(cx - bx, cz - bz);
    if (l1 < 1e-6 || l2 < 1e-6) continue;
    const d1x = (bx - ax) / l1;
    const d1z = (bz - az) / l1;
    const d2x = (cx - bx) / l2;
    const d2z = (cz - bz) / l2;
    const dot = Math.min(1, Math.max(-1, d1x * d2x + d1z * d2z));
    const theta = Math.acos(dot);
    let R = Array.isArray(radius) ? (radius[i] ?? radius[radius.length - 1]) : radius;
    if (theta < 1e-4 || !(R > 0)) {
      lineTo(bx, bz);
      continue;
    }
    // tangent length, capped so neighbouring fillets never overlap
    const maxIn = i === 1 ? l1 : l1 / 2;
    const maxOut = i === n - 2 ? l2 : l2 / 2;
    let T = R * Math.tan(theta / 2);
    const Tcap = Math.min(maxIn, maxOut) * 0.999;
    if (T > Tcap) {
      T = Tcap;
      R = T / Math.tan(theta / 2);
    }
    const tinX = bx - d1x * T;
    const tinZ = bz - d1z * T;
    const toutX = bx + d2x * T;
    const toutZ = bz + d2z * T;
    lineTo(tinX, tinZ);
    // centre: perpendicular to d1, on the side the path turns to
    let px = -d1z;
    let pz = d1x;
    if (px * d2x + pz * d2z < 0) {
      px = -px;
      pz = -pz;
    }
    const ox = tinX + px * R;
    const oz = tinZ + pz * R;
    const a0 = Math.atan2(tinZ - oz, tinX - ox);
    let a1 = Math.atan2(toutZ - oz, toutX - ox);
    const cross = d1x * d2z - d1z * d2x; // sign of the turn in the x-z plane
    let sweep = a1 - a0;
    if (cross > 0 && sweep < 0) sweep += 2 * Math.PI;
    if (cross < 0 && sweep > 0) sweep -= 2 * Math.PI;
    const k = Math.max(2, Math.ceil((Math.abs(sweep) * R) / step));
    for (let j = 1; j <= k; j++) {
      const a = a0 + (sweep * j) / k;
      push(ox + Math.cos(a) * R, oz + Math.sin(a) * R);
    }
    a1 = 0;
  }
  lineTo(pts[n - 1][0], pts[n - 1][1]);
  return { x: xs, z: zs };
}

/**
 * Closed smooth loop through waypoints (fillets at every waypoint). The returned path starts and
 * ends at the midpoint of the last leg with the same tangent, so `tau mod duration` is seamless.
 */
export function filletLoop(pts, radius, step = 25) {
  const n = pts.length;
  const mid = [(pts[n - 1][0] + pts[0][0]) / 2, (pts[n - 1][1] + pts[0][1]) / 2];
  const radii = Array.isArray(radius) ? [0, ...radius, 0] : radius;
  return filletPath([mid, ...pts, mid], radii, step);
}

/** A time-parameterised track. See the file comment. */
export class Track {
  /**
   * @param {number} n number of samples (≥ 2)
   * @param {string[]} channels names of extra Float32 per-sample channels
   */
  constructor(n, channels = []) {
    this.n = n;
    this.x = new Float64Array(n);
    this.y = new Float64Array(n);
    this.z = new Float64Array(n);
    this.s = new Float64Array(n); // cumulative horizontal distance (m)
    this.v = new Float64Array(n); // speed (m/s)
    this.hold = new Float64Array(n); // dwell at the sample after arriving (s)
    this.tArr = new Float64Array(n); // arrival time at the sample (s)
    this.hdg = new Float64Array(n); // unwrapped heading (deg)
    this.fpa = new Float32Array(n); // flight-path angle (deg, + = climbing)
    this.rev = null; // optional Uint8Array: 1 = moving backwards along this segment (boats backing out)
    this.channelNames = channels.slice();
    /** @type {Record<string, Float32Array>} */
    this.ch = {};
    for (const c of channels) this.ch[c] = new Float32Array(n);
    this._chList = channels.map((c) => this.ch[c]);
    this.duration = 0;
    this.length = 0;
  }

  /** Builds a Track from a 2-D path ({x[], z[]}). y, v and channels are left at 0. */
  static fromPath(path, channels = []) {
    const t = new Track(path.x.length, channels);
    for (let i = 0; i < t.n; i++) {
      t.x[i] = path.x[i];
      t.z[i] = path.z[i];
    }
    t.computeDistances();
    return t;
  }

  computeDistances() {
    const { x, z, s, n } = this;
    s[0] = 0;
    for (let i = 1; i < n; i++) s[i] = s[i - 1] + Math.hypot(x[i] - x[i - 1], z[i] - z[i - 1]);
    this.length = s[n - 1];
    return this;
  }

  /** Fill a channel (or 'y' / 'v') from a function of (s, i). */
  fill(name, fn) {
    const arr = name === 'y' ? this.y : name === 'v' ? this.v : this.ch[name];
    if (!arr) throw new Error(`Track: unknown channel ${name}`);
    for (let i = 0; i < this.n; i++) arr[i] = fn(this.s[i], i);
    return this;
  }

  /** Index of the last sample with s[i] <= s. */
  indexAtS(sv) {
    const s = this.s;
    let lo = 0;
    let hi = this.n - 1;
    if (sv <= 0) return 0;
    if (sv >= s[hi]) return hi - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (s[mid] <= sv) lo = mid;
      else hi = mid;
    }
    return lo;
  }

  /**
   * Computes headings, flight-path angles, the time table and (optionally) a bank channel.
   * @param {{bank?: boolean, maxBank?: number, bankSmoothM?: number, groundChannel?: string}} [opts]
   *   bank: derive channel 'bank' (deg, + = right wing down) from curvature and speed (coordinated turn),
   *   smoothed over `bankSmoothM` meters so roll-in/roll-out take a few seconds.
   */
  finalize({ bank = false, maxBank = 30, bankSmoothM = 250, groundChannel = null } = {}) {
    const { n, x, z, y, s, v, hold, tArr, hdg, fpa, rev } = this;
    // --- headings: segment headings (+180 when reversing), averaged at the samples
    const seg = new Float64Array(Math.max(1, n - 1));
    let prev = 0;
    for (let i = 0; i < n - 1; i++) {
      const dx = x[i + 1] - x[i];
      const dz = z[i + 1] - z[i];
      if (dx * dx + dz * dz < 1e-10) {
        seg[i] = i > 0 ? seg[i - 1] : NaN;
        continue;
      }
      seg[i] = headingOf(dx, dz) + (rev && rev[i] ? 180 : 0);
      prev = seg[i];
    }
    // back-fill leading NaNs (zero-length first segments)
    for (let i = n - 2; i >= 0; i--) if (Number.isNaN(seg[i])) seg[i] = i + 1 < n - 1 ? seg[i + 1] : prev;
    hdg[0] = seg[0];
    for (let i = 1; i < n - 1; i++) hdg[i] = seg[i - 1] + 0.5 * wrap180(seg[i] - seg[i - 1]);
    hdg[n - 1] = seg[n - 2];
    for (let i = 1; i < n; i++) hdg[i] = hdg[i - 1] + wrap180(hdg[i] - hdg[i - 1]);
    // --- flight-path angle (central differences over horizontal distance)
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - 1);
      const b = Math.min(n - 1, i + 1);
      const ds = s[b] - s[a];
      fpa[i] = ds > 1e-6 ? Math.atan2(y[b] - y[a], ds) / DEG : 0;
    }
    // --- time table (constant acceleration between samples)
    tArr[0] = 0;
    for (let i = 0; i < n - 1; i++) {
      const ds = s[i + 1] - s[i];
      const vs = v[i] + v[i + 1];
      let dt = 0;
      if (ds > 1e-9) {
        if (!(vs > 1e-6)) throw new Error(`Track: zero speed over a moving segment at sample ${i}`);
        dt = (2 * ds) / vs;
      }
      tArr[i + 1] = tArr[i] + hold[i] + dt;
    }
    this.duration = tArr[n - 1] + hold[n - 1];
    // --- bank from curvature (coordinated turn), zero-phase smoothed along the path
    if (bank) {
      const b = this.ch.bank ?? (this.ch.bank = new Float32Array(n));
      if (!this.channelNames.includes('bank')) {
        this.channelNames.push('bank');
        this._chList.push(b);
      }
      const ground = groundChannel ? this.ch[groundChannel] : null;
      for (let i = 0; i < n; i++) {
        const a = Math.max(0, i - 1);
        const c = Math.min(n - 1, i + 1);
        const ds = s[c] - s[a];
        const kappa = ds > 1e-6 ? ((hdg[c] - hdg[a]) * DEG) / ds : 0;
        let phi = Math.atan((v[i] * v[i] * kappa) / G) / DEG;
        if (ground && ground[i] > 0.5) phi = 0;
        b[i] = Math.max(-maxBank, Math.min(maxBank, phi));
      }
      // forward + backward exponential smoothing over distance
      for (let pass = 0; pass < 2; pass++) {
        for (let k = 1; k < n; k++) {
          const i = pass === 0 ? k : n - 1 - k;
          const j = pass === 0 ? k - 1 : n - k;
          const ds = Math.abs(s[i] - s[j]);
          const alpha = 1 - Math.exp(-ds / bankSmoothM);
          if (!(ground && ground[i] > 0.5)) b[i] = b[j] + (b[i] - b[j]) * alpha;
        }
      }
    }
    return this;
  }

  /** Time at which the vehicle reaches distance s (first arrival). */
  timeAtS(sv) {
    const i = this.indexAtS(sv);
    const ds = this.s[i + 1] - this.s[i];
    if (ds <= 1e-9) return this.tArr[i];
    const d = Math.min(Math.max(sv - this.s[i], 0), ds);
    const v0 = this.v[i];
    const v1 = this.v[i + 1];
    const dep = this.tArr[i] + this.hold[i];
    const T = this.tArr[i + 1] - dep;
    const a = (v1 - v0) / T;
    // solve v0 t + a t²/2 = d
    let t;
    if (Math.abs(a) < 1e-9) t = d / v0;
    else t = (-v0 + Math.sqrt(Math.max(0, v0 * v0 + 2 * a * d))) / a;
    return dep + t;
  }

  /**
   * Samples the track at time tau (clamped to [0, duration]). Writes into `out`:
   * x, y, z, heading (deg 0..360), fpa (deg), speed (m/s), s, i, f and every channel by name.
   */
  sample(tau, out) {
    const { n, tArr, hold, s, v } = this;
    let i;
    let f = 0;
    let speed = 0;
    if (tau <= 0) {
      i = 0;
      speed = hold[0] > 0 ? 0 : v[0];
    } else if (tau >= this.duration) {
      i = n - 2;
      f = 1;
      speed = hold[n - 1] > 0 ? 0 : v[n - 1];
    } else {
      let lo = 0;
      let hi = n - 1;
      if (tArr[hi] <= tau) lo = hi;
      else {
        while (hi - lo > 1) {
          const mid = (lo + hi) >> 1;
          if (tArr[mid] <= tau) lo = mid;
          else hi = mid;
        }
      }
      i = lo;
      const dep = tArr[i] + hold[i];
      if (i >= n - 1) {
        i = n - 2;
        f = 1;
        speed = 0;
      } else if (tau < dep) {
        f = 0;
        speed = 0;
      } else {
        const T = tArr[i + 1] - dep;
        const tt = tau - dep;
        const ds = s[i + 1] - s[i];
        const v0 = v[i];
        const a = T > 1e-9 ? (v[i + 1] - v0) / T : 0;
        const d = v0 * tt + 0.5 * a * tt * tt;
        f = ds > 1e-9 ? Math.min(1, Math.max(0, d / ds)) : 1;
        speed = v0 + a * tt;
      }
    }
    const g = 1 - f;
    out.i = i;
    out.f = f;
    out.x = this.x[i] * g + this.x[i + 1] * f;
    out.y = this.y[i] * g + this.y[i + 1] * f;
    out.z = this.z[i] * g + this.z[i + 1] * f;
    out.s = s[i] * g + s[i + 1] * f;
    let h = (this.hdg[i] * g + this.hdg[i + 1] * f) % 360;
    if (h < 0) h += 360;
    out.heading = h;
    out.fpa = this.fpa[i] * g + this.fpa[i + 1] * f;
    out.speed = speed;
    const names = this.channelNames;
    const list = this._chList;
    for (let k = 0; k < list.length; k++) out[names[k]] = list[k][i] * g + list[k][i + 1] * f;
    return out;
  }
}
