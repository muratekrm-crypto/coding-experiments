// Road network for GPU-animated traffic (pure logic, no three.js — unit tested in Node).
//
// Builds directed "chains" (long continuous carriageways) from the data agent's roads.bin:
//   • freeways (motorway), trunk and primary roads; links (ramps), tunnels and service roads skipped
//   • one-way flags respected (1 = along the polyline, 2 = against it); two-way roads give one
//     chain per direction, lanes on the right-hand side of the centreline
//   • bridges over WATER are dropped from the road data and replaced by the landmark agent's
//     bridgePaths lanes (exact deck heights), spliced onto the approach roads when they line up
//   • bridges over land (overpasses) run straight between their ends (as the city draws them)
// Every chain is resampled at a uniform STEP so the vertex shader finds a car's position with two
// texel fetches. Heights: terrain + the city's road lift (+ a small margin).

export const STEP = 12; // m between chain samples
/** Road lift above the terrain sample per class (matches the city's ribbons) + 0.08 m margin. */
const LIFT = [0.63, 0.58, 0.53];
/** Default lane counts / widths / speeds per class (0 motorway, 1 trunk, 2 primary). */
export const CLASS_INFO = Object.freeze([
  { laneWidth: 3.6, speed: 27, density: 1 / 55 }, // cars per lane-metre at peak
  { laneWidth: 3.5, speed: 20, density: 1 / 60 },
  { laneWidth: 3.3, speed: 12, density: 1 / 75 },
]);

const key = (x, z) => `${Math.round(x * 4)},${Math.round(z * 4)}`;

/**
 * @typedef {object} Chain
 * @property {number} start   first sample index in `data` (texels)
 * @property {number} count   samples (≥ 2), spaced exactly `step` apart
 * @property {number} step    sample spacing, m
 * @property {number} length  m ((count − 1) × step)
 * @property {number} lanes   lanes in this direction
 * @property {number} laneWidth
 * @property {boolean} centred  true: lanes centred on the line (one-way carriageway / bridge lane);
 *                             false: two-way road, lanes to the right of the centreline
 * @property {number} cls     0 motorway, 1 trunk, 2 primary
 * @property {number} speed   m/s
 * @property {boolean} openStart / openEnd  the chain continues (no fade needed) at that end
 * @property {string} [bridge] bridgePaths key when it carries a landmark bridge
 * @property {number} cx, cz, r  bounding circle
 */

/**
 * Builds the traffic network.
 * @param {object} roads loadRoads() output (src/data/roads.js)
 * @param {object} o
 * @param {(x:number,z:number)=>number} o.heightAt terrain height (m MSL)
 * @param {(x:number,z:number)=>boolean} [o.isWater]
 * @param {Record<string, {lanes:Array<Array<{x:number,y:number,z:number}>>, lanesPerDirection?:number, laneWidth?:number, speedKmh?:number}>} [o.bridgePaths]
 * @param {number[]} [o.classes=[0,1,2]]
 * @returns {{ chains: Chain[], data: Float32Array, samples: number, stats: object }}
 */
export function buildRoadNetwork(roads, opts = {}) {
  const job = buildRoadNetworkJob(roads, opts);
  for (;;) {
    const r = job.next();
    if (r.done) return r.value;
  }
}

/**
 * Time-sliceable version of buildRoadNetwork(): a generator that yields after every small batch of
 * work (≈ 500–4000 edges / candidates, one bridge lane or 1200 height samples: ≤ ~2–3 ms per step
 * warm in Node, most well under 1 ms); its return value is the network. Drive it with next() under
 * a per-frame budget. Each yield carries a phase label ('p1-roads' … 'p5-copy') for profiling.
 */
export function* buildRoadNetworkJob(roads, { heightAt, isWater = () => false, bridgePaths = {}, classes = [0, 1, 2] } = {}) {
  const t0 = typeof performance !== 'undefined' ? performance.now() : 0;
  let work = 0;
  const want = new Uint8Array(8);
  for (const c of classes) want[c] = 1;
  const stats = { edges: 0, waterBridgesDropped: 0, chains: 0, spliced: 0, bridgeChains: 0 };

  // ---- 1. directed edges -----------------------------------------------------------------
  /** @type {{id:number, poly:number, rev:boolean, cls:number, lanes:number, twoWay:boolean, bridge:boolean, x0:number,z0:number,x1:number,z1:number, h0:number,h1:number}[]} */
  const edges = [];
  for (let i = 0; i < roads.count; i++) {
    if ((i & 511) === 0) yield 'p1-roads';
    const cls = roads.cls[i];
    if (cls > 2 || !want[cls] || roads.isLink[i] || roads.isTunnel[i]) continue;
    const s = roads.start[i];
    const n = roads.length[i];
    if (n < 2) continue;
    const bridge = !!roads.isBridge[i];
    if (bridge) {
      // long spans over water are the landmark bridges (replaced by bridgePaths); short creek and
      // channel crossings stay (straight deck between their ends)
      let wet = 0;
      for (let k = 1; k < n; k++) {
        const ax = roads.xs[s + k - 1];
        const az = roads.zs[s + k - 1];
        const bx = roads.xs[s + k];
        const bz = roads.zs[s + k];
        const L = Math.hypot(bx - ax, bz - az);
        const M = Math.max(1, Math.round(L / 25));
        for (let m = 0; m < M; m++) if (isWater(ax + ((bx - ax) * (m + 0.5)) / M, az + ((bz - az) * (m + 0.5)) / M)) wet += L / M;
      }
      if (wet > 250) {
        stats.waterBridgesDropped++;
        continue;
      }
    }
    const ow = roads.oneway[i];
    const total = Math.max(1, roads.lanes[i] || (cls === 0 ? 3 : 2));
    const base = { poly: i, cls, bridge, twoWay: ow === 0 };
    const x0 = roads.xs[s];
    const z0 = roads.zs[s];
    const x1 = roads.xs[s + n - 1];
    const z1 = roads.zs[s + n - 1];
    if (ow === 0) {
      const per = Math.max(1, Math.round(total / 2));
      edges.push({ ...base, rev: false, lanes: per, x0, z0, x1, z1 });
      edges.push({ ...base, rev: true, lanes: per, x0: x1, z0: z1, x1: x0, z1: z0 });
    } else {
      const rev = ow === 2;
      edges.push({ ...base, rev, lanes: total, x0: rev ? x1 : x0, z0: rev ? z1 : z0, x1: rev ? x0 : x1, z1: rev ? z0 : z1 });
    }
  }
  for (let i = 0; i < edges.length; i++) edges[i].id = i;
  stats.edges = edges.length;
  yield 'p1-end';

  // edge geometry accessor (directed vertex list)
  const vert = (e, k, out) => {
    const s = roads.start[e.poly];
    const n = roads.length[e.poly];
    const j = e.rev ? n - 1 - k : k;
    out.x = roads.xs[s + j];
    out.z = roads.zs[s + j];
    return out;
  };
  const nVert = (e) => roads.length[e.poly];
  const tmpA = {};
  const tmpB = {};
  const dirOut = { x: 0, z: 0 };
  /** Unit direction at the start / end of an edge (into dirOut). */
  const dirAt = (e, atEnd) => {
    const n = nVert(e);
    if (atEnd) {
      vert(e, n - 2, tmpA);
      vert(e, n - 1, tmpB);
    } else {
      vert(e, 0, tmpA);
      vert(e, 1, tmpB);
    }
    const dx = tmpB.x - tmpA.x;
    const dz = tmpB.z - tmpA.z;
    const L = Math.hypot(dx, dz) || 1;
    dirOut.x = dx / L;
    dirOut.z = dz / L;
    return dirOut;
  };

  // ---- 2. chain edges end-to-start (best-aligned successor, mutual exclusivity) -------------
  const byStart = new Map();
  for (let i = 0; i < edges.length; i++) {
    if ((i & 1023) === 1023) yield 'p2-map';
    const e = edges[i];
    const k = key(e.x0, e.z0);
    let list = byStart.get(k);
    if (!list) byStart.set(k, (list = []));
    list.push(e);
  }
  const next = new Int32Array(edges.length).fill(-1);
  const prev = new Int32Array(edges.length).fill(-1);
  // candidates (typed arrays), then a counting sort on the quantised alignment (O(n), sliceable)
  // so the straightest continuations win
  let nCand = 0;
  let cDot = new Float64Array(1024);
  let cA = new Int32Array(1024);
  let cB = new Int32Array(1024);
  for (let i = 0; i < edges.length; i++) {
    if ((i & 1023) === 1023) yield 'p2-cand';
    const e = edges[i];
    const list = byStart.get(key(e.x1, e.z1));
    if (!list) continue;
    const d = dirAt(e, true);
    const ax = d.x;
    const az = d.z;
    for (let j = 0; j < list.length; j++) {
      const f = list[j];
      if (f.poly === e.poly) continue; // the reverse twin of a two-way road
      if (f.cls !== e.cls && Math.abs(f.cls - e.cls) > 1) continue;
      if (f.twoWay !== e.twoWay) continue;
      const b = dirAt(f, false);
      const dot = ax * b.x + az * b.z;
      if (dot <= 0.7) continue;
      if (nCand === cDot.length) {
        const grow = (A, T) => {
          const n = new T(A.length * 2);
          n.set(A);
          return n;
        };
        cDot = grow(cDot, Float64Array);
        cA = grow(cA, Int32Array);
        cB = grow(cB, Int32Array);
      }
      cDot[nCand] = dot;
      cA[nCand] = e.id;
      cB[nCand] = f.id;
      nCand++;
    }
  }
  const BUCKETS = 4096; // dot in (0.7, 1] → bucket (best first)
  const bucketOf = (dot) => Math.min(BUCKETS - 1, Math.max(0, Math.floor(((1 - dot) / 0.3) * BUCKETS)));
  const bStart = new Int32Array(BUCKETS + 1);
  for (let i = 0; i < nCand; i++) bStart[bucketOf(cDot[i]) + 1]++;
  for (let b = 0; b < BUCKETS; b++) bStart[b + 1] += bStart[b];
  const order = new Int32Array(nCand);
  const fill = bStart.slice(0, BUCKETS);
  for (let i = 0; i < nCand; i++) order[fill[bucketOf(cDot[i])]++] = i; // stable within a bucket
  yield 'p2-sort';
  for (let r = 0; r < nCand; r++) {
    if ((r & 4095) === 4095) yield 'p2-assign';
    const i = order[r];
    const a = cA[i];
    const b = cB[i];
    if (next[a] >= 0 || prev[b] >= 0) continue;
    next[a] = b;
    prev[b] = a;
  }
  yield 'p2-end';

  // ---- 3. walk chains, resample ------------------------------------------------------------
  const out = []; // flat x, y, z, h per sample (later Float32Array)
  const chains = [];
  const visited = new Uint8Array(edges.length);
  const pts = []; // scratch: x, y, z of the dense polyline
  const ground = (x, z, cls) => {
    work++;
    return heightAt(x, z) + LIFT[cls];
  };

  const p = { x: 0, z: 0 }; // scratch vertex (no per-edge garbage: fewer GC pauses mid-build)
  let ys = new Float64Array(256);
  let cum = new Float64Array(256);
  function appendEdge(e, first) {
    const n = nVert(e);
    // per-vertex heights; land bridges straight between their ends (never under the ground)
    if (n > ys.length) {
      ys = new Float64Array(n * 2);
      cum = new Float64Array(n * 2);
    }
    let len = 0;
    for (let k = 0; k < n; k++) {
      vert(e, k, p);
      ys[k] = ground(p.x, p.z, e.cls);
      if (k) {
        vert(e, k - 1, tmpA);
        len += Math.hypot(p.x - tmpA.x, p.z - tmpA.z);
      }
      cum[k] = len;
    }
    const yA = ys[0];
    const yB = ys[n - 1];
    for (let k = first ? 0 : 1; k < n; k++) {
      vert(e, k, p);
      // densify long segments so the terrain is followed (≤ STEP)
      if (k > 0) {
        vert(e, k - 1, tmpA);
        const L = Math.hypot(p.x - tmpA.x, p.z - tmpA.z);
        const m = Math.ceil(L / (STEP * 0.5)); // ≤ 6 m chords follow the terrain closely
        for (let j = 1; j < m; j++) {
          const x = tmpA.x + ((p.x - tmpA.x) * j) / m;
          const z = tmpA.z + ((p.z - tmpA.z) * j) / m;
          let y = ground(x, z, e.cls);
          if (e.bridge) y = Math.max(y, yA + ((yB - yA) * (cum[k - 1] + (L * j) / m)) / (len || 1));
          pts.push(x, y, z);
        }
      }
      let y = ys[k];
      if (e.bridge) y = Math.max(y, yA + ((yB - yA) * cum[k]) / (len || 1));
      pts.push(p.x, y, p.z);
    }
  }

  /** Resamples pts (x,y,z) at STEP into `out` and registers a chain. */
  function emit(info) {
    const n = pts.length / 3;
    if (n < 2) return null;
    let L = 0;
    for (let i = 1; i < n; i++) L += Math.hypot(pts[i * 3] - pts[i * 3 - 3], pts[i * 3 + 2] - pts[i * 3 - 1]);
    if (L < STEP * 3) return null;
    const count = Math.max(2, Math.round(L / STEP) + 1);
    const step = L / (count - 1);
    const start = out.length / 4;
    let seg = 1;
    let segS0 = 0;
    let segL = Math.hypot(pts[3] - pts[0], pts[5] - pts[2]);
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (let k = 0; k < count; k++) {
      const s = Math.min(L, k * step);
      while (seg < n - 1 && segS0 + segL < s) {
        segS0 += segL;
        seg++;
        segL = Math.hypot(pts[seg * 3] - pts[seg * 3 - 3], pts[seg * 3 + 2] - pts[seg * 3 - 1]);
      }
      const f = segL > 0 ? Math.min(1, Math.max(0, (s - segS0) / segL)) : 0;
      const a = (seg - 1) * 3;
      const x = pts[a] + (pts[a + 3] - pts[a]) * f;
      const y = pts[a + 1] + (pts[a + 4] - pts[a + 1]) * f;
      const z = pts[a + 2] + (pts[a + 5] - pts[a + 2]) * f;
      out.push(x, y, z, 0);
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (z < minZ) minZ = z;
      if (z > maxZ) maxZ = z;
    }
    // headings (radians, 0 = north, unwrapped) from central differences
    let prevH = 0;
    for (let k = 0; k < count; k++) {
      const a = start + Math.max(0, k - 1);
      const b = start + Math.min(count - 1, k + 1);
      let h = Math.atan2(out[b * 4] - out[a * 4], -(out[b * 4 + 2] - out[a * 4 + 2]));
      if (k) {
        while (h - prevH > Math.PI) h -= 2 * Math.PI;
        while (h - prevH < -Math.PI) h += 2 * Math.PI;
      }
      out[(start + k) * 4 + 3] = h;
      prevH = h;
    }
    const chain = {
      start,
      count,
      step,
      length: step * (count - 1),
      openStart: false,
      openEnd: false,
      cx: (minX + maxX) / 2,
      cz: (minZ + maxZ) / 2,
      r: Math.hypot(maxX - minX, maxZ - minZ) / 2,
      ...info,
    };
    chains.push(chain);
    return chain;
  }

  function* walk(first) {
    pts.length = 0;
    let e = edges[first];
    let lanesAcc = 0;
    let lenAcc = 0;
    const startEdge = e;
    let last = e;
    let isFirst = true;
    for (;;) {
      visited[e.id] = 1;
      appendEdge(e, isFirst);
      isFirst = false;
      if (work > 1200) {
        work = 0;
        yield 'p3-walk';
      }
      const len = Math.hypot(e.x1 - e.x0, e.z1 - e.z0);
      lanesAcc += e.lanes * len;
      lenAcc += len;
      last = e;
      const nx = next[e.id];
      if (nx < 0 || visited[nx]) break;
      e = edges[nx];
    }
    const lanes = Math.max(1, Math.min(6, Math.round(lanesAcc / Math.max(lenAcc, 1))));
    const c = emit({ lanes, laneWidth: CLASS_INFO[startEdge.cls].laneWidth, centred: !startEdge.twoWay, cls: startEdge.cls, speed: CLASS_INFO[startEdge.cls].speed });
    if (c) {
      c.openStart = prev[startEdge.id] >= 0;
      c.openEnd = next[last.id] >= 0;
      c.x0 = startEdge.x0;
      c.z0 = startEdge.z0;
      c.x1 = last.x1;
      c.z1 = last.z1;
    }
  }
  for (let i = 0; i < edges.length; i++) {
    if ((i & 2047) === 2047) yield 'p3-loop';
    const e = edges[i];
    if (!visited[e.id] && prev[e.id] < 0) yield* walk(e.id);
  }
  for (let i = 0; i < edges.length; i++) {
    if ((i & 2047) === 2047) yield 'p3-cycles';
    if (!visited[i]) yield* walk(i); // cycles
  }
  yield 'p3-end';

  // ---- 4. landmark bridges (exact deck heights), spliced to the approaches -----------------
  for (const [name, bp] of Object.entries(bridgePaths ?? {})) {
    const lanesList = bp?.lanes;
    if (!Array.isArray(lanesList)) continue;
    for (const lane of lanesList) {
      if (!Array.isArray(lane) || lane.length < 2) continue;
      if (!lane.every((p) => Number.isFinite(p?.x) && Number.isFinite(p?.y) && Number.isFinite(p?.z))) continue;
      pts.length = 0;
      const a = lane[0];
      const b = lane[lane.length - 1];
      const d0x = lane[1].x - a.x;
      const d0z = lane[1].z - a.z;
      const d1x = b.x - lane[lane.length - 2].x;
      const d1z = b.z - lane[lane.length - 2].z;
      // approach chain ending near the bridge start, departure chain starting near its end
      const before = bestChain(chains, a.x, a.z, d0x, d0z, true);
      const after = bestChain(chains, b.x, b.z, d1x, d1z, false);
      if (before) copyChain(before, pts);
      for (const p of lane) pts.push(p.x, p.y, p.z);
      if (after) copyChain(after, pts);
      const info = {
        lanes: Math.max(1, Math.min(6, bp.lanesPerDirection ?? 3)),
        laneWidth: bp.laneWidth ?? 3.6,
        centred: true,
        cls: 0,
        speed: bp.speedKmh ? bp.speedKmh / 3.6 : 22,
        bridge: name,
      };
      const c = emit(info);
      if (!c) continue;
      stats.bridgeChains++;
      c.openStart = before ? before.openStart : false;
      c.openEnd = after ? after.openEnd : false;
      for (const used of [before, after]) {
        if (!used) continue;
        used.dead = true; // replaced by the spliced chain
        stats.spliced++;
      }
      yield 'p4-lane';
    }
  }
  const live = chains.filter((c) => !c.dead);
  // compact the sample buffer (spliced-away chains removed)
  let total = 0;
  for (const c of live) total += c.count;
  const data = new Float32Array(total * 4);
  let o = 0;
  let copied = 0;
  for (const c of live) {
    const src = c.start * 4;
    const n = c.count * 4;
    const dst = o * 4;
    for (let k = 0; k < n; k++) data[dst + k] = out[src + k];
    c.start = o;
    o += c.count;
    copied += n;
    if (copied > 30000) {
      copied = 0;
      yield 'p5-copy';
    }
  }
  stats.chains = live.length;
  stats.samples = total;
  stats.ms = typeof performance !== 'undefined' ? Math.round(performance.now() - t0) : 0;
  return { chains: live, data, samples: total, stats };

  function copyChain(c, into) {
    for (let k = 0; k < c.count; k++) into.push(out[(c.start + k) * 4], out[(c.start + k) * 4 + 1], out[(c.start + k) * 4 + 2]);
  }
}

/** Chain whose END (atEnd) / START lies within 300 m of (x, z) and points along (dx, dz). */
function bestChain(chains, x, z, dx, dz, atEnd) {
  const L = Math.hypot(dx, dz) || 1;
  dx /= L;
  dz /= L;
  let best = null;
  let bd = 300;
  for (const c of chains) {
    if (c.dead || c.bridge || c.cls > 1 || c.x0 === undefined) continue;
    const ex = atEnd ? c.x1 : c.x0;
    const ez = atEnd ? c.z1 : c.z0;
    const d = Math.hypot(ex - x, ez - z);
    if (d >= bd) continue;
    // direction from the chain end to the bridge start must agree with the bridge direction
    const cdx = atEnd ? x - ex : ex - x;
    const cdz = atEnd ? z - ez : ez - z;
    const cl = Math.hypot(cdx, cdz);
    if (cl > 30 && (cdx * dx + cdz * dz) / cl < 0.5) continue;
    best = c;
    bd = d;
  }
  return best;
}

/**
 * CPU reference of the vertex-shader car placement (tests + debugging).
 * @param {Float32Array} data network samples (x, y, z, heading)
 * @param {Chain} c
 * @param {{phase:number, speed:number, offset:number}} car
 * @param {number} s0 window start (m along the chain)
 * @param {number} W window length (m)
 * @param {number} t ambient clock (s)
 */
export function carPose(data, c, car, s0, W, t, out = {}) {
  const u = car.phase + car.speed * t - s0;
  const s = s0 + (((u % W) + W) % W);
  const f = Math.min(c.count - 1.0001, s / c.step);
  const i = Math.floor(f);
  const fr = f - i;
  const a = (c.start + i) * 4;
  const b = a + 4;
  const h = data[a + 3] + (data[b + 3] - data[a + 3]) * fr;
  const rx = Math.cos(h);
  const rz = Math.sin(h);
  out.s = s;
  out.x = data[a] + (data[b] - data[a]) * fr + rx * car.offset;
  out.y = data[a + 1] + (data[b + 1] - data[a + 1]) * fr;
  out.z = data[a + 2] + (data[b + 2] - data[a + 2]) * fr + rz * car.offset;
  out.heading = ((h * 180) / Math.PI + 360) % 360;
  return out;
}
