// City system: San Francisco's buildings, roads, street lights and trees.
// Contract: CONTRACTS.md (system #4). Sets ctx.city = { roads, stats(), … }.
//
//   buildings.js   worker-built tile meshes + obstacle grid   (facadeMaterial.js, buildingMesh.js)
//   roads.js       draped road ribbons with lane markings / night glow
//   lights.js      street lights + aviation obstruction lights (night)
//   trees.js       streamed instanced trees (3D near, impostors far)
import * as THREE from 'three';
import { createBuildings, createBuildingWorkers } from './buildings.js';
import { createRoads } from './roads.js';
import { RC, roadWidth } from './roadGeometry.js';
import { createStreetLights, createAviationLights, pointScale } from './lights.js';
import { createTrees } from './trees.js';
import { decodePNG } from '../../data/png.js';
import { parseBuildingsV1, parseRoadsV1 } from './buildingsFallback.js';
import { getSpawn } from '../airports/spawns.js';
import { loadStaticExclusions, normalizeExclusions, exclusionKey } from './exclusions.js';
import { KIND } from './styles.js';
import { createMockBuildings, createMockRoads } from './mock.js';

// Loaders owned by the DATA agent. import.meta.glob keeps this module loadable when one is missing.
const LOADERS = import.meta.glob(['../../data/buildings.js', '../../data/roads.js']);

async function loader(name) {
  const key = `../../data/${name}.js`;
  if (!LOADERS[key]) return null;
  try {
    return await LOADERS[key]();
  } catch (err) {
    console.warn(`[city] loader ${name}.js failed to import`, err);
    return null;
  }
}

const parseMs = {};
async function loadData(ctx, file, loaderName, fnName, onProgress, fallback = null) {
  const mod = await loader(loaderName);
  const fn = mod?.[fnName] ?? mod?.default ?? fallback;
  if (typeof fn !== 'function') return null;
  try {
    const buf = await ctx.data.binary(file, { onProgress });
    const t = performance.now();
    const out = await fn(buf);
    parseMs[file] = Math.round(performance.now() - t);
    return out;
  } catch (err) {
    console.warn(`[city] ${file} unavailable`, err?.message ?? err);
    return null;
  }
}

/** The landcover raster the terrain system already decoded (avoids a second 150 ms decode). */
function sharedLandcover(ctx) {
  const t = ctx.world.terrain;
  const lc = t?.landcover;
  if (lc?.rgba && lc.bounds && lc.width) return { width: lc.width, height: lc.height, data: lc.rgba, bounds: lc.bounds };
  const tex = t?.uniforms?.tLand?.value;
  const r = t?.uniforms?.uLandR?.value;
  if (tex?.image?.data && tex.image.width && r) {
    return { width: tex.image.width, height: tex.image.height, data: tex.image.data, bounds: { minX: r.x, minZ: r.y, maxX: r.z, maxZ: r.w } };
  }
  return null;
}

/** Landcover raster { width, height, data (RGBA), bounds } — shared, or fetched + decoded in a worker. */
async function loadLandcover(ctx) {
  const shared = sharedLandcover(ctx);
  if (shared) return shared;
  try {
    const [bytes, meta] = await Promise.all([ctx.data.binary('landcover.png'), ctx.data.json('landcover.json')]);
    let img = null;
    if (typeof Worker !== 'undefined') {
      try {
        img = await new Promise((resolve, reject) => {
          const w = new Worker(new URL('./landcoverWorker.js', import.meta.url), { type: 'module' });
          w.onmessage = (e) => {
            w.terminate();
            if (e.data.error) reject(new Error(e.data.error));
            else resolve(e.data);
          };
          w.onerror = (e) => {
            w.terminate();
            reject(new Error(e.message ?? 'landcover worker failed'));
          };
          w.postMessage({ bytes }, [bytes]);
        });
      } catch (err) {
        console.warn('[city] landcover worker failed, decoding on the main thread', err);
      }
    }
    if (!img) img = decodePNG(await ctx.data.binary('landcover.png'));
    return { ...img, bounds: meta.bounds };
  } catch (err) {
    console.warn('[city] landcover unavailable — no trees', err?.message ?? err);
    return null;
  }
}

/** Maps the data's building kinds onto styles.js KIND codes (tolerant of several encodings). */
export function kindCodes(B) {
  const out = new Uint8Array(B.count);
  if (!B.kind) return out;
  const names = B.kindNames ?? B.kinds ?? null;
  const byName = (s) => {
    s = String(s ?? '').toLowerCase();
    if (!s || s === 'unknown') return KIND.UNKNOWN;
    if (/resid|house|apart|dormitory|terrace|detached|bungalow|cabin|hut/.test(s)) return KIND.RESIDENTIAL;
    if (/commerc|retail|office|hotel|supermarket|kiosk|entertain/.test(s)) return KIND.COMMERCIAL;
    if (/indus|warehouse|factory|manufact|agric|farm|service/.test(s)) return KIND.INDUSTRIAL;
    if (/civic|educ|school|univ|college|relig|church|temple|medical|hospital|government|public|military/.test(s)) return KIND.CIVIC;
    if (/transport|station|hangar|terminal|parking|train/.test(s)) return KIND.TRANSPORT;
    if (/outbuild|shed|garage|carport|roof|storage|^other$/.test(s)) return KIND.OUTBUILDING;
    return KIND.UNKNOWN;
  };
  if (Array.isArray(names) && names.length) {
    const map = names.map(byName);
    for (let i = 0; i < B.count; i++) out[i] = map[B.kind[i]] ?? 0;
  } else {
    // mock / legacy numeric codes: 0 unknown, 1 residential, 2 commercial, 3 industrial, 4 civic,
    // 5 transport, 6 outbuilding
    for (let i = 0; i < B.count; i++) out[i] = Math.min(6, B.kind[i]);
  }
  return out;
}

/** Human name of building i from whichever names encoding the loader uses. */
export function makeNameOf(B) {
  const n = B.names;
  if (!n) return () => undefined;
  const idx = B.nameIndex ?? B.nameIdx;
  if (idx && Array.isArray(n)) return (i) => (idx[i] === 0xffffffff ? undefined : n[idx[i]] || undefined);
  if (Array.isArray(n)) return (i) => n[i] || undefined;
  if (n instanceof Map) return (i) => n.get(i) ?? (B.id ? n.get(B.id[i]) : undefined);
  if (typeof n === 'object') return (i) => n[i] ?? undefined;
  return () => undefined;
}

const _frustum = new THREE.Frustum();
const _m4 = new THREE.Matrix4();
const _sphere = new THREE.Sphere();

/**
 * Draw calls / triangles the city actually submits for `camera` (visible AND in the frustum, the
 * way three.js culls; instanced meshes count instanceCount × triangles; points count as calls).
 */
export function frustumStats(root, camera) {
  camera.updateMatrixWorld();
  _m4.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  _frustum.setFromProjectionMatrix(_m4);
  const out = { calls: 0, triangles: 0, points: 0 };
  root.traverseVisible((o) => {
    if (!o.isMesh && !o.isPoints) return;
    const g = o.geometry;
    if (o.frustumCulled && g.boundingSphere) {
      _sphere.copy(g.boundingSphere).applyMatrix4(o.matrixWorld);
      if (!_frustum.intersectsSphere(_sphere)) return;
    }
    const inst = g.isInstancedBufferGeometry ? g.instanceCount : 1;
    if (!inst) return;
    out.calls++;
    if (o.isPoints) {
      out.points += g.drawRange.count === Infinity ? g.attributes.position?.count ?? 0 : g.drawRange.count;
      return;
    }
    const n = g.index ? g.index.count : g.attributes.position.count;
    out.triangles += (n / 3) * inst;
  });
  return out;
}

// Share of windows lit at night by clock hour: [hour, residential, office, shops].
const LIT_TABLE = [
  [0, 0.2, 0.14, 0.15],
  [2, 0.09, 0.1, 0.05],
  [4, 0.06, 0.09, 0.04],
  [6, 0.2, 0.3, 0.15],
  [8, 0.18, 0.6, 0.5],
  [12, 0.1, 0.7, 0.6],
  [17, 0.3, 0.75, 0.85],
  [19, 0.4, 0.55, 0.75],
  [21, 0.36, 0.34, 0.45],
  [23, 0.26, 0.2, 0.3],
  [24, 0.2, 0.14, 0.15],
];

export function litFractions(hour, out = [0, 0, 0]) {
  const h = ((hour % 24) + 24) % 24;
  for (let k = 0; k < LIT_TABLE.length - 1; k++) {
    const a = LIT_TABLE[k];
    const b = LIT_TABLE[k + 1];
    if (h >= a[0] && h <= b[0]) {
      const t = (h - a[0]) / (b[0] - a[0]);
      for (let c = 0; c < 3; c++) out[c] = a[c + 1] + (b[c + 1] - a[c + 1]) * t;
      return out;
    }
  }
  return out;
}

/**
 * @param {object} ctx engine context
 * @param {{allowMock?: boolean}} [opts] allowMock: use the built-in mock city when data files are
 *   missing (sandbox only — the real app shows no buildings rather than fake ones)
 */
export async function init(ctx, { allowMock = false } = {}) {
  const t0 = performance.now();
  const progress = (label, fraction) => ctx.bus.emit('loading:progress', { label, fraction });
  progress('City: loading…', 0);

  let bFrac = 0;
  let rFrac = 0;
  const report = () => progress('City: loading buildings & roads…', 0.1 + 0.6 * (0.7 * bFrac + 0.3 * rFrac));
  const landcoverPromise = loadLandcover(ctx); // not awaited: trees appear when it lands
  // buildings.bin is parsed inside the building workers (keeps ~0.5 s off the main thread)
  const pool = createBuildingWorkers();
  const loadBuildingsData = async () => {
    let bytes = null;
    try {
      bytes = await ctx.data.binary('buildings.bin', { onProgress: (f) => ((bFrac = f), report()) });
    } catch (err) {
      console.warn('[city] buildings.bin unavailable', err?.message ?? err);
      return { B: null, inWorkers: false };
    }
    const t = performance.now();
    const fromWorker = await pool.load(bytes);
    if (fromWorker) {
      parseMs['buildings.bin (worker)'] = Math.round(performance.now() - t);
      return { B: fromWorker, inWorkers: true };
    }
    const mod = await loader('buildings');
    const fn = mod?.loadBuildings ?? parseBuildingsV1;
    try {
      const B = fn(bytes);
      parseMs['buildings.bin'] = Math.round(performance.now() - t);
      return { B, inWorkers: false };
    } catch (err) {
      console.warn('[city] buildings.bin could not be parsed', err);
      return { B: null, inWorkers: false };
    }
  };
  const [bRes, R0, staticExclusions] = await Promise.all([
    loadBuildingsData(),
    loadData(ctx, 'roads.bin', 'roads', 'loadRoads', (f) => ((rFrac = f), report()), parseRoadsV1),
    loadStaticExclusions(),
  ]);
  const B0 = bRes.B;
  const B = B0 ?? (allowMock ? createMockBuildings() : null);
  const R = R0 ?? (allowMock ? createMockRoads() : null);
  if (!B0) console.warn(`[city] buildings.bin not available${B ? ' — using the mock city' : ''}`);
  const tData = performance.now();
  progress('City: preparing buildings…', 0.75);

  // exclusions known now (static modules + systems that already initialised)
  const runtimeList = () => normalizeExclusions([...(ctx.landmarks?.exclusions ?? []), ...(ctx.airports?.exclusions ?? [])]);
  const initial = [...staticExclusions, ...runtimeList()];
  let runtimeKey = exclusionKey(runtimeList());
  let runtimeSrc = [ctx.landmarks?.exclusions, ctx.airports?.exclusions];

  /** Runs `fn`, logging (not throwing) on failure: one broken part must not take the city down. */
  const guard = (name, fn) => {
    try {
      return fn();
    } catch (err) {
      console.error(`[city] ${name} failed`, err);
      return null;
    }
  };

  // besides the camera, build around the aircraft (or its spawn point before it exists)
  let spawnPt = null;
  try {
    const sp = getSpawn(ctx.settings.spawnId);
    if (sp && Number.isFinite(sp.x)) spawnPt = { x: sp.x, y: sp.alt ?? 100, z: sp.z };
  } catch {
    spawnPt = null;
  }
  const focus = () => {
    const p = ctx.aircraft?.state?.position;
    return p ? [p] : spawnPt ? [spawnPt] : [];
  };
  const buildings = B
    ? guard('buildings', () => createBuildings(ctx, B, { exclusions: initial, kinds: kindCodes(B), nameOf: makeNameOf(B), focus, pool, workersHaveData: bRes.inWorkers && B === B0 }))
    : null;
  if (!buildings) pool.terminate();
  if (buildings) {
    ctx.scene.add(buildings.group);
    ctx.world.addObstacle(buildings.obstacles);
  }

  const tBuildings = performance.now();
  progress('City: roads…', 0.8);
  const roads = R ? guard('roads', () => createRoads(ctx, R)) : null;
  if (roads) ctx.scene.add(roads.group);
  const blocked = buildings ? (x, y, z) => buildings.obstacles.query(x, y, z, 0.6) >= 0 : null;
  const streetLights = roads ? guard('street lights', () => createStreetLights(ctx, R, roads.classes, roads.draw, blocked)) : null;
  if (streetLights) ctx.scene.add(streetLights.points);
  const tRoads = performance.now();
  const aviation = guard('aviation lights', () => createAviationLights(ctx));
  if (aviation) ctx.scene.add(aviation.points);
  const roadName = R ? makeNameOf(R) : null;
  let trees = null;
  const makeTrees = (landcover) => {
    if (trees || (!landcover && !R)) return;
    trees = guard('trees', () => createTrees(ctx, { landcover, buildings, roads: R, roadName }));
    if (trees) ctx.scene.add(trees.group);
  };
  if (ctx.manual) makeTrees(await landcoverPromise);
  else landcoverPromise.then(makeTrees);

  const lit = [0, 0, 0];
  let clock = 0;
  function night() {
    return ctx.env?.nightFactor ?? 0;
  }
  function updateUniforms() {
    if (!buildings) return;
    const u = buildings.uniforms;
    u.uNight.value = night();
    const hour = ctx.env?.timeOfDay ?? ctx.settings.timeOfDay ?? 12;
    litFractions(hour, lit);
    u.uLit.value.set(lit[0], lit[1], 1.5, lit[2]);
  }
  // One main-thread budget per frame for all progressive work (terrain sampling of footprints,
  // road draping, lamp placement, tree cells), shared in priority order.
  const FRAME_BUDGET_MS = 5;
  function updateAll(dt, { unlimited = false } = {}) {
    clock += dt;
    updateUniforms();
    const n = night();
    const scale = pointScale(ctx);
    const end = performance.now() + FRAME_BUDGET_MS;
    const left = (min = 0.5) => Math.max(min, end - performance.now());
    if (buildings) buildings.update(ctx.camera, { unlimited, sync: unlimited, budgetMs: left(1.5) });
    if (trees) trees.update(ctx.camera, { dt, unlimited, night: n, budgetMs: left(0.8) });
    if (roads) roads.update(ctx.camera, { night: n, unlimited, budgetMs: left() });
    if (streetLights) {
      streetLights.uniforms.uScale.value = scale;
      streetLights.update(ctx.camera, { night: n, unlimited, time: clock, budgetMs: left(0.3) });
    }
    if (aviation) {
      aviation.uniforms.uScale.value = scale;
      aviation.update(buildings, { night: n, time: clock });
    }
  }

  ctx.city = {
    /** the loaded roads data (src/data/roads.js shape) — e.g. for ambient road traffic */
    roads: R,
    /**
     * per polyline: `classes` (RC codes, see roadGeometry.js), `drawn` (1 = rendered: not a
     * tunnel, not a bridge over water, not a path), `width(i)` carriageway width (m)
     */
    roadInfo: roads
      ? { classes: roads.classes, drawn: roads.draw, RC, width: (i) => roadWidth(roads.classes[i], R.lanes?.[i] ?? 0, R.isLink?.[i] ?? 0) }
      : null,
    buildings: B,
    /** true per-frame cost for the current camera: { calls, triangles, points } per part */
    frameStats(camera = ctx.camera) {
      const parts = {
        buildings: buildings?.group,
        roads: roads?.group,
        trees: trees?.group,
        lights: streetLights?.points,
        aviation: aviation?.points,
      };
      const res = { total: { calls: 0, triangles: 0 } };
      for (const [k, o] of Object.entries(parts)) {
        if (!o) continue;
        const st = frustumStats(o, camera);
        res[k] = st;
        res.total.calls += st.calls;
        res.total.triangles += st.triangles;
      }
      return res;
    },
    /** Summary for HUDs/tests: data sizes, streaming progress, init timings, this frame's cost. */
    stats() {
      const v = buildings?.visibleStats() ?? { meshes: 0, triangles: 0, builtTriangles: 0 };
      const f = ctx.city.frameStats();
      return {
        frame: f.total,
        buildings: buildings
          ? {
              count: buildings.stats.buildings,
              excluded: buildings.stats.excluded,
              jobs: `${buildings.jobsBuilt}/${buildings.stats.jobsTotal}`,
              builtTriangles: v.builtTriangles,
              calls: f.buildings?.calls ?? 0,
              triangles: f.buildings?.triangles ?? 0,
              workerMs: Math.round(buildings.stats.workerMs),
              fallback: buildings.stats.fallback(),
              mock: !!B?.mock,
            }
          : null,
        roads: roads
          ? { polylines: roads.stats.polylines, drawn: roads.stats.drawn, tiles: `${roads.stats.tilesBuilt}/${roads.stats.tilesTotal}`, calls: f.roads?.calls ?? 0, triangles: f.roads?.triangles ?? 0, mock: !!R?.mock }
          : null,
        lights: streetLights ? { street: `${streetLights.count}/${streetLights.total}`, aviation: f.aviation?.points ?? 0, visible: streetLights.points.visible } : null,
        trees: trees ? { ...trees.stats, genMs: Math.round(trees.stats.genMs), calls: f.trees?.calls ?? 0, triangles: f.trees?.triangles ?? 0 } : null,
        timings,
      };
    },
    /** Resolves when every building tile is built (tests / manual mode). */
    whenReady: () => (buildings ? buildings.whenComplete(ctx.camera) : Promise.resolve(true)),
  };

  // LOD visibility is refreshed right before three.js projects the scene, with the camera that
  // actually renders: the city updates before the camera system moves the camera (main.js order),
  // so after a teleport/spawn the per-mesh LOD would otherwise lag one frame. Chains any
  // existing hook; only the main camera drives LOD.
  const prevHook = ctx.scene.onBeforeRender;
  ctx.scene.onBeforeRender = function (renderer, scene, camera, target) {
    prevHook?.call(this, renderer, scene, camera, target);
    if (camera !== ctx.camera) return;
    buildings?.refreshVisibility(camera);
    roads?.refreshVisibility(camera);
  };

  // main-thread cost of init (data fetch excluded): parsing + set-up of each part
  const timings = {
    fetchAndParseMs: Math.round(tData - t0),
    parseMs,
    buildingsSetupMs: Math.round(tBuildings - tData),
    roadsAndLightsSetupMs: Math.round(performance.now() - tBuildings),
    roadsSetupMs: Math.round(tRoads - tBuildings),
    initMs: Math.round(performance.now() - t0),
  };

  // Deterministic test mode: finish the whole city before the first frame is driven.
  if (ctx.manual && buildings) {
    progress('City: building…', 0.85);
    await buildings.whenComplete(ctx.camera);
  }
  updateUniforms();
  progress('City ready', 1);

  let exclCheck = 0;
  return {
    update(dt, ctx) {
      if (buildings && (exclCheck -= 1) <= 0) {
        // landmarks / airports register their exclusion zones after the city initialised
        exclCheck = 30;
        const src = [ctx.landmarks?.exclusions, ctx.airports?.exclusions];
        if (src[0] !== runtimeSrc[0] || src[1] !== runtimeSrc[1]) {
          runtimeSrc = src;
          const list = runtimeList();
          const key = exclusionKey(list);
          if (key !== runtimeKey) {
            runtimeKey = key;
            buildings.addExclusions(list);
          }
        }
      }
      // manual (test) mode: everything in range is completed synchronously every frame
      updateAll(dt, { unlimited: ctx.manual });
    },
  };
}
