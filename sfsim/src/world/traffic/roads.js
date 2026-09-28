// I — road traffic. Routes are chains of A2's major-road graph edges (motorway … tertiary + links) and E's bridge
// lane paths. Cars are *stateless streams*: car k of a lane sits at s = (offset_k + v·t) mod L, so nothing is
// simulated off screen; each frame only the route chunks near the camera (and in the frustum) are expanded
// into instances (nearest first, capped). Lamps share the car instance matrices (zero CPU).
import * as THREE from 'three';
import { carGeometry, heavyGeometry, CAR_LAMPS, HEAVY_LAMPS } from './vehicles.js';
import { createLampRig } from './lights.js';

// route classes: 0 motorway 1 trunk 2 primary 3 secondary 4 tertiary 5 link 6 bridge (E lanes)
const SPEED = [29, 23, 15, 13, 11, 17, 22];
const SPACING = [46, 58, 72, 92, 135, 105, 36];
const HEAVY_P = [0.09, 0.07, 0.05, 0.035, 0.02, 0.05, 0.08];
const RADIUS = [5200, 4500, 3000, 2300, 1500, 2600, 7000];   // at traffic = 1 (scaled by quality)
const NIGHT_RADIUS = [1.7, 1.5, 1.2, 1, 1, 1.2, 1.5];
const SEG = 24;          // max resampled segment length (m)
const CHUNK = 320;       // route chunk length (m)
const CELL = 1000;       // chunk grid cell (m)
const FADE = 45;         // fade in/out at non-looping route ends (m)

// Sunday traffic profile (local hours → relative density)
const TOD = [[0, 0.3], [3, 0.12], [5.5, 0.12], [7, 0.3], [9, 0.6], [11, 0.85], [13, 1], [17, 1], [19, 0.85], [21, 0.6], [23, 0.38], [24, 0.3]];
export function trafficDensity(h) {
  h = ((h % 24) + 24) % 24;
  for (let i = 1; i < TOD.length; i++) if (h <= TOD[i][0]) { const [h0, a] = TOD[i - 1], [h1, b] = TOD[i]; return a + ((b - a) * (h - h0)) / (h1 - h0); }
  return 0.3;
}

// linear car colours (white, black, greys, silver, blue, red, others)
const CAR_COLORS = [[0.78, 0.78, 0.76], [0.8, 0.8, 0.8], [0.72, 0.73, 0.74], [0.03, 0.03, 0.035], [0.025, 0.028, 0.03], [0.05, 0.05, 0.055], [0.16, 0.165, 0.17], [0.2, 0.2, 0.21],
  [0.42, 0.43, 0.45], [0.5, 0.5, 0.52], [0.05, 0.1, 0.3], [0.02, 0.05, 0.16], [0.45, 0.035, 0.03], [0.25, 0.02, 0.02], [0.1, 0.16, 0.12], [0.35, 0.28, 0.2]];
const HEAVY_COLORS = [[0.8, 0.8, 0.78], [0.82, 0.82, 0.8], [0.75, 0.76, 0.76], [0.55, 0.08, 0.06], [0.1, 0.2, 0.45], [0.6, 0.45, 0.1], [0.3, 0.3, 0.3], [0.1, 0.3, 0.12]];

function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; }; }

/**
 * Build routes. graph: A2 RoadGraph | null; lanePaths: E's getLanePaths() | []; heightAt(x,z) terrain.
 * Returns packed typed arrays (see RoadTraffic).
 */
export function buildRoutes(graph, lanePaths, heightAt, log = () => {}) {
  const t0 = performance.now();
  const routes = [];       // { pts: [x,y,z,...] (resampled), rc, lanes, twoWay, loop }
  // ---------------------------------------------------------------- E lanes (bridges)
  const laneCells = new Set();
  const key = (x, z) => Math.floor(x / 50) * 100003 + Math.floor(z / 50);
  for (const lp of lanePaths || []) {
    for (const lane of lp.lanes || []) {
      if (!lane || lane.length < 2) continue;
      const pts = [];
      for (const p of lane) { pts.push(p[0], p[1], p[2]); laneCells.add(key(p[0], p[2])); }
      routes.push({ pts, rc: 6, lanes: 1, twoWay: false, speed: lp.speed || SPEED[6], name: lp.name });
    }
  }
  const nearLane = (x, z) => { const i = Math.floor(x / 50), j = Math.floor(z / 50); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (laneCells.has((i + a) * 100003 + j + b)) return true; return false; };
  // ---------------------------------------------------------------- graph chains
  if (graph) {
    const G = graph, E = G.edgeCount, names = G.roadClass || [];
    const clsIdx = (n) => names.indexOf(n);
    const cmap = new Int8Array(64).fill(-1);
    ['motorway', 'trunk', 'primary', 'secondary', 'tertiary'].forEach((n, i) => { const k = clsIdx(n); if (k >= 0) cmap[k] = i; });
    const rcOf = (e) => { const c = cmap[G.cls[e]]; if (c < 0) return -1; if (G.flags[e] & 16) return c <= 1 ? 5 : -1; return c; };
    const excluded = new Uint8Array(E);
    let nEx = 0;
    for (let e = 0; e < E; e++) {
      const rc = rcOf(e); if (rc < 0) { excluded[e] = 1; continue; }
      if (!laneCells.size || !(G.flags[e] & 4) && rc > 1) continue;
      let n = 0, hit = 0;
      for (let p = G.ptStart[e]; p < G.ptStart[e + 1]; p++) { n++; if (nearLane(G.pts[3 * p], G.pts[3 * p + 2])) hit++; }
      if (hit >= n * 0.5) { excluded[e] = 1; nEx++; }
    }
    const used = new Uint8Array(E * 2);
    const tan = (e, rev, atEnd, out) => {   // unit direction of the first/last segment of directed edge
      const a = G.ptStart[e], b = G.ptStart[e + 1] - 1;
      let i0, i1;
      if (!rev) { if (atEnd) { i0 = b - 1; i1 = b; } else { i0 = a; i1 = a + 1; } } else if (atEnd) { i0 = a + 1; i1 = a; } else { i0 = b; i1 = b - 1; }
      const dx = G.pts[3 * i1] - G.pts[3 * i0], dz = G.pts[3 * i1 + 2] - G.pts[3 * i0 + 2], l = Math.hypot(dx, dz) || 1;
      out[0] = dx / l; out[1] = dz / l; return out;
    };
    const order = [];
    for (let e = 0; e < E; e++) if (!excluded[e]) order.push(e);
    const rcArr = new Int8Array(E); for (let e = 0; e < E; e++) rcArr[e] = rcOf(e);
    const prio = [0, 1, 5, 2, 3, 4, 6];
    order.sort((a, b) => prio[rcArr[a]] - prio[rcArr[b]] || G.length[b] - G.length[a]);
    const ta = [0, 0], tb = [0, 0];
    for (const e0 of order) {
      for (let r0 = 0; r0 < 2; r0++) {
        const f = G.flags[e0];
        if ((f & 1) && r0) continue; if ((f & 2) && !r0) continue;
        if (used[e0 * 2 + r0]) continue;
        const rc = rcArr[e0];
        const chain = [e0 * 2 + r0]; used[e0 * 2 + r0] = 1;
        let e = e0, rev = r0, len = G.length[e0];
        while (len < 25000) {
          const node = rev ? G.edgeA[e] : G.edgeB[e];
          tan(e, rev, true, ta);
          let best = -1, bestCos = 0.6;
          for (let k = G.adjStart[node]; k < G.adjStart[node + 1]; k++) {
            const a = G.adj[k], e2 = a >= 0 ? a : ~a, r2 = a >= 0 ? 0 : 1;
            if (e2 === e || excluded[e2] || used[e2 * 2 + r2] || rcArr[e2] !== rc) continue;
            tan(e2, r2, false, tb);
            const c = ta[0] * tb[0] + ta[1] * tb[1];
            if (c > bestCos) { bestCos = c; best = e2 * 2 + r2; }
          }
          if (best < 0) break;
          used[best] = 1; chain.push(best); e = best >> 1; rev = best & 1; len += G.length[e];
        }
        if (len < 120) continue;
        // concatenate polylines with per-point bridge/tunnel flags
        const P = [], F = [];
        for (const de of chain) {
          const ed = de >> 1, rv = de & 1, a = G.ptStart[ed], b = G.ptStart[ed + 1] - 1, fl = G.flags[ed] & 12;
          for (let q = 0; q <= b - a; q++) {
            const p = rv ? b - q : a + q;
            if (P.length && q === 0) continue;
            P.push(G.pts[3 * p], G.pts[3 * p + 1], G.pts[3 * p + 2]); F.push(fl);
          }
        }
        const twoWay = !(f & 3);
        let lanes = G.lanes[e0] || (rc <= 1 ? 3 : 2);
        if (twoWay) lanes = Math.max(1, Math.round(lanes / 2));
        lanes = Math.min(lanes, rc === 5 ? 1 : rc >= 3 ? 2 : 5);
        routes.push({ raw: P, flags: F, rc, lanes, twoWay, speed: SPEED[rc] });
      }
    }
    log(`graph: ${E} edges, ${nEx} replaced by bridge lanes`);
  }
  // ---------------------------------------------------------------- resample + heights
  for (const r of routes) {
    if (!r.raw) continue;
    const P = r.raw, F = r.flags, out = [];
    for (let i = 0; i < P.length / 3; i++) {
      const x = P[3 * i], y = P[3 * i + 1], z = P[3 * i + 2];
      if (i > 0) {
        const px = P[3 * i - 3], py = P[3 * i - 2], pz = P[3 * i - 1], L = Math.hypot(x - px, z - pz);
        const n = Math.ceil(L / SEG);
        for (let k = 1; k < n; k++) { const f = k / n; pushPt(out, px + (x - px) * f, py + (y - py) * f, pz + (z - pz) * f, F[i] | F[i - 1], heightAt); }
      }
      pushPt(out, x, y, z, F[i], heightAt);
    }
    r.pts = out; r.raw = null; r.flags = null;
  }
  log(`routes built in ${Math.round(performance.now() - t0)} ms`);
  return routes;
}
function pushPt(out, x, y, z, fl, heightAt) {
  const n = out.length;
  if (n >= 3 && Math.abs(out[n - 3] - x) + Math.abs(out[n - 1] - z) < 0.3) return;
  let h = y;
  if (!(fl & 8)) { const g = heightAt(x, z); h = (fl & 4) && y - g > 2.5 ? y : g; }
  out.push(x, h + 0.02, z);
}

const _pl = new THREE.Vector3();

export class RoadTraffic {
  constructor(engine, routes, { maxCars = 3200, maxHeavy = 500 } = {}) {
    this.engine = engine;
    this.maxCars = maxCars; this.maxHeavy = maxHeavy;
    this.radiusScale = 1;
    this.stats = { routes: routes.length, streams: 0, cars: 0, km: 0, visible: 0, heavy: 0, chunks: 0, ms: 0 };
    this._pack(routes);
    // meshes
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.15, name: 'I:cars' });
    const mk = (geo, n, name) => {
      const m = new THREE.InstancedMesh(geo, mat, n);
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); m.instanceColor.setUsage(THREE.DynamicDrawUsage);
      m.count = 0; m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true; m.name = name;
      return m;
    };
    this.cars = mk(carGeometry(), maxCars, 'I:cars');
    this.heavy = mk(heavyGeometry(), maxHeavy, 'I:heavy');
    this.carLamps = createLampRig(engine, this.cars, CAR_LAMPS, 'carLamps');
    this.heavyLamps = createLampRig(engine, this.heavy, HEAVY_LAMPS, 'heavyLamps');
    this.group = new THREE.Group(); this.group.name = 'I:roads';
    this.group.add(this.cars, this.heavy, this.carLamps, this.heavyLamps);
    this._frustum = new THREE.Frustum(); this._m = new THREE.Matrix4();
    this._bands = Array.from({ length: 8 }, () => new Int32Array(8192)); this._bandN = new Int32Array(8);
  }

  _pack(routes) {
    let nv = 0; for (const r of routes) nv += r.pts.length / 3;
    const X = new Float32Array(nv), Y = new Float32Array(nv), Z = new Float32Array(nv), S = new Float64Array(nv), RX = new Float32Array(nv), RZ = new Float32Array(nv);
    const R = routes.length;
    const rV0 = new Int32Array(R + 1), rLen = new Float64Array(R), rRc = new Int8Array(R), rLoop = new Uint8Array(R), rStream0 = new Int32Array(R + 1);
    const streams = []; const cars = []; const carRnd = []; const carVar = [];
    let v = 0, km = 0;
    const rand = rng(12345);
    routes.forEach((r, ri) => {
      rV0[ri] = v; rRc[ri] = r.rc;
      const p = r.pts, n = p.length / 3;
      let s = 0;
      for (let i = 0; i < n; i++) {
        X[v + i] = p[3 * i]; Y[v + i] = p[3 * i + 1]; Z[v + i] = p[3 * i + 2];
        if (i) s += Math.hypot(p[3 * i] - p[3 * i - 3], p[3 * i + 2] - p[3 * i - 1]);
        S[v + i] = s;
      }
      // miter right-vectors (averaged segment normals)
      for (let i = 0; i < n; i++) {
        const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1);
        let dx = X[v + b] - X[v + a], dz = Z[v + b] - Z[v + a]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
        RX[v + i] = -dz; RZ[v + i] = dx;
      }
      rLen[ri] = s; km += s / 1000;
      const dx = X[v] - X[v + n - 1], dz = Z[v] - Z[v + n - 1]; rLoop[ri] = Math.hypot(dx, dz) < 15 ? 1 : 0;
      v += n;
      // lane streams
      rStream0[ri] = streams.length;
      const lanes = r.lanes, spacing = SPACING[r.rc] * (0.85 + 0.3 * rand());
      for (let l = 0; l < lanes; l++) {
        const lat = r.twoWay ? (l + 0.5) * 3.3 : (l - (lanes - 1) / 2) * 3.6;
        // inner/left lanes are faster
        const fast = r.twoWay ? lanes - 1 - l : lanes - 1 - l;
        const speed = r.speed * (0.93 + 0.05 * fast) * (0.95 + 0.1 * rand());
        const c0 = cars.length;
        for (let sc = rand() * spacing; sc < s; sc += spacing * (0.35 + 1.3 * rand())) {
          cars.push(sc); carRnd.push(Math.floor(rand() * 255));
          const heavy = rand() < HEAVY_P[r.rc] * (r.twoWay || l === lanes - 1 || lanes === 1 ? 1.4 : 0.6);
          carVar.push((heavy ? 128 : 0) | Math.floor(rand() * 127));
        }
        streams.push(ri, l, lat, speed, c0, cars.length - c0);
      }
    });
    rV0[R] = v; rStream0[R] = streams.length / 6;
    for (let ri = 0; ri < R; ri++) rStream0[ri] /= 6;
    this.X = X; this.Y = Y; this.Z = Z; this.S = S; this.RX = RX; this.RZ = RZ;
    this.rV0 = rV0; this.rLen = rLen; this.rRc = rRc; this.rLoop = rLoop; this.rStream0 = rStream0;
    const ns = streams.length / 6;
    this.sLat = new Float32Array(ns); this.sSpeed = new Float32Array(ns); this.sC0 = new Int32Array(ns); this.sCN = new Int32Array(ns);
    for (let i = 0; i < ns; i++) { this.sLat[i] = streams[6 * i + 2]; this.sSpeed[i] = streams[6 * i + 3]; this.sC0[i] = streams[6 * i + 4]; this.sCN[i] = streams[6 * i + 5]; }
    this.carOff = new Float32Array(cars); this.carRnd = new Uint8Array(carRnd); this.carVar = new Uint8Array(carVar);
    // chunks
    const ch = [];
    let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
    for (let ri = 0; ri < R; ri++) {
      const a = rV0[ri], b = rV0[ri + 1] - 1;
      let i = a;
      while (i < b) {
        let j = i; while (j < b && S[j + 1] - S[i] < CHUNK) j++;
        if (j === i) j = i + 1;
        let cx = 0, cy = 0, cz = 0; for (let k = i; k <= j; k++) { cx += X[k]; cy += Y[k]; cz += Z[k]; }
        const m = j - i + 1; cx /= m; cy /= m; cz /= m;
        let rad = 0; for (let k = i; k <= j; k++) rad = Math.max(rad, Math.hypot(X[k] - cx, Y[k] - cy, Z[k] - cz));
        ch.push(ri, i, j, cx, cy, cz, rad + 6);
        minX = Math.min(minX, cx); maxX = Math.max(maxX, cx); minZ = Math.min(minZ, cz); maxZ = Math.max(maxZ, cz);
        i = j;
      }
    }
    const nc = ch.length / 7;
    this.cRoute = new Int32Array(nc); this.cV0 = new Int32Array(nc); this.cV1 = new Int32Array(nc); this.cC = new Float32Array(nc * 4);
    for (let c = 0; c < nc; c++) { this.cRoute[c] = ch[7 * c]; this.cV0[c] = ch[7 * c + 1]; this.cV1[c] = ch[7 * c + 2]; this.cC.set([ch[7 * c + 3], ch[7 * c + 4], ch[7 * c + 5], ch[7 * c + 6]], 4 * c); }
    // grid
    if (!nc) { minX = minZ = 0; maxX = maxZ = 1; }
    this.gx0 = Math.floor(minX / CELL); this.gz0 = Math.floor(minZ / CELL);
    this.gw = Math.floor(maxX / CELL) - this.gx0 + 1; this.gh = Math.floor(maxZ / CELL) - this.gz0 + 1;
    const cnt = new Int32Array(this.gw * this.gh + 1);
    const cellOf = (c) => (Math.floor(this.cC[4 * c + 2] / CELL) - this.gz0) * this.gw + (Math.floor(this.cC[4 * c] / CELL) - this.gx0);
    for (let c = 0; c < nc; c++) cnt[cellOf(c) + 1]++;
    for (let i = 0; i < this.gw * this.gh; i++) cnt[i + 1] += cnt[i];
    const fill = cnt.slice(), list = new Int32Array(nc);
    for (let c = 0; c < nc; c++) list[fill[cellOf(c)]++] = c;
    this.gStart = cnt; this.gList = list;
    this.stats.streams = ns; this.stats.cars = cars.length; this.stats.km = Math.round(km); this.stats.chunks = nc;
  }

  update(t, cam, camera, density, night) {
    const t0 = performance.now();
    const fr = this._frustum; fr.setFromProjectionMatrix(this._m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const pl = fr.planes;
    const cx = cam.x, cy = cam.y, cz = cam.z;
    const rs = this.radiusScale;
    let rMax = 0;
    const rad = this._rad || (this._rad = new Float32Array(7));
    for (let k = 0; k < 7; k++) { rad[k] = RADIUS[k] * rs * (1 + (NIGHT_RADIUS[k] - 1) * night); rMax = Math.max(rMax, rad[k]); }
    // altitude: from high up, cars within the radius are specks; keep the radius but it is horizontal distance
    const bandW = rMax / 8;
    const bn = this._bandN; bn.fill(0);
    const gi0 = Math.max(0, Math.floor((cx - rMax) / CELL) - this.gx0), gi1 = Math.min(this.gw - 1, Math.floor((cx + rMax) / CELL) - this.gx0);
    const gj0 = Math.max(0, Math.floor((cz - rMax) / CELL) - this.gz0), gj1 = Math.min(this.gh - 1, Math.floor((cz + rMax) / CELL) - this.gz0);
    const C = this.cC, gs = this.gStart, gl = this.gList, rRc = this.rRc, cR = this.cRoute;
    for (let gj = gj0; gj <= gj1; gj++) for (let gi = gi0; gi <= gi1; gi++) {
      const cell = gj * this.gw + gi;
      for (let q = gs[cell]; q < gs[cell + 1]; q++) {
        const c = gl[q], x = C[4 * c], y = C[4 * c + 1], z = C[4 * c + 2], r = C[4 * c + 3];
        const ddx = x - cx, ddz = z - cz, dh = Math.sqrt(ddx * ddx + ddz * ddz) - r;
        if (dh > rad[rRc[cR[c]]]) continue;
        let inside = true;
        for (let p = 0; p < 6; p++) { const P = pl[p]; if (P.normal.x * x + P.normal.y * y + P.normal.z * z + P.constant < -r) { inside = false; break; } }
        if (!inside) continue;
        const b = Math.min(7, Math.max(0, Math.floor(dh / bandW)));
        if (bn[b] < 8192) this._bands[b][bn[b]++] = c;
      }
    }
    this.nCar = 0; this.nHeavy = 0;
    this._thr = density * 255;
    this._t = t;
    for (let b = 0; b < 8; b++) {
      const L = this._bands[b];
      for (let q = 0; q < bn[b]; q++) { this._placeChunk(L[q], cx, cz); if (this.nCar >= this.maxCars && this.nHeavy >= this.maxHeavy) break; }
    }
    this._fin(this.cars, this.nCar, this.carLamps); this._fin(this.heavy, this.nHeavy, this.heavyLamps);
    // car shadows only from low altitude (from > 350 m AGL they are 1–2 px but cost a full pass per cascade)
    const low = cy - this.engine.world.getTerrainHeight(cx, cz) < 350;
    this.cars.castShadow = low; this.heavy.castShadow = low;
    this.stats.visible = this.nCar; this.stats.heavy = this.nHeavy;
    this.stats.ms = this.stats.ms * 0.9 + (performance.now() - t0) * 0.1; this.timer?.push(performance.now() - t0);
  }

  _fin(m, n, lamps) {
    m.count = n; m.visible = n > 0;
    m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, Math.max(1, n) * 16); m.instanceMatrix.needsUpdate = true;
    m.instanceColor.clearUpdateRanges(); m.instanceColor.addUpdateRange(0, Math.max(1, n) * 3); m.instanceColor.needsUpdate = true;
    lamps.sync();
  }

  _placeChunk(c, cx, cz) {
    const r = this.cRoute[c], v0 = this.cV0[c], v1 = this.cV1[c];
    const S = this.S, s0 = S[v0], s1 = S[v1], L = this.rLen[r];
    if (L < 1) return;
    const st0 = this.rStream0[r], st1 = this.rStream0[r + 1];
    for (let st = st0; st < st1; st++) {
      const v = this.sSpeed[st], shift = (v * this._t) % L;
      let u0 = (s0 - shift) % L; if (u0 < 0) u0 += L;
      const u1 = u0 + (s1 - s0);
      const c0 = this.sC0[st], cn = this.sCN[st];
      this._range(st, r, c0, cn, u0, Math.min(u1, L), shift, L, v0, v1);
      if (u1 > L) this._range(st, r, c0, cn, 0, u1 - L, shift, L, v0, v1);
    }
  }

  _range(st, r, c0, cn, a, b, shift, L, v0, v1) {
    const off = this.carOff;
    let lo = c0, hi = c0 + cn;
    while (lo < hi) { const m = (lo + hi) >> 1; if (off[m] < a) lo = m + 1; else hi = m; }
    const S = this.S, X = this.X, Y = this.Y, Z = this.Z, RX = this.RX, RZ = this.RZ, thr = this._thr;
    const lat = this.sLat[st], loop = this.rLoop[r];
    let seg = v0;
    for (let k = lo; k < c0 + cn && off[k] < b; k++) {
      if (this.carRnd[k] >= thr) continue;
      const vr = this.carVar[k], heavy = vr & 128;
      if (heavy ? this.nHeavy >= this.maxHeavy : this.nCar >= this.maxCars) continue;
      let s = off[k] + shift; if (s >= L) s -= L;
      while (seg < v1 - 1 && S[seg + 1] < s) seg++;
      const i = seg, j = i + 1;
      const ds = S[j] - S[i] || 1, f = Math.min(1, Math.max(0, (s - S[i]) / ds));
      let rx = RX[i] + (RX[j] - RX[i]) * f, rz = RZ[i] + (RZ[j] - RZ[i]) * f;
      const rl = 1 / (Math.sqrt(rx * rx + rz * rz) || 1); rx *= rl; rz *= rl;
      const x = X[i] + (X[j] - X[i]) * f + rx * lat, y = Y[i] + (Y[j] - Y[i]) * f, z = Z[i] + (Z[j] - Z[i]) * f + rz * lat;
      const g = (Y[j] - Y[i]) / ds;
      const hx = rz, hz = -rx;                      // forward (horizontal)
      const cc = 1 / Math.sqrt(1 + g * g);
      let fade = 1;
      if (!loop) { const e = Math.min(s, L - s); if (e < FADE) fade = Math.max(0.001, e / FADE); }
      const h = (vr * 2654435761) >>> 0;
      let sx, sy, sz, col;
      const mesh = heavy ? this.heavy : this.cars;
      const n = heavy ? this.nHeavy++ : this.nCar++;
      if (heavy) {
        const kind = h % 5;           // 0,1: box trucks, 2: bus, 3,4: semis
        sz = kind < 2 ? 0.72 + (h % 7) * 0.02 : kind === 2 ? 1.0 : 1.35 + (h % 3) * 0.05; sx = 1; sy = kind === 2 ? 0.85 : 1;
        col = HEAVY_COLORS[(h >>> 8) % HEAVY_COLORS.length];
      } else {
        const kind = h % 10;          // 0-5 sedans/hatchbacks, 6-8 SUVs/crossovers, 9 vans/pickups
        sz = kind < 6 ? 0.9 + (h % 13) * 0.018 : kind < 9 ? 1.0 + (h % 5) * 0.02 : 1.12;
        sx = kind < 6 ? 0.97 + (h % 3) * 0.02 : 1.05; sy = kind < 6 ? 0.95 + (h % 4) * 0.02 : kind < 9 ? 1.2 : 1.35;
        col = CAR_COLORS[(h >>> 8) % CAR_COLORS.length];
      }
      sx *= fade; sy *= fade; sz *= fade;
      const e = mesh.instanceMatrix.array, o = n * 16;
      e[o] = -hz * sx; e[o + 1] = 0; e[o + 2] = hx * sx; e[o + 3] = 0;
      e[o + 4] = -hx * g * cc * sy; e[o + 5] = cc * sy; e[o + 6] = -hz * g * cc * sy; e[o + 7] = 0;
      e[o + 8] = -hx * cc * sz; e[o + 9] = -g * cc * sz; e[o + 10] = -hz * cc * sz; e[o + 11] = 0;
      e[o + 12] = x; e[o + 13] = y; e[o + 14] = z; e[o + 15] = 1;
      const ca = mesh.instanceColor.array; ca[n * 3] = col[0]; ca[n * 3 + 1] = col[1]; ca[n * 3 + 2] = col[2];
    }
  }

  /** Nearest visible car position (debug/tests). */
  sample(i = 0, out = _pl) { const e = this.cars.instanceMatrix.array; return out.set(e[i * 16 + 12], e[i * 16 + 13], e[i * 16 + 14]); }
  dispose() { this.cars.geometry.dispose(); this.heavy.geometry.dispose(); this.cars.material.dispose(); this.carLamps.material.dispose(); this.heavyLamps.material.dispose(); }
}
