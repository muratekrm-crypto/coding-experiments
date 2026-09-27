// Buildings: progressive, worker-built, tile-merged meshes of every Overture footprint.
//
//  init (fast, O(n)): bounding boxes, exclusions, super-tile buckets (tall / small), centroid
//                     ground heights, obstacle grid, workers primed with the building arrays.
//  update:            nearest wanted job → sample the terrain under each footprint (time-sliced)
//                     → worker builds merged geometry → meshes created a couple per frame.
//  LOD:               TALL buildings (≥ 22 m or big) are built everywhere and drawn far;
//                     SMALL ones are built only within a few km of the camera (disposed again
//                     when far — bounded memory) and grow out of the ground across the fade band.
import * as THREE from 'three';
import { createFacadeMaterial } from './facadeMaterial.js';
import { buildTileGeometry, POS_SCALE } from './buildingMesh.js';
import { createTileGrid, bucketize, isTall } from './tiling.js';
import { markExcluded } from './exclusions.js';
import { createObstacleGrid } from './obstacles.js';
import { ringArea } from './geom2d.js';

const IDLE = 0;
const PREPARING = 1;
const DISPATCHED = 2;
const BUILT = 3;

/** LOD ranges per quality (m, 3D distance): small = [fade start, fade end], tall = cull distance. */
export const BUILDING_LOD = {
  low: { small: [1200, 1700], tall: 8000, details: false },
  medium: { small: [1600, 2200], tall: 12000, details: true },
  high: { small: [2000, 2700], tall: 16000, details: true },
};
const BUILD_MARGIN = 1300; // small tiles are built this far beyond the fade end …
const DISPOSE_MARGIN = 2800; // … and disposed beyond this

function freeArray() {
  this.array = null;
}

/** 3D distance from p to an axis-aligned box. */
function dist3(p, b) {
  const dx = p.x < b.minX ? b.minX - p.x : p.x > b.maxX ? p.x - b.maxX : 0;
  const dy = p.y < b.minY ? b.minY - p.y : p.y > b.maxY ? p.y - b.maxY : 0;
  const dz = p.z < b.minZ ? b.minZ - p.z : p.z > b.maxZ ? p.z - b.maxZ : 0;
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

/**
 * Spawns the building workers. They can parse buildings.bin themselves (load()), which keeps the
 * ~0.3–0.6 s parse off the main thread; the main thread receives transferred copies.
 */
export function createBuildingWorkers() {
  const workers = [];
  let failed = false;
  const listeners = new Set();
  const want = Math.max(1, Math.min(2, (navigator.hardwareConcurrency || 2) - 1));
  try {
    if (typeof Worker === 'undefined') throw new Error('no Worker');
    for (let k = 0; k < want; k++) {
      const w = new Worker(new URL('./buildingWorker.js', import.meta.url), { type: 'module' });
      w.busy = 0;
      w.onmessage = (e) => {
        for (const fn of listeners) fn(w, e.data);
      };
      w.onerror = (e) => {
        console.warn('[city] building worker failed', e.message ?? e);
        failed = true;
        for (const fn of listeners) fn(w, { type: 'workerError' });
      };
      workers.push(w);
    }
  } catch (err) {
    console.warn('[city] Web Workers unavailable — buildings are parsed and built on the main thread', err);
    failed = true;
  }
  return {
    workers,
    get failed() {
      return failed || !workers.length;
    },
    listen(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    /** Parses buildings.bin in every worker; resolves with the main-thread arrays, or null. */
    load(bytes) {
      if (failed || !workers.length) return Promise.resolve(null);
      return new Promise((resolve) => {
        const off = this.listen((w, msg) => {
          if (w !== workers[0]) return;
          if (msg.type === 'loaded') {
            off();
            resolve(msg.B);
          } else if (msg.type === 'loadError' || msg.type === 'workerError') {
            off();
            console.warn('[city] worker could not parse buildings.bin', msg.message ?? '');
            resolve(null);
          }
        });
        const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
        workers.forEach((w, k) => {
          const copy = u8.slice();
          w.postMessage({ type: 'load', bytes: copy.buffer, reply: k === 0 }, [copy.buffer]);
        });
      });
    },
    /** Hands already-parsed arrays to the workers (main-thread parse fallback). */
    init(data) {
      for (const w of workers) w.postMessage({ type: 'init', data });
    },
    terminate() {
      for (const w of workers) w.terminate();
    },
  };
}

/**
 * @param {object} ctx engine context
 * @param {object} B loaded buildings (src/data/buildings.js shape)
 * @param {object} opts
 * @param {Array} opts.exclusions normalised exclusion list
 * @param {Uint8Array} opts.kinds per-building KIND.* codes (styles.js)
 * @param {(i:number)=>string|undefined} opts.nameOf
 * @param {() => Array<{x:number,y:number,z:number}>} [opts.focus] extra points to build around
 * @param {ReturnType<typeof createBuildingWorkers>} [opts.pool] workers (already holding the data
 *   when they parsed it; otherwise they are initialised here)
 * @param {boolean} [opts.workersHaveData] true when the pool parsed the file itself
 */
export function createBuildings(ctx, B, { exclusions = [], kinds, nameOf, focus = () => [], pool = null, workersHaveData = false }) {
  const t0 = performance.now();
  const n = B.count;
  const terrain = ctx.world.terrain;
  const H = terrain ? (x, z) => terrain.getHeight(x, z) : () => 0;

  // ---- per-building derived data -------------------------------------------------------
  const bbox = new Float32Array(n * 4);
  const cx = new Float32Array(n);
  const cz = new Float32Array(n);
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (let i = 0; i < n; i++) {
    const s = B.start[i];
    let x0 = Infinity;
    let x1 = -Infinity;
    let z0 = Infinity;
    let z1 = -Infinity;
    for (let k = s, e = s + B.length[i]; k < e; k++) {
      const x = B.xs[k];
      const z = B.zs[k];
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (z < z0) z0 = z;
      if (z > z1) z1 = z;
    }
    bbox[4 * i] = x0;
    bbox[4 * i + 1] = x1;
    bbox[4 * i + 2] = z0;
    bbox[4 * i + 3] = z1;
    cx[i] = B.cx ? B.cx[i] : (x0 + x1) / 2;
    cz[i] = B.cz ? B.cz[i] : (z0 + z1) / 2;
    if (x0 < minX) minX = x0;
    if (x1 > maxX) maxX = x1;
    if (z0 < minZ) minZ = z0;
    if (z1 > maxZ) maxZ = z1;
  }
  const excluded = new Uint8Array(n);
  const nExcluded = markExcluded({ ...B, cx, cz }, exclusions, excluded, bbox);

  // footprint heights (m MSL): computed lazily — refine() samples the terrain under the footprint
  // when its tile is prepared or when an obstacle query first reaches it
  const base = new Float32Array(n);
  const top = new Float32Array(n);
  const ground = new Float32Array(n); // street level (m MSL) the facade's storeys count from
  const refined = new Uint8Array(n);
  const tallFlag = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const h = B.height[i] > 0 ? B.height[i] : 6;
    const bbArea = (bbox[4 * i + 1] - bbox[4 * i]) * (bbox[4 * i + 3] - bbox[4 * i + 2]);
    tallFlag[i] = isTall(h, bbArea > 2500 ? ringArea(B.xs, B.zs, B.start[i], B.length[i]) : bbArea) ? 1 : 0;
  }
  const ensure = (i) => {
    if (!refined[i]) refine(i);
  };
  const obstacles = createObstacleGrid(B, { base, top, skip: excluded, nameOf, bbox, ensure });

  // ---- tiles & jobs ---------------------------------------------------------------------
  const grid = createTileGrid({ minX, maxX, minZ, maxZ });
  const subN = grid.group * grid.group;
  const bucketTall = bucketize(n, grid.superCount, (i) => (excluded[i] || !tallFlag[i] ? -1 : grid.superOf(cx[i], cz[i])));
  const bucketSmall = bucketize(n, grid.superCount, (i) => (excluded[i] || tallFlag[i] ? -1 : grid.superOf(cx[i], cz[i])));
  const supers = [];
  const jobs = [];
  for (let s = 0; s < grid.superCount; s++) {
    const b = grid.superBounds(s);
    const sup = {
      s,
      bounds: { ...b, minY: -20, maxY: 400 },
      subBounds: Array.from({ length: subN }, (_, k) => ({ ...grid.subBounds(s, k), minY: -20, maxY: 80 })),
      center: grid.superCenter(s),
      tall: null,
      small: new Array(subN).fill(null),
      lights: null,
    };
    supers.push(sup);
    for (const [kind, bucket] of [
      ['tall', bucketTall],
      ['small', bucketSmall],
    ]) {
      const count = bucket.start[s + 1] - bucket.start[s];
      if (!count) continue;
      const job = { sup, kind, bucket, count, state: IDLE, version: 0, prep: null, meshes: [], tris: [], lastWanted: 0 };
      jobs.push(job);
      sup[`${kind}Job`] = job;
    }
  }

  // ---- material + scene graph ---------------------------------------------------------
  const { material, uniforms } = createFacadeMaterial();
  const group = new THREE.Group();
  group.name = 'city-buildings';
  let lod = BUILDING_LOD.medium;
  const applyLod = () => {
    lod = BUILDING_LOD[ctx.settings.quality] ?? BUILDING_LOD.medium;
    uniforms.uSmallFade.value.set(lod.small[0], lod.small[1], 1, 0);
  };
  applyLod();

  // ---- workers ------------------------------------------------------------------------
  const workerData = { xs: B.xs, zs: B.zs, start: B.start, length: B.length, height: B.height, kind: kinds, roof: B.roof ?? null, seed: B.id ?? null };
  pool ??= createBuildingWorkers();
  const workers = pool.failed ? [] : pool.workers;
  const pending = new Map(); // job id -> { job, version, worker }
  const results = [];
  let nextId = 1;
  let fallback = pool.failed;
  if (!fallback && !workersHaveData) pool.init(workerData);
  pool.listen((w, msg) => {
    if (msg.type === 'workerError') {
      fallback = true;
      for (const [id, p] of [...pending]) if (p.worker === w) requeue(id);
      return;
    }
    if (msg.type === 'built' || msg.type === 'error') onWorkerMessage(w, msg);
  });

  function requeue(id) {
    const p = pending.get(id);
    pending.delete(id);
    if (p && p.job.version === p.version) p.job.state = IDLE;
  }

  function onWorkerMessage(w, msg) {
    w.busy = Math.max(0, w.busy - 1);
    const p = pending.get(msg.id);
    pending.delete(msg.id);
    if (!p) return;
    if (msg.type === 'error') {
      console.warn('[city] tile build failed', msg.message);
      p.job.state = BUILT; // don't retry forever
      return;
    }
    stats.workerMs += msg.ms;
    results.push({ job: p.job, version: p.version, result: msg.result });
  }

  // ---- terrain sampling of a footprint ----------------------------------------------------
  function refine(i) {
    const s = B.start[i];
    const len = B.length[i];
    let minG = Infinity;
    let maxG = -Infinity;
    let px = B.xs[s + len - 1];
    let pz = B.zs[s + len - 1];
    for (let k = s, e = s + len; k < e; k++) {
      const x = B.xs[k];
      const z = B.zs[k];
      const g = H(x, z);
      if (g < minG) minG = g;
      if (g > maxG) maxG = g;
      const dx = x - px;
      const dz = z - pz;
      const L = Math.abs(dx) + Math.abs(dz);
      if (L > 30) {
        // long walls: the ground can dip between corners — sample along the edge
        const m = Math.min(12, Math.floor(L / 18));
        for (let q = 1; q <= m; q++) {
          const t = q / (m + 1);
          const gq = H(px + dx * t, pz + dz * t);
          if (gq < minG) minG = gq;
          if (gq > maxG) maxG = gq;
        }
      }
      px = x;
      pz = z;
    }
    const cg = H(cx[i], cz[i]);
    const pier = cg < 1 && minG < -0.5; // footprint over the bay: deck ~2.5 m above the water
    const ref = pier ? 2.5 : Math.max(cg, 0);
    const h = B.height[i] > 0 ? B.height[i] : 6;
    const mh = B.minHeight ? B.minHeight[i] : 0;
    const t = Math.max(ref + h, Math.max(maxG, 0) + Math.min(h, 3));
    // walls reach well below the lowest ground point: far away the terrain mesh is coarser than the
    // heightfield and may sit a few metres lower — a building must never float over it
    let b0 = mh > 0.5 ? ref + mh : Math.max(minG, -3) - 3;
    if (t - b0 < 1) b0 = t - 1;
    base[i] = b0;
    top[i] = t;
    ground[i] = pier ? 2.5 : Math.max(minG, 0);
    refined[i] = 1;
  }

  // ---- scheduling ---------------------------------------------------------------------------
  function startPrep(job) {
    const { bucket, sup } = job;
    const a = bucket.start[sup.s];
    const indices = bucket.items.slice(a, bucket.start[sup.s + 1]);
    const m = indices.length;
    job.prep = { indices, base: new Float32Array(m), top: new Float32Array(m), ground: new Float32Array(m), flags: new Uint8Array(m), j: 0, version: job.version };
    job.state = PREPARING;
  }

  /** Advances the preparation of `job` until `deadline` (ms). Returns true when complete. */
  function advancePrep(job, deadline) {
    const p = job.prep;
    const { indices } = p;
    const small = job.kind === 'small';
    while (p.j < indices.length) {
      for (let q = 0; q < 256 && p.j < indices.length; q++, p.j++) {
        const i = indices[p.j];
        if (excluded[i]) {
          p.base[p.j] = 0;
          p.top[p.j] = 0; // the builder skips top - base <= 0.5
          continue;
        }
        if (!refined[i]) refine(i);
        p.base[p.j] = base[i];
        p.top[p.j] = top[i];
        p.ground[p.j] = ground[i];
        p.flags[p.j] = small ? 1 | (grid.subOf(job.sup.s, cx[i], cz[i]) << 1) : 0;
      }
      if (performance.now() > deadline) return false;
    }
    return true;
  }

  function dispatch(job, sync) {
    const p = job.prep;
    job.prep = null;
    const sjob = {
      originX: job.sup.center.x,
      originZ: job.sup.center.z,
      indices: p.indices,
      base: p.base,
      top: p.top,
      ground: p.ground,
      flags: p.flags,
      subCount: job.kind === 'small' ? subN : 1,
      details: lod.details,
    };
    job.state = DISPATCHED;
    if (sync || fallback || !workers.length) {
      const t = performance.now();
      const result = buildTileGeometry(workerData, sjob);
      stats.workerMs += performance.now() - t;
      results.push({ job, version: p.version, result });
      return;
    }
    const id = nextId++;
    let w = workers[0];
    for (const x of workers) if (x.busy < w.busy) w = x;
    w.busy++;
    pending.set(id, { job, version: p.version, worker: w });
    w.postMessage({ type: 'build', id, job: sjob }, [p.indices.buffer, p.base.buffer, p.top.buffer, p.ground.buffer, p.flags.buffer]);
  }

  // ---- meshes -----------------------------------------------------------------------------
  const inv = 1 / POS_SCALE;
  function makeMesh(part, ox, oz) {
    const g = new THREE.BufferGeometry();
    const pos = new THREE.BufferAttribute(part.pos, 4);
    const attrs = [
      ['position', pos], // three's vec3 position reads xyz of the same buffer
      ['aPos', pos],
      ['aCell', new THREE.BufferAttribute(part.cell, 2)],
      ['aStyle', new THREE.BufferAttribute(part.style, 4)],
      ['aRoof', new THREE.BufferAttribute(part.roof, 4, true)],
    ];
    for (const [name, a] of attrs) {
      a.onUpload(freeArray);
      g.setAttribute(name, a);
    }
    const idx = new THREE.BufferAttribute(part.index, 1);
    idx.onUpload(freeArray);
    g.setIndex(idx);
    const b = part.bounds;
    const s = POS_SCALE;
    g.boundingBox = new THREE.Box3(new THREE.Vector3(b.minX * s, b.minY * s, b.minZ * s), new THREE.Vector3(b.maxX * s, b.maxY * s, b.maxZ * s));
    g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere());
    const mesh = new THREE.Mesh(g, material);
    mesh.position.set(ox, 0, oz);
    mesh.scale.setScalar(inv);
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    mesh.castShadow = ctx.settings.quality !== 'low';
    mesh.receiveShadow = true;
    mesh.visible = false;
    group.add(mesh);
    return mesh;
  }

  function disposeJobMeshes(job) {
    for (const m of job.meshes) {
      if (!m) continue;
      group.remove(m);
      m.geometry.dispose();
    }
    job.meshes = [];
    job.tris = [];
  }

  const lightChunks = new Map(); // super index -> Float32Array (world xyz)
  let lightsVersion = 0;

  function consume(r) {
    const { job } = r;
    if (r.version !== job.version) return; // stale (invalidated or disposed meanwhile)
    disposeJobMeshes(job);
    const { result } = r;
    const { sup } = job;
    const parts = job.kind === 'tall' ? [result.tall] : result.small;
    for (const p of parts) {
      const m = p ? makeMesh(p, sup.center.x, sup.center.z) : null;
      if (m) m.userData.kind = job.kind;
      job.meshes.push(m);
      job.tris.push(p ? p.triangleCount : 0);
      if (p) {
        // tighten the LOD boxes with the real vertical extent
        const bb = job.kind === 'tall' ? sup.bounds : sup.subBounds[job.meshes.length - 1];
        bb.minY = p.bounds.minY;
        bb.maxY = p.bounds.maxY;
      }
    }
    if (result.lights.length) {
      const L = result.lights;
      for (let k = 0; k < L.length; k += 3) {
        L[k] += sup.center.x;
        L[k + 2] += sup.center.z;
      }
      lightChunks.set(`${sup.s}:${job.kind}`, L);
      lightsVersion++;
    } else if (lightChunks.delete(`${sup.s}:${job.kind}`)) lightsVersion++;
    job.state = BUILT;
    stats.jobsBuilt++;
    setVisibility(job);
  }

  const cam = new THREE.Vector3();
  function setVisibility(job) {
    const { sup } = job;
    if (job.kind === 'tall') {
      if (job.meshes[0]) job.meshes[0].visible = dist3(cam, sup.bounds) < lod.tall;
      return;
    }
    for (let k = 0; k < job.meshes.length; k++) {
      const m = job.meshes[k];
      if (m) m.visible = dist3(cam, sup.subBounds[k]) < lod.small[1];
    }
  }

  // ---- runtime exclusions (landmarks may register after the city) --------------------------
  function addExclusions(list) {
    const before = new Uint8Array(excluded);
    const marked = markExcluded({ ...B, cx, cz }, list, excluded, bbox);
    if (!marked) return 0;
    for (let i = 0; i < n; i++) {
      if (!excluded[i] || before[i]) continue;
      base[i] = Infinity; // drop from the obstacle grid (and never refine it back)
      top[i] = -Infinity;
      refined[i] = 1;
      const sup = supers[grid.superOf(cx[i], cz[i])];
      const job = tallFlag[i] ? sup.tallJob : sup.smallJob;
      if (job && job.state !== IDLE) {
        job.version++;
        job.prep = null;
        job.state = IDLE; // rebuilt without it; old meshes stay until then
        job.rebuild = true;
      }
    }
    stats.excluded += marked;
    return marked;
  }

  const stats = {
    buildings: n,
    excluded: nExcluded,
    jobsTotal: jobs.length,
    jobsBuilt: 0,
    workerMs: 0,
    initMs: 0,
    fallback: () => fallback,
  };

  let prepBudgetMs = 4;
  let meshesPerFrame = 2;
  let lastQuality = ctx.settings.quality;
  let preparing = null;
  const focusPts = [];

  /** Is this job wanted now? tall: always; small: within build range of the camera / focus. */
  function wanted(job, range) {
    if (job.kind === 'tall') return true;
    for (const p of focusPts) if (dist3(p, job.sup.bounds) < range) return true;
    return false;
  }

  function update(camera, { unlimited = false, sync = false, budgetMs = prepBudgetMs } = {}) {
    camera.getWorldPosition(cam);
    if (ctx.settings.quality !== lastQuality) {
      lastQuality = ctx.settings.quality;
      applyLod();
    }
    focusPts.length = 0;
    focusPts.push(cam);
    for (const f of focus()) focusPts.push(f);
    const buildRange = lod.small[1] + BUILD_MARGIN;
    const disposeRange = lod.small[1] + DISPOSE_MARGIN;

    // 1. finished geometry -> meshes
    let made = 0;
    while (results.length && (unlimited || made < meshesPerFrame)) {
      consume(results.shift());
      made++;
    }
    // 2. dispose small tiles far away (bounded memory)
    for (const job of jobs) {
      if (job.kind !== 'small' || job.state === IDLE) continue;
      if (wanted(job, disposeRange)) continue;
      job.version++; // cancels in-flight work
      job.prep = null;
      if (preparing === job) preparing = null;
      job.state = IDLE;
      disposeJobMeshes(job);
      if (lightChunks.delete(`${job.sup.s}:small`)) lightsVersion++;
    }
    // 3. schedule: keep the workers fed with the nearest wanted jobs
    const deadline = performance.now() + (unlimited ? 1e9 : budgetMs);
    const maxInFlight = Math.max(2, workers.length * 2);
    for (;;) {
      if (!preparing) {
        if (pending.size >= maxInFlight && !fallback && !sync) break;
        let best = null;
        let bestD = Infinity;
        for (const job of jobs) {
          if (job.state !== IDLE || !wanted(job, buildRange)) continue;
          // tall tiles first within 1.5 km, then by distance (small ones slightly preferred nearby)
          const d = dist3(cam, job.sup.bounds) + (job.kind === 'tall' ? -500 : 0);
          if (d < bestD) {
            bestD = d;
            best = job;
          }
        }
        if (!best) break;
        startPrep(best);
        preparing = best;
      }
      if (!advancePrep(preparing, deadline)) break;
      const job = preparing;
      preparing = null;
      dispatch(job, sync);
      if (sync) {
        // manual/test mode: consume immediately so the next frame is complete
        while (results.length) consume(results.shift());
      }
      if (!unlimited && performance.now() > deadline) break;
      if (fallback && !unlimited) break; // one synchronous build per frame at most
    }
    // 4. LOD visibility
    for (const job of jobs) if (job.meshes.length) setVisibility(job);
  }

  /** LOD visibility only, for the camera that is about to render (called before projection). */
  function refreshVisibility(camera) {
    camera.getWorldPosition(cam);
    for (const job of jobs) if (job.meshes.length) setVisibility(job);
  }

  /** Resolves when every wanted job is built (manual/test mode, loading screens). */
  async function whenComplete(camera, timeoutMs = 120000) {
    const tEnd = performance.now() + timeoutMs;
    for (;;) {
      update(camera, { unlimited: true });
      const range = lod.small[1] + BUILD_MARGIN;
      const busy = pending.size || results.length || preparing || jobs.some((j) => j.state !== BUILT && wanted(j, range));
      if (!busy) return true;
      if (performance.now() > tEnd) return false;
      await new Promise((r) => setTimeout(r, 15));
    }
  }

  /** Visible draw calls / triangles (for stats()). */
  function visibleStats() {
    let calls = 0;
    let tris = 0;
    let built = 0;
    for (const job of jobs) {
      for (let k = 0; k < job.meshes.length; k++) {
        const m = job.meshes[k];
        if (!m) continue;
        built += job.tris[k];
        if (m.visible) {
          calls++;
          tris += job.tris[k];
        }
      }
    }
    return { meshes: calls, triangles: tris, builtTriangles: built };
  }

  function dispose() {
    pool.terminate();
    for (const job of jobs) disposeJobMeshes(job);
    material.dispose();
  }

  stats.initMs = performance.now() - t0;

  return {
    group,
    material,
    uniforms,
    obstacles,
    update,
    refreshVisibility,
    whenComplete,
    addExclusions,
    visibleStats,
    stats,
    dispose,
    /** aviation light positions (world xyz) per tile, and a counter that changes with them */
    get lights() {
      return lightChunks;
    },
    get lightsVersion() {
      return lightsVersion;
    },
    get jobsBuilt() {
      return jobs.filter((j) => j.state === BUILT).length;
    },
    base,
    top,
    excluded,
    bbox,
  };
}
