// I — AI airliners at SFO: paired 3° approaches to 28L/28R, flare + roll-out, taxi-in on F's taxi network to a free
// stand, turnaround, pushback, taxi-out, departures from 01L/01R with climbing turns; go-around when the player
// occupies the runway. Models: FlightGear AI liveries converted with M's converter (F's 15 in models/airport/ac +
// I's 5 in models/traffic/ac), one InstancedMesh per livery. Lights: DynamicLights (nav, beacon, strobes, landing, taxi).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { fetchArrayBuffer } from '../../core/net.js';

const D2R = Math.PI / 180, TAN3 = Math.tan(3 * D2R);
// id, file dir, weight (fleet mix at SFO), heavy
const LIVERIES = [
  ['b738-ua', 'airport', 5], ['a320-ua', 'airport', 3], ['b77w-ua', 'airport', 1.5, 1], ['b789-ua', 'airport', 1.5, 1], ['e175-ua', 'traffic', 3],
  ['b738-as', 'airport', 2.5], ['e175-as', 'traffic', 1.5], ['b733-wn', 'traffic', 3], ['b738-aa', 'airport', 1.5], ['a321-aa', 'airport', 1.5],
  ['b738-dl', 'airport', 1.5], ['a321-dl', 'airport', 1.5], ['a320-b6', 'airport', 1.5], ['b77w-ek', 'airport', 0.6, 1], ['b77w-cx', 'airport', 0.6, 1],
  ['b789-ba', 'airport', 0.6, 1], ['b788-nh', 'airport', 0.6, 1], ['b77w-kl', 'airport', 0.5, 1], ['a359-sq', 'traffic', 0.7, 1], ['b744-lh', 'traffic', 0.5, 1],
];
const PER_LIVERY = 3;

const P = { FINAL: 1, ROLLOUT: 2, TAXI_IN: 3, PARKED: 4, PUSH: 5, TAXI_OUT: 6, LINEUP: 7, TAKEOFF: 8, CLIMB: 9, GOAROUND: 10 };

const _ta = { x: 0, z: 0, hx: 0, hz: 0 }, _tb = { x: 0, z: 0, hx: 0, hz: 0 };
const _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _s = new THREE.Vector3(1, 1, 1), _p = new THREE.Vector3(), _m = new THREE.Matrix4(), _v = new THREE.Vector3();

function mulberry(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** Ground path with arc length (x, z) + smoothed corners. */
class GPath {
  constructor(pts) {       // pts: [[x,z],...]
    let p = pts;
    for (let it = 0; it < 2; it++) {         // Chaikin corner cutting (keeps the end points)
      if (p.length < 3) break;
      const q = [p[0]];
      for (let i = 0; i < p.length - 1; i++) {
        const a = p[i], b = p[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const f = Math.min(0.25, 12 / Math.max(L, 1e-3));
        if (i > 0) q.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]);
        if (i < p.length - 2) q.push([b[0] - (b[0] - a[0]) * f, b[1] - (b[1] - a[1]) * f]);
      }
      q.push(p[p.length - 1]); p = q;
    }
    const n = p.length; this.n = n; this.x = new Float64Array(n); this.z = new Float64Array(n); this.s = new Float64Array(n);
    for (let i = 0; i < n; i++) { this.x[i] = p[i][0]; this.z[i] = p[i][1]; if (i) this.s[i] = this.s[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); }
    this.length = this.s[n - 1]; this._i = 0;
  }
  at(s, out) {             // out = {x, z, hx, hz}
    s = Math.max(0, Math.min(this.length, s));
    let i = Math.min(this._i, this.n - 2); if (this.s[i] > s) i = 0;
    while (i < this.n - 2 && this.s[i + 1] < s) i++;
    this._i = i;
    const ds = this.s[i + 1] - this.s[i] || 1, f = (s - this.s[i]) / ds;
    out.x = this.x[i] + (this.x[i + 1] - this.x[i]) * f; out.z = this.z[i] + (this.z[i + 1] - this.z[i]) * f;
    out.hx = (this.x[i + 1] - this.x[i]) / ds; out.hz = (this.z[i + 1] - this.z[i]) / ds;
    return out;
  }
  /** max heading change (rad) within [s, s+ahead] — for the taxi speed profile */
  turnAhead(s, ahead) {
    const a = this.at(s, _ta), b = this.at(Math.min(this.length, s + ahead), _tb);
    const r = Math.acos(Math.max(-1, Math.min(1, a.hx * b.hx + a.hz * b.hz)));
    this.at(s, _ta); return r;
  }
}

export class AirTraffic {
  constructor(engine, dyn, { maxAgents = 16, maxArrivals = 8, seed = 7 } = {}) {
    this.engine = engine; this.dyn = dyn; this.maxAgents = maxAgents; this.maxArrivals = maxArrivals;
    this.rand = mulberry(seed);
    this.group = new THREE.Group(); this.group.name = 'I:air';
    this.types = []; this.agents = []; this.stats = { agents: 0, liveries: 0, arrivals: 0, departures: 0, goArounds: 0, ms: 0 };
    this._tmp = { x: 0, z: 0, hx: 0, hz: 0 };
    this.nextArrival = 5; this.nextDepartureCheck = 0; this.rwBusy = {};
  }

  async init() {
    const e = this.engine;
    const ap = e.data?.airport;
    if (!ap?.runways?.length) { console.warn('[traffic] no airport data: air traffic off'); return false; }
    // runways
    this.rw = {};
    for (const r of ap.runways) for (const end of r.ends) {
      const h = end.heading * D2R, other = r.ends.find((x) => x !== end);
      this.rw[end.ident] = { id: r.id, ident: end.ident, x: end.x, z: end.z, y: end.y ?? ap.elevation ?? 3, h: end.heading, dx: Math.sin(h), dz: -Math.cos(h), len: Math.hypot(other.x - end.x, other.z - end.z), displaced: end.displaced || 0 };
    }
    this.arrRw = ['28L', '28R'].filter((k) => this.rw[k]);
    this.depRw = ['01L', '01R'].filter((k) => this.rw[k]);
    if (!this.arrRw.length) this.arrRw = Object.keys(this.rw).slice(0, 1);
    if (!this.depRw.length) this.depRw = this.arrRw.slice(0, 1);
    this._buildNetwork();
    await this._loadModels();
    if (!this.types.length) return false;
    this._populate();
    return true;
  }

  // ------------------------------------------------------------------------------------------ taxi network
  _buildNetwork() {
    const air = this.engine.airport;
    this.net = null; this.stands = [];
    try {
      const net = air?.getTaxiNetwork?.();
      if (!net?.nodes?.length) return;
      const N = net.nodes.length, adj = Array.from({ length: N }, () => []);
      for (const [a, b, len, kind] of net.edges) {
        const w = kind === 'runway' ? 30 : kind === 'link' ? 2.5 : 1;
        adj[a].push(b, len * w); adj[b].push(a, len * w);
      }
      // main component
      const comp = new Int32Array(N).fill(-1); let best = 0, bestN = 0;
      for (let s = 0, c = 0; s < N; s++) {
        if (comp[s] >= 0) continue; const st = [s]; comp[s] = c; let n = 0;
        while (st.length) { const u = st.pop(); n++; const A = adj[u]; for (let k = 0; k < A.length; k += 2) if (comp[A[k]] < 0) { comp[A[k]] = c; st.push(A[k]); } }
        if (n > bestN) { bestN = n; best = c; } c++;
      }
      this.net = { nodes: net.nodes, adj, comp, main: best, dist: new Float64Array(N), prev: new Int32Array(N) };
      const stands = air.getStands?.() || [];
      for (const s of stands) {
        const h = s.heading * D2R, fx = Math.sin(h), fz = -Math.cos(h);
        const nx = s.nose?.x ?? s.x, nz = s.nose?.z ?? s.z;
        const ex = nx - fx * 75, ez = nz - fz * 75;
        const node = this._nearestNode(ex, ez, (n) => n.kind === 'taxi');
        if (node < 0 || comp[node] !== best) continue;
        // static: F parks an airliner there — used only as a sink (the arrival merges into the parked model)
        this.stands.push({ ref: s.ref, name: s.name, nx, nz, fx, fz, h: s.heading, heavy: s.size === 'heavy', node, busy: null, static: !!s.occupied });
      }
    } catch (err) { console.warn('[traffic] taxi network unavailable', err); this.net = null; }
  }
  _nearestNode(x, z, filt) {
    const N = this.net.nodes; let best = -1, bd = Infinity;
    for (let i = 0; i < N.length; i++) { const n = N[i]; if (filt && !filt(n)) continue; const d = (n.x - x) ** 2 + (n.z - z) ** 2; if (d < bd) { bd = d; best = i; } }
    return best;
  }
  _route(from, to) {           // Dijkstra → node list (rare: once per taxi leg)
    const { adj, dist, prev } = this.net, N = adj.length;
    dist.fill(Infinity); prev.fill(-1); dist[from] = 0;
    const heap = [[0, from]];
    const push = (d, v) => { heap.push([d, v]); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
    while (heap.length) {
      const [d, u] = pop(); if (d > dist[u]) continue; if (u === to) break;
      const A = adj[u]; for (let k = 0; k < A.length; k += 2) { const v = A[k], nd = d + A[k + 1]; if (nd < dist[v]) { dist[v] = nd; prev[v] = u; push(nd, v); } }
    }
    if (!isFinite(dist[to])) return null;
    const out = []; for (let v = to; v >= 0; v = prev[v]) out.push(v); out.reverse();
    return out.length > N ? null : out;
  }

  // ------------------------------------------------------------------------------------------ models
  async _loadModels() {
    const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
    const aniso = Math.min(4, this.engine.renderer.capabilities.getMaxAnisotropy?.() || 1);
    const res = await Promise.all(LIVERIES.map(async ([id, dir, weight, heavy]) => {
      try {
        const buf = await fetchArrayBuffer(`models/${dir}/ac/${id}/model.glb`);
        const gltf = await new Promise((res2, rej) => loader.parse(buf, '', res2, rej));
        gltf.scene.updateMatrixWorld(true);
        let geo = null, mat = null;
        gltf.scene.traverse((o) => {
          if (!o.isMesh || geo) return;
          geo = o.geometry.clone(); geo.applyMatrix4(o.matrixWorld);
          for (const k of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(k)) geo.deleteAttribute(k);
          const m = Array.isArray(o.material) ? o.material[0] : o.material;
          mat = new THREE.MeshStandardMaterial({ map: m.map || null, color: m.color || 0xffffff, roughness: 0.38, metalness: 0.2, alphaTest: m.transparent ? 0.5 : 0, name: `I:ac:${id}` });
          if (mat.map) mat.map.anisotropy = aniso;
        });
        if (!geo) return null;
        return { id, weight, heavy: !!heavy, geo, mat, ...this._measure(geo, id) };
      } catch (err) { console.warn(`[traffic] airliner ${id} unavailable`, err?.message || err); return null; }
    }));
    for (const t of res) {
      if (!t) continue;
      const mesh = new THREE.InstancedMesh(t.geo, t.mat, PER_LIVERY);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.count = 0; mesh.visible = false; mesh.castShadow = true; mesh.receiveShadow = true; mesh.name = `I:ac:${t.id}`;
      mesh.frustumCulled = true; mesh.boundingSphere = new THREE.Sphere(); t.radius = Math.max(t.span, t.length) * 0.6;   // updated per frame (main + shadow cameras cull)
      this.group.add(mesh);
      t.mesh = mesh; t.used = 0;
      this.types.push(t);
    }
    this.stats.liveries = this.types.length;
    this._wsum = this.types.reduce((a, t) => a + t.weight, 0);
  }
  _measure(geo, id) {
    geo.computeBoundingBox();
    const b = geo.boundingBox, p = geo.attributes.position.array;
    let wx = 0, wy = 0, wz = 0, tz = -Infinity, ty = 0, top = -Infinity, bot = Infinity;
    const L = b.max.z - b.min.z, zA = b.min.z + 0.3 * L, zB = b.min.z + 0.62 * L;
    for (let i = 0; i < p.length; i += 3) {
      const x = p[i], y = p[i + 1], z = p[i + 2];
      if (x > wx) { wx = x; wy = y; wz = z; }
      if (Math.abs(x) < 0.6 && z > tz) { tz = z; ty = y; }
      if (Math.abs(x) < 0.8 && z > zA && z < zB) { if (y > top) top = y; if (y < bot) bot = y; }
    }
    const heavy = /b77|b78|a35|b74/.test(id), small = /e175/.test(id);
    return {
      noseZ: b.min.z, lowY: b.min.y, length: L, span: 2 * wx,
      lamps: { wing: [wx, wy, wz], tail: [0, ty, tz], beaconTop: [0, top + 0.1, (zA + zB) / 2], beaconBot: [0, bot - 0.1, (zA + zB) / 2],
        land: [Math.max(2.2, wx * 0.14), bot + 0.6, wz - wx * 0.22], taxi: [0, b.min.y + 1.4, b.min.z + 0.1 * L] },
      vApp: heavy ? 74 : small ? 64 : 70, vRot: heavy ? 82 : small ? 68 : 75, accel: heavy ? 1.7 : 2.1, climb: heavy ? 5.5 : 7,
    };
  }
  _pickType(heavyOk = true) {
    for (let tries = 0; tries < 12; tries++) {
      let r = this.rand() * this._wsum;
      for (const t of this.types) { r -= t.weight; if (r <= 0) { if ((heavyOk || !t.heavy) && t.used < PER_LIVERY) return t; break; } }
    }
    return this.types.find((t) => t.used < PER_LIVERY && (heavyOk || !t.heavy)) || null;
  }

  // ------------------------------------------------------------------------------------------ agents
  _newAgent(type) {
    if (!type || this.agents.length >= this.maxAgents + this.maxArrivals + 4) return null;
    type.used++;
    const a = { gx: NaN, gz: NaN, gh: 0, bp: 0.95 + this.rand() * 0.15, sp: 1.1 + this.rand() * 0.25, type, phase: 0, t: 0, x: 0, y: 0, z: 0, hdg: 0, pitch: 0, roll: 0, v: 0, gamma: 0, path: null, s: 0, stand: null, rw: null, wait: 0, depHdg: 0, lights: 0 };
    this.agents.push(a);
    return a;
  }
  _remove(a) {
    const i = this.agents.indexOf(a); if (i >= 0) this.agents.splice(i, 1);
    a.type.used--; if (a.stand) a.stand.busy = null;
  }
  _spawnArrival(rwId, dist) {
    let n = 0; for (const b of this.agents) if (b.phase === P.FINAL) n++;
    if (n >= this.maxArrivals) return null;
    const a = this._newAgent(this._pickType()); if (!a) return null;
    const r = this.rw[rwId];
    a.phase = P.FINAL; a.rw = r; a.dist = dist; a.v = dist > 9000 ? 82 : a.type.vApp; a.hdg = r.h;
    this._finalPose(a);
    this.stats.arrivals++;
    return a;
  }
  _finalPose(a) {
    const r = a.rw, d = a.dist;
    a.x = r.x - r.dx * d; a.z = r.z - r.dz * d;
    a.y = r.y + Math.max(0, d + 300) * TAN3 - a.type.lowY;
    a.pitch = 2.5; a.roll = 0; a.hdg = r.h;
  }
  _freeStand(heavy, allowStatic = true) {
    let free = this.stands.filter((s) => !s.busy && !s.static && (!heavy || s.heavy || this.rand() < 0.3));
    if (!free.length && allowStatic) free = this.stands.filter((s) => !s.busy && s.static);
    return free.length ? free[Math.floor(this.rand() * free.length)] : null;
  }
  _standPose(st, type) {
    const back = -type.noseZ + 1.5;
    return { x: st.nx - st.fx * back, z: st.nz - st.fz * back };
  }
  /** Path from (x,z) to a stand (nose in): network route + stand lead-in. */
  _pathToStand(x, z, st, type, startNode) {
    const from = startNode ?? this._nearestNode(x, z);
    const nodes = this._route(from, st.node); if (!nodes) return null;
    const N = this.net.nodes, pts = [[x, z]];
    for (const i of nodes) pts.push([N[i].x, N[i].z]);
    const sp = this._standPose(st, type);
    pts.push([sp.x - st.fx * 40, sp.z - st.fz * 40], [sp.x, sp.z]);
    return new GPath(pts);
  }
  _pathToRunway(x, z, hx, hz, rw) {
    const N = this.net.nodes;
    // target: runway node ~70 m from the departure end; start: node nearest the push-back position (ahead)
    const tx = rw.x + rw.dx * 70, tz = rw.z + rw.dz * 70;
    const target = this._nearestNode(tx, tz, (n) => n.kind === 'runway' && n.runway === rw.id);
    const from = this._nearestNode(x + hx * 30, z + hz * 30, (n) => n.kind === 'taxi');
    if (target < 0 || from < 0) return null;
    const nodes = this._route(from, target); if (!nodes) return null;
    const pts = [[x, z]]; for (const i of nodes) pts.push([N[i].x, N[i].z]);
    pts.push([rw.x + rw.dx * 160, rw.z + rw.dz * 160]);
    return new GPath(pts);
  }

  _populate() {
    const R = this.rand;
    // arrivals already on final (paired, staggered)
    const dists = [2600, 7200, 12500, 17000];
    this.arrRw.forEach((id, k) => { for (const d of dists) this._spawnArrival(id, d + k * 1400 + R() * 600); });
    if (!this.net || !this.stands.length) return;
    // parked aircraft with staggered turnarounds (some already pushing/taxiing)
    const nPark = Math.min(this.stands.filter((s) => !s.static).length, Math.max(2, this.maxAgents - 4));
    for (let i = 0; i < nPark; i++) {
      const a = this._newAgent(this._pickType(false)); if (!a) break;
      const st = this._freeStand(a.type.heavy, false); if (!st) { this._remove(a); break; }
      this._park(a, st, i < 2 ? 1 + i * 25 : 60 + R() * 500);
    }
  }
  _park(a, st, time) {
    st.busy = a; a.stand = st; a.phase = P.PARKED; a.t = time;
    const sp = this._standPose(st, a.type);
    a.x = sp.x; a.z = sp.z; a.hdg = st.h; a.pitch = 0; a.roll = 0; a.v = 0;
  }

  _playerBlocksRunway(r) {
    const pl = this.engine.aircraft?.player; if (!pl?.pose) return false;
    const p = pl.pose.position, agl = pl.state?.altitudeAGL ?? p.y;
    if (agl > 120) return false;
    const u = (p.x - r.x) * r.dx + (p.z - r.z) * r.dz, v = (p.x - r.x) * r.dz - (p.z - r.z) * r.dx;
    return u > -600 && u < r.len + 100 && Math.abs(v) < 70;
  }
  /** Player airborne on the approach path within 1.5 km ahead of an arrival (spacing). */
  _playerAhead(a) {
    const pl = this.engine.aircraft?.player; if (!pl?.pose || pl.state?.onGround) return false;
    const p = pl.pose.position, r = a.rw, dx = p.x - a.x, dz = p.z - a.z, f = dx * r.dx + dz * r.dz;
    return f > 0 && f < 1500 && Math.abs(dx * r.dz - dz * r.dx) < 200 && Math.abs(p.y - a.y) < 150;
  }
  _blockedAhead(a, dist) {
    const hx = Math.sin(a.hdg * D2R), hz = -Math.cos(a.hdg * D2R);
    for (let i = 0; i < this.agents.length; i++) { const b = this.agents[i]; if (b !== a && b.phase >= P.ROLLOUT && b.phase <= P.LINEUP && b.phase !== P.PARKED && this._inCone(a, hx, hz, b.x, b.z, dist)) return true; }
    const pl = this.engine.aircraft?.player?.pose?.position;
    return pl ? (this.engine.aircraft.player.state?.altitudeAGL ?? 0) < 20 && this._inCone(a, hx, hz, pl.x, pl.z, dist) : false;
  }
  _inCone(a, hx, hz, x, z, dist) { const dx = x - a.x, dz = z - a.z, f = dx * hx + dz * hz; if (f < 5 || f > dist) return false; return Math.abs(dx * hz - dz * hx) < 28; }
  _gy(a, x, z) {   // ground (terrain incl. A1's airport flattening) under the gear, resampled every ~4 m
    if (!(Math.abs(x - a.gx) + Math.abs(z - a.gz) < 4)) { a.gx = x; a.gz = z; a.gh = this.engine.world.getTerrainHeight(x, z) + 0.05; }
    return a.gh - a.type.lowY;
  }
  _lampW(e, lp, sx, out) { const x = lp[0] * sx, y = lp[1], z = lp[2]; return out.set(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]); }
  _arrivalShort() { for (let i = 0; i < this.agents.length; i++) { const b = this.agents[i]; if ((b.phase === P.FINAL && b.dist < 2500) || (b.phase === P.ROLLOUT && b.u < 1600)) return true; } return false; }

  update(sdt, simTime) {
    const t0 = performance.now();
    if (!this.types.length) return;
    // sub-step (time jumps / time acceleration): at most 15 sim-minutes per frame
    let rem = Math.min(sdt, 900), st = simTime - rem;
    while (rem > 1e-6) {
      const dt = Math.min(rem, 0.25); rem -= dt; st += dt;
      // arrivals: a pair every ~105 s (both 28s)
      this.nextArrival -= dt;
      if (this.nextArrival <= 0) {
        this.nextArrival = 85 + this.rand() * 40;
        this.arrRw.forEach((id, k) => this._spawnArrival(id, 17500 + k * (400 + this.rand() * 1600)));
      }
      for (let i = this.agents.length - 1; i >= 0; i--) this._step(this.agents[i], dt, st);
    }
    this._render(simTime);
    this.stats.agents = this.agents.length;
    this.stats.ms = this.stats.ms * 0.9 + (performance.now() - t0) * 0.1; this.timer?.push(performance.now() - t0);
  }

  _step(a, dt, simTime) {
    const T = this._tmp, ty = a.type;
    switch (a.phase) {
      case P.FINAL: {
        const r = a.rw;
        a.v += (Math.max(ty.vApp, a.dist > 9000 ? 82 : ty.vApp) - a.v) * Math.min(1, dt * 0.08);
        a.dist -= a.v * dt;
        if (a.dist > 0 && ((a.dist < 3500 && this._playerBlocksRunway(r)) || this._playerAhead(a))) { a.phase = P.GOAROUND; a.gamma = 0; this.stats.goArounds++; break; }
        if (a.dist > 0) { this._finalPose(a); break; }
        // flare over the first 420 m past the threshold, touchdown, roll-out
        const u = -a.dist;
        a.x = r.x + r.dx * u; a.z = r.z + r.dz * u;
        const h = u < 420 ? 15.7 * (1 - u / 420) ** 2 : 0;
        a.y = this._gy(a, a.x, a.z) + h;
        a.pitch = u < 420 ? 2.5 + 3 * (u / 420) : Math.max(0, 5.5 - (u - 420) / 80);
        a.hdg = r.h;
        if (u >= 420) { a.phase = P.ROLLOUT; a.u = u; }
        break;
      }
      case P.ROLLOUT: {
        const r = a.rw;
        a.v = Math.max(13, a.v - 2.1 * dt); a.u += a.v * dt;
        a.x = r.x + r.dx * a.u; a.z = r.z + r.dz * a.u; a.y = this._gy(a, a.x, a.z);
        a.pitch = Math.max(0, a.pitch - 1.2 * dt);
        if (a.v <= 13.5 || a.u > r.len - 300) {
          const st = this.net ? this._freeStand(ty.heavy) : null;
          const start = st ? this._nearestNode(a.x + r.dx * 150, a.z + r.dz * 150, (n) => n.kind === 'runway' && n.runway === r.id) : -1;
          const path = st && start >= 0 ? this._pathToStand(a.x, a.z, st, ty, start) : null;
          if (!path) { this._remove(a); return; }
          st.busy = a; a.stand = st; a.path = path; a.s = 0; a.phase = P.TAXI_IN;
        }
        break;
      }
      case P.TAXI_IN: case P.TAXI_OUT: {
        const path = a.path, rem = path.length - a.s;
        const turn = path.turnAhead(a.s, 45);
        let vt = turn > 0.5 ? 4.5 : turn > 0.2 ? 7 : 10.5;
        if (a.phase === P.TAXI_IN && a.s < 250) vt = Math.max(vt, 12);
        vt = Math.min(vt, Math.sqrt(2 * 0.7 * Math.max(0, rem - 1)));
        if (this._blockedAhead(a, 70)) { vt = 0; a.wait += dt; } else a.wait = 0;
        if (a.wait > 40) vt = 3;                      // give up waiting (deadlock breaker)
        a.v += Math.max(-1.6 * dt, Math.min(0.9 * dt, vt - a.v));
        a.s += a.v * dt;
        path.at(a.s, T);
        a.x = T.x; a.z = T.z; a.y = this._gy(a, a.x, a.z);
        this._turnTo(a, Math.atan2(T.hx, -T.hz) / D2R, dt, 25);
        a.pitch = 0; a.roll = 0;
        if (rem < 1.5 && a.v < 0.6) {
          if (a.phase === P.TAXI_IN) { if (a.stand.static) { this._remove(a); return; } this._park(a, a.stand, 240 + this.rand() * 420); }
          else { a.phase = P.LINEUP; a.t = 0; a.v = 0; }
        }
        break;
      }
      case P.PARKED: {
        a.t -= dt;
        if (a.t <= 0) {
          // departure runway: random 01L/01R, but never the one the player occupies (e.g. the default 01R spawn)
          let rw = this.rw[this.depRw[Math.floor(this.rand() * this.depRw.length)]];
          if (this._playerBlocksRunway(rw)) for (const id of this.depRw) if (!this._playerBlocksRunway(this.rw[id])) { rw = this.rw[id]; break; }
          a.rw = rw; a.pushFrom = { x: a.x, z: a.z, h: a.hdg };
          a.pushSide = this.rand() < 0.5 ? -1 : 1; a.phase = P.PUSH; a.t = 0;
        }
        break;
      }
      case P.PUSH: {
        // 60 s push: straight back 38 m, then reversing on a 32 m arc while the nose swings 90°
        a.t += dt;
        const k = Math.min(1, a.t / 60), f = a.pushFrom, h0 = f.h * D2R, sd = a.pushSide;
        const back = Math.min(1, k / 0.45) * 38, turn = Math.max(0, (k - 0.45) / 0.55);
        const bx = f.x - Math.sin(h0) * back, bz = f.z + Math.cos(h0) * back;
        const R = 32, th = sd * turn * Math.PI / 2;
        a.x = bx - sd * R * (Math.cos(h0) - Math.cos(h0 + th));
        a.z = bz + sd * R * (Math.sin(h0 + th) - Math.sin(h0));
        a.y = this._gy(a, a.x, a.z); a.hdg = f.h + th / D2R; a.v = 0;
        if (k >= 1) {
          if (a.stand) { a.stand.busy = null; a.stand = null; }
          const hh = a.hdg * D2R;
          a.path = this.net ? this._pathToRunway(a.x, a.z, Math.sin(hh), -Math.cos(hh), a.rw) : null;
          if (!a.path) { this._remove(a); return; }
          a.s = 0; a.phase = P.TAXI_OUT; a.wait = 0;
        }
        break;
      }
      case P.LINEUP: {
        const r = a.rw;
        this._turnTo(a, r.h, dt, 12);
        a.t += dt;
        const aligned = Math.abs(((a.hdg - r.h + 540) % 360) - 180) < 2;
        const busy = (this.rwBusy[r.ident] || 0) > simTime;
        const arrivalShort = this._arrivalShort();
        if (aligned && a.t > 12 && !busy && !arrivalShort && !this._playerBlocksRunway(r)) {
          a.phase = P.TAKEOFF; a.v = 0; a.gamma = 0; this.rwBusy[r.ident] = simTime + 55; this.stats.departures++;
          a.depHdg = this.rand() < 0.55 ? 95 + this.rand() * 30 : 290 + this.rand() * 25;
        }
        break;
      }
      case P.TAKEOFF: case P.CLIMB: case P.GOAROUND: {
        const hx = Math.sin(a.hdg * D2R), hz = -Math.cos(a.hdg * D2R);
        if (a.phase === P.TAKEOFF) {
          a.v += ty.accel * dt;
          if (a.v > ty.vRot) a.pitch = Math.min(12, a.pitch + 2.6 * dt);
          const gy = this._gy(a, a.x, a.z);
          if (a.pitch > 7) { a.gamma = Math.min(ty.climb, a.gamma + 1.6 * dt); }
          a.x += hx * a.v * dt; a.z += hz * a.v * dt;
          a.y = Math.max(gy, a.y + Math.sin(a.gamma * D2R) * a.v * dt);
          if (a.y - gy > 60) a.phase = P.CLIMB;
          break;
        }
        const tgtV = a.phase === P.GOAROUND ? 80 : 90;
        a.v += Math.max(-1, Math.min(1.2, tgtV - a.v)) * dt;
        const gTarget = a.phase === P.GOAROUND ? 6 : ty.climb;
        a.gamma += (gTarget - a.gamma) * Math.min(1, dt * 0.5);
        a.pitch += (a.gamma + 3 - a.pitch) * Math.min(1, dt * 0.8);
        if (a.phase === P.CLIMB && a.y > 380) {
          const d = ((a.depHdg - a.hdg + 540) % 360) - 180;
          const rate = Math.max(-2.5, Math.min(2.5, d * 0.25));
          a.hdg += rate * dt; a.roll += (rate * 9 - a.roll) * Math.min(1, dt * 0.8);
        } else a.roll *= 1 - Math.min(1, dt);
        const c = Math.cos(a.gamma * D2R);
        a.x += hx * a.v * c * dt; a.z += hz * a.v * c * dt; a.y += Math.sin(a.gamma * D2R) * a.v * dt;
        if (Math.hypot(a.x - 400, a.z - 12000) > 24000 || a.y > 3200) this._remove(a);
        break;
      }
      default: break;
    }
  }
  _turnTo(a, target, dt, rateDeg) {
    const d = ((target - a.hdg + 540) % 360) - 180;
    a.hdg += Math.max(-rateDeg * dt, Math.min(rateDeg * dt, d));
  }

  _render(simTime) {
    for (const t of this.types) t.n = 0;
    const dyn = this.dyn;
    for (const a of this.agents) {
      const ty = a.type; if (ty.n >= PER_LIVERY) continue;
      _e.set(a.pitch * D2R, -a.hdg * D2R, -a.roll * D2R, 'YXZ'); _q.setFromEuler(_e);
      _p.set(a.x, a.y, a.z);
      _m.compose(_p, _q, _s);
      ty.mesh.setMatrixAt(ty.n++, _m);
      // lights
      const air = a.phase === P.FINAL || a.phase >= P.TAKEOFF, onRw = a.phase === P.ROLLOUT || a.phase === P.LINEUP || a.phase === P.TAKEOFF;
      const moving = a.phase !== P.PARKED;
      const L = ty.lamps, e = _m.elements;
      const fx = -e[8], fy = -e[9], fz = -e[10];
      // nav: red left, green right, white tail
      this._lampW(e, L.wing, -1, _v); dyn.add(_v.x, _v.y, _v.z, 40, 1.5, 1.0, 0.35, 1.4, 0, 0, 0, 1, 1, 0);
      this._lampW(e, L.wing, 1, _v); dyn.add(_v.x, _v.y, _v.z, 1.0, 40, 8, 0.35, 1.4, 0, 0, 0, 1, 1, 0);
      this._lampW(e, L.tail, 1, _v); dyn.add(_v.x, _v.y, _v.z, 22, 22, 20, 0.3, 1.2, 0, 0, 0, 1, 1, 0);
      if (moving) {
        this._lampW(e, L.beaconTop, 1, _v); dyn.add(_v.x, _v.y, _v.z, 110, 6, 3, 0.4, 1.6, 0, 0, 0, 1, 1, a.bp);
        this._lampW(e, L.beaconBot, 1, _v); dyn.add(_v.x, _v.y, _v.z, 110, 6, 3, 0.4, 1.6, 0, 0, 0, 1, 1, a.bp * 1.03);
      }
      if (air || onRw) {
        this._lampW(e, L.wing, -1, _v); dyn.add(_v.x, _v.y, _v.z, 320, 320, 340, 0.4, 2.0, 0, 0, 0, 1, 1, -a.sp);
        this._lampW(e, L.wing, 1, _v); dyn.add(_v.x, _v.y, _v.z, 320, 320, 340, 0.4, 2.0, 0, 0, 0, 1, 1, -a.sp);
      }
      const landing = (a.phase === P.FINAL && a.dist < 16000) || onRw || (a.phase >= P.TAKEOFF && a.y < 1500);
      if (landing) {
        this._lampW(e, L.land, -1, _v); dyn.add(_v.x, _v.y, _v.z, 380, 360, 320, 0.9, 2.6, fx, fy, fz, 0.01, 10, 0);
        this._lampW(e, L.land, 1, _v); dyn.add(_v.x, _v.y, _v.z, 380, 360, 320, 0.9, 2.6, fx, fy, fz, 0.01, 10, 0);
      } else if (a.phase === P.TAXI_IN || a.phase === P.TAXI_OUT) {
        this._lampW(e, L.taxi, 1, _v); dyn.add(_v.x, _v.y, _v.z, 120, 115, 100, 0.5, 1.8, fx, fy, fz, 0.01, 8, 0);
      }
    }
    for (const t of this.types) {
      t.mesh.count = t.n; t.mesh.visible = t.n > 0;
      if (t.n) {   // bounding sphere of the instances (for frustum + shadow-cascade culling)
        const e = t.mesh.instanceMatrix.array, bs = t.mesh.boundingSphere; let cx = 0, cy = 0, cz = 0;
        for (let i = 0; i < t.n; i++) { cx += e[i * 16 + 12]; cy += e[i * 16 + 13]; cz += e[i * 16 + 14]; }
        cx /= t.n; cy /= t.n; cz /= t.n; let r = 0;
        for (let i = 0; i < t.n; i++) r = Math.max(r, Math.hypot(e[i * 16 + 12] - cx, e[i * 16 + 13] - cy, e[i * 16 + 14] - cz));
        bs.center.set(cx, cy, cz); bs.radius = r + t.radius;
        // shadows only near the camera (each caster costs one draw per cascade)
        const c = this.engine.camera.position; let dmin = Infinity;
        for (let i = 0; i < t.n; i++) dmin = Math.min(dmin, Math.hypot(e[i * 16 + 12] - c.x, e[i * 16 + 13] - c.y, e[i * 16 + 14] - c.z));
        t.mesh.castShadow = dmin < 1800;
      }
      if (t.n) { t.mesh.instanceMatrix.clearUpdateRanges(); t.mesh.instanceMatrix.addUpdateRange(0, t.n * 16); t.mesh.instanceMatrix.needsUpdate = true; }
    }
  }

  /** Debug/test helper: agents as plain objects. */
  list() { return this.agents.map((a) => ({ id: a.type.id, phase: Object.keys(P).find((k) => P[k] === a.phase), x: Math.round(a.x), y: Math.round(a.y), z: Math.round(a.z), hdg: Math.round(a.hdg), v: Math.round(a.v) })); }
  dispose() { for (const t of this.types) { t.geo.dispose(); t.mat.map?.dispose(); t.mat.dispose(); } }
}
