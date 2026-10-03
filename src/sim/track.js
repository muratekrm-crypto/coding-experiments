// Analytic track model shared by physics, AI, camera and rendering.
// Pure JS (no DOM, no three.js) so it runs under Node for tests.
//
// Conventions (see docs/ARCHITECTURE.md):
//   world: x east, z south, y up.  heading psi: forward = (sin psi, 0, cos psi); +psi turns LEFT (counter-clockwise from above)
//   s: arc length along the centreline in metres, 0 at the start/finish line, increasing in the direction of travel, wraps at length
//   e: signed lateral offset from the centreline in metres measured *horizontally*; +e = LEFT of travel = towards the infield
//   cross-section (e from outer wall to infield): racing surface e in [-E, +E] banked with the INNER edge (e=+E) at y=0 and
//   rising towards the outer wall; then a flat apron (y=0) of width A; then flat infield / pit road (y=0).
import { TRACK } from '../data/lais.js';

const DEG = Math.PI / 180;
const TAU = Math.PI * 2;

export const SURF = Object.freeze({ ASPHALT: 0, APRON: 1, GRASS: 2, PIT: 3, OUT: 4 });
export const SURF_NAME = ['asphalt', 'apron', 'grass', 'pit', 'out'];

const sstep = (a, b, x) => { x = (x - a) / (b - a); x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); };
const mix = (a, b, t) => a + (b - a) * t;

// cheap deterministic value noise for micro-roughness
function hash1(i) { i = (i << 13) ^ i; return 1 - (((i * (i * i * 15731 + 789221) + 1376312589) & 0x7fffffff) / 1073741824); }
function vnoise(x) { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return mix(hash1(i), hash1(i + 1), u); }

export class Track {
  constructor(spec = TRACK) {
    this.spec = spec;
    this._build(spec);
  }

  // ───────────────────────────────────────────── construction ─────────────────────────────────────────────
  _build(sp) {
    const Lf = sp.frontLength, kf = sp.frontCurvature, kt = 1 / sp.turnRadius;
    const Ls1 = sp.spiralIn, Ls2 = sp.spiralOut;
    // heading budget for a half lap (mirror-symmetric about the axis through the front/back stretch midpoints)
    const dpsiPre = kf * Lf / 2 + (kf + kt) * Ls1 / 2 + (kt + 0) * Ls2 / 2;
    const dpsiArc = Math.PI - dpsiPre;
    if (dpsiArc <= 0) throw new Error('track spec: turn arc would be negative');
    const La = dpsiArc / kt;
    const a1 = Lf / 2, a2 = a1 + Ls1, a3 = a2 + La, a4 = a3 + Ls2; // segment ends along the half lap
    const kappaHalf = (u) => (u < a1 ? kf : u < a2 ? mix(kf, kt, (u - a1) / Ls1) : u < a3 ? kt : u < a4 ? mix(kt, 0, (u - a3) / Ls2) : 0);

    // integrate to the end of the last spiral to get the back-straight half length from the closure condition
    const psi0 = Math.PI / 2; // front stretch runs east (+x); left turns head north (-z)
    let x = 0, z = 0, psi = psi0;
    const du0 = 0.05;
    for (let u = 0; u < a4; u += du0) {
      const d = Math.min(du0, a4 - u), k = kappaHalf(u + d / 2);
      const pm = psi + k * d / 2;
      x += Math.sin(pm) * d; z += Math.cos(pm) * d; psi += k * d;
    }
    const backHalf = x; // must travel exactly this far (-x) to land back on the symmetry axis x=0
    if (backHalf <= 0) throw new Error('track spec: closure impossible (back straight <= 0)');
    const Lh = a4 + backHalf, L = 2 * Lh;
    const N = Math.round(L / sp.ds), ds = L / N;
    this.length = L; this.N = N; this.ds = ds;
    this.layout = { frontLength: Lf, backLength: backHalf * 2, arcLength: La, arcRadius: 1 / kt, a1, a2, a3, a4, Lh, L };

    const kappaLap = (u) => { const uu = u <= Lh ? u : 2 * Lh - u; return uu >= a4 ? 0 : kappaHalf(uu); };
    // dense integration (4 sub-steps per sample), then keep every 4th
    const sub = 4, du = ds / sub;
    const X = new Float64Array(N + 1), Z = new Float64Array(N + 1), P = new Float64Array(N + 1), K = new Float64Array(N + 1);
    x = 0; z = 0; psi = psi0;
    X[0] = 0; Z[0] = 0; P[0] = psi0; K[0] = kappaLap(0);
    for (let i = 1; i <= N; i++) {
      const u0 = (i - 1) * ds;
      for (let j = 0; j < sub; j++) {
        const uu = u0 + j * du, k = kappaLap(uu + du / 2);
        const pm = psi + k * du / 2;
        x += Math.sin(pm) * du; z += Math.cos(pm) * du; psi += k * du;
      }
      X[i] = x; Z[i] = z; P[i] = psi; K[i] = kappaLap(i * ds);
    }
    // distribute the (tiny) closure error linearly so the loop closes exactly
    const ex = X[N] - X[0], ez = Z[N] - Z[0], epsi = (P[N] - P[0]) - TAU;
    this.closureError = { x: ex, z: ez, psi: epsi };
    for (let i = 0; i <= N; i++) { const f = i / N; X[i] -= ex * f; Z[i] -= ez * f; P[i] -= epsi * f; }

    // profile quantities along u (distance from the front-stretch midpoint)
    const bankAt = (u) => {
      const uu = u <= Lh ? u : 2 * Lh - u;
      const bF = sp.bank.front * DEG, bT = sp.bank.turn * DEG, bB = sp.bank.back * DEG;
      if (uu <= a1) return bF;
      if (uu <= a2) return mix(bF, bT, sstep(a1, a2, uu));
      if (uu <= a3) return bT;
      if (uu <= a4) return mix(bT, bB, sstep(a3, a4, uu));
      return bB;
    };
    const widthAt = (u) => {
      const uu = u <= Lh ? u : 2 * Lh - u;
      const wF = sp.halfWidth.front, wT = sp.halfWidth.turn, wB = sp.halfWidth.back;
      if (uu <= a1) return wF;
      if (uu <= a2) return mix(wF, wT, sstep(a1, a2, uu));
      if (uu <= a3) return wT;
      if (uu <= a4) return mix(wT, wB, sstep(a3, a4, uu));
      return wB;
    };

    // recentre and re-index so that s=0 is the start/finish line
    let zmin = Infinity, zmax = -Infinity;
    for (let i = 0; i < N; i++) { zmin = Math.min(zmin, Z[i]); zmax = Math.max(zmax, Z[i]); }
    const zc = (zmin + zmax) / 2;
    const shift = Math.round(sp.startFinishU / ds);
    const mk = () => new Float64Array(N + 2);
    this.cx = mk(); this.cz = mk(); this.psi = mk(); this.kappa = mk(); this.bank = mk(); this.dbank = mk(); this.E = mk(); this.A = mk();
    for (let i = 0; i <= N + 1; i++) {
      const src = (i + shift) % N, wraps = Math.floor((i + shift) / N);
      this.cx[i] = X[src]; this.cz[i] = Z[src] - zc;
      this.psi[i] = P[src] + wraps * TAU; // unwrapped, continuous across the re-index seam
      this.kappa[i] = K[src];
      this.bank[i] = bankAt(src * ds);
      this.E[i] = widthAt(src * ds);
      this.A[i] = sp.apron;
    }
    // make psi continuous & monotonic across the re-index seam
    for (let i = 1; i <= N + 1; i++) { while (this.psi[i] < this.psi[i - 1] - 1) this.psi[i] += TAU; while (this.psi[i] > this.psi[i - 1] + 1) this.psi[i] -= TAU; }
    for (let i = 0; i <= N + 1; i++) { const a = this.bank[(i + N - 1) % N], b = this.bank[(i + 1) % N]; this.dbank[i] = (b - a) / (2 * ds); }
    // the front-stretch midpoint now sits at s = -startFinishU
    this.frontMidS = -sp.startFinishU;

    // bounding box + coarse nearest-sample grid (every 4th sample)
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let i = 0; i < N; i++) { x0 = Math.min(x0, this.cx[i]); x1 = Math.max(x1, this.cx[i]); z0 = Math.min(z0, this.cz[i]); z1 = Math.max(z1, this.cz[i]); }
    this.bounds = { minX: x0, maxX: x1, minZ: z0, maxZ: z1 };
    this._cell = 60; this._gx0 = x0 - 200; this._gz0 = z0 - 200;
    this._gw = Math.ceil((x1 - x0 + 400) / this._cell); this._gh = Math.ceil((z1 - z0 + 400) / this._cell);
    this._grid = Array.from({ length: this._gw * this._gh }, () => []);
    for (let i = 0; i < N; i += 4) {
      const gx = Math.floor((this.cx[i] - this._gx0) / this._cell), gz = Math.floor((this.cz[i] - this._gz0) / this._cell);
      this._grid[gz * this._gw + gx].push(i);
    }

    // pit road
    const pit = sp.pit;
    this.pit = { ...pit,
      laneE0: 0, // set below
    };
    this._tmp = { x: 0, z: 0, psi: 0, kappa: 0, bank: 0, dbank: 0, E: 0, A: 0 };
    this._tmp2 = { x: 0, z: 0, psi: 0, kappa: 0, bank: 0, dbank: 0, E: 0, A: 0 };
    // pit geometry in e (relative to each sample's own apron edge so it follows the front stretch)
    // wallE = E + A + gap ; stall box = [wallE + t/2 + 0.3, + stallDepth] (car parks beside the wall, crew go over it)
    // driving lane = next laneWidth metres further into the infield
    this.pit.stallStartOffset = pit.wallGap + pit.wallThickness / 2 + 0.3;
    this.pit.laneStartOffset = this.pit.stallStartOffset + pit.stallDepth;
    this.pit.stallLength = pit.stallLength;
    this.pit.stallsList = [];
    const first = pit.wallStartS + 18;
    for (let k = 0; k < pit.stalls; k++) this.pit.stallsList.push({ index: k, s: first + k * pit.stallLength + pit.stallLength / 2 });
  }

  // ───────────────────────────────────────────── sampling ─────────────────────────────────────────────
  wrap(s) { const L = this.length; s %= L; return s < 0 ? s + L : s; }

  /** Interpolated centreline sample. out: {x,z,psi,kappa,bank,dbank,E,A}. Returns out. */
  sampleAt(s, out = {}) {
    s = this.wrap(s);
    const f = s / this.ds, i = f | 0, t = f - i;
    const a = i, b = i + 1;
    out.s = s;
    out.x = this.cx[a] + (this.cx[b] - this.cx[a]) * t;
    out.z = this.cz[a] + (this.cz[b] - this.cz[a]) * t;
    out.psi = this.psi[a] + (this.psi[b] - this.psi[a]) * t;
    out.kappa = this.kappa[a] + (this.kappa[b] - this.kappa[a]) * t;
    out.bank = this.bank[a] + (this.bank[b] - this.bank[a]) * t;
    out.dbank = this.dbank[a] + (this.dbank[b] - this.dbank[a]) * t;
    out.E = this.E[a] + (this.E[b] - this.E[a]) * t;
    out.A = this.A[a] + (this.A[b] - this.A[a]) * t;
    return out;
  }

  /** Smooth-ramp banking height factor g(u): u = E - e (distance up the bank from the inner edge). */
  _g(u) { const f = this.spec.fillet; if (u >= f) return u; if (u <= -f) return 0; const q = u + f; return q * q / (4 * f); }
  _gd(u) { const f = this.spec.fillet; if (u >= f) return 1; if (u <= -f) return 0; return (u + f) / (2 * f); }

  /** Height of the track surface (no micro-roughness) at (s, e). */
  heightAt(s, e) {
    const c = this.sampleAt(s, this._tmp2);
    if (e < -c.E) return Math.tan(c.bank) * this._g(2 * c.E);
    return Math.tan(c.bank) * this._g(c.E - e);
  }

  /** World position of a point on the surface at (s, e). out: {x,y,z}. */
  pointAt(s, e, out = {}) {
    const c = this.sampleAt(s, this._tmp2);
    out.x = c.x + e * Math.cos(c.psi); out.z = c.z - e * Math.sin(c.psi);
    out.y = Math.tan(c.bank) * this._g(e < -c.E ? 2 * c.E : c.E - e);
    return out;
  }

  /** Unit tangent / left vectors (horizontal) at s. */
  dirAt(s, out = {}) { const c = this.sampleAt(s, this._tmp2); out.tx = Math.sin(c.psi); out.tz = Math.cos(c.psi); out.lx = Math.cos(c.psi); out.lz = -Math.sin(c.psi); out.psi = c.psi; return out; }

  // ───────────────────────────────────────────── projection ─────────────────────────────────────────────
  /** Nearest centreline s for a world point (grid search; use hint for the fast path). */
  nearestS(x, z) {
    const cell = this._cell, gx = Math.floor((x - this._gx0) / cell), gz = Math.floor((z - this._gz0) / cell);
    let best = -1, bd = Infinity;
    for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) {
      const X = gx + dx, Z = gz + dz;
      if (X < 0 || Z < 0 || X >= this._gw || Z >= this._gh) continue;
      const list = this._grid[Z * this._gw + X];
      for (let k = 0; k < list.length; k++) { const i = list[k], ddx = x - this.cx[i], ddz = z - this.cz[i], d = ddx * ddx + ddz * ddz; if (d < bd) { bd = d; best = i; } }
    }
    if (best < 0) { // far outside the grid: brute force coarse
      for (let i = 0; i < this.N; i += 8) { const ddx = x - this.cx[i], ddz = z - this.cz[i], d = ddx * ddx + ddz * ddz; if (d < bd) { bd = d; best = i; } }
    }
    return best * this.ds;
  }

  /**
   * Project a world point onto the centreline. Returns out: {s, e, c: sample} where e is the signed horizontal lateral offset
   * (+ = left/infield). `hint` (previous s) makes it O(1); omit for a global search.
   */
  project(x, z, hint, out = {}) {
    let s = hint === undefined || hint === null || !isFinite(hint) ? this.nearestS(x, z) : hint;
    const c = this._tmp;
    for (let it = 0; it < 6; it++) {
      this.sampleAt(s, c);
      const dx = x - c.x, dz = z - c.z;
      const tx = Math.sin(c.psi), tz = Math.cos(c.psi);
      const along = dx * tx + dz * tz;
      const e = dx * tz - dz * tx; // left = (cos psi, -sin psi) = (tz, -tx)
      const den = 1 - c.kappa * e;
      const step = along / (Math.abs(den) < 0.05 ? 0.05 : den);
      s += step;
      if (Math.abs(step) < 5e-4) break;
    }
    s = this.wrap(s);
    this.sampleAt(s, c);
    const dx = x - c.x, dz = z - c.z;
    out.s = s; out.e = dx * Math.cos(c.psi) - dz * Math.sin(c.psi); out.c = c;
    return out;
  }

  // ───────────────────────────────────────────── ground query (physics) ─────────────────────────────────────────────
  /**
   * Ground at (x, z). Fills out:
   *   y, nx, ny, nz (unit surface normal), surface (SURF.*), mu (grip multiplier), s, e, E, A, bank
   * `hint` is the previous s for this query site (pass the same object back each frame for O(1)).
   */
  ground(x, z, hint, out = {}) {
    const pr = this.project(x, z, hint, this._pr || (this._pr = {}));
    const s = pr.s, e = pr.e, c = pr.c, E = c.E, A = c.A;
    const sp = this.spec;
    let y, ys = 0, ye = 0, surface, mu;
    const tb = Math.tan(c.bank), sec2 = 1 + tb * tb;
    if (e >= -E - 0.5) {
      const u = E - e;
      y = tb * this._g(u);
      ye = -tb * this._gd(u);
      ys = c.dbank * sec2 * this._g(u);
      if (e <= E) { surface = SURF.ASPHALT; mu = sp.surfaceMu.asphalt; }
      else if (e <= E + A) { surface = SURF.APRON; mu = sp.surfaceMu.apron; }
      else { surface = this._isPitSurface(s, e, E, A) ? SURF.PIT : SURF.GRASS; mu = surface === SURF.PIT ? sp.surfaceMu.pit : sp.surfaceMu.grass; }
      if (e < -E) { surface = SURF.OUT; mu = sp.surfaceMu.out; y = tb * this._g(2 * E); ye = 0; ys = 0; }
    } else { y = tb * this._g(2 * E); surface = SURF.OUT; mu = sp.surfaceMu.out; }

    // grip: rubbered-in groove (+) and marbles off-line (-)
    if (surface === SURF.ASPHALT) {
      const g = Math.exp(-((e - 2.0) * (e - 2.0)) / 60); // wide groove just inside the centre
      const marb = sstep(E * 0.55, E, Math.abs(e)) * 0.07;
      mu *= 1 + 0.04 * g - marb;
    }
    // micro-roughness (kept tiny; affects suspension feel, not geometry)
    const a = sp.bumpAmplitude * (surface === SURF.ASPHALT ? 1 : surface === SURF.GRASS ? 6 : 1.6);
    if (a > 0) y += a * (0.6 * vnoise(s * 0.9 + e * 0.35) + 0.4 * vnoise(s * 0.23 - e * 0.11 + 31.7));

    // normal from the analytic gradient (plan): grad = (ys/(1-k e)) T + ye L
    const den = 1 - c.kappa * e, k1 = ys / (Math.abs(den) < 0.05 ? 0.05 : den);
    const tx = Math.sin(c.psi), tz = Math.cos(c.psi), lx = tz, lz = -tx;
    const gx = k1 * tx + ye * lx, gz = k1 * tz + ye * lz;
    const inv = 1 / Math.sqrt(gx * gx + 1 + gz * gz);
    out.y = y; out.nx = -gx * inv; out.ny = inv; out.nz = -gz * inv;
    out.surface = surface; out.mu = mu; out.s = s; out.e = e; out.E = E; out.A = A; out.bank = c.bank;
    return out;
  }

  _isPitSurface(s, e, E, A) {
    const p = this.pit;
    const rel = this._relS(s);
    if (rel < p.entryS || rel > p.exitS) return false;
    const eEdge = E + A;
    // before the wall starts / after it ends the apron simply widens into the pit lane
    return e <= eEdge + p.laneStartOffset + p.laneWidth + 3;
  }

  /** s relative to the start/finish line in (-L/2, L/2]. */
  _relS(s) { const L = this.length; s = this.wrap(s); return s > L / 2 ? s - L : s; }

  // ───────────────────────────────────────────── walls ─────────────────────────────────────────────
  /** Is there a pit wall at s? (it has gaps at pit entry and exit) */
  hasPitWall(s) { const r = this._relS(s); return r >= this.pit.wallStartS && r <= this.pit.wallEndS; }

  /**
   * Horizontal wall contact for a sphere (centre x,z, radius r). Returns out {hit, nx, nz, depth, wall} where (nx,nz) is the
   * unit horizontal normal pointing out of the wall (towards the car) and depth the penetration (m). wall: 'outer' | 'pit'.
   */
  collideWalls(x, z, r, hint, out = {}) {
    const pr = this.project(x, z, hint, this._pr2 || (this._pr2 = {}));
    const c = pr.c, e = pr.e, E = c.E, A = c.A;
    const lx = Math.cos(c.psi), lz = -Math.sin(c.psi);
    out.hit = false; out.depth = 0; out.nx = 0; out.nz = 0; out.wall = null; out.s = pr.s; out.e = e;
    // outer wall at e = -E, solid for e < -E, normal = +L
    const pen = (-E + r) - e;
    if (pen > 0) { out.hit = true; out.depth = pen; out.nx = lx; out.nz = lz; out.wall = 'outer'; return out; }
    // pit wall: thin slab centred on e = E + A + gap
    if (this.hasPitWall(pr.s)) {
      const p = this.pit, ew = E + A + p.wallGap, t = p.wallThickness / 2;
      const d = e - ew;
      if (Math.abs(d) < t + r) {
        const side = d >= 0 ? 1 : -1;
        out.hit = true; out.depth = t + r - Math.abs(d); out.nx = lx * side; out.nz = lz * side; out.wall = 'pit';
        return out;
      }
    }
    return out;
  }

  // ───────────────────────────────────────────── pit lane helpers ─────────────────────────────────────────────
  /** Lateral offset e of the pit driving-lane centre at s (valid inside the pit-wall range; smoothly blends in/out). */
  pitLaneE(s, out) {
    const c = this.sampleAt(s, this._tmp2), p = this.pit, r = this._relS(s);
    const eLane = c.E + c.A + p.laneStartOffset + p.laneWidth / 2;
    const eApron = c.E + c.A * 0.5;
    if (r <= p.entryS) return eApron;
    if (r < p.wallStartS) return mix(eApron, eLane, sstep(p.entryS, p.wallStartS, r));
    if (r <= p.wallEndS) return eLane;
    if (r < p.exitS) return mix(eLane, eApron, sstep(p.wallEndS, p.exitS, r));
    return eApron;
  }
  /** Stall centre world position + heading for stall k. */
  stall(k, out = {}) {
    const st = this.pit.stallsList[k], c = this.sampleAt(st.s, this._tmp2), p = this.pit;
    const e = c.E + c.A + p.stallStartOffset + p.stallDepth / 2; // stall centre (beside the pit wall)
    out.s = st.s; out.e = e; out.x = c.x + e * Math.cos(c.psi); out.z = c.z - e * Math.sin(c.psi); out.y = 0; out.psi = c.psi;
    out.laneE = c.E + c.A + p.laneStartOffset + p.laneWidth / 2; // fast lane centre (further into the infield)
    out.stopE = e; // where the car should stop
    return out;
  }

  /** Curvature (1/m) of the centreline at s, and the radius of the path at lateral offset e. */
  curvatureAt(s, e = 0) { const c = this.sampleAt(s, this._tmp2); return c.kappa / (1 - c.kappa * e); }

  /** Grid slot position behind the start/finish line: row 0 is the front row. Two-wide, `rowGap` metres apart. */
  gridSlot(index, rowGap = 14, laneE = 5.5, out = {}) {
    const row = index >> 1, side = index & 1; // side 0 = inside (left), 1 = outside (right)
    const s = -(row * rowGap) - (side ? rowGap * 0.5 : 0) - 8;
    const e = side === 0 ? laneE : -laneE;
    const c = this.sampleAt(s, this._tmp2);
    out.s = this.wrap(s); out.e = e; out.psi = c.psi;
    out.x = c.x + e * Math.cos(c.psi); out.z = c.z - e * Math.sin(c.psi); out.y = this.heightAt(s, e);
    return out;
  }
}

let _default = null;
export function getTrack() { return _default || (_default = new Track(TRACK)); }
