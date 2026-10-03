// Track geometry + queries. Pure maths (no three.js) so physics/AI can run headless in Node tests.
//
// Conventions (shared by the whole codebase):
//   units: metres, kg, seconds, radians. Right-handed, +Y up, XZ is the ground plane.
//   heading theta: forward = (sin theta, cos theta) in (x,z); left = (cos theta, -sin theta). theta increases in left turns.
//   s: distance along the centre line [0, length). n: lateral offset, + = LEFT (infield), - = RIGHT (outer wall).
//   Cars run counter-clockwise, so the infield is on the left and the outer wall on the right.
//   Banked surface normal tilts toward +n (the infield): normal = up*cos(bank) + left*sin(bank).

export const SURFACE = { ASPHALT: 0, APRON: 1, PIT: 2, GRASS: 3, SAND: 4 };
export const SURFACE_NAMES = ['asphalt', 'apron', 'pit', 'grass', 'sand'];

const TAU = Math.PI * 2;
const smoothstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

function catmullRomClosed(pts, sub) {
  // centripetal Catmull-Rom through closed point list -> dense polyline
  const out = [];
  const n = pts.length;
  const alpha = 0.5;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    const d1 = Math.pow(Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), alpha) || 1e-6;
    const d2 = Math.pow(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]), alpha) || 1e-6;
    const d3 = Math.pow(Math.hypot(p3[0] - p2[0], p3[1] - p2[1]), alpha) || 1e-6;
    for (let k = 0; k < sub; k++) {
      const t = k / sub;
      // Barry-Goldman pyramid on non-uniform parameterisation
      const t0 = 0, t1 = d1, t2 = d1 + d2, t3 = d1 + d2 + d3;
      const tt = t1 + (t2 - t1) * t;
      const lerp2 = (a, b, ta, tb) => [a[0] + (b[0] - a[0]) * ((tt - ta) / (tb - ta)), a[1] + (b[1] - a[1]) * ((tt - ta) / (tb - ta))];
      const A1 = lerp2(p0, p1, t0, t1), A2 = lerp2(p1, p2, t1, t2), A3 = lerp2(p2, p3, t2, t3);
      const B1 = lerp2(A1, A2, t0, t2), B2 = lerp2(A2, A3, t1, t3);
      const C = lerp2(B1, B2, t1, t2);
      out.push(C);
    }
  }
  return out;
}

function buildControlPoints(def) {
  const R = def.turnRadius, Lh = def.straightHalfLength, bulge = def.frontBulge;
  const pts = [];
  // front straight (south side, heading east), with outward bulge (the slight curve)
  const nS = 16;
  for (let i = 0; i < nS; i++) {
    const u = i / nS;
    const x = -Lh + 2 * Lh * u;
    const z = R + bulge * Math.pow(Math.sin(Math.PI * u), 2);
    pts.push([x, z]);
  }
  // turn 1/2 (east end): psi 0..pi
  const nA = 22;
  for (let i = 0; i < nA; i++) {
    const psi = (i / nA) * Math.PI;
    pts.push([Lh + R * Math.sin(psi), R * Math.cos(psi)]);
  }
  // back straight (north side, heading west)
  const nB = 14;
  for (let i = 0; i < nB; i++) {
    const u = i / nB;
    pts.push([Lh - 2 * Lh * u, -R]);
  }
  // turn 3/4 (west end)
  for (let i = 0; i < nA; i++) {
    const psi = (i / nA) * Math.PI;
    pts.push([-Lh - R * Math.sin(psi), -R * Math.cos(psi)]);
  }
  return pts;
}

export class Track {
  constructor(def) {
    this.def = def;
    this.hw = def.halfWidth;
    this._build();
  }

  _build() {
    const def = this.def;
    const ctrl = buildControlPoints(def);
    const dense = catmullRomClosed(ctrl, 30);

    // --- uniform resample at 1 m
    const fineDs = 1;
    let acc = [0];
    for (let i = 1; i <= dense.length; i++) {
      const a = dense[i - 1], b = dense[i % dense.length];
      acc.push(acc[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
    }
    const rawLen = acc[acc.length - 1];
    const M = Math.round(rawLen / fineDs);
    const fx = new Float64Array(M), fz = new Float64Array(M);
    let j = 0;
    for (let i = 0; i < M; i++) {
      const s = (i / M) * rawLen;
      while (acc[j + 1] < s) j++;
      const t = (s - acc[j]) / (acc[j + 1] - acc[j]);
      const a = dense[j], b = dense[(j + 1) % dense.length];
      fx[i] = a[0] + (b[0] - a[0]) * t;
      fz[i] = a[1] + (b[1] - a[1]) * t;
    }
    const ds1 = rawLen / M;

    // --- heading, unwrap, remove linear trend, smooth (circular gaussian) and re-integrate with closure fix
    const th = new Float64Array(M);
    for (let i = 0; i < M; i++) {
      const i2 = (i + 1) % M, i0 = (i - 1 + M) % M;
      th[i] = Math.atan2(fx[i2] - fx[i0], fz[i2] - fz[i0]);
    }
    for (let i = 1; i < M; i++) { while (th[i] - th[i - 1] > Math.PI) th[i] -= TAU; while (th[i] - th[i - 1] < -Math.PI) th[i] += TAU; }
    // total turning should be +2pi (left turns); if the polygon came out clockwise flip is not supported
    const phi = new Float64Array(M);
    for (let i = 0; i < M; i++) phi[i] = th[i] - (TAU * i) / M;
    const sigma = def.smoothSigma / ds1;
    const kr = Math.ceil(sigma * 3);
    const kern = []; let ks = 0;
    for (let k = -kr; k <= kr; k++) { const w = Math.exp(-0.5 * (k / sigma) ** 2); kern.push(w); ks += w; }
    const phiS = new Float64Array(M);
    for (let i = 0; i < M; i++) {
      let a = 0;
      for (let k = -kr; k <= kr; k++) a += kern[k + kr] * phi[(i + k + M * 4) % M];
      phiS[i] = a / ks;
    }
    const thS = new Float64Array(M);
    for (let i = 0; i < M; i++) thS[i] = phiS[i] + (TAU * i) / M;

    const integrate = (thv) => {
      const x = new Float64Array(M), z = new Float64Array(M);
      x[0] = fx[0]; z[0] = fz[0];
      for (let i = 1; i < M; i++) {
        const tm = (thv[i] + thv[i - 1]) * 0.5;
        x[i] = x[i - 1] + ds1 * Math.sin(tm);
        z[i] = z[i - 1] + ds1 * Math.cos(tm);
      }
      const tm = (thv[0] + TAU + thv[M - 1]) * 0.5;
      const gx = x[M - 1] + ds1 * Math.sin(tm) - x[0];
      const gz = z[M - 1] + ds1 * Math.cos(tm) - z[0];
      return { x, z, gx, gz };
    };
    for (let it = 0; it < 6; it++) {
      const r = integrate(thS);
      if (Math.hypot(r.gx, r.gz) < 1e-4) break;
      // solve for a,b in dtheta = a cos(2 pi i/M) + b sin(2 pi i/M)
      let m00 = 0, m01 = 0, m10 = 0, m11 = 0;
      for (let i = 0; i < M; i++) {
        const c = Math.cos((TAU * i) / M), s = Math.sin((TAU * i) / M);
        const cx = ds1 * Math.cos(thS[i]), cz = -ds1 * Math.sin(thS[i]);
        m00 += cx * c; m01 += cx * s; m10 += cz * c; m11 += cz * s;
      }
      const det = m00 * m11 - m01 * m10;
      const a = (-r.gx * m11 + m01 * r.gz) / det;
      const b = (-m00 * r.gz + m10 * r.gx) / det;
      for (let i = 0; i < M; i++) thS[i] += a * Math.cos((TAU * i) / M) + b * Math.sin((TAU * i) / M);
    }
    const fin = integrate(thS);

    // --- resample to the final spacing
    const ds = def.sampleSpacing;
    const N = Math.round((M * ds1) / ds);
    this.N = N; this.ds = (M * ds1) / N; this.length = M * ds1;
    const X = new Float64Array(N), Z = new Float64Array(N), TH = new Float64Array(N), K = new Float64Array(N);
    for (let i = 0; i < N; i++) {
      const f = (i * this.ds) / ds1; const i0 = Math.floor(f) % M, i1 = (i0 + 1) % M, t = f - Math.floor(f);
      X[i] = fin.x[i0] + (fin.x[i1] - fin.x[i0]) * t;
      Z[i] = fin.z[i0] + (fin.z[i1] - fin.z[i0]) * t;
      const t0 = thS[i0], t1 = thS[i1] + (i1 === 0 ? TAU : 0);
      TH[i] = t0 + (t1 - t0) * t;
    }
    // curvature = dtheta/ds (positive = left)
    for (let i = 0; i < N; i++) {
      const a = TH[(i + 1) % N] + (i + 1 >= N ? TAU : 0), b = TH[(i - 1 + N) % N] - (i === 0 ? TAU : 0);
      K[i] = (a - b) / (2 * this.ds);
    }
    this.X = X; this.Z = Z; this.TH = TH; this.K = K;
    this.S = new Float64Array(N); for (let i = 0; i < N; i++) this.S[i] = i * this.ds;

    // --- banking from curvature (turns) + straight values (front/back), smoothed
    const Rn = def.turnRadius;
    const bank = new Float64Array(N);
    const d2r = Math.PI / 180;
    for (let i = 0; i < N; i++) {
      const kn = Math.abs(K[i]) * Rn;
      const turnW = smoothstep(0.2, 0.85, kn);
      const front = 0.5 * (1 + Math.tanh(Z[i] / 80));
      const straightB = def.bankBack + (def.bankFront - def.bankBack) * front;
      bank[i] = (straightB + (def.bankTurns - straightB) * turnW) * d2r;
    }
    const sb = def.smoothSigma * 0.7 / this.ds; const kb = Math.ceil(sb * 3);
    const bk = []; let bs = 0; for (let k = -kb; k <= kb; k++) { const w = Math.exp(-0.5 * (k / sb) ** 2); bk.push(w); bs += w; }
    this.BANK = new Float64Array(N);
    for (let i = 0; i < N; i++) { let a = 0; for (let k = -kb; k <= kb; k++) a += bk[k + kb] * bank[(i + k + N * 4) % N]; this.BANK[i] = a / bs; }

    // centre-line elevation so that the apron's outer edge sits at ~ground level
    this.apronTan = Math.tan(def.apronBankDeg * d2r);
    this.YC = new Float64Array(N);
    for (let i = 0; i < N; i++) this.YC[i] = this.hw * Math.tan(this.BANK[i]) + def.apronWidth * this.apronTan + 0.05;

    // --- spatial grid for global lookups
    this.cell = 60;
    this.grid = new Map();
    for (let i = 0; i < N; i++) {
      const key = this._key(X[i], Z[i]);
      let arr = this.grid.get(key); if (!arr) this.grid.set(key, (arr = []));
      arr.push(i);
    }
    this.outerN = -(this.hw + def.wallGap);
    this.innerN = this.hw + def.apronWidth + def.innerLimit;

    // bounds
    let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
    for (let i = 0; i < N; i++) { minX = Math.min(minX, X[i]); maxX = Math.max(maxX, X[i]); minZ = Math.min(minZ, Z[i]); maxZ = Math.max(maxZ, Z[i]); }
    this.bounds = { minX, maxX, minZ, maxZ };

    // shift s so that s=0 is at the middle of the front stretch (start/finish line)
    this._rotateToStartLine();
    this._buildPit();
  }

  _buildPit() {
    const d = this.def.pit, L = this.length;
    const w = (v) => this.wrapS(v);
    const edge = this.hw + this.def.apronWidth;
    this.pit = {
      sEntryStart: w(d.sEntryStart), sLaneStart: w(d.sLaneStart), sLaneEnd: w(d.sLaneEnd), sExitEnd: w(d.sExitEnd),
      // lengths of the four sections (m)
      entryLen: d.sLaneStart - d.sEntryStart, laneLen: d.sLaneEnd - d.sLaneStart, exitLen: d.sExitEnd - d.sLaneEnd,
      nLane: edge + d.laneGap + d.laneWidth / 2,   // lane centre
      laneWidth: d.laneWidth,
      nWall: edge + d.wallOffset, wallHalf: d.wallHalfThickness,
      nStallCentre: edge + d.laneGap + d.laneWidth + d.stallDepth / 2,
      stallDepth: d.stallDepth,
      speedLimit: d.speedLimit,
      boxes: [],
    };
    for (let i = 0; i < d.stallCount; i++) {
      const s = w(d.stallFirstS + i * d.stallSpacing);
      this.pit.boxes.push({ index: i, s, n: this.pit.nStallCentre, laneN: this.pit.nLane });
    }
    this.pit.rel = { entryStart: d.sEntryStart, laneStart: d.sLaneStart, laneEnd: d.sLaneEnd, exitEnd: d.sExitEnd };
  }

  // Lateral centre (n) of the pit road at s, or NaN if there is no pit road there. Includes entry/exit connectors.
  pitCenterN(s) {
    const p = this.pit, r = p.rel;
    const rel = this.deltaS(0, s); // s relative to the start line in (-L/2, L/2]
    if (rel < r.entryStart || rel > r.exitEnd) return NaN;
    const startN = this.hw + this.def.apronWidth + 0.5 * p.laneWidth - 3; // where the connector leaves the apron
    if (rel < r.laneStart) { const k = smoothstep(r.entryStart, r.laneStart, rel); return startN + (p.nLane - startN) * k; }
    if (rel <= r.laneEnd) return p.nLane;
    const k = smoothstep(r.laneEnd, r.exitEnd, rel);
    return p.nLane + (startN - p.nLane) * k;
  }

  // 0 = none, 1 = pit road surface, 2 = stall
  pitZone(s, n) {
    const pc = this.pitCenterN(s);
    if (Number.isNaN(pc)) return 0;
    if (Math.abs(n - pc) <= this.pit.laneWidth / 2) return 1;
    const rel = this.deltaS(0, s);
    if (rel >= this.pit.rel.laneStart && rel <= this.pit.rel.laneEnd && Math.abs(n - this.pit.nStallCentre) <= this.pit.stallDepth / 2) return 2;
    return 0;
  }

  _rotateToStartLine() {
    // find sample on the front straight (max z around x≈0 heading east) and rotate arrays so S[0] is there.
    const N = this.N;
    let best = 0, bd = 1e18;
    const targetX = this.def.startLineX ?? 0;
    for (let i = 0; i < N; i++) {
      if (Math.sin(this.TH[i]) < 0.9) continue; // heading roughly east
      if (this.Z[i] < 0) continue;
      const d = Math.abs(this.X[i] - targetX);
      if (d < bd) { bd = d; best = i; }
    }
    const rot = (a) => { const o = new a.constructor(N); for (let i = 0; i < N; i++) o[i] = a[(i + best) % N]; return o; };
    this.X = rot(this.X); this.Z = rot(this.Z); this.K = rot(this.K); this.BANK = rot(this.BANK); this.YC = rot(this.YC);
    const th = new Float64Array(N); const base = this.TH[best];
    for (let i = 0; i < N; i++) { let v = this.TH[(i + best) % N]; if (i + best >= N) v += TAU; th[i] = v; }
    this.TH = th;
    this.grid.clear();
    for (let i = 0; i < N; i++) { const key = this._key(this.X[i], this.Z[i]); let a = this.grid.get(key); if (!a) this.grid.set(key, (a = [])); a.push(i); }
  }

  _key(x, z) { return Math.floor(x / this.cell) * 100003 + Math.floor(z / this.cell); }

  wrapS(s) { const L = this.length; s %= L; return s < 0 ? s + L : s; }

  // signed distance along track from a to b in (-L/2, L/2]
  deltaS(a, b) { const L = this.length; let d = (b - a) % L; if (d > L / 2) d -= L; else if (d <= -L / 2) d += L; return d; }

  // --- centre line sample (interpolated) --------------------------------------------------
  sample(s, out = {}) {
    const N = this.N, ds = this.ds;
    s = this.wrapS(s);
    const f = s / ds; const i0 = Math.floor(f) % N, i1 = (i0 + 1) % N, t = f - Math.floor(f);
    out.s = s;
    out.x = this.X[i0] + (this.X[i1] - this.X[i0]) * t;
    out.z = this.Z[i0] + (this.Z[i1] - this.Z[i0]) * t;
    let th0 = this.TH[i0], th1 = this.TH[i1]; if (i1 === 0) th1 += 0; // TH was made monotonic with rotation; fix wrap
    if (th1 - th0 > Math.PI) th1 -= TAU; else if (th1 - th0 < -Math.PI) th1 += TAU;
    const th = th0 + (th1 - th0) * t;
    out.theta = th;
    out.tx = Math.sin(th); out.tz = Math.cos(th);   // forward (horizontal)
    out.lx = Math.cos(th); out.lz = -Math.sin(th);  // left (horizontal)
    out.curv = this.K[i0] + (this.K[i1] - this.K[i0]) * t;
    out.bank = this.BANK[i0] + (this.BANK[i1] - this.BANK[i0]) * t;
    out.yc = this.YC[i0] + (this.YC[i1] - this.YC[i0]) * t;
    out.y = out.yc;
    out.hw = this.hw;
    return out;
  }

  // Cross-section: absolute height at (s, n). bank & yc must come from sample().
  _heightSN(yc, bank, n) {
    const hw = this.hw, def = this.def;
    const tb = Math.tan(bank);
    if (n <= hw && n >= -hw) return yc - n * tb;
    if (n > hw) {
      const dn = n - hw;
      const edge = yc - hw * tb;
      if (dn <= def.apronWidth) return edge - dn * this.apronTan;
      const apronEnd = edge - def.apronWidth * this.apronTan;
      const k = smoothstep(0, 4, dn - def.apronWidth);
      return apronEnd * (1 - k);
    }
    // outside (right): shoulder to wall then berm falling away
    const dn = -n - hw;
    const edge = yc + hw * tb;
    const wallAt = def.wallGap;
    if (dn <= wallAt) return edge + dn * tb * 0.2;
    const top = edge + wallAt * tb * 0.2;
    return Math.max(0, top - (dn - wallAt) / 3.5);
  }

  heightAt(s, n) {
    const c = this.sample(s, _tmpS);
    return this._heightSN(c.yc, c.bank, n);
  }

  // Terrain height at any world point near the track (track + infield + berm); 0 far away
  terrainHeight(x, z, hintS) {
    const p = this.project(x, z, hintS, _tmpP);
    const c = this.sample(p.s, _tmpS);
    const nLim = this.outerN - 120, nMax = this.innerN + 400;
    if (p.n < nLim || p.n > nMax) return 0;
    return this._heightSN(c.yc, c.bank, p.n);
  }

  // --- projection of a world point onto the centre line -----------------------------------
  project(x, z, hintS, out = {}) {
    const N = this.N, ds = this.ds;
    let best = -1, bd = 1e30;
    if (hintS !== undefined && hintS !== null) {
      const c = Math.round(this.wrapS(hintS) / ds);
      const W = 45;
      for (let k = -W; k <= W; k++) {
        const i = (c + k + N * 4) % N;
        const dx = x - this.X[i], dz = z - this.Z[i];
        const d = dx * dx + dz * dz;
        if (d < bd) { bd = d; best = i; }
      }
      // if the best is at the window edge the car may have moved far (teleport/respawn) -> fall back to global
      if (best < 0 || Math.abs(((best - c + N * 4 + N / 2) % N) - N / 2) >= W - 1) best = -1;
    }
    if (best < 0) {
      bd = 1e30;
      const cx = Math.floor(x / this.cell), cz = Math.floor(z / this.cell);
      for (let r = 1; r <= 4 && best < 0; r++) {
        for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) {
          const arr = this.grid.get((cx + a) * 100003 + (cz + b));
          if (!arr) continue;
          for (let q = 0; q < arr.length; q++) {
            const i = arr[q]; const dx = x - this.X[i], dz = z - this.Z[i]; const d = dx * dx + dz * dz;
            if (d < bd) { bd = d; best = i; }
          }
        }
      }
      if (best < 0) { for (let i = 0; i < N; i++) { const dx = x - this.X[i], dz = z - this.Z[i]; const d = dx * dx + dz * dz; if (d < bd) { bd = d; best = i; } } }
    }
    // refine with the two adjacent segments
    let bestT = 0, bestI = best, bestD = 1e30;
    for (let sgn = -1; sgn <= 0; sgn++) {
      const i0 = (best + sgn + N) % N, i1 = (i0 + 1) % N;
      const ax = this.X[i0], az = this.Z[i0], bx = this.X[i1] - ax, bz = this.Z[i1] - az;
      const l2 = bx * bx + bz * bz;
      let t = ((x - ax) * bx + (z - az) * bz) / l2; t = Math.max(0, Math.min(1, t));
      const px = ax + bx * t - x, pz = az + bz * t - z; const d = px * px + pz * pz;
      if (d < bestD) { bestD = d; bestI = i0; bestT = t; }
    }
    const s = this.wrapS((bestI + bestT) * ds);
    const c = this.sample(s, _tmpS2);
    out.s = s;
    out.n = (x - c.x) * c.lx + (z - c.z) * c.lz;
    out.dist = Math.sqrt(bestD);
    return out;
  }

  // --- ground query used by the vehicle model ----------------------------------------------
  // returns y, unit normal (nx,ny,nz), s, n, surface id, grip multiplier
  groundAt(x, z, hintS, out = {}) {
    const p = this.project(x, z, hintS, _tmpP2);
    const s = p.s, n = p.n;
    const c = this.sample(s, _tmpS3);
    const y = this._heightSN(c.yc, c.bank, n);
    // gradient by finite differences in (s, n)
    const e = 0.4;
    const cs1 = this.sample(s + e, _tmpS4), cs0 = this.sample(s - e, _tmpS5);
    const ys = (this._heightSN(cs1.yc, cs1.bank, n) - this._heightSN(cs0.yc, cs0.bank, n)) / (2 * e);
    const yn = (this._heightSN(c.yc, c.bank, n + e) - this._heightSN(c.yc, c.bank, n - e)) / (2 * e);
    // d y / d world = ys * forward + yn * left   (horizontal approx.)
    const gx = ys * c.tx + yn * c.lx, gz = ys * c.tz + yn * c.lz;
    const inv = 1 / Math.sqrt(gx * gx + gz * gz + 1);
    out.y = y; out.nx = -gx * inv; out.ny = inv; out.nz = -gz * inv;
    out.s = s; out.n = n;
    const hw = this.hw, def = this.def;
    let surf = SURFACE.ASPHALT;
    if (n > hw) surf = n <= hw + def.apronWidth ? SURFACE.APRON : SURFACE.GRASS;
    else if (n < -hw) surf = n >= this.outerN ? SURFACE.ASPHALT : SURFACE.GRASS;
    if (n > hw && this.pitZone(s, n) !== 0) surf = SURFACE.PIT;
    out.surface = surf;
    out.grip = this.gripAt(surf, n);
    return out;
  }

  // Racing-groove model: rubbered-in lane gives a touch more grip; marbles near the wall/apron less.
  gripAt(surf, n) {
    const g = this.def.grip;
    switch (surf) {
      case SURFACE.ASPHALT: {
        const an = Math.abs(n);
        const groove = 1 + 0.035 * Math.exp(-(((n + 3.5) / 4.5) ** 2)); // slight bonus in the high-middle groove
        const marbles = 1 - 0.07 * smoothstep(this.hw - 3.5, this.hw, an);
        return g.asphalt * groove * marbles;
      }
      case SURFACE.APRON: return g.apron;
      case SURFACE.PIT: return g.pit;
      case SURFACE.SAND: return g.sand;
      default: return g.grass;
    }
  }

  // --- walls -----------------------------------------------------------------------------------
  // Test one world point (e.g. a car body corner). Returns null or
  //   {depth, nx, nz (horizontal unit normal pointing out of the wall, back to free space), s, n, wall: 'outer'|'inner'|'pit'}
  // refN: optional lateral position of the car CENTRE; used to know which side of the thin pit wall the car is on.
  wallContact(x, z, hintS, out = {}, refN) {
    const p = this.project(x, z, hintS, _tmpP3);
    const c = this.sample(p.s, _tmpS6);
    if (p.n < this.outerN) {
      out.depth = this.outerN - p.n; out.nx = c.lx; out.nz = c.lz; out.s = p.s; out.n = p.n; out.wall = 'outer';
      return out;
    }
    if (p.n > this.innerN) {
      out.depth = p.n - this.innerN; out.nx = -c.lx; out.nz = -c.lz; out.s = p.s; out.n = p.n; out.wall = 'inner';
      return out;
    }
    // pit wall between the apron and the pit lane
    const rel = this.deltaS(0, p.s), r = this.pit.rel;
    if (rel >= r.laneStart + 15 && rel <= r.laneEnd - 15) {
      const nW = this.pit.nWall, h = this.pit.wallHalf;
      const side = refN !== undefined ? (refN < nW ? -1 : 1) : (p.n < nW ? -1 : 1);
      if (side < 0 && p.n > nW - h) { out.depth = p.n - (nW - h); out.nx = -c.lx; out.nz = -c.lz; out.s = p.s; out.n = p.n; out.wall = 'pit'; return out; }
      if (side > 0 && p.n < nW + h) { out.depth = (nW + h) - p.n; out.nx = c.lx; out.nz = c.lz; out.s = p.s; out.n = p.n; out.wall = 'pit'; return out; }
    }
    return null;
  }

  // world position on the track surface at (s, n)
  worldFromTrack(s, n, out = {}) {
    const c = this.sample(s, _tmpS7);
    out.x = c.x + c.lx * n; out.z = c.z + c.lz * n;
    out.y = this._heightSN(c.yc, c.bank, n);
    out.theta = c.theta; out.bank = c.bank; out.curv = c.curv;
    return out;
  }

  // Orientation (heading) of the surface for placing a car at (s, n) -> {x,y,z,theta,bank}
  spawn(s, n) { return this.worldFromTrack(s, n, {}); }
}

const _tmpS = {}, _tmpS2 = {}, _tmpS3 = {}, _tmpS4 = {}, _tmpS5 = {}, _tmpS6 = {}, _tmpS7 = {};
const _tmpP = {}, _tmpP2 = {}, _tmpP3 = {};
