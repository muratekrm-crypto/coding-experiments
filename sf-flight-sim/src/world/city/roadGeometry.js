// Road geometry (pure, unit-tested): split polylines into tiles, drape ribbons on the terrain,
// place street lights. Heights/masks come from callbacks so this runs without three.js or terrain.
import { ROAD, RF, ROAD_STEP, ROAD_LIFT, LIGHT_SPACING, BRIDGE } from './config.js';

/**
 * Splits a polyline into pieces that each lie inside one grid cell (tile). Crossing points are
 * inserted exactly on the cell borders so neighbouring tiles' ribbons meet.
 * @param {ArrayLike<number>} xz flat x,z array
 * @param {number} s first vertex index
 * @param {number} e end vertex index (exclusive)
 * @param {number} size cell size
 * @param {number} ox grid origin x
 * @param {number} oz grid origin z
 * @param {(tx:number, tz:number, pts:number[]) => void} emit receives each piece (flat x,z)
 */
export function splitPolylineByGrid(xz, s, e, size, ox, oz, emit) {
  if (e - s < 2) return;
  const inv = 1 / size;
  let x0 = xz[2 * s];
  let z0 = xz[2 * s + 1];
  let tx = Math.floor((x0 - ox) * inv);
  let tz = Math.floor((z0 - oz) * inv);
  let piece = [x0, z0];
  for (let i = s + 1; i < e; i++) {
    const x1 = xz[2 * i];
    const z1 = xz[2 * i + 1];
    // walk the segment cell by cell (segments are short compared to tiles, usually 0–1 crossings)
    let guard = 0;
    for (;;) {
      const tx1 = Math.floor((x1 - ox) * inv);
      const tz1 = Math.floor((z1 - oz) * inv);
      if ((tx1 === tx && tz1 === tz) || guard++ > 64) {
        piece.push(x1, z1);
        break;
      }
      // parametric distance to the next vertical / horizontal border of the current cell
      const dx = x1 - x0;
      const dz = z1 - z0;
      let tX = Infinity;
      let tZ = Infinity;
      if (dx > 0) tX = (ox + (tx + 1) * size - x0) / dx;
      else if (dx < 0) tX = (ox + tx * size - x0) / dx;
      if (dz > 0) tZ = (oz + (tz + 1) * size - z0) / dz;
      else if (dz < 0) tZ = (oz + tz * size - z0) / dz;
      const t = Math.max(0, Math.min(1, Math.min(tX, tZ)));
      const cx = x0 + dx * t;
      const cz = z0 + dz * t;
      piece.push(cx, cz);
      if (piece.length >= 4) emit(tx, tz, piece);
      if (tX < tZ) tx += dx > 0 ? 1 : -1;
      else if (tZ < tX) tz += dz > 0 ? 1 : -1;
      else {
        tx += dx > 0 ? 1 : -1;
        tz += dz > 0 ? 1 : -1;
      }
      piece = [cx, cz];
      x0 = cx;
      z0 = cz;
    }
    x0 = x1;
    z0 = z1;
  }
  if (piece.length >= 4) emit(tx, tz, piece);
}

/**
 * Resamples a polyline so no segment is longer than `step` (draping follows the terrain).
 * @returns {number[]} flat x,z
 */
export function resample(pts, step = ROAD_STEP) {
  const out = [pts[0], pts[1]];
  for (let i = 2; i < pts.length; i += 2) {
    const ax = pts[i - 2];
    const az = pts[i - 1];
    const bx = pts[i];
    const bz = pts[i + 1];
    const len = Math.hypot(bx - ax, bz - az);
    if (len < 0.05) continue;
    const n = Math.ceil(len / step);
    for (let k = 1; k <= n; k++) out.push(ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n);
  }
  return out;
}

/** Mask bits returned by maskAt(x, z). */
export const MASK = Object.freeze({ WATER: 1, PAVEMENT: 2 });

const smooth01 = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

/**
 * Deck profile of ONE bridge (or elevated) polyline, shared by all of its tile pieces so the deck is
 * continuous across tile borders and identical for ribbons, street lights and traffic queries:
 *  - straight between the road heights at the polyline's two END vertices, never below the ground
 *    (max(terrain, 0) + lift), at least BRIDGE.WATER_DECK m MSL over water;
 *  - `cuts`: arc-length intervals of water runs longer than BRIDGE.WATER_SPAN_MAX (open-Bay
 *    crossings — the landmark models draw the big bridges); creek / channel crossings stay;
 *  - optional z-order elevation (o.elevate): + LEVEL_HEIGHT per level, ramped over LEVEL_RAMP m at
 *    an end whose continuing road sits on a lower level.
 * @param {ArrayLike<number>} xz flat x,z array holding the polyline
 * @param {number} s first vertex index
 * @param {number} e end vertex index (exclusive)
 * @param {number} cls road class (ROAD)
 * @param {(x:number, z:number) => number} heightAt terrain height (the seabed under water)
 * @param {null | ((x:number, z:number) => number)} maskAt MASK bits
 * @param {{level?:number, levelStart?:number, levelEnd?:number, elevate?:boolean}} [o]
 * @returns {{L:number, lift:number, s:Float32Array, y:Float32Array, cuts:number[], water:number}}
 *   L length, s/y samples (arc length m, road surface y), cuts [a0, b0, a1, b1, …], water = longest
 *   water run (m)
 */
export function bridgeProfile(xz, s, e, cls, heightAt, maskAt, o = {}) {
  const job = bridgeProfileSteps(xz, s, e, cls, heightAt, maskAt, o);
  for (;;) {
    const r = job.next();
    if (r.done) return r.value;
  }
}

/**
 * Resumable bridgeProfile(): yields after every `chunk` terrain samples (an 11 km bridge is ~800
 * samples ≈ 1–6 ms) so the time-sliced builders stay inside their frame budget; returns the profile.
 */
export function* bridgeProfileSteps(xz, s, e, cls, heightAt, maskAt, o = {}, chunk = 160) {
  const lift = ROAD_LIFT[cls] ?? 0.3;
  // resample at ≤ ROAD_STEP with arc lengths (the original vertices are kept)
  const S = [0];
  const X = [xz[2 * s]];
  const Z = [xz[2 * s + 1]];
  let acc = 0;
  let px = X[0];
  let pz = Z[0];
  for (let i = s + 1; i < e; i++) {
    const bx = xz[2 * i];
    const bz = xz[2 * i + 1];
    const len = Math.hypot(bx - px, bz - pz);
    if (len < 0.05) continue;
    const m = Math.ceil(len / ROAD_STEP);
    for (let k = 1; k <= m; k++) {
      S.push(acc + (len * k) / m);
      X.push(px + ((bx - px) * k) / m);
      Z.push(pz + ((bz - pz) * k) / m);
    }
    acc += len;
    px = bx;
    pz = bz;
  }
  const n = S.length;
  const L = acc;
  const ground = new Float32Array(n);
  const wet = new Uint8Array(n);
  for (let k = 0; k < n; k++) {
    const h = heightAt(X[k], Z[k]);
    ground[k] = (h > 0 ? h : 0) + lift;
    wet[k] = maskAt && maskAt(X[k], Z[k]) & MASK.WATER ? 1 : 0;
    if (k % chunk === chunk - 1) yield;
  }
  // water runs: a run spans from halfway to the previous dry sample to halfway to the next one
  const cuts = [];
  let water = 0;
  for (let k = 0; k < n; ) {
    if (!wet[k]) {
      k++;
      continue;
    }
    let j = k;
    while (j + 1 < n && wet[j + 1]) j++;
    const a = k > 0 ? (S[k - 1] + S[k]) / 2 : 0;
    const b = j < n - 1 ? (S[j] + S[j + 1]) / 2 : L;
    if (b - a > water) water = b - a;
    if (b - a > BRIDGE.WATER_SPAN_MAX) cuts.push(a, b);
    k = j + 1;
  }
  // z-order elevation (levels below ground are drawn at grade)
  const lv = o.elevate ? Math.max(0, o.level | 0) : 0;
  const l0 = Math.min(lv, Math.max(0, o.levelStart ?? lv));
  const l1 = Math.min(lv, Math.max(0, o.levelEnd ?? lv));
  const ramp = BRIDGE.LEVEL_RAMP;
  const y = new Float32Array(n);
  const y0 = ground[0];
  const y1 = ground[n - 1];
  for (let k = 0; k < n; k++) {
    let yk = Math.max(L > 0 ? y0 + ((y1 - y0) * S[k]) / L : y0, ground[k]);
    if (wet[k] && yk < BRIDGE.WATER_DECK) yk = BRIDGE.WATER_DECK;
    if (lv > 0) {
      const ra = l0 + (lv - l0) * smooth01(S[k] / ramp);
      const rb = l1 + (lv - l1) * smooth01((L - S[k]) / ramp);
      yk += BRIDGE.LEVEL_HEIGHT * Math.min(ra, rb);
    }
    y[k] = yk;
  }
  return { L, lift, s: Float32Array.from(S), y, cuts, water };
}

/** Road surface height of a profile at arc length `s` (linear between samples, clamped). */
export function profileY(p, s) {
  const S = p.s;
  const n = S.length;
  if (n < 2 || s <= 0) return p.y[0];
  if (s >= S[n - 1]) return p.y[n - 1];
  let lo = 0;
  let hi = n - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (S[mid] <= s) lo = mid;
    else hi = mid;
  }
  const t = (s - S[lo]) / (S[hi] - S[lo] || 1);
  return p.y[lo] + (p.y[hi] - p.y[lo]) * t;
}

/** Is arc length `s` inside one of the profile's cut intervals (not drawn)? */
export function inCuts(p, s) {
  const c = p.cuts;
  for (let i = 0; i < c.length; i += 2) if (s >= c[i] && s <= c[i + 1]) return true;
  return false;
}

/**
 * Drapes one road piece: resample, sample heights, cut out water / airport pavement / tunnels.
 * Bridge pieces follow their polyline's deck profile (bridgeProfile; built from the piece itself
 * when opts.profile is missing) and may cross water; only the profile's long water runs are cut.
 * opts.covered(x, z, ux, uz, y, structural) → true where a landmark model draws this road's deck
 * itself (the map road is not drawn there); opts.structural: bridge / elevated / freeway / ramp.
 * @param {number[]|Float32Array} pts piece polyline (flat x,z)
 * @param {number} cls road class
 * @param {number} flags RF bits
 * @param {(x:number, z:number) => number} heightAt
 * @param {null | ((x:number, z:number) => number)} maskAt
 * @param {null | {profile?:object, s0?:number, covered?:Function, structural?:boolean}} [opts]
 *   s0 = arc length of the piece's first vertex along its polyline
 * @returns {Array<Float32Array>} runs of x,y,z points (y = road surface)
 */
export function drapePiece(pts, cls, flags, heightAt, maskAt, opts = null) {
  if (flags & RF.TUNNEL) return [];
  const r = resample(pts);
  const n = r.length / 2;
  const lift = ROAD_LIFT[cls] ?? 0.3;
  let prof = opts?.profile ?? null;
  let s = opts?.s0 ?? 0;
  if (!prof && flags & RF.BRIDGE) {
    prof = bridgeProfile(pts, 0, pts.length / 2, cls, heightAt, maskAt);
    s = 0;
  }
  const covered = opts?.covered ?? null;
  const structural = opts?.structural ?? (flags & (RF.BRIDGE | RF.LINK)) !== 0;
  const ys = new Float32Array(n);
  const ok = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const x = r[2 * i];
    const z = r[2 * i + 1];
    if (i) s += Math.hypot(x - r[2 * i - 2], z - r[2 * i - 1]);
    const m = maskAt ? maskAt(x, z) : 0;
    const h = heightAt(x, z);
    let y;
    let cut;
    if (prof) {
      // deck: the profile, never below the exact ground under this vertex
      y = Math.max(profileY(prof, s), (h > 0 ? h : 0) + lift);
      cut = (m & MASK.PAVEMENT) !== 0 || inCuts(prof, s);
    } else {
      y = h + lift;
      cut = m !== 0;
    }
    if (!cut && covered) {
      const a = Math.max(0, i - 1);
      const b = Math.min(n - 1, i + 1);
      const dx = r[2 * b] - r[2 * a];
      const dz = r[2 * b + 1] - r[2 * a + 1];
      const dl = Math.hypot(dx, dz) || 1;
      cut = covered(x, z, dx / dl, dz / dl, y, structural);
    }
    ok[i] = cut ? 0 : 1;
    ys[i] = y;
  }
  // runs carry `s0`: the polyline arc length of their first point (deck structure spacing)
  const runs = [];
  let cur = [];
  let curS = 0;
  let sAcc = opts?.s0 ?? 0;
  const close = () => {
    if (cur.length >= 6) {
      const fa = Float32Array.from(cur);
      fa.s0 = curS;
      runs.push(fa);
    }
    cur = [];
  };
  for (let i = 0; i < n; i++) {
    if (i) sAcc += Math.hypot(r[2 * i] - r[2 * i - 2], r[2 * i + 1] - r[2 * i - 1]);
    if (ok[i]) {
      if (!cur.length) curS = sAcc;
      cur.push(r[2 * i], ys[i], r[2 * i + 1]);
    } else close();
  }
  close();
  return runs;
}

/**
 * Appends one wall quad A→B (top / bottom heights at each end) with its explicit normal; the
 * winding is chosen so the front face points along the normal (nx, ny, nz).
 */
function wallQuad(out, ax, az, ayT, ayB, bx, bz, byT, byB, nx, ny, nz, u, v0, v1, cls, width) {
  const v = out.vertexCount;
  const NX = Math.round(nx * 127);
  const NY = Math.round(ny * 127);
  const NZ = Math.round(nz * 127);
  out.push(ax, ayT, az, u, v0, cls, 0, RF.DECK, width, NX, NY, NZ);
  out.push(ax, ayB, az, u, v0, cls, 0, RF.DECK, width, NX, NY, NZ);
  out.push(bx, byT, bz, u, v1, cls, 0, RF.DECK, width, NX, NY, NZ);
  out.push(bx, byB, bz, u, v1, cls, 0, RF.DECK, width, NX, NY, NZ);
  // geometric normal of (A_top, B_top, A_bot) = (B_top − A_top) × (A_bot − A_top)
  const e1x = bx - ax, e1y = byT - ayT, e1z = bz - az;
  const e2x = 0, e2y = ayB - ayT, e2z = 0;
  const gx = e1y * e2z - e1z * e2y;
  const gy = e1z * e2x - e1x * e2z;
  const gz = e1x * e2y - e1y * e2x;
  if (gx * nx + gy * ny + gz * nz >= 0) {
    out.tri(v, v + 2, v + 1);
    out.tri(v + 2, v + 3, v + 1);
  } else {
    out.tri(v, v + 1, v + 2);
    out.tri(v + 2, v + 1, v + 3);
  }
}

/**
 * Bridge structure under a deck run (x, y, z road surface points): parapets + fascia girders along
 * both edges, the concrete soffit, and piers every BRIDGE.PIER_SPACING m of polyline arc length —
 * only where the deck stands at least BRIDGE.DECK_CLEAR above the ground / water, so a deck that
 * crosses a creek or a dip reads as a bridge instead of a strip lying on the water. Vertices are
 * flagged RF.DECK (concrete in the road shader, no depth bias) and carry explicit normals.
 * @param {RibbonBuffer} out
 * @param {Float32Array & {s0?:number}} run drapePiece run (run.s0 = arc length of its first point)
 * @param {number} width carriageway width (m)
 * @param {number} cls road class
 * @param {(x:number, z:number) => number} groundAt ground or water surface under the deck
 * @param {number} ox tile origin x
 * @param {number} oz tile origin z
 * @returns {number} triangles added
 */
export function appendDeckStructure(out, run, width, cls, groundAt, ox, oz) {
  const n = run.length / 3;
  if (n < 2) return 0;
  const t0 = out.indexCount;
  const hw = width / 2 + 0.3;
  const clear = new Float32Array(n);
  const lx = new Float32Array(n); // left normal of the road (appendRibbon convention: (dz, −dx))
  const lz = new Float32Array(n);
  const sA = new Float64Array(n);
  let any = false;
  for (let i = 0; i < n; i++) {
    const x = run[3 * i];
    const z = run[3 * i + 2];
    clear[i] = run[3 * i + 1] - groundAt(x, z);
    if (clear[i] >= BRIDGE.DECK_CLEAR) any = true;
    const a = Math.max(0, i - 1);
    const b = Math.min(n - 1, i + 1);
    const dx = run[3 * b] - run[3 * a];
    const dz = run[3 * b + 2] - run[3 * a + 2];
    const l = Math.hypot(dx, dz) || 1;
    lx[i] = dz / l;
    lz[i] = -dx / l;
    sA[i] = i ? sA[i - 1] + Math.hypot(x - run[3 * i - 3], z - run[3 * i - 1]) : run.s0 ?? 0;
  }
  if (!any) return 0;
  const depth = (i) => Math.min(BRIDGE.FASCIA, clear[i] - 0.2);
  const P = BRIDGE.PARAPET;
  for (let i = 0; i < n - 1; i++) {
    const j = i + 1;
    if (clear[i] < BRIDGE.DECK_CLEAR || clear[j] < BRIDGE.DECK_CLEAR) continue;
    const ya = run[3 * i + 1];
    const yb = run[3 * j + 1];
    const da = depth(i);
    const db = depth(j);
    // segment normal (average of the two ends)
    let nx = lx[i] + lx[j];
    let nz = lz[i] + lz[j];
    const nl = Math.hypot(nx, nz) || 1;
    nx /= nl;
    nz /= nl;
    for (let side = 1; side >= -1; side -= 2) {
      const ax = run[3 * i] + lx[i] * hw * side - ox;
      const az = run[3 * i + 2] + lz[i] * hw * side - oz;
      const bx = run[3 * j] + lx[j] * hw * side - ox;
      const bz = run[3 * j + 2] + lz[j] * hw * side - oz;
      wallQuad(out, ax, az, ya + P, ya - da, bx, bz, yb + P, yb - db, nx * side, 0, nz * side, side * hw, sA[i], sA[j], cls, width);
    }
    // soffit: the underside between the fascia bottoms, facing down
    const v = out.vertexCount;
    const push = (k, side, d) => out.push(run[3 * k] + lx[k] * hw * side - ox, run[3 * k + 1] - d, run[3 * k + 2] + lz[k] * hw * side - oz, side * hw, sA[k], cls, 0, RF.DECK, width, 0, -127, 0);
    push(i, 1, da);
    push(i, -1, da);
    push(j, 1, db);
    push(j, -1, db);
    // (L_a, L_b, R_a), (L_b, R_b, R_a) face down (the deck ribbon above faces up)
    out.tri(v, v + 2, v + 1);
    out.tri(v + 2, v + 3, v + 1);
  }
  // piers at fixed arc-length stations (continuous across tile pieces)
  const sp = BRIDGE.PIER_SPACING;
  const ha = 0.9; // half thickness along the road
  const hc = Math.min(hw * 0.55, 5.5); // half width across
  for (let k = Math.ceil(sA[0] / sp); k * sp <= sA[n - 1]; k++) {
    const s = k * sp;
    let i = 0;
    while (i < n - 2 && sA[i + 1] < s) i++;
    const f = sA[i + 1] > sA[i] ? (s - sA[i]) / (sA[i + 1] - sA[i]) : 0;
    const cx = run[3 * i] + (run[3 * i + 3] - run[3 * i]) * f;
    const cz = run[3 * i + 2] + (run[3 * i + 5] - run[3 * i + 2]) * f;
    const yd = run[3 * i + 1] + (run[3 * i + 4] - run[3 * i + 1]) * f;
    const g = groundAt(cx, cz); // under the pier itself (not interpolated: steps, banks)
    const cl = yd - g;
    if (!(cl >= BRIDGE.PIER_CLEAR)) continue;
    const top = yd - Math.min(BRIDGE.FASCIA, cl - 0.2);
    const bot = g - 0.6;
    const ux = -lz[i]; // along the road
    const uz = lx[i];
    const cor = (sa, sc) => [cx + ux * ha * sa + lx[i] * hc * sc - ox, cz + uz * ha * sa + lz[i] * hc * sc - oz];
    const c = [cor(-1, 1), cor(1, 1), cor(1, -1), cor(-1, -1)]; // ring around the pier
    const normals = [[lx[i], lz[i]], [ux, uz], [-lx[i], -lz[i]], [-ux, -uz]];
    for (let e = 0; e < 4; e++) {
      const a = c[e];
      const b = c[(e + 1) % 4];
      wallQuad(out, a[0], a[1], top, bot, b[0], b[1], top, bot, normals[e][0], 0, normals[e][1], 0, s, s, cls, width);
    }
  }
  return (out.indexCount - t0) / 3;
}

/**
 * Appends a ribbon for a draped run to growable arrays.
 * Vertex: position (tile-local), uv (lateral m, along m), aRoad (cls, lanes, flags, width·4).
 * `sidewalk` (m) widens the ribbon on both sides beyond the carriageway `width` (shader: concrete).
 * Triangles face up (+Y). Joints use clamped miters.
 */
export function appendRibbon(out, run, width, cls, lanes, flags, ox, oz, v0 = 0, sidewalk = 0) {
  const n = run.length / 3;
  if (n < 2) return v0;
  const hw = width / 2 + sidewalk;
  const base = out.vertexCount;
  let along = v0;
  for (let i = 0; i < n; i++) {
    const x = run[3 * i];
    const y = run[3 * i + 1];
    const z = run[3 * i + 2];
    // segment directions in/out of this point
    const pi = Math.max(0, i - 1);
    const ni = Math.min(n - 1, i + 1);
    let ax = x - run[3 * pi];
    let az = z - run[3 * pi + 2];
    let bx = run[3 * ni] - x;
    let bz = run[3 * ni + 2] - z;
    let la = Math.hypot(ax, az);
    let lb = Math.hypot(bx, bz);
    if (la < 1e-6) {
      ax = bx;
      az = bz;
      la = lb;
    }
    if (lb < 1e-6) {
      bx = ax;
      bz = az;
      lb = la;
    }
    if (la < 1e-6) {
      ax = 1;
      az = 0;
      la = 1;
      bx = 1;
      bz = 0;
      lb = 1;
    }
    ax /= la;
    az /= la;
    bx /= lb;
    bz /= lb;
    // left normals (north of an eastbound road): (dz, -dx)
    let nx = az + bz;
    let nz = -(ax + bx);
    let nl = Math.hypot(nx, nz);
    if (nl < 1e-6) {
      nx = az;
      nz = -ax;
      nl = 1;
    }
    nx /= nl;
    nz /= nl;
    // miter length: 1 / cos(half angle) = 1 / dot(n, segment normal), clamped
    const dot = nx * bz - nz * bx;
    const miter = Math.min(2, 1 / Math.max(0.5, Math.abs(dot) || 1));
    const ex = nx * hw * miter;
    const ez = nz * hw * miter;
    if (i > 0) along += la;
    out.push(x + ex - ox, y, z + ez - oz, -hw, along, cls, lanes, flags, width);
    out.push(x - ex - ox, y, z - ez - oz, hw, along, cls, lanes, flags, width);
  }
  for (let i = 0; i < n - 1; i++) {
    const L0 = base + 2 * i;
    const R0 = L0 + 1;
    const L1 = L0 + 2;
    const R1 = L0 + 3;
    out.tri(L0, R0, R1);
    out.tri(L0, R1, L1);
  }
  return along;
}

/** Growable vertex/index buffers for ribbons. */
export class RibbonBuffer {
  constructor(cap = 4096) {
    this.pos = new Float32Array(cap * 3);
    this.uv = new Float32Array(cap * 2);
    this.info = new Uint8Array(cap * 4);
    this.nrm = new Int8Array(cap * 3); // explicit normals (ribbons: up; deck structure: walls / soffit)
    this.idx = new Uint32Array(cap * 3);
    this.vertexCount = 0;
    this.indexCount = 0;
    this.minY = Infinity;
    this.maxY = -Infinity;
  }
  /** Empties the buffer, keeping its capacity (one buffer is reused for every tile). */
  reset() {
    this.vertexCount = 0;
    this.indexCount = 0;
    this.minY = Infinity;
    this.maxY = -Infinity;
  }
  _grow() {
    const g = (a, n) => {
      const b = new a.constructor(n);
      b.set(a);
      return b;
    };
    const cap = (this.pos.length / 3) * 2;
    this.pos = g(this.pos, cap * 3);
    this.uv = g(this.uv, cap * 2);
    this.info = g(this.info, cap * 4);
    this.nrm = g(this.nrm, cap * 3);
  }
  push(x, y, z, u, v, cls, lanes, flags, width, nx = 0, ny = 127, nz = 0) {
    if (this.vertexCount * 3 + 3 > this.pos.length) this._grow();
    const i = this.vertexCount++;
    this.pos[3 * i] = x;
    this.pos[3 * i + 1] = y;
    if (y < this.minY) this.minY = y;
    if (y > this.maxY) this.maxY = y;
    this.pos[3 * i + 2] = z;
    this.uv[2 * i] = u;
    this.uv[2 * i + 1] = v;
    this.info[4 * i] = cls;
    this.info[4 * i + 1] = lanes;
    this.info[4 * i + 2] = flags;
    this.info[4 * i + 3] = Math.min(255, Math.round(width * 4));
    this.nrm[3 * i] = nx;
    this.nrm[3 * i + 1] = ny;
    this.nrm[3 * i + 2] = nz;
  }
  tri(a, b, c) {
    if (this.indexCount + 3 > this.idx.length) {
      const b2 = new Uint32Array(this.idx.length * 2);
      b2.set(this.idx);
      this.idx = b2;
    }
    this.idx[this.indexCount++] = a;
    this.idx[this.indexCount++] = b;
    this.idx[this.indexCount++] = c;
  }
  result() {
    const v = this.vertexCount;
    let index;
    if (v > 65535) index = this.idx.slice(0, this.indexCount);
    else {
      index = new Uint16Array(this.indexCount);
      index.set(this.idx.subarray(0, this.indexCount)); // native narrowing copy
    }
    return { position: this.pos.slice(0, v * 3), uv: this.uv.slice(0, v * 2), info: this.info.slice(0, v * 4), normal: this.nrm.slice(0, v * 3), index, vertices: v, triangles: this.indexCount / 3, minY: this.minY, maxY: this.maxY };
  }
}

/**
 * Street lights along a road piece. Writes x, y, z, kind per light into `out` (number[]).
 * kind: 0 sodium, 1 warm LED, 2 cool LED, 3 freeway high-mast — the light shader picks colours.
 * `phase` (0..1) staggers the first pole so pieces don't all start with a light at their first vertex.
 * Bridge pieces: poles stand on the deck drapePiece draws (same profile, also over creeks), none
 * in the profile's cut water runs; opts as for drapePiece (profile, s0, covered, structural).
 */
export function placeLights(pts, cls, width, flags, heightAt, maskAt, rand, out, phase = 0.5, opts = null) {
  const spacing = LIGHT_SPACING[cls] ?? 0;
  if (!spacing || flags & RF.TUNNEL) return;
  let prof = opts?.profile ?? null;
  let s0 = opts?.s0 ?? 0;
  if (!prof && flags & RF.BRIDGE) {
    prof = bridgeProfile(pts, 0, pts.length / 2, cls, heightAt, maskAt);
    s0 = 0;
  }
  const covered = opts?.covered ?? null;
  const structural = opts?.structural ?? (flags & (RF.BRIDGE | RF.LINK)) !== 0;
  let acc = 0; // length of the previous segments
  const major = cls <= ROAD.PRIMARY;
  const pole = cls <= ROAD.TRUNK ? 11 : major ? 9.5 : 8;
  const off = width / 2 + (cls <= ROAD.TRUNK ? 0.8 : flags & RF.SIDEWALK ? 0.7 : 1.6);
  let d = spacing * phase;
  let side = rand() < 0.5 ? 1 : -1;
  for (let i = 2; i < pts.length; i += 2) {
    const ax = pts[i - 2];
    const az = pts[i - 1];
    const dx = pts[i] - ax;
    const dz = pts[i + 1] - az;
    const len = Math.hypot(dx, dz);
    if (len < 0.01) continue;
    const ux = dx / len;
    const uz = dz / len;
    while (d <= len) {
      const cx = ax + ux * d;
      const cz = az + uz * d;
      const s = s0 + acc + d;
      // deck height at the road centre (bridges), else the terrain under each pole
      let yDeck = NaN;
      let skip = false;
      if (prof) {
        skip = inCuts(prof, s);
        const h = heightAt(cx, cz);
        yDeck = Math.max(profileY(prof, s), (h > 0 ? h : 0) + prof.lift);
      }
      if (!skip && covered) skip = covered(cx, cz, ux, uz, prof ? yDeck : heightAt(cx, cz) + (ROAD_LIFT[cls] ?? 0.3), structural);
      // freeways: both sides; others alternate sides (staggered arrangement)
      const sides = cls <= ROAD.TRUNK ? 2 : 1;
      for (let k = 0; k < sides && !skip; k++) {
        const sd = sides === 2 ? (k === 0 ? 1 : -1) : side;
        const x = cx + uz * off * sd;
        const z = cz - ux * off * sd;
        // poles stand on the bridge deck (also over water); elsewhere never in water / on pavement
        if (maskAt && maskAt(x, z) & (prof ? MASK.PAVEMENT : MASK.WATER | MASK.PAVEMENT)) continue;
        let kind;
        const r = rand();
        if (cls <= ROAD.TRUNK) kind = r < 0.55 ? 3 : 0;
        else if (cls <= ROAD.SECONDARY) kind = r < 0.7 ? 0 : r < 0.94 ? 1 : 2;
        else kind = r < 0.76 ? 0 : r < 0.95 ? 1 : 2;
        out.push(x, (prof ? yDeck : heightAt(x, z)) + pole, z, kind);
      }
      side = -side;
      d += spacing * (0.85 + 0.3 * rand());
    }
    d -= len;
    acc += len;
  }
}

/** Small deterministic PRNG (mulberry32). */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
