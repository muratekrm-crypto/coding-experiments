// Racing line + speed profile planning (pure maths, runs in Node).
//  - RacingLine: minimum-curvature line inside the track corridor, expressed as lateral offset n(s) at ds spacing
//  - buildSpeedProfile: per-car forward/backward-pass speed profile from the physics estimate API
//      est = { maxCornerSpeed(kappaAbs, bankEffective), accelAt(v), brakeAt(v), topSpeed? }
const TAU = Math.PI * 2;

export class RacingLine {
  constructor(track, { marginOut = 2.6, marginIn = 2.2, iterations = 7000 } = {}) {
    this.track = track;
    const N = track.N, ds = track.ds;
    this.N = N; this.ds = ds; this.length = track.length;
    const hw = track.hw;
    this.nMin = -(hw - marginOut); this.nMax = hw - marginIn;
    // centre-line positions and left vectors
    const cx = track.X, cz = track.Z, th = track.TH;
    const lx = new Float64Array(N), lz = new Float64Array(N);
    for (let i = 0; i < N; i++) { lx[i] = Math.cos(th[i]); lz[i] = -Math.sin(th[i]); }
    const n = new Float64Array(N);          // start on the centre line
    const px = new Float64Array(N), pz = new Float64Array(N);
    for (let it = 0; it < iterations; it++) {
      for (let i = 0; i < N; i++) { px[i] = cx[i] + lx[i] * n[i]; pz[i] = cz[i] + lz[i] * n[i]; }
      for (let i = 0; i < N; i++) {
        const a = (i - 1 + N) % N, b = (i + 1) % N;
        const mx = 0.5 * (px[a] + px[b]), mz = 0.5 * (pz[a] + pz[b]);
        const target = (mx - cx[i]) * lx[i] + (mz - cz[i]) * lz[i];
        let v = n[i] + 0.6 * (target - n[i]);
        if (v < this.nMin) v = this.nMin; else if (v > this.nMax) v = this.nMax;
        n[i] = v;
      }
    }
    // light smoothing of n itself to remove residual kinks
    for (let k = 0; k < 6; k++) {
      const t = new Float64Array(N);
      for (let i = 0; i < N; i++) t[i] = 0.25 * n[(i - 1 + N) % N] + 0.5 * n[i] + 0.25 * n[(i + 1) % N];
      n.set(t);
    }
    this.n = n;
    // curvature of the line (signed, + = left) via heading of successive points
    for (let i = 0; i < N; i++) { px[i] = cx[i] + lx[i] * n[i]; pz[i] = cz[i] + lz[i] * n[i]; }
    const hd = new Float64Array(N);
    for (let i = 0; i < N; i++) { const b = (i + 1) % N; hd[i] = Math.atan2(px[b] - px[i], pz[b] - pz[i]); }
    const curv = new Float64Array(N);
    for (let i = 0; i < N; i++) {
      const a = (i - 1 + N) % N; let d = hd[i] - hd[a]; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU;
      const seg = Math.hypot(px[(i + 1) % N] - px[i], pz[(i + 1) % N] - pz[i]);
      curv[i] = d / seg;
    }
    // smooth curvature over ~12 m
    const sm = new Float64Array(N);
    for (let i = 0; i < N; i++) { let s = 0; for (let k = -3; k <= 3; k++) s += curv[(i + k + N) % N]; sm[i] = s / 7; }
    this.curv = sm;
    this.bank = track.BANK;
    this.px = px; this.pz = pz;
  }

  _idx(s) { const f = (((s % this.length) + this.length) % this.length) / this.ds; const i = Math.floor(f); return [i % this.N, (i + 1) % this.N, f - i]; }
  nAt(s) { const [a, b, t] = this._idx(s); return this.n[a] + (this.n[b] - this.n[a]) * t; }
  curvAt(s) { const [a, b, t] = this._idx(s); return this.curv[a] + (this.curv[b] - this.curv[a]) * t; }
  bankAt(s) { const [a, b, t] = this._idx(s); return this.bank[a] + (this.bank[b] - this.bank[a]) * t; }
  slopeAt(s) { const d = 6; return (this.nAt(s + d) - this.nAt(s - d)) / (2 * d); }
}

// Forward/backward-pass speed profile. margin scales the cornering limit (skill), derate scales accel/brake use.
export function buildSpeedProfile(line, est, { margin = 0.97, accelUse = 0.92, brakeUse = 0.8, vCap = 100 } = {}) {
  const N = line.N, ds = line.ds;
  let vTop = vCap;
  if (est.topSpeed) vTop = Math.min(vCap, est.topSpeed);
  else { let v = 30; for (let i = 0; i < 400; i++) { if (est.accelAt(v) < 0.02) break; v += 0.5; } vTop = Math.min(vCap, v); }
  const v = new Float64Array(N);
  for (let i = 0; i < N; i++) {
    const k = line.curv[i];
    const bankEff = k >= 0 ? line.bank[i] : -line.bank[i];   // banked into a left turn helps; a right-hand bend on a left-banked track is adverse
    const ka = Math.abs(k);
    v[i] = ka < 1e-5 ? vTop : Math.min(vTop, margin * est.maxCornerSpeed(ka, bankEff));
  }
  // forward pass (acceleration limit) then backward pass (braking limit); two laps for the loop closure
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < N * 2; i++) {
      const a = i % N, b = (i + 1) % N;
      const acc = Math.max(0.1, est.accelAt(v[a]) * accelUse);
      const lim = Math.sqrt(v[a] * v[a] + 2 * acc * ds);
      if (lim < v[b]) v[b] = lim;
    }
    for (let i = N * 2; i > 0; i--) {
      const a = (i - 1) % N, b = i % N;
      const dec = Math.max(0.5, est.brakeAt(v[b]) * brakeUse);
      const lim = Math.sqrt(v[b] * v[b] + 2 * dec * ds);
      if (lim < v[a]) v[a] = lim;
    }
  }
  return {
    v, ds, N, length: line.length, vTop,
    at(s) { const f = (((s % line.length) + line.length) % line.length) / ds; const i = Math.floor(f); return v[i % N] + (v[(i + 1) % N] - v[i % N]) * (f - i); },
    lapTime() { let t = 0; for (let i = 0; i < N; i++) t += ds / v[i]; return t; },
  };
}
