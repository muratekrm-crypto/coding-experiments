// Road-traffic network: turns bridge lanes (ctx.landmarks.bridgePaths) and major roads (the roads data —
// motorway / trunk / primary polylines, see src/data/roads.js via ctx.city.roads) into long drivable
// paths, packs them into a float texture (uniform ~10 m resampling → O(1) lookup on the GPU) and
// allocates up to a budget of vehicles (lanes, spacing, speeds, colours). Pure JS: no three.js, testable.
import { latLonToLocal } from '../core/geo.js';
import { mulberry32 } from './rng.js';

const KMH = 1 / 3.6;

/** Road classes the traffic uses (codes follow the city's RC order: motorway 0, trunk 1, primary 2). */
export const ROAD_CLASS = { MOTORWAY: 0, TRUNK: 1, PRIMARY: 2 };
const CLASS_SPEED = [100 * KMH, 80 * KMH, 50 * KMH];
const CLASS_PER_KM = [36, 20, 10]; // vehicles per km per direction of travel
const BRIDGE_PER_KM = 44;
export const PIECE_MAX_LEN = 4000; // long paths are split so the allocation can follow the camera
/** Lanes per direction of the landmark bridges (ctx.landmarks.bridgePaths keys). */
const BRIDGE_LANES = { goldenGate: 3, bayBridgeWest: 5, bayBridgeEast: 5, sanMateo: 3, richmond: 2, dumbarton: 3 };
export const LOOP_GAP = 90; // hidden run-out (m) between a path's end and its start

/** Maps the roads data class field to codes 0..8 (motorway … path) like the city does. */
export function classCodes(R) {
  const out = new Uint8Array(R.count);
  const names = R.clsNames ?? R.classNames ?? R.classes ?? null;
  const byName = (s) => {
    s = String(s ?? '').toLowerCase();
    if (/motorway/.test(s)) return 0;
    if (/trunk/.test(s)) return 1;
    if (/primary/.test(s)) return 2;
    if (/secondary/.test(s)) return 3;
    return 8;
  };
  if (Array.isArray(names) && names.length) {
    const map = names.map(byName);
    for (let i = 0; i < R.count; i++) out[i] = map[R.cls[i]] ?? 8;
  } else {
    for (let i = 0; i < R.count; i++) out[i] = Math.min(R.cls[i], 8);
  }
  return out;
}

// --- fallback bridges (used only when no landmarks system provides bridgePaths: sandbox / tests) ---------
const ll = (lat, lon) => latLonToLocal(lat, lon);
function deckLine(a, b, yFn, offset) {
  // polyline a→b (lat/lon) at `offset` m to the right, deck height yFn(t)
  const p = ll(a[0], a[1]);
  const q = ll(b[0], b[1]);
  const L = Math.hypot(q.x - p.x, q.z - p.z);
  const ux = (q.x - p.x) / L;
  const uz = (q.z - p.z) / L;
  const nx = -uz;
  const nz = ux;
  const pts = [];
  const n = Math.max(2, Math.ceil(L / 50));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    pts.push({ x: p.x + (q.x - p.x) * t + nx * offset, y: yFn(t), z: p.z + (q.z - p.z) * t + nz * offset });
  }
  return pts;
}
const rev = (a) => a.slice().reverse();

/** Approximate decks of the big bridges, in the ctx.landmarks.bridgePaths shape. */
export function fallbackBridgePaths() {
  const gg = [[37.8080, -122.4768], [37.8310, -122.4795]];
  const bbw = [[37.7880, -122.3885], [37.8105, -122.3665]];
  const bbe = [[37.8135, -122.3555], [37.8225, -122.3150]];
  const sm = [[37.5835, -122.2505], [37.6190, -122.1545]];
  const rsr = [[37.9355, -122.4845], [37.9310, -122.4245]];
  const arch = (h0, h1, peak) => (t) => h0 + (h1 - h0) * t + peak * Math.sin(Math.PI * t);
  return {
    goldenGate: {
      name: 'Golden Gate Bridge',
      speedKmh: 72,
      lanesPerDirection: 3,
      lanes: [deckLine(gg[0], gg[1], arch(64, 66, 4), 5.5), rev(deckLine(gg[0], gg[1], arch(64, 66, 4), -5.5))],
    },
    bayBridgeWest: {
      name: 'Bay Bridge (West)',
      speedKmh: 80,
      lanesPerDirection: 5,
      lanes: [rev(deckLine(bbw[0], bbw[1], arch(52, 60, 8), 0)), deckLine(bbw[0], bbw[1], arch(42, 50, 8), 0.01)],
    },
    bayBridgeEast: {
      name: 'Bay Bridge (East)',
      speedKmh: 80,
      lanesPerDirection: 5,
      lanes: [deckLine(bbe[0], bbe[1], arch(48, 12, 6), 16), rev(deckLine(bbe[0], bbe[1], arch(48, 12, 6), -16))],
    },
    sanMateo: {
      name: 'San Mateo Bridge',
      speedKmh: 100,
      lanesPerDirection: 3,
      lanes: [deckLine(sm[0], sm[1], (t) => 9 + 32 * Math.exp(-(((t - 0.12) / 0.06) ** 2)), 8), rev(deckLine(sm[0], sm[1], (t) => 9 + 32 * Math.exp(-(((t - 0.12) / 0.06) ** 2)), -8))],
    },
    richmond: {
      name: 'Richmond–San Rafael Bridge',
      speedKmh: 90,
      lanesPerDirection: 2,
      lanes: [deckLine(rsr[0], rsr[1], (t) => 18 + 30 * Math.exp(-(((t - 0.3) / 0.08) ** 2)) + 30 * Math.exp(-(((t - 0.62) / 0.08) ** 2)), 0), rev(deckLine(rsr[0], rsr[1], (t) => 12 + 30 * Math.exp(-(((t - 0.3) / 0.08) ** 2)) + 30 * Math.exp(-(((t - 0.62) / 0.08) ** 2)), 0.01))],
    },
  };
}

/**
 * Drivable paths from bridgePaths. Each lane polyline is one direction of travel; when a bridge gives
 * only 1–2 polylines per direction the vehicles spread over `lanesPerDirection` lanes around it.
 * @returns {Array<{x:Float64Array, y:Float64Array, z:Float64Array, speed:number, lanes:number,
 *   laneWidth:number, centred:boolean, cls:number, bridge:boolean, name:string}>}
 */
export function bridgeLanePaths(bridgePaths) {
  const out = [];
  if (!bridgePaths) return out;
  for (const [key, b] of Object.entries(bridgePaths)) {
    const lanesArr = Array.isArray(b?.lanes) ? b.lanes.filter((l) => Array.isArray(l) && l.length >= 2) : [];
    if (!lanesArr.length) continue;
    const perDir = b.lanesPerDirection ?? b.lanesPerDir ?? b.laneCount ?? BRIDGE_LANES[key] ?? (key.toLowerCase().includes('bay') ? 5 : 3);
    const individual = lanesArr.length >= 4; // polylines are single lanes already
    const speed = (b.speedKmh ?? 80) * KMH;
    for (const lane of lanesArr) {
      const n = lane.length;
      const x = new Float64Array(n);
      const y = new Float64Array(n);
      const z = new Float64Array(n);
      for (let i = 0; i < n; i++) {
        const p = lane[i];
        x[i] = p.x ?? p[0];
        y[i] = p.y ?? p[1];
        z[i] = p.z ?? p[2];
      }
      out.push({ x, y, z, speed, lanes: individual ? 1 : Math.max(1, Math.round(perDir)), laneWidth: b.laneWidth ?? 3.6, centred: true, cls: 0, bridge: true, name: b.name ?? key });
    }
  }
  return out;
}

/**
 * Travel direction of each candidate polyline: +1 = one-way along its vertex order, 0 = two-way.
 * The data has no one-way flag; divided roads are two polylines drawn in their travel direction (checked
 * against the right-hand-traffic rule on the real data: > 96 % agree, the rest were ambiguous partners
 * such as a boulevard beside a freeway). So a polyline with a parallel partner carriageway 6–150 m away
 * is treated as one-way in drawing order, and one without a partner as a two-way road.
 */
const cellKey = (gx, gz) => (gx + 32768) * 65536 + (gz + 32768);

export function inferTravelDirections(R, cand, cls) {
  const CELL = 120;
  const grid = new Map();
  const fam = (i) => (cls[i] === 0 ? 0 : 1);
  // index points every ~20 m with their unit direction
  const px = [];
  const pz = [];
  const pdx = [];
  const pdz = [];
  const pid = [];
  for (const i of cand) {
    const s = R.start[i];
    const e = s + R.length[i];
    for (let k = s + 1; k < e; k++) {
      const ax = R.xs[k - 1];
      const az = R.zs[k - 1];
      const dx = R.xs[k] - ax;
      const dz = R.zs[k] - az;
      const L = Math.sqrt(dx * dx + dz * dz);
      if (L < 0.5) continue;
      const n = Math.max(1, Math.round(L / 20));
      for (let j = 0; j < n; j++) {
        const t = (j + 0.5) / n;
        const x = ax + dx * t;
        const z = az + dz * t;
        const idx = px.length;
        px.push(x);
        pz.push(z);
        pdx.push(dx / L);
        pdz.push(dz / L);
        pid.push(i);
        const key = cellKey(Math.floor(x / CELL), Math.floor(z / CELL));
        const cell = grid.get(key);
        if (cell) cell.push(idx);
        else grid.set(key, [idx]);
      }
    }
  }
  const dir = new Int8Array(R.count);
  // vote per polyline over its own sample points (every ~3rd point)
  const votesR = new Float64Array(R.count);
  const votesL = new Float64Array(R.count);
  for (let a = 0; a < px.length; a += 3) {
    const i = pid[a];
    if (cls[i] === 0) continue; // motorways: one-way regardless
    const x = px[a];
    const z = pz[a];
    const dx = pdx[a];
    const dz = pdz[a];
    const cx = Math.floor(x / CELL);
    const cz = Math.floor(z / CELL);
    let best = -1;
    let bestD = Infinity;
    for (let gx = cx - 1; gx <= cx + 1; gx++) {
      for (let gz = cz - 1; gz <= cz + 1; gz++) {
        const cell = grid.get(cellKey(gx, gz));
        if (!cell) continue;
        for (let q = 0; q < cell.length; q++) {
          const b = cell[q];
          const j = pid[b];
          if (j === i || fam(j) !== fam(i)) continue;
          if (Math.abs(dx * pdx[b] + dz * pdz[b]) < 0.88) continue; // not parallel
          const ox = px[b] - x;
          const oz = pz[b] - z;
          const along = ox * dx + oz * dz;
          if (Math.abs(along) > 35) continue;
          const lat = Math.abs(-dz * ox + dx * oz);
          if (lat < 6 || lat > 150) continue;
          if (lat < bestD) {
            bestD = lat;
            best = b;
          }
        }
      }
    }
    if (best < 0) continue;
    const side = -dz * (px[best] - x) + dx * (pz[best] - z); // > 0: partner on the right
    if (side > 0) votesR[i]++;
    else votesL[i]++;
  }
  // motorways are one-way carriageways by definition (OSM semantics); others need a partner
  for (const i of cand) dir[i] = cls[i] === 0 || votesR[i] + votesL[i] > 0 ? 1 : 0;
  return dir;
}

/**
 * Drivable paths from the roads data (major classes only). Divided roads become one-way carriageways
 * (direction inferred, see inferTravelDirections), chained end-to-end so vehicles travel long distances;
 * tunnels, ramps and bridges over water (the landmark decks carry those) are skipped. Two-way roads yield
 * one path per direction with right-hand lanes.
 * @param {object} R roads data ({count, cls, start, length, xs, zs, isBridge?, isTunnel?, isLink?, lanes?, oneway?})
 * @param {{getHeight?: (x:number,z:number)=>number, isWater?: (x:number,z:number)=>boolean, maxClass?: number, minLength?: number}} [opts]
 */
export function roadDataPaths(R, { getHeight = () => 0, isWater = () => false, maxClass = 2, minLength = 250 } = {}) {
  const out = [];
  if (!R || !R.count || !R.xs) return out;
  const cls = classCodes(R);
  const wet = (i) => {
    const s = R.start[i];
    const e = s + R.length[i];
    for (let k = s; k < e; k++) if (isWater(R.xs[k], R.zs[k]) || getHeight(R.xs[k], R.zs[k]) < -0.5) return true;
    return false;
  };
  const cand = [];
  for (let i = 0; i < R.count; i++) {
    const c = cls[i];
    if (c > maxClass || R.length[i] < 2) continue;
    if (R.isTunnel?.[i] || R.isLink?.[i]) continue;
    if (R.isBridge?.[i] && wet(i)) continue;
    cand.push(i);
  }
  let dirs;
  if (R.oneway) {
    dirs = new Int8Array(R.count);
    for (const i of cand) dirs[i] = R.oneway[i] ? 1 : 0;
  } else {
    dirs = inferTravelDirections(R, cand, cls);
  }
  // oriented vertex accessors
  const first = (i) => (dirs[i] < 0 ? R.start[i] + R.length[i] - 1 : R.start[i]);
  const last = (i) => (dirs[i] < 0 ? R.start[i] : R.start[i] + R.length[i] - 1);
  const key = (k) => `${Math.round(R.xs[k])},${Math.round(R.zs[k])}`;
  const group = (i) => (cls[i] === 0 ? 0 : 1);
  const used = new Uint8Array(R.count);
  const push = (m, k, i) => {
    const a = m.get(k);
    if (a) a.push(i);
    else m.set(k, [i]);
  };

  // --- one-way chains (directed): continue while exactly one way leaves the end node and one arrives
  const startsAt = new Map();
  const endsAt = new Map();
  for (const i of cand) {
    if (!dirs[i]) continue;
    push(startsAt, `${group(i)}|${key(first(i))}`, i);
    push(endsAt, `${group(i)}|${key(last(i))}`, i);
  }
  const onlyOne = (arr) => (arr && arr.length === 1 ? arr[0] : -1);
  for (const i0 of cand) {
    if (used[i0] || !dirs[i0]) continue;
    let head = i0;
    const seen = new Set([head]);
    for (;;) {
      const p = onlyOne(endsAt.get(`${group(head)}|${key(first(head))}`));
      if (p < 0 || used[p] || seen.has(p) || onlyOne(startsAt.get(`${group(p)}|${key(last(p))}`)) !== head) break;
      seen.add(p);
      head = p;
    }
    const chain = [];
    let cur = head;
    while (cur >= 0 && !used[cur]) {
      used[cur] = 1;
      chain.push([cur, dirs[cur] < 0]);
      const nxt = onlyOne(startsAt.get(`${group(cur)}|${key(last(cur))}`));
      cur = nxt >= 0 && onlyOne(endsAt.get(`${group(nxt)}|${key(first(nxt))}`)) === cur ? nxt : -1;
    }
    emit(chain, true);
  }

  // --- two-way chains (undirected; continue through nodes where exactly two ways meet)
  const nodeWays = new Map();
  const vFirst = (i) => R.start[i];
  const vLast = (i) => R.start[i] + R.length[i] - 1;
  for (const i of cand) {
    if (dirs[i]) continue;
    push(nodeWays, `${group(i)}|${key(vFirst(i))}`, i);
    push(nodeWays, `${group(i)}|${key(vLast(i))}`, i);
  }
  for (const i0 of cand) {
    if (used[i0] || dirs[i0]) continue;
    used[i0] = 1;
    const list = [[i0, false]];
    const extend = (prepend) => {
      for (;;) {
        const [w, reversed] = prepend ? list[0] : list[list.length - 1];
        const endIdx = prepend ? (reversed ? vLast(w) : vFirst(w)) : reversed ? vFirst(w) : vLast(w);
        const ways = nodeWays.get(`${group(w)}|${key(endIdx)}`);
        if (!ways || ways.length !== 2) return;
        const o = ways[0] === w ? ways[1] : ways[0];
        if (used[o]) return;
        used[o] = 1;
        const oStartsHere = key(vFirst(o)) === key(endIdx);
        if (prepend) list.unshift([o, oStartsHere]);
        else list.push([o, !oStartsHere]);
      }
    };
    extend(false);
    extend(true);
    emit(list, false);
  }

  /** Builds the polyline of a chain (list of [way, reversed]) and pushes path(s). */
  function emit(chain, oneway) {
    const xs = [];
    const zs = [];
    let lanesSum = 0;
    let c0 = 9;
    for (const [w, reversed] of chain) {
      const s = R.start[w];
      const n = R.length[w];
      c0 = Math.min(c0, cls[w]);
      lanesSum += R.lanes ? R.lanes[w] : 0;
      for (let j = 0; j < n; j++) {
        const k = reversed ? s + n - 1 - j : s + j;
        const x = R.xs[k];
        const z = R.zs[k];
        const m = xs.length;
        if (m && Math.abs(xs[m - 1] - x) < 0.5 && Math.abs(zs[m - 1] - z) < 0.5) continue;
        xs.push(x);
        zs.push(z);
      }
    }
    if (xs.length < 2) return;
    let L = 0;
    for (let k = 1; k < xs.length; k++) L += Math.hypot(xs[k] - xs[k - 1], zs[k] - zs[k - 1]);
    if (L < minLength) return;
    const lanesData = lanesSum / chain.length;
    const defLanes = c0 === 0 ? 3 : 2;
    const make = (fx, fz, centred, lanes) => {
      const n = fx.length;
      const x = Float64Array.from(fx);
      const z = Float64Array.from(fz);
      const y = new Float64Array(n);
      for (let k = 0; k < n; k++) y[k] = getHeight(x[k], z[k]);
      return { x, y, z, speed: CLASS_SPEED[c0] ?? 14, lanes, laneWidth: 3.5, centred, cls: c0, bridge: false, name: '', ground: true };
    };
    if (oneway) {
      out.push(make(xs, zs, true, Math.max(1, Math.min(5, Math.round(lanesData) || defLanes))));
    } else {
      const per = Math.max(1, Math.min(3, Math.round((lanesData || defLanes) / 2)));
      out.push(make(xs, zs, false, per));
      out.push(make(xs.slice().reverse(), zs.slice().reverse(), false, per));
    }
  }
  return out;
}

/**
 * Splits paths longer than `maxLen` into near-equal pieces (vehicles loop within a piece; pieces are the
 * unit of camera-centred allocation).
 */
export function splitLongPaths(paths, maxLen = PIECE_MAX_LEN) {
  const out = [];
  for (const p of paths) {
    const n = p.x.length;
    const cum = new Float64Array(n);
    for (let k = 1; k < n; k++) cum[k] = cum[k - 1] + Math.hypot(p.x[k] - p.x[k - 1], p.z[k] - p.z[k - 1]);
    const L = cum[n - 1];
    const pieces = Math.max(1, Math.ceil(L / maxLen));
    if (pieces === 1) {
      out.push(p);
      continue;
    }
    const at = (sv, arr) => {
      let k = 1;
      while (k < n - 1 && cum[k] < sv) k++;
      const f = (sv - cum[k - 1]) / Math.max(1e-9, cum[k] - cum[k - 1]);
      return arr[k - 1] + (arr[k] - arr[k - 1]) * f;
    };
    for (let q = 0; q < pieces; q++) {
      const s0 = (L * q) / pieces;
      const s1 = (L * (q + 1)) / pieces;
      const xs = [at(s0, p.x)];
      const ys = [at(s0, p.y)];
      const zs = [at(s0, p.z)];
      for (let k = 0; k < n; k++) {
        if (cum[k] > s0 + 0.5 && cum[k] < s1 - 0.5) {
          xs.push(p.x[k]);
          ys.push(p.y[k]);
          zs.push(p.z[k]);
        }
      }
      xs.push(at(s1, p.x));
      ys.push(at(s1, p.y));
      zs.push(at(s1, p.z));
      out.push({ ...p, x: Float64Array.from(xs), y: Float64Array.from(ys), z: Float64Array.from(zs) });
    }
  }
  return out;
}

/**
 * Resamples every path uniformly (≈ `step` m) and packs x, y, z into an RGBA float array (texture rows
 * of `width` texels). Ground paths get `lift` added (vehicle origin = road surface).
 * @returns {{data: Float32Array, width: number, height: number, entries: Array<object>}}
 */
export function packPaths(paths, { step = 10, width = 1024, getHeight = null, lift = 0.12 } = {}) {
  const entries = [];
  let total = 0;
  const seglen = (p, k) => {
    const dx = p.x[k + 1] - p.x[k];
    const dz = p.z[k + 1] - p.z[k];
    return Math.sqrt(dx * dx + dz * dz);
  };
  for (const p of paths) {
    let L = 0;
    for (let k = 0; k < p.x.length - 1; k++) L += seglen(p, k);
    if (!(L > 20)) continue;
    const count = Math.max(2, Math.ceil(L / step) + 1);
    entries.push({ path: p, start: total, count, step: L / (count - 1), length: L });
    total += count;
  }
  const height = Math.max(1, Math.ceil(total / width));
  const data = new Float32Array(width * height * 4);
  for (const e of entries) {
    const p = e.path;
    let seg = 0;
    let segStart = 0;
    let segLen = seglen(p, 0);
    for (let i = 0; i < e.count; i++) {
      const s = Math.min(i * e.step, e.length);
      while (seg < p.x.length - 2 && s > segStart + segLen) {
        segStart += segLen;
        seg++;
        segLen = seglen(p, seg);
      }
      const f = segLen > 1e-9 ? Math.min(1, Math.max(0, (s - segStart) / segLen)) : 0;
      const x = p.x[seg] + (p.x[seg + 1] - p.x[seg]) * f;
      const z = p.z[seg] + (p.z[seg + 1] - p.z[seg]) * f;
      let y = p.y[seg] + (p.y[seg + 1] - p.y[seg]) * f;
      if (p.ground && getHeight) y = getHeight(x, z);
      if (p.ground) y += lift;
      const o = (e.start + i) * 4;
      data[o] = x;
      data[o + 1] = y;
      data[o + 2] = z;
      data[o + 3] = s;
    }
    delete e.path;
    e.speed = p.speed;
    e.lanes = p.lanes;
    e.laneWidth = p.laneWidth;
    e.centred = p.centred;
    e.cls = p.cls;
    e.bridge = p.bridge;
    e.name = p.name;
    // coarse samples (every ~200 m) for camera-distance queries
    const every = Math.max(1, Math.round(200 / e.step));
    const samp = [];
    for (let i = 0; i < e.count; i += every) samp.push(data[(e.start + i) * 4], data[(e.start + i) * 4 + 2]);
    samp.push(data[(e.start + e.count - 1) * 4], data[(e.start + e.count - 1) * 4 + 2]);
    e.samples = Float32Array.from(samp);
  }
  entries.forEach((e, i) => (e.index = i));
  return { data, width, height, entries };
}

// realistic paint mix (white, black, greys, silver, blue, red, others)
const PAINT = [
  [0xf1f1ee, 23], [0x1a1b1d, 19], [0x6d7176, 14], [0xb8bcc0, 13], [0x24457a, 8], [0x8e1b1b, 8],
  [0x3d4a3a, 2], [0xc9b99a, 2], [0x5b2b2b, 2], [0xd8c24a, 1], [0x2f6e9a, 3], [0x7a7f86, 5],
];
const PAINT_TOTAL = PAINT.reduce((a, [, w]) => a + w, 0);

/**
 * The fixed vehicles of one packed path (deterministic per path index + seed). Per vehicle (4 floats each):
 *   path: (start texel, sample count, step m, length m)
 *   car:  (s0 m, speed m/s, lateral offset m, rank 0..1 — hidden when rank > density)
 *   look: (r, g, b, type 0 car / 1 truck)
 */
export function pieceVehicles(e, seed = 7, srgbToLinear = (c) => c) {
  const rnd = mulberry32((seed * 7919 + e.index * 104729) >>> 0);
  const perKm = e.bridge ? BRIDGE_PER_KM : CLASS_PER_KM[e.cls] ?? 6;
  const x = (e.length / 1000) * perKm;
  const n = Math.floor(x) + (rnd() < x - Math.floor(x) ? 1 : 0);
  const path = new Float32Array(n * 4);
  const car = new Float32Array(n * 4);
  const look = new Float32Array(n * 4);
  const lanes = Math.max(1, e.lanes);
  const loopLen = e.length + LOOP_GAP;
  const truckP = e.bridge ? 0.06 : e.cls === 0 ? 0.13 : e.cls === 1 ? 0.07 : 0.03;
  // per-lane speeds (outer lanes a little slower), shared by every vehicle in the lane → no overtaking
  const laneSpeed = [];
  for (let k = 0; k < lanes; k++) laneSpeed.push(e.speed * (0.9 + 0.2 * (lanes > 1 ? k / (lanes - 1) : 0.5)) * (0.95 + 0.1 * rnd()));
  const perLane = new Array(lanes).fill(0);
  for (let j = 0; j < n; j++) perLane[j % lanes]++;
  let v = 0;
  for (let k = 0; k < lanes; k++) {
    const m = perLane[k];
    const phase = rnd();
    for (let j = 0; j < m; j++) {
      const o = v * 4;
      path[o] = e.start;
      path[o + 1] = e.count;
      path[o + 2] = e.step;
      path[o + 3] = e.length;
      car[o] = ((j + phase + (rnd() - 0.5) * 0.5) / m) * loopLen;
      car[o + 1] = laneSpeed[k];
      // lane centre offset (m, + = right of travel): centred carriageway or right of a two-way centreline
      const lw = e.laneWidth;
      car[o + 2] = e.centred ? (k - (lanes - 1) / 2) * lw : (k + 0.5) * lw;
      car[o + 3] = rnd();
      let r = rnd() * PAINT_TOTAL;
      let hex = PAINT[0][0];
      for (const [h, w] of PAINT) {
        r -= w;
        if (r <= 0) {
          hex = h;
          break;
        }
      }
      look[o] = srgbToLinear(((hex >> 16) & 255) / 255);
      look[o + 1] = srgbToLinear(((hex >> 8) & 255) / 255);
      look[o + 2] = srgbToLinear((hex & 255) / 255);
      look[o + 3] = rnd() < truckP ? 1 : 0;
      v++;
    }
  }
  // order by rank: any prefix is a uniform random subset (partial pieces, density culling)
  const idx = Array.from({ length: n }, (_, i) => i).sort((a, b) => car[a * 4 + 3] - car[b * 4 + 3]);
  const reorder = (arr) => {
    const out = new Float32Array(arr.length);
    idx.forEach((from, to) => out.set(arr.subarray(from * 4, from * 4 + 4), to * 4));
    return out;
  };
  return { n, path: reorder(path), car: reorder(car), look: reorder(look) };
}

/**
 * Camera-centred vehicle allocation: every path piece has a fixed set of vehicles; the pieces nearest the
 * camera (bridges count as 40 % nearer — they're seen from afar) are active until the budget is full.
 * Re-selects only after the camera moved `moveThreshold` m, so vehicles near the player never pop; only
 * the farthest pieces come and go.
 */
export function createVehicleSelector(pack, { budget = 3000, seed = 7, srgbToLinear = (c) => c, moveThreshold = 500 } = {}) {
  const E = pack.entries;
  const cache = new Array(E.length);
  const dist = new Float64Array(E.length);
  const order = E.map((_, i) => i);
  const sel = {
    budget,
    path: new Float32Array(budget * 4),
    car: new Float32Array(budget * 4),
    look: new Float32Array(budget * 4),
    count: 0,
    pieces: 0,
    lastX: NaN,
    lastZ: NaN,
    /** Re-selects around (x, z) if the camera moved enough (or `force`). Returns true when changed. */
    update(x, z, force = false) {
      if (!force && Math.hypot(x - sel.lastX, z - sel.lastZ) < moveThreshold) return false;
      sel.lastX = x;
      sel.lastZ = z;
      for (let i = 0; i < E.length; i++) {
        const sm = E[i].samples;
        let d = Infinity;
        for (let k = 0; k < sm.length; k += 2) {
          const dx = sm[k] - x;
          const dz = sm[k + 1] - z;
          const q = dx * dx + dz * dz;
          if (q < d) d = q;
        }
        dist[i] = Math.sqrt(d) * (E[i].bridge ? 0.6 : 1);
      }
      order.sort((a, b) => dist[a] - dist[b]);
      let n = 0;
      let pieces = 0;
      for (const i of order) {
        const v = cache[i] ?? (cache[i] = pieceVehicles(E[i], seed, srgbToLinear));
        // the last piece may be taken partially (vehicles are rank-ordered: a prefix is a uniform subset)
        const take = Math.min(v.n, budget - n);
        if (take <= 0) break;
        sel.path.set(v.path.subarray(0, take * 4), n * 4);
        sel.car.set(v.car.subarray(0, take * 4), n * 4);
        sel.look.set(v.look.subarray(0, take * 4), n * 4);
        n += take;
        pieces++;
      }
      sel.count = n;
      sel.pieces = pieces;
      return true;
    },
  };
  return sel;
}

/** One-shot allocation around (x, z) (tests / tools): { count, path, car, look }. */
export function allocateVehicles(pack, { budget = 3000, seed = 7, srgbToLinear, x = 0, z = 0 } = {}) {
  const sel = createVehicleSelector(pack, { budget, seed, srgbToLinear });
  sel.update(x, z, true);
  return { count: sel.count, path: sel.path, car: sel.car, look: sel.look };
}

/**
 * CPU mirror of the GPU vehicle placement (tests / debugging): position of vehicle i at drive time d.
 * Writes x, y, z, dirX, dirZ, s, visible (0/1 ignoring density) into `out`.
 */
export function vehicleAt(pack, alloc, i, drive, out = {}) {
  const o = i * 4;
  const start = alloc.path[o];
  const count = alloc.path[o + 1];
  const step = alloc.path[o + 2];
  const L = alloc.path[o + 3];
  const loop = L + LOOP_GAP;
  let s = (alloc.car[o] + alloc.car[o + 1] * drive) % loop;
  if (s < 0) s += loop;
  out.visible = s <= L ? 1 : 0;
  s = Math.min(s, L);
  const fi = s / step;
  const i0 = Math.min(Math.floor(fi), count - 2);
  const f = fi - i0;
  const a = (start + i0) * 4;
  const b = a + 4;
  const D = pack.data;
  let dx = D[b] - D[a];
  let dz = D[b + 2] - D[a + 2];
  const l = Math.hypot(dx, dz) || 1;
  dx /= l;
  dz /= l;
  const off = alloc.car[o + 2];
  // right of travel = (-dz, dx)
  out.x = D[a] + (D[b] - D[a]) * f - dz * off;
  out.z = D[a + 2] + (D[b + 2] - D[a + 2]) * f + dx * off;
  out.y = D[a + 1] + (D[b + 1] - D[a + 1]) * f;
  out.dirX = dx;
  out.dirZ = dz;
  out.s = s;
  return out;
}

const DENSITY_TABLE = [[0, 0.14], [4.5, 0.1], [6, 0.45], [7.5, 1], [9.5, 0.82], [12, 0.72], [15.5, 0.9], [17.5, 1], [19.5, 0.75], [22, 0.45], [24, 0.14]];
const SPEED_TABLE = [[0, 1], [6.5, 1], [8, 0.55], [9.5, 0.85], [15.5, 0.9], [17.5, 0.55], [19, 0.85], [20, 1], [24, 1]];
function lookup(T, h) {
  h = ((h % 24) + 24) % 24;
  for (let i = 1; i < T.length; i++) if (h <= T[i][0]) return T[i - 1][1] + ((T[i][1] - T[i - 1][1]) * (h - T[i - 1][0])) / (T[i][0] - T[i - 1][0]);
  return T[T.length - 1][1];
}

/** Share of vehicles on the road by local hour (night ≈ 12 %, rush hours 100 %). */
export function roadDensity(h) {
  return lookup(DENSITY_TABLE, h);
}

/** Speed factor by local hour: rush-hour crawl on the bridges and freeways. */
export function roadSpeedFactor(h) {
  return lookup(SPEED_TABLE, h);
}
