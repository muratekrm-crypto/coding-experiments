// Chunked streaming + LOD for buildings and roads.
//
//   tiles  (4 km, 9×9 over the inner region): LOD2 = every building as a compact prism,
//          LOD3 = only big/tall buildings; major roads.
//   chunks (1 km, 4×4 per tile): LOD1 = all buildings simplified (compact format),
//          LOD0 = full detail (parapets, rooftop clutter, window columns); all roads.
// A tile "splits" into its chunks within settings.cityRadius (3-D distance); chunks switch to
// LOD0 within LOD_BY_QUALITY.near. Every swap is a dithered cross-fade (no popping). Geometry is
// built in Web Workers (workers.js); the main thread only wraps the arrays and uploads them.

import * as THREE from 'three';
import { CHUNK, TILE, REGION, CHUNK_QUANT, TILE_QUANT } from './config.js';
import { rasterPatch } from './source.js';

const FADE_TIME = 0.7;           // seconds for a cross-fade
const DISPOSE_AFTER = 4.0;       // seconds a hidden, unwanted mesh is kept
const Y_MIN = -5, Y_MAX = 160;   // vertical extent used for node distances

function freeArray() { this.array = null; }

/** Distance from p to an axis-aligned box. */
function boxDist(p, x0, z0, size) {
  const dx = Math.max(x0 - p.x, 0, p.x - (x0 + size));
  const dz = Math.max(z0 - p.z, 0, p.z - (z0 + size));
  const dy = Math.max(Y_MIN - p.y, 0, p.y - Y_MAX);
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

/** keep a layer resident while it is still (partly) visible */
function keepVisible(L) { if (L.alpha > 0) { L.wanted = true; return true; } return false; }
function holdVisible(L) { if (L.alpha > 0) { L.wanted = true; L.target = 1; } }

class Layer {
  constructor(node, kind, lod) {
    this.node = node; this.kind = kind; this.lod = lod;
    this.state = 0;          // 0 none, 1 pending, 2 ready (mesh may be null = empty)
    this.mesh = null;
    this.alpha = 0;          // visible fraction
    this.target = 0;
    this.wanted = false;
    this.idle = 0;           // seconds hidden & unwanted
    this.fadeMat = null;
    this.gen = 0;
  }
  get ready() { return this.state === 2; }
}

export class CityStreamer {
  /**
   * @param {object} engine
   * @param {import('./workers.js').BuildPool} pool
   * @param {object} mats { bDetail, bFar, road, bDetailFade, bFarFade, roadFade (FadePool) }
   * @param {object} counts { bCount, rCount } per chunk (from worker init)
   */
  constructor(engine, pool, mats, counts, group) {
    this.engine = engine;
    this.pool = pool;
    this.mats = mats;
    this.group = group;
    this.counts = counts;
    this.cols = Math.round((REGION.maxX - REGION.minX) / CHUNK);
    this.tcols = Math.round((REGION.maxX - REGION.minX) / TILE);
    this.tiles = [];
    for (let tz = 0; tz < this.tcols; tz++) {
      for (let tx = 0; tx < this.tcols; tx++) {
        const t = { type: 'tile', tx, tz, x0: REGION.minX + tx * TILE, z0: REGION.minZ + tz * TILE, size: TILE, split: false, dist: 1e9, chunks: [], bCount: 0, rCount: 0 };
        t.lod2 = new Layer(t, 'bld', 2); t.lod3 = new Layer(t, 'bld', 3); t.roads = new Layer(t, 'road', 2);
        const per = TILE / CHUNK;
        for (let j = 0; j < per; j++) for (let i = 0; i < per; i++) {
          const cx = tx * per + i, cz = tz * per + j;
          const ci = cz * this.cols + cx;
          const c = { type: 'chunk', ci, x0: REGION.minX + cx * CHUNK, z0: REGION.minZ + cz * CHUNK, size: CHUNK, dist: 1e9, tile: t,
            bCount: counts?.bCount?.[ci] || 0, rCount: counts?.rCount?.[ci] || 0, useLod0: false };
          c.lod0 = new Layer(c, 'bld', 0); c.lod1 = new Layer(c, 'bld', 1); c.roads = new Layer(c, 'road', 1); c.roads0 = new Layer(c, 'road', 0);
          t.chunks.push(c);
          t.bCount += c.bCount; t.rCount += c.rCount;
        }
        this.tiles.push(t);
      }
    }
    this.layers = [];
    for (const t of this.tiles) {
      this.layers.push(t.lod2, t.lod3, t.roads);
      for (const c of t.chunks) this.layers.push(c.lod0, c.lod1, c.roads, c.roads0);
    }
    this.frustum = new THREE.Frustum();
    this._m = new THREE.Matrix4();
    this._sphere = new THREE.Sphere();
    this.readyQueue = [];
    this.stats = { jobs: 0, jobMs: 0, meshes: 0, tris: 0, geoBytes: 0, lastJobs: [] };
    this.boost = 0;
    this.radii = { city: 4000, far: 20000, near: 1200, bigFrac: 0.5 };
    this.idle = false;
    this.splitFrac = 0.75;
    this.frame = 0;
  }

  setRadii(r) { Object.assign(this.radii, r); }

  /**
   * Decide which layers are wanted and their fade targets. Every swap is a simultaneous
   * complementary cross-fade (incoming uses dither dn < a, outgoing dn >= 1 - a).
   */
  _plan(cam) {
    const { city, far, near, bigFrac } = this.radii;
    for (const L of this.layers) { L.wanted = false; L.target = 0; }
    let fading = false;
    for (const t of this.tiles) {
      t.dist = boxDist(cam, t.x0, t.z0, TILE);
      if (t.bCount === 0 && t.rCount === 0) continue;
      const inRange = t.dist < far * 1.05;
      const wantSplit = inRange && t.dist < (t.split ? city * 1.12 : city) * this.splitFrac;
      for (const c of t.chunks) c.dist = boxDist(cam, c.x0, c.z0, CHUNK);
      if (wantSplit) {
        let allReady = true;
        for (const c of t.chunks) {
          c.useLod0 = c.bCount > 0 && c.dist < (c.useLod0 ? near * 1.15 : near);
          if (c.bCount > 0) { c.lod1.wanted = true; if (!c.lod1.ready) allReady = false; }
          if (c.rCount > 0) { c.roads.wanted = true; if (!c.roads.ready) allReady = false; }
          if (c.useLod0) { c.lod0.wanted = true; if (c.rCount > 0) c.roads0.wanted = true; }
        }
        if (allReady) t.split = true;
      } else t.split = false;
      if (t.split) {
        for (const c of t.chunks) {
          if (c.rCount > 0) {
            const r0 = c.useLod0 && c.roads0.ready;
            c.roads0.target = r0 ? 1 : 0; c.roads.target = r0 ? 0 : 1;
            keepVisible(c.roads0);
          }
          if (c.bCount > 0) {
            const l0 = c.useLod0 && c.lod0.ready;
            c.lod0.target = l0 ? 1 : 0;
            c.lod1.target = l0 ? 0 : 1;
            keepVisible(c.lod0);
          }
        }
        keepVisible(t.lod2); keepVisible(t.lod3); keepVisible(t.roads);
      } else if (inRange) {
        const want2 = t.dist < (t.lod2.alpha > 0 ? far * bigFrac * 1.1 : far * bigFrac);
        const A = want2 ? t.lod2 : t.lod3, B = want2 ? t.lod3 : t.lod2;
        if (t.bCount > 0) A.wanted = true;
        if (t.rCount > 0) t.roads.wanted = true;
        keepVisible(B);
        const tileReady = (t.bCount === 0 || A.ready) && (t.rCount === 0 || t.roads.ready);
        if (tileReady) {
          A.target = 1; t.roads.target = 1;
          for (const c of t.chunks) { keepVisible(c.lod0); keepVisible(c.lod1); keepVisible(c.roads); keepVisible(c.roads0); }
        } else {
          if (B.alpha > 0) B.target = 1;
          if (t.roads.alpha > 0) t.roads.target = 1;
          for (const c of t.chunks) { holdVisible(c.lod0); holdVisible(c.lod1); holdVisible(c.roads); holdVisible(c.roads0); }
        }
      } else {
        keepVisible(t.lod2); keepVisible(t.lod3); keepVisible(t.roads);
        for (const c of t.chunks) { keepVisible(c.lod0); keepVisible(c.lod1); keepVisible(c.roads); keepVisible(c.roads0); }
      }
    }
    for (const L of this.layers) if (L.state === 2 && L.alpha !== L.target) { fading = true; break; }
    this._fading = fading;
  }

  update(dt, camera) {
    const cam = camera.position;
    this._m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this._m);
    this._plan(cam);
    this._requestJobs(cam);
    this._integrate();
    this._fades(dt);
    this.frame++;
    this.idle = this.pool.inflight === 0 && this.readyQueue.length === 0 && !this._pendingWanted && !this._fading;
  }

  _requestJobs(cam) {
    const maxInflight = this.pool.size * (this.boost > 0 ? 3 : 2);
    if (this.pool.inflight >= maxInflight) { this._pendingWanted = true; return; }
    const cand = this._cand || (this._cand = []);
    cand.length = 0;
    this._pendingWanted = false;
    for (const L of this.layers) {
      if (!L.wanted || L.state !== 0) continue;
      const n = L.node;
      this._sphere.center.set(n.x0 + n.size / 2, 40, n.z0 + n.size / 2);
      this._sphere.radius = n.size * 0.75 + 60;
      const vis = this.frustum.intersectsSphere(this._sphere);
      // priority: distance, visible first, cheap coarse layers slightly earlier
      const pr = n.dist * (vis ? 1 : 2.5) + (L.lod === 0 ? 400 : 0) - (L.kind === 'road' ? 50 : 0);
      L.prio = pr;
      cand.push(L);
    }
    if (!cand.length) return;
    this._pendingWanted = true;
    cand.sort((a, b) => a.prio - b.prio);
    for (const L of cand) {
      if (this.pool.inflight >= maxInflight) break;
      this._issue(L);
    }
  }

  _issue(L) {
    const n = L.node, data = this.engine.data;
    const isTile = n.type === 'tile';
    const q = isTile ? TILE_QUANT : CHUNK_QUANT;
    const m = 60;
    const terr = rasterPatch(data?.terrain?.inner, n.x0 - m, n.z0 - m, n.x0 + n.size + m, n.z0 + n.size + m, isTile ? 2 : 1);
    const job = { x0: n.x0, z0: n.z0, size: n.size, q, terr };
    const transfer = terr ? [terr.data.buffer] : [];
    let type;
    if (L.kind === 'bld') { type = 'bld'; job.lod = L.lod; } else {
      type = 'road'; job.kind = isTile ? 'tile' : L.lod === 0 ? 'near' : 'chunk';
      const lc = rasterPatch(data?.landclass?.inner, n.x0, n.z0, n.x0 + n.size, n.z0 + n.size, 2);
      if (lc) { job.lc = lc; transfer.push(lc.data.buffer); }
    }
    L.state = 1;
    const gen = ++L.gen;
    this.stats.jobs++;
    this.pool.run(type, job, transfer).then((res) => {
      if (L.gen !== gen || L.state !== 1) return;   // cancelled / superseded
      this.readyQueue.push({ L, res, type });
    }, (err) => {
      console.warn('[city] build job failed', err?.message || err);
      if (L.gen === gen) L.state = 0;
    });
  }

  /** Turn finished jobs into meshes (bounded per frame). */
  _integrate() {
    // bounded per frame: mesh count and bytes (GPU upload happens on the next render)
    let budget = this.boost > 0 ? 64 : 3, bytes = this.boost > 0 ? 1e12 : 8 * 1048576;
    while (this.readyQueue.length && budget-- > 0 && bytes > 0) {
      const { L, res, type } = this.readyQueue.shift();
      this.stats.jobMs += res.ms || 0;
      this.stats.lastJobs.push(`${type}${L.lod}:${Math.round(res.ms || 0)}ms`);
      if (this.stats.lastJobs.length > 12) this.stats.lastJobs.shift();
      const geo = res.geo;
      L.state = 2;
      L.alpha = 0;
      if (!geo) { L.mesh = null; continue; }
      L.mesh = type === 'road' ? this._roadMesh(geo) : this._buildingMesh(geo, L.lod >= 1, L.node.type === 'tile', L.lod);
      L.mesh.visible = false;
      bytes -= L.mesh.userData.bytes;
      this.group.add(L.mesh);
      this.stats.meshes++;
    }
  }

  _buildingMesh(g, far, isTile, lod) {
    const mesh = makeBuildingMesh(g, far ? this.mats.bFar : this.mats.bDetail);
    mesh.castShadow = !isTile;
    mesh.receiveShadow = true;
    if (lod === 3) mesh.layers.enable(2);   // water reflections: only big/tall far buildings (+ skyline)
    return mesh;
  }

  _roadMesh(g) {
    const mesh = makeRoadMesh(g, this.mats.road);
    mesh.receiveShadow = true;
    mesh.castShadow = false;
    return mesh;
  }

  _fades(dt) {
    const step = dt / FADE_TIME * (this.boost > 0 ? 4 : 1);
    this.boost = Math.max(0, this.boost - dt);
    let tris = 0, bytes = 0;
    for (const L of this.layers) {
      if (L.state === 0) continue;
      if (L.state === 1) { if (!L.wanted) { L.gen++; L.state = 0; } continue; }
      // ready
      const tgt = L.target;
      if (L.alpha < tgt) L.alpha = Math.min(tgt, L.alpha + step);
      else if (L.alpha > tgt) L.alpha = Math.max(tgt, L.alpha - step);
      const m = L.mesh;
      if (m) {
        const vis = L.alpha > 0.001;
        m.visible = vis;
        if (vis) {
          const fading = L.alpha < 0.999;
          const pool = L.kind === 'road' ? this.mats.roadFade : (L.lod >= 1 ? this.mats.bFarFade : this.mats.bDetailFade);
          const base = pool.base;
          if (fading) {
            const v = tgt >= L.alpha ? L.alpha : L.alpha - 1;
            if (!L.fadeMat) L.fadeMat = pool.get(v); else L.fadeMat.userData.uFade.value = v;
            m.material = L.fadeMat;
          } else if (m.material !== base) {
            pool.release(L.fadeMat); L.fadeMat = null; m.material = base;
          }
          tris += m.userData.tris;
        }
        bytes += m.userData.bytes;
      }
      // disposal
      if (!L.wanted && L.alpha <= 0.001) {
        L.idle += dt;
        if (L.idle > DISPOSE_AFTER) this._dispose(L);
      } else L.idle = 0;
    }
    this.stats.tris = tris;
    this.stats.geoBytes = bytes;
  }

  _dispose(L) {
    if (L.mesh) {
      this.group.remove(L.mesh);
      L.mesh.geometry.dispose();
      this.stats.meshes--;
    }
    if (L.fadeMat) {
      const pool = L.kind === 'road' ? this.mats.roadFade : (L.lod >= 1 ? this.mats.bFarFade : this.mats.bDetailFade);
      pool.release(L.fadeMat); L.fadeMat = null;
    }
    L.mesh = null; L.state = 0; L.alpha = 0; L.idle = 0; L.gen++;
  }

  /** Drop every mesh (e.g. after exclusions changed). */
  reset() { for (const L of this.layers) this._dispose(L); this.readyQueue.length = 0; }

  get pendingCount() { let n = 0; for (const L of this.layers) if (L.wanted && L.state !== 2) n++; return n; }
}

// ------------------------------------------------------------------------------------ mesh wrapping
function finishGeometry(geom, g, idx) {
  geom.setIndex(new THREE.BufferAttribute(idx, 1));
  geom.index.onUpload(freeArray);
  const q = g.q, b = g.bounds;
  const box = new THREE.Box3(new THREE.Vector3(b[0] * q, b[1] * q, b[2] * q), new THREE.Vector3(b[3] * q, b[4] * q, b[5] * q));
  geom.boundingBox = box;
  geom.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
}

/** Wrap a building geometry result (detail or far format) into a Mesh. */
export function makeBuildingMesh(g, material) {
  const geom = new THREE.BufferGeometry();
  const ipos = new THREE.InterleavedBuffer(g.pos, 4);
  ipos.onUpload(freeArray);
  geom.setAttribute('position', new THREE.InterleavedBufferAttribute(ipos, 3, 0, false));
  geom.setAttribute('aSeed', new THREE.InterleavedBufferAttribute(ipos, 1, 3, false));
  if (g.nrm) {
    const inrm = new THREE.InterleavedBuffer(g.nrm, 4);
    inrm.onUpload(freeArray);
    geom.setAttribute('normal', new THREE.InterleavedBufferAttribute(inrm, 3, 0, true));
    geom.setAttribute('aKind', new THREE.InterleavedBufferAttribute(inrm, 1, 3, false));
  }
  geom.setAttribute('aFac', new THREE.BufferAttribute(g.fac, 4).onUpload(freeArray));
  geom.setAttribute('aCol', new THREE.BufferAttribute(g.col, 4, true).onUpload(freeArray));
  finishGeometry(geom, g, g.idx);
  const mesh = new THREE.Mesh(geom, material);
  mesh.position.set(g.ox, 0, g.oz);
  mesh.scale.setScalar(1 / g.q);
  mesh.updateMatrix();
  mesh.matrixAutoUpdate = false;
  mesh.userData.tris = g.ni / 3;
  mesh.userData.bytes = g.pos.byteLength + (g.nrm ? g.nrm.byteLength : 0) + g.fac.byteLength + g.col.byteLength + g.idx.byteLength;
  return mesh;
}

/** Wrap a road geometry result into a Mesh. */
export function makeRoadMesh(g, material) {
  const geom = new THREE.BufferGeometry();
  const ipos = new THREE.InterleavedBuffer(g.pos, 4);
  ipos.onUpload(freeArray);
  geom.setAttribute('position', new THREE.InterleavedBufferAttribute(ipos, 3, 0, false));
  geom.setAttribute('aAlong', new THREE.InterleavedBufferAttribute(ipos, 1, 3, false));
  const inrm = new THREE.InterleavedBuffer(g.nrm, 4);
  inrm.onUpload(freeArray);
  geom.setAttribute('normal', new THREE.InterleavedBufferAttribute(inrm, 3, 0, true));
  geom.setAttribute('aPrio', new THREE.InterleavedBufferAttribute(inrm, 1, 3, false));
  geom.setAttribute('aRd', new THREE.BufferAttribute(g.rd, 4).onUpload(freeArray));
  geom.setAttribute('aInfo', new THREE.BufferAttribute(g.info, 4).onUpload(freeArray));
  finishGeometry(geom, g, g.idx);
  const mesh = new THREE.Mesh(geom, material);
  mesh.position.set(g.ox, 0, g.oz);
  mesh.scale.setScalar(1 / g.q);
  mesh.updateMatrix();
  mesh.matrixAutoUpdate = false;
  mesh.userData.tris = g.ni / 3;
  mesh.userData.bytes = g.pos.byteLength + g.nrm.byteLength + g.rd.byteLength + g.info.byteLength + g.idx.byteLength;
  return mesh;
}
