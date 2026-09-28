// D — city: buildings, trees, night lights (engine.city). Contract: ARCHITECTURE.md §5/§6/§8, notes: docs/agents/D.md.
//
// LOD quadtree over A2's 1024 m tile grid: level 0 = one tile (full detail: footprints, parametric roofs, party-wall
// culling, trees), level 1 = 2x2 tiles (important buildings as footprints + houses as boxes), level 2 = 4x4 tiles
// (landmark-class buildings only). Nodes are built in Web Workers (builder.js), shown with a dithered fade and
// replaced with a complementary dithered cross-fade. Street/obstruction lights are per-node point sprites.
//
// API: engine.city = { stats, waitIdle(ms), rebuild(), setVisible(on), group, ... }
import * as THREE from 'three';
import { BuildPool } from './workers.js';
import { createBuildingMaterials, createLightMaterials, createTreeMaterials, makeTreeTemplate } from './materials.js';
import { createBuildingCollider } from './colliders.js';

const MODES = ['near', 'mid', 'far', 'near2'];
const SHIFT = [0, 1, 2, 0];            // node size = tile << SHIFT[level]
const PRIO = [0, 2, 3, 1];
const FADE_S = 0.8;
const REFLECT_LAYER = 1;

export async function create(engine, { onProgress } = {}) {
  const data = engine.data?.city;
  if (!data) { console.warn('[city] no city data (engine.data.city) — city disabled'); onProgress?.(1); return null; }
  let sys;
  try { sys = new CitySystem(engine, data); } catch (err) { console.warn('[city] init failed', err); onProgress?.(1); return null; }
  onProgress?.(1);
  return sys;
}

function litFraction(h) {   // share of lit windows vs local time
  const P = [[0, 0.34], [2, 0.18], [4, 0.12], [6, 0.24], [8, 0.3], [17, 0.42], [19.5, 0.58], [22, 0.5], [24, 0.34]];
  h = ((h % 24) + 24) % 24;
  for (let k = 1; k < P.length; k++) if (h <= P[k][0]) { const [a, fa] = P[k - 1], [b, fb] = P[k]; return fa + ((h - a) / (b - a)) * (fb - fa); }
  return 0.34;
}

class CitySystem {
  constructor(engine, data) {
    this.engine = engine; this.data = data;
    this.name = 'city';
    this.order = 500;
    this.group = new THREE.Group(); this.group.name = 'city';
    engine.scene.add(this.group);
    this.bmat = createBuildingMaterials(engine);
    this.lmat = createLightMaterials(engine);
    this.tmat = createTreeMaterials(engine);
    this.pool = new BuildPool(2);
    this.nodes = new Map();
    this.transitions = [];
    this.results = [];
    this.loading = 0;
    this._lastSel = new THREE.Vector3(1e9, 0, 0);
    this._selT = 0;
    this._dirty = true;
    this._treeRef = new THREE.Vector3(1e9, 0, 0);
    this._treesDirty = true;
    this.visible = true;
    this.stats = { nodes: 0, shown: 0, tris: 0, drawCalls: 0, trees: 0, nearTrees: 0, lights: 0, builds: 0, buildMs: 0, pending: 0, cpuMs: 0, workers: this.pool.workers.length };
    const T = engine.data?.tiles;
    this.tiles = T || null;
    // node key sets with data (levels 1, 2) + tile infos
    this.hasNode = [new Set(), new Set(), new Set()];
    for (const t of data.tiles.values()) { this.hasNode[0].add(key(0, t.i, t.j)); this.hasNode[1].add(key(1, t.i >> 1, t.j >> 1)); this.hasNode[2].add(key(2, t.i >> 2, t.j >> 2)); }
    // near trees (global instanced set, refilled around the camera)
    this._initNearTrees();
    // collisions
    try { engine.world?.addColliderProvider?.(createBuildingCollider(engine, data)); } catch (err) { console.warn('[city] collider provider failed', err); }
    this._onSettings = ({ key: k }) => {
      if (['cityRadius', 'cityFarRadius', 'quality'].includes(k)) this._dirty = true;
      if (['treeDensity', 'lightsDensity', 'quality'].includes(k)) this.rebuild();
    };
    engine.events?.on?.('settings', this._onSettings);
    engine.events?.on?.('spawn', () => { this._dirty = true; });
  }

  get settings() {
    const s = this.engine.settings;
    return { near: s.get('cityRadius') ?? 4000, far: s.get('cityFarRadius') ?? 20000, trees: s.get('treeDensity') ?? 0.85, lights: s.get('lightsDensity') ?? 1 };
  }

  // ------------------------------------------------------------------ selection
  _select() {
    const cam = this.engine.camera.position, st = this.settings;
    const S = this.data.tileSize, X0 = this.data.x0, Z0 = this.data.z0;
    let ground = 0; try { ground = this.engine.world.getTerrainHeight(cam.x, cam.z) || 0; } catch { /* ignore */ }
    const alt = Math.max(0, cam.y - Math.max(0, ground));
    const near = st.near, far = st.far, mid = Math.min(far, near * 2.0), inner = near * 0.5;
    const dist = (lv, i, j) => {
      const sz = S << SHIFT[lv], x0 = X0 + i * sz, z0 = Z0 + j * sz;
      const dx = Math.max(x0 - cam.x, 0, cam.x - (x0 + sz)), dz = Math.max(z0 - cam.z, 0, cam.z - (z0 + sz));
      return Math.sqrt(dx * dx + dz * dz + alt * alt);
    };
    const wanted = new Set();
    const S4 = S * 4;
    const i0 = Math.floor((cam.x - far - X0) / S4), i1 = Math.floor((cam.x + far - X0) / S4);
    const j0 = Math.floor((cam.z - far - Z0) / S4), j1 = Math.floor((cam.z + far - Z0) / S4);
    for (let j4 = j0; j4 <= j1; j4++) for (let i4 = i0; i4 <= i1; i4++) {
      if (!this.hasNode[2].has(key(2, i4, j4))) continue;
      const d4 = dist(2, i4, j4);
      if (d4 > far) continue;
      if (d4 >= mid) { wanted.add(key(2, i4, j4)); continue; }
      for (let j2 = 2 * j4; j2 < 2 * j4 + 2; j2++) for (let i2 = 2 * i4; i2 < 2 * i4 + 2; i2++) {
        if (!this.hasNode[1].has(key(1, i2, j2))) continue;
        if (dist(1, i2, j2) >= near) { wanted.add(key(1, i2, j2)); continue; }
        for (let j = 2 * j2; j < 2 * j2 + 2; j++) for (let i = 2 * i2; i < 2 * i2 + 2; i++) if (this.hasNode[0].has(key(0, i, j))) wanted.add(dist(0, i, j) < inner ? key(0, i, j) : key(3, i, j));
      }
    }
    for (const n of this.nodes.values()) n.wanted = wanted.has(n.key);
    for (const k of wanted) {
      let n = this.nodes.get(k);
      if (!n) { n = this._makeNode(k); this.nodes.set(k, n); }
      n.wanted = true;
      const lv = n.level, sz = S << SHIFT[lv];
      n.prio = PRIO[lv] * 1e6 + dist(lv, n.i, n.j) / sz;
    }
    // forget nodes that are neither wanted nor shown
    for (const [k, n] of this.nodes) if (!n.wanted && !n.shown && !n.inTransition) { n.cancelled = true; this._disposeNode(n); this.nodes.delete(k); }
    this._displayDirty = true;
  }

  _makeNode(k) {
    const level = Math.floor(k / 1e8), i = Math.floor((k % 1e8) / 1e4) - 5000, j = (k % 1e4) - 5000;
    const S = this.data.tileSize << SHIFT[level];
    return { key: k, level, i, j, x0: this.data.x0 + i * S, z0: this.data.z0 + j * S, size: S, state: 'new', wanted: true, shown: false, inTransition: false, prio: 0, objs: [] };
  }

  // ------------------------------------------------------------------ loading + building
  _kickLoads() {
    let best = null;
    for (const n of this.nodes.values()) if (n.wanted && n.state === 'new' && (!best || n.prio < best.prio)) best = n;
    if (!best) return false;
    best.state = 'loading';
    this.loading++;
    this._loadAndBuild(best).catch((err) => { if (!best.cancelled) { console.warn('[city] node failed', err?.message || err); best.state = 'empty'; } })
      .finally(() => { this.loading--; });
    return true;
  }

  async _loadAndBuild(n) {
    const d = this.data, lv = n.level, per = 1 << SHIFT[lv], detail = lv === 0 || lv === 3;
    const ti0 = n.i * per, tj0 = n.j * per;
    const tiles = [], keys = [];
    for (let j = tj0; j < tj0 + per; j++) for (let i = ti0; i < ti0 + per; i++) if (d.hasTile(i, j)) keys.push([i, j]);
    for (let k = 0; k < keys.length; k += 4) {       // 4 tiles in flight (A2 decodes on the main thread)
      if (n.cancelled) return;
      const got = await Promise.all(keys.slice(k, k + 4).map(([i, j]) => d.loadTile(i, j).catch(() => null)));
      for (const t of got) if (t) tiles.push(t);
    }
    if (n.cancelled) return;
    const st = this.settings;
    const maxLod = lv === 0 ? 3 : lv === 1 || lv === 3 ? 2 : 1;
    const req = {
      id: n.key, mode: MODES[lv], ox: n.x0, oz: n.z0,
      tiles: tiles.map((t) => ({ i: t.i, j: t.j, x0: t.x0, z0: t.z0, B: pickBuildings(t.buildings, maxLod, lv === 0), T: detail ? t.trees || null : null, L: pickLights(t.lights), R: detail ? pickRoads(t.roads) : null })),
      excl: this._exclusions(), hmap: detail ? this._heightTile(n) : null, mask: detail && st.trees > 0 ? this._maskTile(n) : null,
      opts: { treeDensity: st.trees, lightsDensity: st.lights, tallH: 60, obstH: 100, midBoxMinH: 8 },
    };
    n.state = 'building';
    const t0 = performance.now();
    const transfer = [];
    for (const t of req.tiles) { if (t.B) for (const v of Object.values(t.B)) if (v?.buffer) transfer.push(v.buffer); if (t.L) transfer.push(t.L.xz.buffer, t.L.y.buffer, t.L.type.buffer); if (t.R) transfer.push(t.R.xz.buffer, t.R.y.buffer); }
    if (req.hmap) transfer.push(req.hmap.data.buffer);
    const msg = await this.pool.build(req, this.pool.fallback ? [] : transfer, n.prio).catch((err) => { if (String(err?.message) !== 'cancelled') throw err; return null; });
    if (!msg || n.cancelled) return;
    this.stats.builds++; this.stats.buildMs = Math.round(performance.now() - t0);
    this.results.push({ n, msg });
  }

  _exclusions() {
    const ex = this.engine.world?.exclusions || [];
    if (this._exSrc !== ex.length) {
      this._exSrc = ex.length;
      this._ex = ex.map((e) => (e.polygon ? { polygon: e.polygon.map((p) => [p[0], p[1]]), bbox: e.bbox } : { x: e.x, z: e.z, radius: e.radius }));
    }
    return this._ex;
  }

  _heightTile(n) {
    const T = this.tiles; if (!T?.getHeightTile) return null;
    try {
      for (let L = 7; L >= 0; L--) {
        const sh = 7 - L, i = n.i >> sh, j = n.j >> sh;
        if (!T.has(0, L, i, j)) continue;
        const data = T.getHeightTile(L, i, j); if (!data) continue;
        const size = T.root.size / 2 ** L;
        return { data, x0: T.root.x0 + i * size, z0: T.root.z0 + j * size, size, n: 129 };
      }
    } catch (err) { console.warn('[city] height tile', err?.message || err); }
    return null;
  }

  _maskTile(n) {
    const T = this.tiles; if (!T?.getMaskPixels) return null;
    try {
      for (let L = 7; L >= 0; L--) {
        const sh = 7 - L, i = n.i >> sh, j = n.j >> sh;
        if (!T.has(2, L, i, j)) continue;
        const data = T.getMaskPixels(L, i, j); if (!data) continue;
        const size = T.root.size / 2 ** L;
        return { data, x0: T.root.x0 + i * size, z0: T.root.z0 + j * size, size, res: 256, border: 2 };
      }
    } catch (err) { console.warn('[city] mask tile', err?.message || err); }
    return null;
  }

  _integrate(n, msg) {
    const g = msg.geo, lv = n.level, pad = 160;
    const s = msg.stats;
    n.stats = s;
    if (g.idx.length) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', freeAfterUpload(new THREE.BufferAttribute(g.pos, 3)));
      geo.setAttribute('normal', freeAfterUpload(new THREE.BufferAttribute(g.nrm, 3, true)));
      geo.setAttribute('aWall', freeAfterUpload(new THREE.BufferAttribute(g.wall, 4)));
      geo.setAttribute('aPrm', freeAfterUpload(new THREE.BufferAttribute(g.prm, 4)));
      geo.setAttribute('aCol', freeAfterUpload(new THREE.BufferAttribute(g.col, 4, true)));
      geo.setIndex(freeAfterUpload(new THREE.BufferAttribute(g.idx, 1)));
      geo.boundingBox = new THREE.Box3(new THREE.Vector3(-pad, msg.minY, -pad), new THREE.Vector3(n.size + pad, msg.maxY, n.size + pad));
      geo.boundingSphere = geo.boundingBox.getBoundingSphere(new THREE.Sphere());
      const mat = this.bmat.make();
      const mesh = new THREE.Mesh(geo, mat);
      mesh.name = `city-${MODES[lv]}-${n.i},${n.j}`;
      mesh.position.set(n.x0, 0, n.z0);
      mesh.matrixAutoUpdate = false; mesh.updateMatrix();
      mesh.castShadow = lv === 0; mesh.receiveShadow = true;
      if (s.tall > 0) mesh.layers.enable(REFLECT_LAYER);
      mesh.userData.fade = mat.userData.ctFade;
      n.objs.push(mesh);
      n.tris = g.idx.length / 3;
    } else n.tris = 0;
    if (msg.lights.length) {
      const ib = new THREE.InterleavedBuffer(msg.lights, 4);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.InterleavedBufferAttribute(ib, 3, 0));
      geo.setAttribute('aInfo', new THREE.InterleavedBufferAttribute(ib, 4, 0));
      geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(n.size / 2, (msg.minY + msg.maxY) / 2 || 50, n.size / 2), n.size * 0.75 + 400);
      const mat = this.lmat.make();
      const pts = new THREE.Points(geo, mat);
      pts.name = `city-lights-${n.i},${n.j}`;
      pts.position.set(n.x0, 0, n.z0); pts.matrixAutoUpdate = false; pts.updateMatrix();
      pts.renderOrder = 10;
      pts.userData.fade = mat.userData.ctFade; pts.userData.isLights = true;
      pts.visible = false;
      n.objs.push(pts);
      n.nLights = msg.lights.length / 4;
    }
    if (msg.pools?.length) {
      const ib = new THREE.InstancedInterleavedBuffer(msg.pools, 6);
      const geo = new THREE.InstancedBufferGeometry();
      geo.setIndex(this.lmat.quad.index.clone()); geo.setAttribute('position', this.lmat.quad.attributes.position.clone());
      geo.setAttribute('iPool', new THREE.InterleavedBufferAttribute(ib, 4, 0));
      geo.setAttribute('iSlope', new THREE.InterleavedBufferAttribute(ib, 2, 4));
      geo.instanceCount = msg.pools.length / 6;
      geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(n.size / 2, (msg.minY + msg.maxY) / 2 || 50, n.size / 2), n.size * 0.75 + 300);
      const mat = this.lmat.makePool();
      const mesh = new THREE.Mesh(geo, mat);
      mesh.name = `city-pools-${n.i},${n.j}`;
      mesh.position.set(n.x0, 0, n.z0); mesh.matrixAutoUpdate = false; mesh.updateMatrix();
      mesh.renderOrder = 9;
      mesh.userData.fade = mat.userData.ctFade; mesh.userData.isPools = true;
      mesh.visible = false;
      n.objs.push(mesh);
    }
    if (msg.trees?.count) {
      const tr = msg.trees, c = tr.count;
      for (let k = 0; k < c; k++) { tr.pos[4 * k] += n.x0; tr.pos[4 * k + 2] += n.z0; }
      n.trees = tr;
      const geo = this._farTreeTemplate.clone();
      geo.setAttribute('iPos', new THREE.InstancedBufferAttribute(tr.pos, 4));
      geo.setAttribute('iPrm', new THREE.InstancedBufferAttribute(tr.prm, 4));
      geo.instanceCount = c;
      geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(n.x0 + n.size / 2, (msg.minY + msg.maxY) / 2 || 50, n.z0 + n.size / 2), n.size * 0.75 + 200);
      const mesh = new THREE.Mesh(geo, this._farTreeMat);
      mesh.name = `city-trees-${n.i},${n.j}`;
      n.treeMesh = mesh;
      mesh.matrixAutoUpdate = false;
      mesh.receiveShadow = true;
      n.objs.push(mesh);
      this._treesDirty = true;
    }
    n.state = 'ready';
    this._displayDirty = true;
  }

  _disposeNode(n) {
    for (const o of n.objs) { o.parent?.remove(o); o.geometry?.dispose(); if (o.material !== this._farTreeMat) o.material?.dispose(); }
    n.objs = []; n.shown = false;
    if (n.trees) { n.trees = null; this._treesDirty = true; }
  }

  // ------------------------------------------------------------------ display / transitions
  _overlap(a, b) { return a.x0 < b.x0 + b.size && b.x0 < a.x0 + a.size && a.z0 < b.z0 + b.size && b.z0 < a.z0 + a.size; }

  _updateDisplay() {
    const nodes = [...this.nodes.values()];
    const ready = (n) => n.state === 'ready' || n.state === 'empty';
    for (const n of nodes) {
      if (!n.wanted || n.shown || n.inTransition || !ready(n)) continue;
      const olds = nodes.filter((o) => o.shown && !o.wanted && !o.inTransition && this._overlap(o, n));
      if (!olds.length) { this._startTransition([n], []); continue; }
      // replace each old node once all wanted nodes overlapping it are ready
      const inc = new Set(), out = [];
      let ok = true;
      for (const o of olds) {
        const reps = nodes.filter((r) => r.wanted && this._overlap(r, o));
        if (!reps.every(ready)) { ok = false; break; }
        for (const r of reps) if (!r.shown && !r.inTransition) inc.add(r);
        out.push(o);
      }
      if (ok) this._startTransition([...inc], out);
    }
    for (const o of nodes) {
      if (!o.shown || o.wanted || o.inTransition) continue;
      if (!nodes.some((r) => r.wanted && this._overlap(r, o))) this._startTransition([], [o]);
    }
  }

  _startTransition(inc, out) {
    const tr = { t0: performance.now() / 1000, inc, out };
    for (const n of inc) { n.inTransition = true; n.shown = true; for (const o of n.objs) { o.userData.fade?.value.set(0, 0); if (!o.parent) this.group.add(o); } }
    for (const n of out) { n.inTransition = true; for (const o of n.objs) o.userData.fade?.value.set(0, 1); }
    this.transitions.push(tr);
  }

  _updateTransitions() {
    const now = performance.now() / 1000;
    for (let k = this.transitions.length - 1; k >= 0; k--) {
      const tr = this.transitions[k];
      const c = Math.min(1, (now - tr.t0) / FADE_S);
      for (const n of tr.inc) for (const o of n.objs) o.userData.fade?.value.set(c, 0);
      for (const n of tr.out) for (const o of n.objs) o.userData.fade?.value.set(c, 1);
      if (c >= 1) {
        for (const n of tr.inc) { n.inTransition = false; for (const o of n.objs) o.userData.fade?.value.set(1, 0); }
        for (const n of tr.out) { n.inTransition = false; this._disposeNode(n); if (!n.wanted) this.nodes.delete(n.key); else n.state = 'new'; }
        this.transitions.splice(k, 1);
        this._treesDirty = true; this._displayDirty = true;
      }
    }
  }

  // ------------------------------------------------------------------ trees
  _initNearTrees() {
    this._farTreeTemplate = makeTreeTemplate('octa', false);
    this._farTreeMat = this.tmat.make(0);
    const tpl = makeTreeTemplate('ico1', true);
    this.nearCap = 24000;
    const pos = new THREE.InstancedBufferAttribute(new Float32Array(this.nearCap * 4), 4); pos.setUsage(THREE.DynamicDrawUsage);
    const prm = new THREE.InstancedBufferAttribute(new Float32Array(this.nearCap * 4), 4); prm.setUsage(THREE.DynamicDrawUsage);
    tpl.setAttribute('iPos', pos); tpl.setAttribute('iPrm', prm);
    tpl.instanceCount = 0;
    tpl.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1);
    const mesh = new THREE.Mesh(tpl, this.tmat.make(1));
    mesh.customDepthMaterial = this.tmat.makeDepth(1);
    mesh.castShadow = true; mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false; mesh.frustumCulled = true;
    mesh.name = 'city-trees-near';
    this.nearTrees = mesh;
    this.group.add(mesh);
  }

  _updateNearTrees(cam) {
    const R = this.tmat.shared.ctNearR.value;
    const moved = Math.hypot(cam.x - this._treeRef.x, cam.z - this._treeRef.z);
    this._treeT = (this._treeT || 0) - this._dt;
    if (moved < R * 0.12 && (!this._treesDirty || this._treeT > 0)) return;
    this._treeT = 0.5;
    this._treesDirty = false; this._treeRef.copy(cam);
    const reach = R * 1.2 + 80, r2 = reach * reach;
    const geo = this.nearTrees.geometry, P = geo.attributes.iPos, Q = geo.attributes.iPrm;
    let m = 0;
    for (const n of this.nodes.values()) {
      if (!n.trees || !n.shown || (n.level !== 0 && n.level !== 3)) continue;
      if (Math.max(n.x0 - cam.x, 0, cam.x - n.x0 - n.size) > reach || Math.max(n.z0 - cam.z, 0, cam.z - n.z0 - n.size) > reach) continue;
      const tp = n.trees.pos, tq = n.trees.prm;
      for (let k = 0; k < n.trees.count && m < this.nearCap; k++) {
        const dx = tp[4 * k] - cam.x, dz = tp[4 * k + 2] - cam.z;
        if (dx * dx + dz * dz > r2) continue;
        const a = P.array, b = Q.array, o = 4 * m, q = 4 * k;
        a[o] = tp[q]; a[o + 1] = tp[q + 1]; a[o + 2] = tp[q + 2]; a[o + 3] = tp[q + 3];
        b[o] = tq[q]; b[o + 1] = tq[q + 1]; b[o + 2] = tq[q + 2]; b[o + 3] = tq[q + 3]; m++;
      }
    }
    geo.instanceCount = m;
    if (m > 0) {
      P.clearUpdateRanges(); Q.clearUpdateRanges();
      P.addUpdateRange(0, m * 4); Q.addUpdateRange(0, m * 4);
      P.needsUpdate = true; Q.needsUpdate = true;
    }
    geo.boundingSphere.center.set(cam.x, cam.y, cam.z); geo.boundingSphere.radius = reach + 60 + Math.abs(cam.y);
    this.stats.nearTrees = m;
  }

  // ------------------------------------------------------------------ frame
  update(dt) {
    const t0 = performance.now();
    const e = this.engine, env = e.env, cam = e.camera.position;
    if (!this.visible) return;
    this._dt = dt;
    // shared uniforms
    const nf = env.nightFactor || 0;
    this.bmat.shared.ctNight.value = nf;
    this.bmat.shared.ctLit.value = litFraction(e.sky?.getTimeOfDay?.() ?? env.timeOfDay ?? 12);
    const lu = this.lmat.shared;
    lu.uNight.value = smooth(0.12, 0.55, nf);
    const fov = (e.camera.fov * Math.PI) / 180;
    lu.uPx.value = (e.sharedUniforms.uResolution.value.y || e.height || 720) / (2 * Math.tan(fov / 2));
    const st = this.settings;
    this.tmat.shared.ctCam.value.copy(cam);
    this.tmat.shared.ctNearR.value = Math.min(500, 150 + 300 * st.trees);
    this.tmat.shared.ctFarR.value = st.near;
    const th = this.tmat.shared.ctThin.value; th.set(900, st.near * 1.1, 0.3);
    // selection (throttled)
    this._selT -= dt;
    if (this._dirty || (this._selT <= 0 && cam.distanceToSquared(this._lastSel) > 20 * 20)) {
      this._select(); this._lastSel.copy(cam); this._dirty = false; this._selT = 0.25;
    }
    for (let k = 0; k < 4 && this.loading < 4; k++) if (!this._kickLoads()) break;
    if (this.pool.fallback) this.pool.runMain();
    // integrate at most 2 results per frame
    const maxInt = e.params?.test ? 12 : 2;
    for (let k = 0; k < maxInt && this.results.length; k++) {
      const { n, msg } = this.results.shift();
      if (n.cancelled || this.nodes.get(n.key) !== n) continue;
      try { this._integrate(n, msg); } catch (err) { console.warn('[city] integrate failed', err); n.state = 'empty'; }
    }
    if (this._displayDirty) { this._displayDirty = false; this._updateDisplay(); }
    this._updateTransitions();
    // light sprites only at night
    const lightsOn = lu.uNight.value > 0.002;
    let tris = 0, shown = 0, lights = 0, trees = 0, draws = 0;
    for (const n of this.nodes.values()) {
      if (!n.shown) continue;
      shown++; tris += n.tris || 0;
      if (n.trees && n.treeMesh) {   // far trees: draw the seed-sorted prefix matching the shader's distance thinning
        const dx = Math.max(n.x0 - cam.x, 0, cam.x - n.x0 - n.size), dz = Math.max(n.z0 - cam.z, 0, cam.z - n.z0 - n.size), d = Math.hypot(dx, dz);
        const f = d > st.near ? 0 : Math.min(1, Math.max(th.z, 1 - (d - th.x) / th.y));
        n.treeMesh.geometry.instanceCount = Math.ceil(n.trees.count * f);
        n.treeMesh.visible = f > 0;
        trees += n.treeMesh.geometry.instanceCount;
      }
      for (const o of n.objs) {
        if (o.userData.isLights) { o.visible = lightsOn; if (lightsOn) { lights += n.nLights || 0; draws++; } }
        else if (o.userData.isPools) {
          const dx = Math.max(n.x0 - cam.x, 0, cam.x - n.x0 - n.size), dz = Math.max(n.z0 - cam.z, 0, cam.z - n.z0 - n.size);
          o.visible = lightsOn && Math.hypot(dx, dz, cam.y - 50) < lu.uPoolR.value;
          if (o.visible) draws++;
        } else draws++;
      }
    }
    this._updateNearTrees(cam);
    const s = this.stats;
    s.nodes = this.nodes.size; s.shown = shown; s.tris = tris; s.lights = lights; s.trees = trees; s.drawCalls = draws + 1;
    s.pending = this.pool.pending + this.loading + this.results.length;
    s.cpuMs += (performance.now() - t0 - s.cpuMs) * 0.1;
  }

  /** Resolves true when every wanted node is built and shown (or false after ms). */
  waitIdle(ms = 60000) {
    const t0 = performance.now();
    return new Promise((resolve) => {
      const check = () => {
        let idle = !this.results.length && !this.loading && this.pool.idle && !this.transitions.length && !this._dirty;
        if (idle) for (const n of this.nodes.values()) if (n.wanted && !n.shown && n.state !== 'empty') { idle = false; break; }
        if (idle) return resolve(true);
        if (performance.now() - t0 > ms) return resolve(false);
        setTimeout(check, 200);
      };
      check();
    });
  }

  rebuild() {
    for (const n of this.nodes.values()) { n.cancelled = true; this._disposeNode(n); }
    this.nodes.clear(); this.transitions = []; this.results = [];
    this._dirty = true; this._treesDirty = true;
  }

  setVisible(on) { this.visible = on; this.group.visible = on; }

  dispose() {
    this.rebuild();
    this.pool.dispose();
    this.engine.events?.off?.('settings', this._onSettings);
    this.group.parent?.remove(this.group);
  }
}

function key(level, i, j) { return level * 1e8 + (i + 5000) * 1e4 + (j + 5000); }
function smooth(a, b, x) { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }
function freeAfterUpload(attr) { attr.onUpload(function () { this.array = null; }); return attr; }

function pickRoads(R) {
  if (!R || !R.count) return null;
  let any = false; for (let k = 0; k < R.count; k++) if ((R.flags[k] & 4) && R.cls[k] <= 3) { any = true; break; }
  return any ? { count: R.count, vertStart: R.vertStart, xz: R.xz.slice(), y: R.y.slice(), cls: R.cls.slice(), flags: R.flags.slice(), width: R.width } : null;
}
function pickLights(L) { return L && L.count ? { count: L.count, xz: L.xz.slice(), y: L.y.slice(), type: L.type.slice() } : null; }

/** Copy (a prefix of) A2's building arrays for the worker: buildings are sorted by LOD class, so lod <= maxLod is a prefix. */
function pickBuildings(B, maxLod, all) {
  if (!B || !B.count) return null;
  let n = B.count;
  if (!all && B.lod) { n = 0; while (n < B.count && B.lod[n] <= maxLod) n++; }
  if (!n) return null;
  const nr = B.ringStart[n], nv = B.vertStart[nr];
  const cut = (a, len) => (a ? a.slice(0, len) : null);
  return {
    count: n, ringStart: cut(B.ringStart, n + 1), vertStart: cut(B.vertStart, nr + 1), xz: cut(B.xz, 2 * nv), edge: cut(B.edge, nv),
    ground: cut(B.ground, n), base: cut(B.base, n), eave: cut(B.eave, n), top: cut(B.top, n), roofShape: cut(B.roofShape, n), roofDir: cut(B.roofDir, n),
    cls: cut(B.cls, n), style: cut(B.style, n), levels: cut(B.levels, n), flags: cut(B.flags, n), lod: cut(B.lod, n),
    wallColor: cut(B.wallColor, 3 * n), roofColor: cut(B.roofColor, 3 * n),
  };
}
