// City system: real Overture building footprints extruded on the terrain, streamed in spatial
// groups with distance LOD, one shared facade material (procedural windows, lit at night),
// a fast obstacle grid for the flight model, and (when the data exists) major roads.
//
// LOD levels (each building belongs to exactly one level, decided by its size):
//   0 small  (h < 15 m and footprint < 900 m²)   500 m tiles,  drawn within RANGES[q][0]
//   1 medium                                     2 km blocks,  drawn within RANGES[q][1]
//   2 tall   (h ≥ 40 m or footprint ≥ 6000 m²)  4 km regions, drawn within RANGES[q][2]
// Groups are built lazily (nearest first) in a Web Worker (main-thread time-sliced fallback) and
// small/medium groups far away are disposed again, so memory stays bounded.
import * as THREE from 'three';
import { prepareBuildings, LOD } from './prepare.js';
import { buildGroup } from './builder.js';
import { createObstacleGrid } from './obstacleGrid.js';
import { getCityMaterial, updateFacadeUniforms, getNightFactor } from './material.js';
import { LANDMARK_EXCLUSIONS, LANDMARK_EXCLUDE_NAMES } from '../landmarks/exclusions.js';
import { getSpawn } from '../airports/spawns.js';
import { LightPoints, LIGHT_COLORS, updateLightUniforms } from './lightPoints.js';

const LEVEL_SIZE = [500, 2000, 4000];
/** Visible range (m) per LOD level and quality. */
export const RANGES = {
  high: [3600, 12000, 70000],
  medium: [2800, 9000, 50000],
  low: [2000, 6500, 35000],
};
const PREFETCH = 1.2; // start building when within range * PREFETCH
const DISPOSE = 1.9; // drop small/medium groups beyond range * DISPOSE
const MAX_IN_FLIGHT = 3;
const SHADOW_RANGE = 3000;

const IDLE = 0;
const PENDING = 1;
const READY = 2;

const yieldToMain = () => new Promise((r) => setTimeout(r, 0));
const noop = () => {};
function disposeArray() {
  this.array = null;
}

/**
 * @param {object} ctx engine context
 * @param {{data?:object, focus?:{x:number,y:number,z:number}, noWorker?:boolean, warmupMs?:number}} [opts]
 *   sandbox/test hooks: pre-loaded (e.g. mock) data, warm-up focus point (default: the spawn)
 */
export async function init(ctx, opts = {}) {
  const root = new THREE.Group();
  root.name = 'city';
  ctx.scene.add(root);
  const material = getCityMaterial();
  const progress = (label, fraction) => ctx.bus?.emit('loading:progress', { label, fraction });
  const tInit = performance.now();
  const timings = {};
  const mark = (k) => (timings[k] = Math.round(performance.now() - tInit));

  // --- data ---------------------------------------------------------------------------------
  let data = opts.data ?? null;
  if (!data) {
    try {
      progress('Loading buildings…', 0.4);
      const mod = await import('../../data/buildings.js');
      data = await mod.loadBuildings(ctx.dataUrl('buildings.bin'));
      mark('load');
    } catch (err) {
      console.warn('[city] buildings unavailable — city disabled:', err?.message ?? err);
      data = null;
    }
  }

  const state = {
    prep: null,
    groups: [],
    grid: null,
    worker: null,
    inFlight: 0,
    preparedWithTerrain: false,
    rebuilding: false,
    removeObstacle: null,
    generation: 0,
    glow: null,
    avLights: null,
  };

  // --- roads (optional, stretch) ----------------------------------------------------------------
  let roads = null;
  try {
    const { initRoads } = await import('./roads.js');
    roads = await initRoads(ctx, root);
  } catch (err) {
    console.warn('[city] roads unavailable:', err?.message ?? err);
  }

  if (!data || !data.count) {
    return {
      update(dt, c) {
        const night = getNightFactor(c);
        updateFacadeUniforms(c, night);
        roads?.update(dt, c, night);
      },
      stats: () => ({ buildings: 0 }),
    };
  }

  async function prepare() {
    const terrain = ctx.world.terrain;
    state.preparedWithTerrain = !!terrain;
    const getHeight = terrain ? (x, z) => terrain.getHeight(x, z) : null;
    const t0 = performance.now();
    const prep = await prepareBuildings(data, {
      getHeight,
      exclusions: LANDMARK_EXCLUSIONS,
      excludeNames: LANDMARK_EXCLUDE_NAMES,
      yieldFn: yieldToMain,
      onProgress: (f) => progress('Placing buildings…', 0.45 + 0.3 * f),
    });
    timings.prepareMs = Math.round(performance.now() - t0);
    return prep;
  }

  function makeGroups(prep) {
    const map = new Map();
    const groups = [];
    for (let i = 0; i < prep.count; i++) {
      const L = prep.lod[i];
      if (L === LOD.SKIP) continue;
      const size = LEVEL_SIZE[L];
      const gx = Math.floor(prep.cx[i] / size);
      const gz = Math.floor(prep.cz[i] / size);
      const key = `${L}:${gx}:${gz}`;
      let g = map.get(key);
      if (!g) {
        g = {
          id: groups.length,
          level: L,
          list: [],
          ox: (gx + 0.5) * size,
          oz: (gz + 0.5) * size,
          minX: Infinity,
          maxX: -Infinity,
          minZ: Infinity,
          maxZ: -Infinity,
          minY: Infinity,
          maxY: -Infinity,
          state: IDLE,
          mesh: null,
          tris: 0,
          dist: Infinity,
        };
        map.set(key, g);
        groups.push(g);
      }
      g.list.push(i);
      const s = prep.start[i];
      for (let k = 0, n = prep.len[i]; k < n; k++) {
        const x = prep.xs[s + k];
        const z = prep.zs[s + k];
        if (x < g.minX) g.minX = x;
        if (x > g.maxX) g.maxX = x;
        if (z < g.minZ) g.minZ = z;
        if (z > g.maxZ) g.maxZ = z;
      }
      if (prep.base[i] < g.minY) g.minY = prep.base[i];
      if (prep.top[i] + 16 > g.maxY) g.maxY = prep.top[i] + 16;
    }
    for (const g of groups) {
      g.ids = Uint32Array.from(g.list);
      g.list = null;
    }
    return groups;
  }

  function startWorker(prep) {
    stopWorker();
    if (opts.noWorker || typeof Worker === 'undefined') return null;
    try {
      const w = new Worker(new URL('./cityWorker.js', import.meta.url), { type: 'module' });
      const src = {
        xs: prep.xs,
        zs: prep.zs,
        start: prep.start,
        len: prep.len,
        base: prep.base,
        top: prep.top,
        area: prep.area,
        cx: prep.cx,
        cz: prep.cz,
        style: prep.style,
        seed: prep.seed,
        fh: prep.fh,
        cw: prep.cw,
        col: prep.col,
        lod: prep.lod,
      };
      w.postMessage({ type: 'init', src });
      const gen = state.generation;
      w.onmessage = (e) => onBuilt(e.data, gen);
      w.onerror = (e) => {
        console.warn('[city] worker failed, building on the main thread instead', e?.message ?? e);
        stopWorker();
        for (const g of state.groups) if (g.state === PENDING) g.state = IDLE;
        state.inFlight = 0;
      };
      return w;
    } catch (err) {
      console.warn('[city] no worker:', err?.message ?? err);
      return null;
    }
  }

  function stopWorker() {
    if (state.worker) state.worker.terminate();
    state.worker = null;
  }

  function onBuilt(msg, gen) {
    if (gen !== state.generation) return;
    const g = state.groups[msg.gid];
    state.inFlight = Math.max(0, state.inFlight - 1);
    if (!g || g.state !== PENDING) return;
    if (msg.type === 'error') {
      console.warn('[city] group build failed', msg.message);
      g.state = READY; // don't retry forever
      return;
    }
    attachMesh(g, msg);
  }

  function attachMesh(g, out) {
    g.state = READY;
    g.tris = out.triangles;
    if (!out.vertexCount) return;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(out.position, 3).onUpload(disposeArray));
    geo.setAttribute('color', new THREE.BufferAttribute(out.color, 3, true).onUpload(disposeArray));
    geo.setAttribute('binfo', new THREE.BufferAttribute(out.info, 4).onUpload(disposeArray));
    geo.setIndex(new THREE.BufferAttribute(out.index, 1).onUpload(disposeArray));
    const min = new THREE.Vector3(g.minX - g.ox, out.minY, g.minZ - g.oz);
    const max = new THREE.Vector3(g.maxX - g.ox, out.maxY, g.maxZ - g.oz);
    geo.boundingBox = new THREE.Box3(min, max);
    geo.boundingSphere = geo.boundingBox.getBoundingSphere(new THREE.Sphere());
    const mesh = new THREE.Mesh(geo, material);
    mesh.name = `city-L${g.level}-${g.id}`;
    mesh.position.set(g.ox, 0, g.oz);
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    mesh.receiveShadow = true;
    mesh.castShadow = false;
    mesh.raycast = noop; // CPU arrays are released after upload
    mesh.visible = false;
    g.mesh = mesh;
    root.add(mesh);
  }

  function disposeGroup(g) {
    if (g.mesh) {
      root.remove(g.mesh);
      g.mesh.geometry.dispose();
      g.mesh = null;
    }
    g.state = IDLE;
  }

  function requestBuild(g) {
    g.state = PENDING;
    if (state.worker) {
      state.inFlight++;
      state.worker.postMessage({ type: 'build', gid: g.id, ids: g.ids, ox: g.ox, oz: g.oz, roofDetails: true });
    } else {
      attachMesh(g, buildGroup(state.prep, g.ids, g.ox, g.oz));
    }
  }

  async function setup() {
    state.generation++;
    const prep = await prepare();
    for (const g of state.groups) disposeGroup(g);
    state.prep = prep;
    state.groups = makeGroups(prep);
    state.inFlight = 0;
    state.worker = startWorker(prep);
    // obstacle grid over every solid building
    state.removeObstacle?.();
    const names = data.names;
    const hitCache = new Map();
    const HIT = Object.freeze({ name: 'building' });
    state.grid = createObstacleGrid({
      count: prep.count,
      xs: prep.xs,
      zs: prep.zs,
      start: prep.start,
      len: prep.len,
      base: prep.base,
      top: prep.top,
      skip: prep.skip,
      cellSize: 64,
      hitFor: (i) => {
        const label = names?.get(i);
        if (!label) return HIT;
        let h = hitCache.get(i);
        if (!h) hitCache.set(i, (h = Object.freeze({ name: 'building', label })));
        return h;
      },
    });
    state.removeObstacle = ctx.world.addObstacle({
      name: 'buildings',
      test: (x, y, z, r) => state.grid.test(x, y, z, r),
    });
    buildCityLights(prep);
  }

  // distant-city glow (one point per small building, visible at night beyond the small-building
  // range) + red obstruction lights on the tall towers
  function buildCityLights(prep) {
    for (const o of [state.glow, state.avLights]) {
      if (!o) continue;
      root.remove(o);
      o.geometry.dispose();
    }
    const glow = new LightPoints();
    const av = new LightPoints();
    const warm = [0.5, 0.33, 0.17];
    const neutral = [0.42, 0.4, 0.35];
    for (let i = 0; i < prep.count; i++) {
      const L = prep.lod[i];
      if (L === LOD.SKIP) continue;
      const sd = prep.seed[i];
      const h = prep.top[i] - Math.max(prep.base[i] + 1.5, 0);
      if (L === LOD.SMALL && (sd * 7) % 10 < 4) {
        glow.add(prep.cx[i], prep.top[i] - 1, prep.cz[i], sd & 1 ? warm : neutral, 3, 3, 0);
      }
      if (h > 95) av.add(prep.cx[i], prep.top[i] + 1.5, prep.cz[i], LIGHT_COLORS.red, 2, sd & 1 ? 1 : 5, (sd % 7) / 7);
    }
    state.glow = glow.build('city-glow');
    state.avLights = av.build('city-obstruction-lights');
    root.add(state.glow, state.avLights);
  }

  await setup();
  mark('setup');

  const quality = () => RANGES[ctx.settings?.quality] ?? RANGES.high;
  const cam = new THREE.Vector3();

  function fogLimit() {
    const f = ctx.scene.fog;
    if (!f) return Infinity;
    if (f.isFogExp2) return f.density > 0 ? 3.0 / f.density : Infinity;
    if (f.isFog) return f.far;
    return Infinity;
  }

  function schedule(px, py, pz, allowBuild = true) {
    const R = quality();
    const fl = fogLimit();
    let best = null;
    let bestScore = Infinity;
    const shadowsOn = ctx.renderer?.shadowMap?.enabled && ctx.settings?.quality === 'high';
    for (let k = 0; k < state.groups.length; k++) {
      const g = state.groups[k];
      const dx = Math.max(g.minX - px, 0, px - g.maxX);
      const dz = Math.max(g.minZ - pz, 0, pz - g.maxZ);
      const dy = Math.max(py - g.maxY, 0, g.minY - py);
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      g.dist = d;
      const range = Math.min(R[g.level], fl);
      if (g.mesh) {
        g.mesh.visible = d < range;
        g.mesh.castShadow = shadowsOn && g.level > 0 && d < SHADOW_RANGE;
      }
      if (g.state === IDLE) {
        const score = d / (range * PREFETCH);
        if (score < 1 && score < bestScore) {
          bestScore = score;
          best = g;
        }
      } else if (g.state === READY && g.level < 2 && d > R[g.level] * DISPOSE) {
        disposeGroup(g);
      }
    }
    return allowBuild ? best : null;
  }

  // --- optional warm-up (sandboxes): build what is visible around a focus point first ---------
  if (opts.warmupMs > 0) {
    const sp = opts.focus ?? getSpawn(ctx.settings?.spawnId);
    const px = sp?.x ?? 0;
    const pz = sp?.z ?? 0;
    const py = sp?.y ?? sp?.alt ?? 100;
    const t0 = performance.now();
    const budget = opts.warmupMs ?? 0;
    let built = 0;
    for (;;) {
      const g = schedule(px, py, pz);
      if (!g) {
        if (state.inFlight === 0) break;
      } else if (state.inFlight < MAX_IN_FLIGHT || !state.worker) {
        requestBuild(g);
        built++;
        if (!state.worker && performance.now() - t0 > budget) break;
        if (!state.worker) {
          if (built % 4 === 0) await yieldToMain();
          continue;
        }
      }
      if (performance.now() - t0 > budget) break;
      await new Promise((r) => setTimeout(r, 4));
      progress('Building the city…', 0.75 + Math.min(0.2, built / 400));
    }
  }

  mark('ready');
  console.info('[city] init', JSON.stringify(timings), `${data.count} buildings, ${state.groups.length} groups`);
  let lastRecheck = 0;
  return {
    update(dt, c) {
      const night = getNightFactor(c);
      updateFacadeUniforms(c, night);
      updateLightUniforms(c, night, quality()[0]);
      if (state.glow) state.glow.visible = night > 0.01;
      roads?.update(dt, c, night);
      if (!state.prep || state.rebuilding) return;
      // terrain arrived after we placed the buildings: re-place them once
      if (!state.preparedWithTerrain && c.world.terrain && c.time.elapsed - lastRecheck > 1) {
        lastRecheck = c.time.elapsed;
        state.rebuilding = true;
        setup()
          .catch((e) => console.warn('[city] rebuild failed', e))
          .finally(() => (state.rebuilding = false));
        return;
      }
      c.camera.getWorldPosition(cam);
      if (state.worker) {
        let n = 0;
        while (state.inFlight < MAX_IN_FLIGHT && n++ < MAX_IN_FLIGHT) {
          const g = schedule(cam.x, cam.y, cam.z);
          if (!g) break;
          requestBuild(g);
        }
        if (n === 0) schedule(cam.x, cam.y, cam.z, false);
      } else {
        // main-thread fallback: a few ms per frame
        const t0 = performance.now();
        for (;;) {
          const g = schedule(cam.x, cam.y, cam.z);
          if (!g) break;
          requestBuild(g);
          if (performance.now() - t0 > 4) break;
        }
      }
    },
    /** Debug/perf numbers for sandboxes. */
    stats() {
      let meshes = 0;
      let visible = 0;
      let tris = 0;
      let visTris = 0;
      let pending = 0;
      for (const g of state.groups) {
        if (g.state === PENDING) pending++;
        if (!g.mesh) continue;
        meshes++;
        tris += g.tris;
        if (g.mesh.visible) {
          visible++;
          visTris += g.tris;
        }
      }
      return { buildings: state.prep?.count ?? 0, groups: state.groups.length, meshes, visible, tris, visTris, pending, worker: !!state.worker };
    },
    obstacle: () => state.grid,
    dispose() {
      stopWorker();
      for (const g of state.groups) disposeGroup(g);
      state.removeObstacle?.();
      ctx.scene.remove(root);
    },
  };
}
