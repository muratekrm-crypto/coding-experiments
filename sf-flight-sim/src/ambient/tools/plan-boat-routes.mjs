// Dev tool (Node only, not imported by the app): plans the boat routes on the REAL water mask and writes
// src/ambient/routes.generated.js.
//
//   node src/ambient/tools/plan-boat-routes.mjs
//
// Inputs: the terrain + landcover data (public/data), the landmark obstacle shapes (bridge piers / towers,
// and deck clearance for the container ship), and the hand-authored hints in boats.js (docks, via
// points). Each ferry dock is snapped to the nearest navigable water with its bow facing the pier; legs
// are found with A* (cost grows near the shore, forbidden in shallow water for ships), then simplified
// by line of sight so the runtime fillets stay clear of land.
import { writeFileSync } from 'node:fs';
import { loadWaterGrid } from './watermask.mjs';
import { World } from '../../core/world.js';
import { latLonToLocal, localToLatLon } from '../../core/geo.js';
import { DOCK_HINTS, FERRY_ROUTES, SHIP_HINT, TUG_HINTS } from '../boats.js';

const t0 = performance.now();
const G = await loadWaterGrid({ cell: 20 });
const { W, H, cell } = G;
console.log(`[plan] water grid ${W}×${H} @ ${cell} m in ${Math.round(performance.now() - t0)} ms`);

// --- landmark obstacles: bridge piers at the waterline, bridge decks at ship height --------------------
const blocked = new Uint8Array(W * H); // 1 = pier (all boats), 2 = deck too low for ships
try {
  const { createLandmarkDescriptors } = await import('../../world/landmarks/registry.js');
  const { registerObstacle } = await import('../../world/landmarks/lib/collide.js');
  const world = new World();
  const ctx = { world, settings: { quality: 'low' }, scene: null, camera: null, bus: { emit() {}, on() {} } };
  for (const d of createLandmarkDescriptors(ctx)) if (d.shapes) registerObstacle(world, d.id, d.name.en, d.shapes);
  let piers = 0;
  let decks = 0;
  for (let j = 0; j < H; j++) {
    for (let i = 0; i < W; i++) {
      const k = j * W + i;
      if (!G.water[k]) continue;
      const [x, z] = G.toXZ(i, j);
      if (world.collide(x, 3, z, 14)) {
        blocked[k] = 1;
        piers++;
      } else if (world.collide(x, 38, z, 14)) {
        // deck lower than ~52 m above the water: too low for the container ship (masts ~50 m)
        blocked[k] = 2;
        decks++;
      }
    }
  }
  console.log(`[plan] landmark obstacles: ${piers} pier cells, ${decks} low-deck cells`);
} catch (err) {
  console.warn('[plan] landmark obstacles unavailable:', err.message);
}

const idx = (i, j) => j * W + i;
const cellOf = (x, z) => G.toCell(x, z);

/** Nearest navigable cell to (x, z) with clearance ≥ minClear (spiral search). */
function snap(x, z, minClear, maxR = 1500) {
  const [ci, cj] = cellOf(x, z);
  let best = null;
  let bestD = Infinity;
  const R = Math.ceil(maxR / cell);
  for (let dj = -R; dj <= R; dj++) {
    for (let di = -R; di <= R; di++) {
      const i = ci + di;
      const j = cj + dj;
      if (i < 0 || j < 0 || i >= W || j >= H) continue;
      const k = idx(i, j);
      if (!G.water[k] || blocked[k] === 1 || G.clear[k] < minClear) continue;
      const d = di * di + dj * dj;
      if (d < bestD) {
        bestD = d;
        best = [i, j];
      }
    }
  }
  return best;
}

/** Unit direction (dx, dz) of decreasing clearance at a cell (towards the nearest shore). */
function shoreDir(i, j) {
  const c = (a, b) => G.clear[idx(Math.max(0, Math.min(W - 1, a)), Math.max(0, Math.min(H - 1, b)))];
  let gx = c(i + 2, j) - c(i - 2, j);
  let gz = c(i, j + 2) - c(i, j - 2);
  const l = Math.hypot(gx, gz) || 1;
  return [-gx / l, -gz / l];
}

/**
 * A* over the grid. Returns cell list start → goal or null.
 * @param {{minClear:number, prefClear:number, minDepth:number, ship?:boolean, relax:Array<[number,number,number]>}} o
 */
function astar(s, g, o) {
  const N = W * H;
  const gScore = new Float32Array(N).fill(Infinity);
  const came = new Int32Array(N).fill(-1);
  const closed = new Uint8Array(N);
  const heap = [];
  const hpush = (k, f) => {
    heap.push([f, k]);
    let n = heap.length - 1;
    while (n > 0) {
      const p = (n - 1) >> 1;
      if (heap[p][0] <= heap[n][0]) break;
      [heap[p], heap[n]] = [heap[n], heap[p]];
      n = p;
    }
  };
  const hpop = () => {
    const top = heap[0];
    const last = heap.pop();
    if (heap.length) {
      heap[0] = last;
      let n = 0;
      for (;;) {
        const l = 2 * n + 1;
        const r = l + 1;
        let m = n;
        if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
        if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
        if (m === n) break;
        [heap[m], heap[n]] = [heap[n], heap[m]];
        n = m;
      }
    }
    return top;
  };
  const minClearAt = (i, j) => {
    let m = o.minClear;
    for (const [ri, rj, rr] of o.relax) {
      const d = Math.hypot(i - ri, j - rj) * cell;
      if (d < rr) m = Math.min(m, 6 + (o.minClear - 6) * (d / rr));
    }
    return m;
  };
  const passable = (k, i, j) => {
    if (!G.water[k] || blocked[k] === 1) return false;
    if (o.ship && blocked[k] === 2) return false;
    if (G.depth[k] > -o.minDepth) {
      // shallow: only allowed right next to the endpoints (docks)
      let near = false;
      for (const [ri, rj, rr] of o.relax) if (Math.hypot(i - ri, j - rj) * cell < rr * 0.6) near = true;
      if (!near) return false;
    }
    return G.clear[k] >= minClearAt(i, j);
  };
  const [si, sj] = s;
  const [gi, gj] = g;
  const sk = idx(si, sj);
  const gk = idx(gi, gj);
  gScore[sk] = 0;
  hpush(sk, 0);
  const nb = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]];
  while (heap.length) {
    const [, k] = hpop();
    if (closed[k]) continue;
    closed[k] = 1;
    if (k === gk) break;
    const i = k % W;
    const j = (k - i) / W;
    for (const [di, dj, dl] of nb) {
      const ni = i + di;
      const nj = j + dj;
      if (ni < 0 || nj < 0 || ni >= W || nj >= H) continue;
      const nk = idx(ni, nj);
      if (closed[nk] || !passable(nk, ni, nj)) continue;
      const cl = G.clear[nk];
      const pen = cl < o.prefClear ? ((o.prefClear - cl) / o.prefClear) ** 2 * 3 : 0;
      const ng = gScore[k] + dl * (1 + pen);
      if (ng < gScore[nk]) {
        gScore[nk] = ng;
        came[nk] = k;
        hpush(nk, ng + Math.hypot(ni - gi, nj - gj));
      }
    }
  }
  if (came[gk] < 0 && gk !== sk) return null;
  const path = [];
  for (let k = gk; k !== -1; k = came[k]) path.push([k % W, Math.floor(k / W)]);
  return path.reverse();
}

/** Is the straight segment between two cells navigable with clearance ≥ c? */
function losClear(a, b, c, o) {
  const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * 2) + 1;
  for (let t = 0; t <= n; t++) {
    const i = Math.round(a[0] + ((b[0] - a[0]) * t) / n);
    const j = Math.round(a[1] + ((b[1] - a[1]) * t) / n);
    const k = idx(i, j);
    if (!G.water[k] || blocked[k] === 1 || (o.ship && blocked[k] === 2)) return false;
    let need = c;
    for (const [ri, rj, rr] of o.relax) {
      const d = Math.hypot(i - ri, j - rj) * cell;
      if (d < rr) need = Math.min(need, 6 + (c - 6) * (d / rr));
    }
    if (G.clear[k] < need) return false;
    if (G.depth[k] > -o.minDepth) {
      let near = false;
      for (const [ri, rj, rr] of o.relax) if (Math.hypot(i - ri, j - rj) * cell < rr * 0.6) near = true;
      if (!near) return false;
    }
  }
  return true;
}

/** Drops waypoints closer than `minGap` m to a neighbour when skipping them stays navigable. */
function declutter(pts, o, minGap = 140, closed = false) {
  let changed = true;
  while (changed && pts.length > 2) {
    changed = false;
    for (let i = closed ? 0 : 1; i < (closed ? pts.length : pts.length - 1); i++) {
      const n = pts.length;
      const a = pts[(i - 1 + n) % n];
      const b = pts[i];
      const c = pts[(i + 1) % n];
      const gap = Math.min(Math.hypot(b[0] - a[0], b[1] - a[1]), Math.hypot(c[0] - b[0], c[1] - b[1])) * cell;
      if (gap < minGap && losClear(a, c, o.minClear, o)) {
        pts.splice(i, 1);
        changed = true;
        break;
      }
    }
  }
  return pts;
}

/** Greedy line-of-sight simplification of a cell path. */
function simplify(path, c, o) {
  const out = [path[0]];
  let a = 0;
  while (a < path.length - 1) {
    let b = path.length - 1;
    while (b > a + 1 && !losClear(path[a], path[b], c, o)) b--;
    out.push(path[b]);
    a = b;
  }
  return out;
}

const llOfCell = ([i, j]) => {
  const [x, z] = G.toXZ(i, j);
  const p = localToLatLon(x, z);
  return [+p.lat.toFixed(5), +p.lon.toFixed(5)];
};
const cellOfLL = ([lat, lon]) => {
  const p = latLonToLocal(lat, lon);
  return cellOf(p.x, p.z);
};

// --- docks -----------------------------------------------------------------------------------------------
const docks = {};
for (const [id, [lat, lon]] of Object.entries(DOCK_HINTS)) {
  const p = latLonToLocal(lat, lon);
  const c = snap(p.x, p.z, 24, 900);
  if (!c) {
    console.warn(`[plan] dock ${id}: no water nearby`);
    continue;
  }
  const [dx, dz] = shoreDir(c[0], c[1]);
  const heading = (Math.atan2(dx, -dz) * 180) / Math.PI;
  const [x, z] = G.toXZ(c[0], c[1]);
  docks[id] = { cell: c, x, z, heading: (heading + 360) % 360, dx, dz };
  const ll = llOfCell(c);
  console.log(`[plan] dock ${id.padEnd(10)} → ${ll[0]}, ${ll[1]} bow ${docks[id].heading.toFixed(0)}° (moved ${Math.round(Math.hypot(x - p.x, z - p.z))} m)`);
}

/** Point `dist` m from a dock along −bow (out into the fairway), snapped to water. */
function offDock(d, dist, minClear) {
  const c = snap(d.x - d.dx * dist, d.z - d.dz * dist, minClear, 400);
  return c ?? d.cell;
}

function planLeg(from, to, via, o) {
  const pts = [from, ...via.map(cellOfLL).map((c) => snap(...G.toXZ(c[0], c[1]), o.prefClear * 0.8, 1500) ?? c), to];
  // each leg between hint points is planned and simplified on its own, so the hints (known routes) stay
  let out = [];
  for (let k = 0; k < pts.length - 1; k++) {
    const leg = astar(pts[k], pts[k + 1], o);
    if (!leg) {
      console.warn(`[plan]   no path between ${llOfCell(pts[k])} and ${llOfCell(pts[k + 1])}`);
      return null;
    }
    const simp = simplify(leg, o.losClear, o);
    out = out.concat(k ? simp.slice(1) : simp);
  }
  return declutter(out, o);
}

const FERRY_OPTS = { minClear: 30, prefClear: 160, losClear: 70, minDepth: 1.5 };
const ferries = {};
const headingOf = (from, to) => (((Math.atan2(to[0] - from[0], -(to[1] - from[1])) * 180) / Math.PI + 360) % 360);
for (const r of FERRY_ROUTES) {
  const A = docks[r.a];
  const B = docks[r.b];
  if (!A || !B) continue;
  const relax = [[...A.cell, 700], [...B.cell, 700]];
  const path = planLeg(A.cell, B.cell, r.via, { ...FERRY_OPTS, relax });
  if (!path || path.length < 2) continue;
  // berth headings: nose-in along the arrival line, back out along the departure line
  const hA = headingOf(path[1], path[0]);
  const hB = headingOf(path[path.length - 2], path[path.length - 1]);
  ferries[r.id] = { a: [...llOfCell(path[0]), +hA.toFixed(1)], b: [...llOfCell(path[path.length - 1]), +hB.toFixed(1)], via: path.slice(1, -1).map(llOfCell) };
  console.log(`[plan] ferry ${r.id.padEnd(10)} ${path.length - 2} waypoints, berth headings ${hA.toFixed(0)}° / ${hB.toFixed(0)}°`);
}

// --- container ship: deep water (≥ 11 m), wide berth from shores, under the high bridge spans ---------------
const SHIP_OPTS = { minClear: 90, prefClear: 320, losClear: 140, minDepth: 11, ship: true };
const shipOut = {};
{
  const bh = latLonToLocal(...SHIP_HINT.berth);
  const berthC = snap(bh.x, bh.z, 30, 800);
  const [bdx, bdz] = shoreDir(berthC[0], berthC[1]); // bow direction when berthed (towards the wharf)
  const sea = cellOfLL(SHIP_HINT.sea);
  const approach = snap(...G.toXZ(berthC[0] - Math.round((bdx * 500) / cell), berthC[1] - Math.round((bdz * 500) / cell)), 60, 600);
  const relax = [[...berthC, 1600]];
  // raw A* path sea → approach (unsimplified), to find a wide turning spot walking back from the berth
  const pts = [sea, ...SHIP_HINT.viaIn.map(cellOfLL).map((c) => snap(...G.toXZ(c[0], c[1]), 200, 1500) ?? c), approach];
  let raw = [];
  for (let k = 0; k < pts.length - 1; k++) {
    const leg = astar(pts[k], pts[k + 1], { ...SHIP_OPTS, relax });
    if (!leg) throw new Error(`[plan] ship: no path ${llOfCell(pts[k])} → ${llOfCell(pts[k + 1])}`);
    raw = raw.concat(k ? leg.slice(1) : leg);
  }
  let ti = raw.length - 1;
  while (ti > 0 && (G.clear[idx(...raw[ti])] < 420 || Math.hypot(raw[ti][0] - berthC[0], raw[ti][1] - berthC[1]) * cell < 700)) ti--;
  const turnC = raw[ti];
  const R = Math.max(140, Math.min(260, (G.clear[idx(...turnC)] - 90) / 2));
  // turn to the side with more room (probe the U-turn's far edge)
  const dir = [raw[Math.min(raw.length - 1, ti + 5)][0] - turnC[0], raw[Math.min(raw.length - 1, ti + 5)][1] - turnC[1]];
  const dl = Math.hypot(dir[0], dir[1]) || 1;
  const probe = (sgn) => {
    const mi = Math.round(turnC[0] + (-dir[1] / dl) * sgn * ((2 * R) / cell));
    const mj = Math.round(turnC[1] + (dir[0] / dl) * sgn * ((2 * R) / cell));
    return mi >= 0 && mj >= 0 && mi < W && mj < H ? G.clear[idx(mi, mj)] : 0;
  };
  const turnSide = probe(1) >= probe(-1) ? 1 : -1;
  const inA = simplify(raw.slice(0, ti + 1), SHIP_OPTS.losClear, { ...SHIP_OPTS, relax });
  const inB = simplify(raw.slice(ti), SHIP_OPTS.losClear, { ...SHIP_OPTS, relax });
  const outbound = planLeg(turnC, sea, SHIP_HINT.viaOut, { ...SHIP_OPTS, relax: [] });
  shipOut.berth = [...llOfCell(berthC), +(((Math.atan2(bdx, -bdz) * 180) / Math.PI + 360) % 360).toFixed(1)];
  shipOut.inbound = [...inA, ...inB.slice(1)].map(llOfCell);
  shipOut.turnIndex = inA.length - 1;
  shipOut.turnSide = turnSide;
  shipOut.turnRadius = Math.round(R);
  shipOut.outbound = outbound ? outbound.map(llOfCell) : null;
  console.log(`[plan] ship berth ${shipOut.berth} in ${shipOut.inbound.length} (turn #${shipOut.turnIndex} R ${shipOut.turnRadius} side ${turnSide}) out ${outbound?.length}`);
}

// --- tugs: closed loops through their hints ------------------------------------------------------------------
const tugs = {};
for (const t of TUG_HINTS) {
  const cells = t.pts.map(cellOfLL).map((c) => snap(...G.toXZ(c[0], c[1]), 80, 1200));
  const o = { minClear: 40, prefClear: 140, losClear: 70, minDepth: 2, relax: [] };
  let loop = [];
  for (let k = 0; k < cells.length; k++) {
    const leg = astar(cells[k], cells[(k + 1) % cells.length], o);
    if (!leg) {
      loop = null;
      break;
    }
    const simp = simplify(leg, o.losClear, o);
    loop = loop.concat(simp.slice(1)); // closed loop: every leg contributes its end point
  }
  if (!loop) continue;
  tugs[t.id] = declutter(loop, o, 160, true).map(llOfCell);
  console.log(`[plan] tug ${t.id} ${tugs[t.id].length} waypoints`);
}

const dockOut = {};
for (const [id, d] of Object.entries(docks)) dockOut[id] = [...llOfCell(d.cell), +d.heading.toFixed(1)];

const out = `// GENERATED by src/ambient/tools/plan-boat-routes.mjs from the terrain + landcover water mask and the
// landmark obstacles (${new Date().toISOString().slice(0, 10)}). Do not edit by hand — edit the hints in boats.js and re-run.
// Docks: [lat, lon, bow heading when berthed (deg true)]. Routes: [lat, lon] waypoints.

export const DOCKS = ${JSON.stringify(dockOut, null, 1).replace(/\n\s*/g, ' ')};

export const FERRY_PATHS = {
${Object.entries(ferries).map(([k, v]) => `  ${k}: ${JSON.stringify(v)},`).join('\n')}
};

export const SHIP_ROUTE = ${JSON.stringify(shipOut)};

export const TUG_ROUTES = {
${Object.entries(tugs).map(([k, v]) => `  '${k}': ${JSON.stringify(v)},`).join('\n')}
};
`;
const file = new URL('../routes.generated.js', import.meta.url).pathname;
writeFileSync(file, out);
console.log(`[plan] wrote ${file} in ${Math.round(performance.now() - t0)} ms`);
