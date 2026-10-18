#!/usr/bin/env node
// Offline boat-route planner (re-runnable):  node src/ambient/tools/planRoutes.mjs [--res 20] [--check]
//   --check  dry run: plans everything, writes NOTHING, and exits 1 if the result differs from the
//            committed src/ambient/data/routes.json (ignoring its `built` date)
//
// Turns the lat/lon waypoint definitions in src/ambient/boatRoutes.js into smooth tracks that stay
// on REAL water: the land/water mask comes from the terrain agent's public loadTerrainData() fed
// with the data agent's land-cover rasters (public/data/landcover*.png, R = water fraction), plus
// the bridge piers listed in boatRoutes.js. Writes src/ambient/data/routes.json.
//
// Pipeline per route: snap the end points to water with enough clearance → A* on a clearance
// field (Euclidean distance transform of the mask; hard minimum clearance per boat kind, relaxed
// near the docks; soft cost for hugging the shore) → string pulling (never worse than the A*
// path's own clearance) → arc fillets at the corners (kind-specific turn radius, shrunk where the
// clearance would be violated) → uniform 10 m resampling → hull check (bow/stern/beam on water).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadTerrainData } from '../../world/terrain/index.js'; // the terrain module's public entry
import { loadLandcover } from '../../data/landcover.js';
import { latLonToLocal } from '../../core/geo.js';
import { ROUTE_DEFS, HULLS, CLEARANCE, TURN_RADIUS, PIER_OBSTACLES } from '../boatRoutes.js';
import { optimizeSlots, scanConflicts } from './boatConflicts.mjs';
import { BOAT_KINDS } from '../boatTraffic.js';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../../..');
const args = process.argv.slice(2);
const RES = Number(args[args.indexOf('--res') + 1]) || 20;
const CHECK = args.includes('--check');
const OUT = resolve(here, '../data/routes.json');
const STEP = 20; // output sampling, m (runtime interpolates linearly; arcs ≥ 90 m radius → < 0.6 m chord error)

const t0 = Date.now();
const log = (...a) => console.log(`[${((Date.now() - t0) / 1000).toFixed(1)}s]`, ...a);

// ------------------------------------------------------------------------------- water mask
/** Loads the real terrain + land cover and returns the water query (also used by the tests). */
export async function loadWaterQuery() {
  const rd = (f) => readFileSync(resolve(root, 'public/data', f));
  const covers = [await loadLandcover(rd('landcover-hi.png')), await loadLandcover(rd('landcover.png'))];
  const meta = JSON.parse(rd('terrain.json').toString());
  const terrain = loadTerrainData(rd('terrain.bin'), meta, { landcover: covers });
  const piers = PIER_OBSTACLES.map(([lat, lon, r]) => ({ ...latLonToLocal(lat, lon), r }));
  const isWater = (x, z) => {
    for (const p of piers) if ((x - p.x) ** 2 + (z - p.z) ** 2 < p.r * p.r) return false;
    return terrain.isWater(x, z);
  };
  return { terrain, isWater };
}

/** Squared 1-D distance transform (Felzenszwalb & Huttenlocher) of f[0..n) into d. */
function dt1d(f, n, d, v, z) {
  let k = 0;
  v[0] = 0;
  z[0] = -Infinity;
  z[1] = Infinity;
  for (let q = 1; q < n; q++) {
    let p = v[k];
    let s = (f[q] + q * q - (f[p] + p * p)) / (2 * q - 2 * p);
    while (s <= z[k]) {
      k--;
      p = v[k];
      s = (f[q] + q * q - (f[p] + p * p)) / (2 * q - 2 * p);
    }
    k++;
    v[k] = q;
    z[k] = s;
    z[k + 1] = Infinity;
  }
  k = 0;
  for (let q = 0; q < n; q++) {
    while (z[k + 1] < q) k++;
    const p = v[k];
    d[q] = (q - p) * (q - p) + f[p];
  }
}

function buildGrid(isWater, box) {
  const W = Math.ceil((box.maxX - box.minX) / RES);
  const H = Math.ceil((box.maxZ - box.minZ) / RES);
  const water = new Uint8Array(W * H);
  for (let j = 0; j < H; j++) {
    const z = box.minZ + (j + 0.5) * RES;
    for (let i = 0; i < W; i++) water[j * W + i] = isWater(box.minX + (i + 0.5) * RES, z) ? 1 : 0;
  }
  // EDT to the nearest land cell (cells outside the box count as water)
  const INF = 1e12;
  const g = new Float64Array(W * H);
  const N = Math.max(W, H);
  const f = new Float64Array(N);
  const d = new Float64Array(N);
  const v = new Int32Array(N);
  const zz = new Float64Array(N + 1);
  for (let i = 0; i < W; i++) {
    for (let j = 0; j < H; j++) f[j] = water[j * W + i] ? INF : 0;
    dt1d(f, H, d, v, zz);
    for (let j = 0; j < H; j++) g[j * W + i] = d[j];
  }
  const clear = new Float32Array(W * H);
  for (let j = 0; j < H; j++) {
    for (let i = 0; i < W; i++) f[i] = g[j * W + i];
    dt1d(f, W, d, v, zz);
    for (let i = 0; i < W; i++) clear[j * W + i] = water[j * W + i] ? Math.max(0, Math.sqrt(d[i]) * RES - RES * 0.5) : 0;
  }
  return { W, H, box, water, clear };
}

// ------------------------------------------------------------------------------- planning
class Heap {
  constructor(cap) {
    this.k = new Float64Array(cap);
    this.v = new Int32Array(cap);
    this.n = 0;
  }
  push(key, val) {
    if (this.n >= this.k.length) {
      const k2 = new Float64Array(this.k.length * 2);
      k2.set(this.k);
      const v2 = new Int32Array(this.v.length * 2);
      v2.set(this.v);
      this.k = k2;
      this.v = v2;
    }
    let i = this.n++;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (this.k[p] <= key) break;
      this.k[i] = this.k[p];
      this.v[i] = this.v[p];
      i = p;
    }
    this.k[i] = key;
    this.v[i] = val;
  }
  pop() {
    const top = this.v[0];
    const key = this.k[--this.n];
    const val = this.v[this.n];
    let i = 0;
    for (;;) {
      let c = 2 * i + 1;
      if (c >= this.n) break;
      if (c + 1 < this.n && this.k[c + 1] < this.k[c]) c++;
      if (this.k[c] >= key) break;
      this.k[i] = this.k[c];
      this.v[i] = this.v[c];
      i = c;
    }
    this.k[i] = key;
    this.v[i] = val;
    return top;
  }
}

function makePlanner(grid) {
  const { W, H, box, clear } = grid;
  const N = W * H;
  const gScore = new Float32Array(N);
  const from = new Int32Array(N);
  const stamp = new Int32Array(N);
  const closed = new Int32Array(N);
  let run = 0;
  const cell = (x, z) => {
    const i = Math.max(0, Math.min(W - 1, Math.floor((x - box.minX) / RES)));
    const j = Math.max(0, Math.min(H - 1, Math.floor((z - box.minZ) / RES)));
    return j * W + i;
  };
  const cx = (c) => box.minX + ((c % W) + 0.5) * RES;
  const cz = (c) => box.minZ + (Math.floor(c / W) + 0.5) * RES;
  /** Bilinear clearance at (x, z). */
  const clearAt = (x, z) => {
    const fx = (x - box.minX) / RES - 0.5;
    const fz = (z - box.minZ) / RES - 0.5;
    const i = Math.max(0, Math.min(W - 2, Math.floor(fx)));
    const j = Math.max(0, Math.min(H - 2, Math.floor(fz)));
    const tx = Math.min(1, Math.max(0, fx - i));
    const tz = Math.min(1, Math.max(0, fz - j));
    const a = clear[j * W + i];
    const b = clear[j * W + i + 1];
    const c = clear[(j + 1) * W + i];
    const d = clear[(j + 1) * W + i + 1];
    return (a + (b - a) * tx) * (1 - tz) + (c + (d - c) * tx) * tz;
  };
  /** Nearest point (within maxR) whose clearance ≥ need. */
  function snap(p, need, maxR = 1500) {
    const c0 = cell(p.x, p.z);
    if (clear[c0] >= need) return { x: p.x, z: p.z, moved: 0 };
    const r = Math.ceil(maxR / RES);
    const i0 = c0 % W;
    const j0 = Math.floor(c0 / W);
    let best = -1;
    let bd = Infinity;
    for (let dj = -r; dj <= r; dj++) {
      for (let di = -r; di <= r; di++) {
        const i = i0 + di;
        const j = j0 + dj;
        if (i < 0 || j < 0 || i >= W || j >= H) continue;
        const d2 = di * di + dj * dj;
        if (d2 < bd && clear[j * W + i] >= need) {
          bd = d2;
          best = j * W + i;
        }
      }
    }
    if (best < 0) throw new Error(`no water with clearance ${need} m within ${maxR} m of ${p.x.toFixed(0)},${p.z.toFixed(0)}`);
    return { x: cx(best), z: cz(best), moved: Math.sqrt(bd) * RES };
  }
  /**
   * Dock: the nearest point (within maxR) whose clearance is in [need, need + band] — pulls a dock
   * that was placed in open water in against the quay; leaves offshore ends (no land near) alone.
   */
  function snapDock(p, need, maxR = 300, band = 10, avoid = [], sep = 70) {
    const c0 = cell(p.x, p.z);
    const free = (x, z) => avoid.every((a) => Math.hypot(a.x - x, a.z - z) >= sep);
    if (clear[c0] >= need && clear[c0] <= need + band && free(p.x, p.z)) return { x: p.x, z: p.z, moved: 0 };
    const r = Math.ceil(maxR / RES);
    const i0 = c0 % W;
    const j0 = Math.floor(c0 / W);
    let best = -1;
    let bd = Infinity;
    for (let dj = -r; dj <= r; dj++) {
      for (let di = -r; di <= r; di++) {
        const i = i0 + di;
        const j = j0 + dj;
        if (i < 0 || j < 0 || i >= W || j >= H) continue;
        const d2 = di * di + dj * dj;
        const c = clear[j * W + i];
        if (d2 < bd && c >= need && c <= need + band && free(cx(j * W + i), cz(j * W + i))) {
          bd = d2;
          best = j * W + i;
        }
      }
    }
    if (best < 0) return snap(p, need, 900);
    return { x: cx(best), z: cz(best), moved: Math.sqrt(bd) * RES };
  }
  /**
   * A* from a to b. need(x, z) -> required clearance; pref = soft clearance.
   * @returns {{x:number,z:number}[]}
   */
  function astar(a, b, need, pref) {
    run++;
    const s = cell(a.x, a.z);
    const t = cell(b.x, b.z);
    const tx = cx(t);
    const tz = cz(t);
    const heap = new Heap(1 << 16);
    gScore[s] = 0;
    stamp[s] = run;
    from[s] = -1;
    heap.push(0, s);
    const DI = [1, -1, 0, 0, 1, 1, -1, -1];
    const DJ = [0, 0, 1, -1, 1, -1, 1, -1];
    const DL = [1, 1, 1, 1, Math.SQRT2, Math.SQRT2, Math.SQRT2, Math.SQRT2];
    let found = false;
    while (heap.n) {
      const c = heap.pop();
      if (closed[c] === run) continue;
      closed[c] = run;
      if (c === t) {
        found = true;
        break;
      }
      const i = c % W;
      const j = (c - i) / W;
      for (let k = 0; k < 8; k++) {
        const ni = i + DI[k];
        const nj = j + DJ[k];
        if (ni < 0 || nj < 0 || ni >= W || nj >= H) continue;
        const n = nj * W + ni;
        if (closed[n] === run) continue;
        const cl = clear[n];
        const x = box.minX + (ni + 0.5) * RES;
        const z = box.minZ + (nj + 0.5) * RES;
        if (n !== t && cl < need(x, z)) continue;
        const pen = cl >= pref ? 0 : (1 - cl / pref) ** 2;
        const g = gScore[c] + DL[k] * RES * (1 + 4 * pen);
        if (stamp[n] !== run || g < gScore[n]) {
          stamp[n] = run;
          gScore[n] = g;
          from[n] = c;
          heap.push(g + Math.hypot(x - tx, z - tz), n);
        }
      }
    }
    if (!found) throw new Error(`A*: no water path ${a.x.toFixed(0)},${a.z.toFixed(0)} → ${b.x.toFixed(0)},${b.z.toFixed(0)}`);
    const out = [];
    for (let c = t; c >= 0; c = from[c]) out.push({ x: cx(c), z: cz(c) });
    out.reverse();
    out[0] = { x: a.x, z: a.z };
    out[out.length - 1] = { x: b.x, z: b.z };
    return out;
  }
  return { snap, snapDock, astar, clearAt };
}

/** Min clearance along the straight segment a→b (sampled every RES/2), and whether need() holds. */
function segmentOk(P, a, b, need, floor) {
  const L = Math.hypot(b.x - a.x, b.z - a.z);
  const n = Math.max(1, Math.ceil(L / (RES * 0.5)));
  for (let k = 0; k <= n; k++) {
    const x = a.x + ((b.x - a.x) * k) / n;
    const z = a.z + ((b.z - a.z) * k) / n;
    const c = P.clearAt(x, z);
    if (c < need(x, z) || c < floor) return false;
  }
  return true;
}

/** Greedy string pulling between fixed anchors; shortcuts never get tighter than the A* path. */
function stringPull(P, pts, need, pref) {
  const out = [pts[0]];
  let i = 0;
  while (i < pts.length - 1) {
    let best = i + 1;
    let worst = P.clearAt(pts[i].x, pts[i].z);
    for (let j = i + 1; j < pts.length; j++) {
      worst = Math.min(worst, P.clearAt(pts[j].x, pts[j].z));
      if (pts[j].anchor && j > i + 1 && !segmentOk(P, pts[i], pts[j], need, Math.min(pref, worst) * 0.98)) break;
      if (segmentOk(P, pts[i], pts[j], need, Math.min(pref, worst) * 0.98)) best = j;
      else if (j - best > 40) break;
      if (pts[j].anchor) break; // never skip a via point
    }
    out.push(pts[best]);
    i = best;
  }
  return out;
}

/** Replaces corners by circular arcs (radius shrunk where needed); returns dense points. */
function fillet(P, pts, radius, need, closed) {
  const n = pts.length;
  const res = [];
  const corner = (a, b, c, R) => {
    const ux = b.x - a.x;
    const uz = b.z - a.z;
    const vx = c.x - b.x;
    const vz = c.z - b.z;
    const la = Math.hypot(ux, uz);
    const lb = Math.hypot(vx, vz);
    const cos = (ux * vx + uz * vz) / (la * lb);
    const th = Math.acos(Math.max(-1, Math.min(1, cos)));
    if (th < 0.01) return [b];
    const tanLen = Math.min(R * Math.tan(th / 2), la * 0.49, lb * 0.49);
    const r = tanLen / Math.tan(th / 2);
    const p0 = { x: b.x - (ux / la) * tanLen, z: b.z - (uz / la) * tanLen };
    const p1 = { x: b.x + (vx / lb) * tanLen, z: b.z + (vz / lb) * tanLen };
    // centre: from p0 along the inward normal
    const cross = ux * vz - uz * vx;
    const s = cross > 0 ? 1 : -1;
    const nx = (-uz / la) * s;
    const nz = (ux / la) * s;
    const cxx = p0.x + nx * r;
    const czz = p0.z + nz * r;
    const a0 = Math.atan2(p0.z - czz, p0.x - cxx);
    let a1 = Math.atan2(p1.z - czz, p1.x - cxx);
    let da = a1 - a0;
    while (da > Math.PI) da -= 2 * Math.PI;
    while (da < -Math.PI) da += 2 * Math.PI;
    const m = Math.max(2, Math.ceil((Math.abs(da) * r) / 8));
    const arc = [];
    for (let k = 0; k <= m; k++) {
      const ang = a0 + (da * k) / m;
      arc.push({ x: cxx + Math.cos(ang) * r, z: czz + Math.sin(ang) * r });
    }
    return arc;
  };
  const arcOk = (arc) => arc.every((p) => P.clearAt(p.x, p.z) >= need(p.x, p.z));
  for (let i = 0; i < n; i++) {
    const isEnd = !closed && (i === 0 || i === n - 1);
    if (isEnd) {
      res.push([pts[i]]);
      continue;
    }
    const a = pts[(i - 1 + n) % n];
    const b = pts[i];
    const c = pts[(i + 1) % n];
    let R = radius;
    let arc = corner(a, b, c, R);
    for (let k = 0; k < 14 && !arcOk(arc); k++) {
      R *= 0.8;
      arc = corner(a, b, c, R);
    }
    res.push(arcOk(arc) ? arc : [b]);
  }
  const flat = res.flat();
  if (closed) flat.push({ ...flat[0] });
  return flat;
}

function resample(pts, step) {
  const out = [pts[0]];
  let carry = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const L = Math.hypot(b.x - a.x, b.z - a.z);
    let s = step - carry;
    while (s <= L) {
      out.push({ x: a.x + ((b.x - a.x) * s) / L, z: a.z + ((b.z - a.z) * s) / L });
      s += step;
    }
    carry = L - (s - step);
  }
  const last = pts[pts.length - 1];
  const tail = out[out.length - 1];
  if (Math.hypot(last.x - tail.x, last.z - tail.z) > 0.5) out.push(last);
  return out;
}

/** Hull points (bow, stern, both beams at mid-ship and quarter) of a boat at p heading along (dx,dz). */
export function hullPoints(x, z, dx, dz, hull, shrink = 0.92) {
  const hl = (hull.length / 2) * shrink;
  const hb = (hull.beam / 2) * shrink;
  const rx = -dz;
  const rz = dx;
  return [
    [x + dx * hl, z + dz * hl],
    [x - dx * hl, z - dz * hl],
    [x + rx * hb, z + rz * hb],
    [x - rx * hb, z - rz * hb],
    [x + dx * hl * 0.5 + rx * hb * 0.8, z + dz * hl * 0.5 + rz * hb * 0.8],
    [x + dx * hl * 0.5 - rx * hb * 0.8, z + dz * hl * 0.5 - rz * hb * 0.8],
    [x - dx * hl * 0.6 + rx * hb, z - dz * hl * 0.6 + rz * hb],
    [x - dx * hl * 0.6 - rx * hb, z - dz * hl * 0.6 - rz * hb],
  ];
}

// ------------------------------------------------------------------------------- main
async function main() {
  log(`loading terrain + land cover (grid ${RES} m)…`);
  const { isWater } = await loadWaterQuery();
  const all = ROUTE_DEFS.flatMap((r) => r.points.map((p) => latLonToLocal(p.lat, p.lon)));
  const m = 4000;
  const box = {
    minX: Math.min(...all.map((p) => p.x)) - m,
    maxX: Math.max(...all.map((p) => p.x)) + m,
    minZ: Math.min(...all.map((p) => p.z)) - m,
    maxZ: Math.max(...all.map((p) => p.z)) + m,
  };
  const grid = buildGrid(isWater, box);
  log(`mask ${grid.W}×${grid.H}, water ${((grid.water.reduce((a, b) => a + b, 0) / grid.water.length) * 100).toFixed(0)} %`);
  const P = makePlanner(grid);
  const routes = {};
  const problems = [];
  const docks = [];
  for (const def of ROUTE_DEFS) {
    const hull = HULLS[def.kind];
    const raw = def.points.map((p) => latLonToLocal(p.lat, p.lon));
    if (def.kind === 'anchored') {
      const s = P.snap(raw[0], hull.length / 2 + 120, 3000);
      routes[def.id] = { kind: def.kind, name: def.name, speed: 0, hdg: def.hdg, x: round(s.x), z: round(s.z), points: [[round(s.x), round(s.z)]], length: 0 };
      log(`${def.id}: anchored at ${s.x.toFixed(0)},${s.z.toFixed(0)} (moved ${s.moved.toFixed(0)} m)`);
      continue;
    }
    const cl = CLEARANCE[def.kind];
    const last = raw.length - 1;
    // docks are pulled in against the quay; the offshore end of a ship route stays put
    // (docks of different routes keep ≥ 70 m apart so docked boats never overlap)
    const snapEnd = (p, i) => {
      if (def.kind === 'ship' && i === 0) return P.snap(p, cl.min, 900);
      const d = P.snapDock(p, cl.dock, 300, 10, docks);
      docks.push(d);
      return d;
    };
    const e0 = snapEnd(raw[0], 0);
    const e1 = snapEnd(raw[last], last);
    const need = (x, z) => {
      if (def.loop || !cl.relax) return cl.min;
      const d = Math.min(Math.hypot(x - e0.x, z - e0.z), Math.hypot(x - e1.x, z - e1.z));
      return d >= cl.relax ? cl.min : cl.dock + ((cl.min - cl.dock) * d) / cl.relax;
    };
    const snapped = raw.map((p, i) => {
      const s = i === 0 ? e0 : i === last ? e1 : P.snap(p, need(p.x, p.z), 1500);
      if (s.moved > 150) log(`  ${def.id} point ${i} snapped ${s.moved.toFixed(0)} m`);
      return { x: s.x, z: s.z, anchor: true };
    });
    const legs = def.loop ? [...snapped, snapped[0]] : snapped;
    let path = [legs[0]];
    for (let i = 1; i < legs.length; i++) {
      const seg = P.astar(legs[i - 1], legs[i], need, cl.pref);
      for (let k = 1; k < seg.length; k++) path.push(k === seg.length - 1 ? legs[i] : seg[k]);
    }
    path = stringPull(P, path, need, cl.pref);
    if (def.loop) path.pop(); // closed: drop the duplicated start
    let dense = fillet(P, path, TURN_RADIUS[def.kind], need, !!def.loop);
    dense = resample(dense, STEP);
    // validation: hull on water everywhere (headings from neighbours)
    let bad = 0;
    for (let i = 0; i < dense.length; i++) {
      const a = dense[Math.max(0, i - 1)];
      const b = dense[Math.min(dense.length - 1, i + 1)];
      const L = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      for (const [hx, hz] of hullPoints(dense[i].x, dense[i].z, (b.x - a.x) / L, (b.z - a.z) / L, hull)) {
        if (isWater(hx, hz)) continue;
        if (!bad) log(`  ${def.id}: hull on land at sample ${i}/${dense.length} (${hx.toFixed(0)}, ${hz.toFixed(0)})`);
        bad++;
      }
    }
    let length = 0;
    for (let i = 1; i < dense.length; i++) length += Math.hypot(dense[i].x - dense[i - 1].x, dense[i].z - dense[i - 1].z);
    // turning points: how far a boat must back out of each dock before it can pivot 180° on water
    const turn = [0, 0];
    if (!def.loop) {
      const need = hull.length / 2 + 12;
      for (const end of [0, 1]) {
        let acc = 0;
        for (let k = 0; k < dense.length; k++) {
          const i = end === 0 ? k : dense.length - 1 - k;
          if (k > 0) {
            const j = end === 0 ? i - 1 : i + 1;
            acc += Math.hypot(dense[i].x - dense[j].x, dense[i].z - dense[j].z);
          }
          let ok = true;
          for (let a = 0; a < 36 && ok; a++) {
            const th = (a / 36) * Math.PI * 2;
            for (const [hx, hz] of hullPoints(dense[i].x, dense[i].z, Math.cos(th), Math.sin(th), hull, 1.12)) if (!isWater(hx, hz)) ok = false;
          }
          if (ok && P.clearAt(dense[i].x, dense[i].z) >= need * 0.8) {
            turn[end] = round(acc);
            break;
          }
        }
      }
    }
    const lanes = def.loop ? null : laneOffsets(P, isWater, dense, hull, BOAT_KINDS[def.kind]);
    routes[def.id] = { kind: def.kind, name: def.name, loop: !!def.loop, speed: def.speed, dwell: def.dwell ?? 0, boats: def.boats ?? 1, length: round(length), turn, points: dense.map((p) => [round(p.x), round(p.z)]), lanes };
    if (turn[0] + turn[1] > 0) log(`  ${def.id}: turn points ${turn[0]} m / ${turn[1]} m from the ends`);
    log(`${def.id}: ${(length / 1000).toFixed(2)} km, ${dense.length} pts${bad ? `, ${bad} hull points on land!` : ''}`);
    if (bad) problems.push(`${def.id} (hull on land)`);
  }
  // sailboat loops and anchored ships must keep clear of every powered route (no visual collisions)
  for (const [id, r] of Object.entries(routes)) {
    if (r.kind !== 'sail' && r.kind !== 'anchored') continue;
    const sep = minSeparation(r, routes);
    log(`  separation ${id}: ${sep.d.toFixed(0)} m from ${sep.other}`);
    if (sep.d < (r.kind === 'sail' ? 150 : 400)) problems.push(`${id} (too close to ${sep.other})`);
  }
  if (!CHECK) mkdirSync(dirname(OUT), { recursive: true });
  const json = { version: 1, built: new Date().toISOString().slice(0, 10), grid: RES, step: STEP, generator: 'src/ambient/tools/planRoutes.mjs', routes };
  // time slots: no two hulls ever overlap (periodic schedule, see boatConflicts.mjs)
  for (const line of optimizeSlots(json, { grid: 15 })) log(`  ${line}`);
  const conflicts = scanConflicts(json);
  log(`schedule: ${conflicts.length} hull conflicts per hyper-period`);
  if (conflicts.length) problems.push(`${conflicts.length} schedule conflicts`);
  if (CHECK) {
    // dry run: compare with the committed file (the build date aside), write nothing
    let old = null;
    try {
      old = JSON.parse(readFileSync(OUT, 'utf8'));
    } catch {
      /* missing / unreadable */
    }
    const strip = (j) => JSON.stringify({ ...j, built: '' });
    if (!old) problems.push(`${OUT} missing`);
    else if (strip(old) !== strip(json)) {
      const changed = Object.keys({ ...old.routes, ...json.routes }).filter((id) => JSON.stringify(old.routes?.[id]) !== JSON.stringify(json.routes[id]));
      problems.push(`routes.json is stale (${changed.length ? `changed: ${changed.join(', ')}` : 'header differs'}) — re-run without --check`);
    } else log(`--check: ${OUT} is up to date (nothing written)`);
  } else {
    writeFileSync(OUT, JSON.stringify(json));
    log(`wrote ${OUT} (${(JSON.stringify(json).length / 1024).toFixed(0)} KB)`);
  }
  if (problems.length) {
    console.error('route problems:', problems.join(', '));
    process.exitCode = 1;
  }
}

/**
 * Keep-to-starboard lanes: per track vertex, how far (m) a boat may sit to the right of the track
 * when sailing forward (lanes[0]) and when sailing backward (lanes[1], i.e. left of the track).
 * Limited by the hull staying on water with margin, ramped to 0 near the docks, then smoothed.
 */
function laneOffsets(P, isWater, pts, hull, K) {
  const n = pts.length;
  const out = [new Array(n).fill(0), new Array(n).fill(0)];
  if (!K?.lane) return out;
  const cum = [0];
  for (let i = 1; i < n; i++) cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z));
  const L = cum[n - 1];
  for (const side of [0, 1]) {
    const raw = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const a = pts[Math.max(0, i - 2)];
      const b = pts[Math.min(n - 1, i + 2)];
      const l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      const dx = (b.x - a.x) / l;
      const dz = (b.z - a.z) / l;
      const sg = side === 0 ? 1 : -1; // forward: right of the track; backward: left of it
      const rx = -dz * sg;
      const rz = dx * sg;
      const e = Math.min(cum[i], L - cum[i]);
      const k = Math.min(1, Math.max(0, (e - 60) / K.ramp));
      let off = K.lane * k * k * (3 - 2 * k);
      for (; off > 0; off -= 3) {
        const x = pts[i].x + rx * off;
        const z = pts[i].z + rz * off;
        if (P.clearAt(x, z) < hull.beam / 2 + 8) continue;
        if (hullPoints(x, z, dx, dz, hull, 1.05).every(([hx, hz]) => isWater(hx, hz))) break;
      }
      raw[i] = Math.max(0, off);
    }
    // min-filter then box-smooth (±6 samples ≈ ±120 m) so the lane never jitters
    const m = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      let v = Infinity;
      for (let k = -6; k <= 6; k++) v = Math.min(v, raw[Math.max(0, Math.min(n - 1, i + k))]);
      m[i] = v;
    }
    for (let i = 0; i < n; i++) {
      let acc = 0;
      let w = 0;
      for (let k = -6; k <= 6; k++) {
        acc += m[Math.max(0, Math.min(n - 1, i + k))];
        w++;
      }
      out[side][i] = Math.round(Math.min(raw[i], acc / w));
    }
  }
  return out;
}

/** Minimum distance between route r's track and any powered (non-sail) route. */
export function minSeparation(r, routes) {
  let best = { d: Infinity, other: '' };
  for (const [id, o] of Object.entries(routes)) {
    if (o === r || o.kind === 'sail' || o.kind === 'anchored') continue;
    for (const [x, z] of r.points) {
      for (let i = 1; i < o.points.length; i++) {
        const [ax, az] = o.points[i - 1];
        const [bx, bz] = o.points[i];
        const dx = bx - ax;
        const dz = bz - az;
        const L2 = dx * dx + dz * dz || 1;
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2));
        const d = Math.hypot(ax + dx * t - x, az + dz * t - z);
        if (d < best.d) best = { d, other: id };
      }
    }
  }
  return best;
}

function round(v) {
  return Math.round(v * 10) / 10;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
