// City system: buildings (worker-built tiles, LOD, obstacles), draped roads + street lights, trees.
// Contract: CONTRACTS.md → ctx.city = { roads, roadInfo, stats() }.
import * as THREE from 'three';
import { LOD, ROAD, ROAD_NAMES, RF } from './config.js';
import { loadSources } from './sources.js';
import { BuildingSystem } from './buildings.js';
import { RoadSystem, roadWidth } from './roads.js';
import { TreeSystem, PALM_ROWS } from './trees.js';
import { createFacadeMaterial } from './facadeMaterial.js';
import { createRoadMaterial } from './roadMaterial.js';
import { createStreetLightMaterial } from './lights.js';
import { WorkerPool } from './workerPool.js';
import { loadExclusions, compileExclusions, applyExclusions } from './exclusions.js';
import { MASK } from './roadGeometry.js';
import { TILE } from './config.js';
import { isDrawnRoad } from './data.js';

/**
 * @param {object} ctx engine context
 * @param {object} [opts] sandbox/test overrides: { sources } (pre-loaded/mock sources)
 */
export async function init(ctx, opts = {}) {
  const t0 = performance.now();
  const emit = (label, f) => ctx.bus?.emit('loading:progress', { label, fraction: f });
  const quality = () => (LOD[ctx.settings?.quality] ? ctx.settings.quality : 'high');
  let lod = LOD[quality()];

  const city = {
    roads: null,
    roadInfo: null,
    ready: false,
    timings: {},
    stats: () => stats(),
  };
  ctx.city = city;

  emit('City data…', 0);
  const src = opts.sources ?? (await loadSources(ctx, { onProgress: (l, f) => emit(`City: ${l}`, f * 0.8) }));
  city.timings.load = Math.round(performance.now() - t0);
  const tm = performance.now();

  const terrain = () => ctx.world?.terrain;
  const heightAt = (x, z) => {
    const t = terrain();
    const h = t ? t.getHeight(x, z) : 0;
    return Number.isFinite(h) ? h : 0;
  };

  // --- airport pavement / water mask (roads, trees, lights) -----------------------------------
  let airportBoxes = null;
  const computeAirportBoxes = () => {
    const rw = ctx.airports?.RUNWAYS;
    if (!Array.isArray(rw) || !rw.length) return null;
    const boxes = [];
    for (const r of rw) {
      const a = r.threshold;
      const b = r.end;
      if (!a || !b || !Number.isFinite(a.x) || !Number.isFinite(b.x)) continue;
      const pad = 1400;
      boxes.push([Math.min(a.x, b.x) - pad, Math.min(a.z, b.z) - pad, Math.max(a.x, b.x) + pad, Math.max(a.z, b.z) + pad]);
    }
    return boxes.length ? boxes : null;
  };
  const inAirport = (x, z) => {
    if (!airportBoxes) return true; // unknown: ask the surfaces everywhere
    for (const b of airportBoxes) if (x > b[0] && x < b[2] && z > b[1] && z < b[3]) return true;
    return false;
  };
  const maskAt = (x, z) => {
    let m = 0;
    const t = terrain();
    if (t && t.isWater?.(x, z) && t.getHeight(x, z) < 1.5) m |= MASK.WATER;
    const surf = ctx.world?.surfaces;
    if (surf && surf.length && inAirport(x, z)) {
      for (let i = 0; i < surf.length; i++) {
        if (surf[i].sample(x, z)) {
          m |= MASK.PAVEMENT;
          break;
        }
      }
    }
    return m;
  };

  // --- materials (shared) ----------------------------------------------------------------------
  const facade = createFacadeMaterial();
  const roadMat = createRoadMaterial();
  const lightMat = createStreetLightMaterial(ctx);

  // --- buildings -------------------------------------------------------------------------------
  let buildings = null;
  let pool = null;
  const exclusionSources = new Set();
  const applyEx = (list) => {
    if (!buildings || !list?.length) return 0;
    const hit = applyExclusions(src.buildings, compileExclusions(list));
    buildings.invalidate(hit);
    return hit.length;
  };
  if (src.buildings && src.buildings.count) {
    pool = new WorkerPool(lod.workers);
    buildings = new BuildingSystem(ctx, src.buildings, { lod, pool, material: facade, heightAt });
    facade.userData.uniforms.uFadeStart.value = lod.minorBuildings - lod.fade;
    facade.userData.uniforms.uFadeEnd.value = lod.minorBuildings;
  }
  city.timings.buildings = Math.round(performance.now() - tm);
  emit('City: exclusions', 0.85);
  // exclusion modules (landmark hero models, airport terminals) — may appear late
  let exFound = {};
  const checkExclusionModules = async () => {
    const { list, found } = await loadExclusions();
    const key = JSON.stringify(found);
    if (key !== JSON.stringify(exFound) && list.length) {
      exFound = found;
      const n = applyEx(list);
      city.exclusions = { ...found, excludedBuildings: (city.exclusions?.excludedBuildings ?? 0) + n };
    }
    return found;
  };
  await checkExclusionModules();

  // --- roads -----------------------------------------------------------------------------------
  const t1 = performance.now();
  let roads = null;
  if (src.roads && src.roads.count) {
    roads = new RoadSystem(ctx, src.roads, { lod, material: roadMat, lightMaterial: lightMat, heightAt, maskAt });
  }
  city.roads = src.roadsRaw ?? src.roads ?? null;
  const R = src.roads;
  city.roadInfo = {
    /** normalised arrays: { count, xz, start, cls, flags, lanes } (class codes in CLASS) */
    normalized: R ?? null,
    CLASS: ROAD,
    CLASS_NAMES: ROAD_NAMES,
    FLAGS: RF,
    count: R?.count ?? 0,
    classOf: (i) => R?.cls[i],
    flagsOf: (i) => (R?.flags ? R.flags[i] : 0),
    lanesOf: (i) => (R?.lanes ? R.lanes[i] : 0),
    /** carriageway width (m) the city draws for road i */
    widthOf: (i) => (R ? roadWidth(R.cls[i], R.lanes ? R.lanes[i] : 0, R.flags ? R.flags[i] : 0) : 0),
    /** is road i drawn as a ribbon (not a footpath / tunnel)? */
    isDrawn: (i) => !!R && isDrawnRoad(R.cls[i]) && !((R.flags?.[i] ?? 0) & RF.TUNNEL),
    /** y of the drawn road surface at (x, z) (terrain + ribbon lift) */
    surfaceHeight: (x, z, cls = ROAD.PRIMARY) => heightAt(x, z) + 0.45 + (cls <= ROAD.TRUNK ? 0.1 : 0),
  };
  city.timings.roads = Math.round(performance.now() - t1);

  // --- trees -----------------------------------------------------------------------------------
  const t2 = performance.now();
  let trees = null;
  const streets = (x0, z0, x1, z1) => {
    if (!roads) return [];
    const tx = Math.floor(((x0 + x1) / 2 - TILE.originX) / TILE.size);
    const tz = Math.floor(((z0 + z1) / 2 - TILE.originZ) / TILE.size);
    const t = roads.minor.get(`F${tx},${tz}`);
    if (!t) return [];
    return t.pieces.filter((p) => (p.cls === ROAD.RESIDENTIAL || p.cls === ROAD.TERTIARY) && !(p.flags & (RF.BRIDGE | RF.TUNNEL)));
  };
  if (src.landcover || roads) {
    trees = new TreeSystem(
      ctx,
      {
        landcover: src.landcover,
        landcoverHi: src.landcoverHi,
        heightAt,
        maskAt,
        blocked: buildings ? (x, z) => buildings.grid.footprintAt(x, z, 2.5) >= 0 : null,
        streets,
        palms: PALM_ROWS,
      },
      lod,
    );
  }
  city.timings.trees = Math.round(performance.now() - t2);
  city.timings.init = Math.round(performance.now() - t0);
  city.timings.mainThread = Math.round(performance.now() - tm);
  emit('City ready', 1);

  // --- per-frame -------------------------------------------------------------------------------
  let firstUpdate = true;
  let surfacesSeen = ctx.world?.surfaces?.length ?? 0;
  let ctxExLandmarks = null;
  let ctxExAirports = null;
  let recheckAt = [8, 25, 60];
  let elapsed = 0;
  let checking = false;
  let lastQuality = quality();
  const camPos = new THREE.Vector3();

  function update(dt, c = ctx) {
    elapsed += dt || 0;
    if (firstUpdate) {
      firstUpdate = false;
      airportBoxes = computeAirportBoxes();
    }
    // late exclusions published on ctx (landmarks/airports init after the city)
    const lx = ctx.landmarks?.exclusions;
    if (lx && lx !== ctxExLandmarks) {
      ctxExLandmarks = lx;
      const n = applyEx(lx);
      if (n) city.exclusions = { ...(city.exclusions ?? {}), excludedBuildings: (city.exclusions?.excludedBuildings ?? 0) + n };
    }
    const ax = ctx.airports?.exclusions;
    if (ax && ax !== ctxExAirports) {
      ctxExAirports = ax;
      applyEx(ax);
    }
    // exclusion modules that appear after start (dev): re-check a few times
    if (recheckAt.length && elapsed > recheckAt[0] && !checking && !(exFound.landmarks && exFound.airports)) {
      recheckAt.shift();
      checking = true;
      checkExclusionModules().finally(() => (checking = false));
    }
    // airport surfaces registered late → rebuild draped roads / trees there
    const ns = ctx.world?.surfaces?.length ?? 0;
    if (ns !== surfacesSeen) {
      surfacesSeen = ns;
      airportBoxes = computeAirportBoxes();
      roads?.invalidateAll();
      trees?.invalidate();
    }
    if (quality() !== lastQuality) {
      lastQuality = quality();
      lod = LOD[lastQuality];
      buildings?.setLod(lod);
      roads?.setLod(lod);
      trees?.setLod(lod);
      facade.userData.uniforms.uFadeStart.value = lod.minorBuildings - lod.fade;
      facade.userData.uniforms.uFadeEnd.value = lod.minorBuildings;
    }
    const night = THREE.MathUtils.clamp(ctx.env?.nightFactor ?? 0, 0, 1);
    facade.userData.uniforms.uNight.value = night;
    roadMat.userData.uniforms.uNight.value = night;
    lightMat.uniforms.uNight.value = night;
    const cam = c.camera ?? ctx.camera;
    // pixel scale for sprite sizing: drawing-buffer height / (2 tan(fov/2))
    const hpx = ctx.renderer?.domElement?.height || 540;
    const scale = hpx / (2 * Math.tan(THREE.MathUtils.degToRad((cam.fov ?? 60) / 2)));
    lightMat.uniforms.uScale.value = scale;
    lightMat.uniforms.uMaxPx.value = Math.max(4, 5 * (hpx / 1080) + 2.5);
    lightMat.uniforms.uFar.value = lod.lights;
    cam.getWorldPosition(camPos);
    const view = { position: camPos };
    if (buildings) {
      buildings.aviation.material.uniforms.uNight.value = night;
      buildings.aviation.material.uniforms.uScale.value = scale;
      buildings.update(dt, view);
    }
    roads?.update(dt, view, night);
    const windKt = ctx.settings?.wind?.speedKt ?? 8;
    trees?.update(dt, view, THREE.MathUtils.clamp(0.3 + windKt / 12, 0.3, 2.5));
    city.ready = !(buildings?.backlog || roads?.backlog || trees?.backlog);
  }

  const frustum = new THREE.Frustum();
  const m4 = new THREE.Matrix4();
  const sphere = new THREE.Sphere();
  /** Calls/triangles the city would draw with the current camera (frustum-tested estimate). */
  function stats() {
    const cam = ctx.camera;
    cam.updateMatrixWorld();
    m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    frustum.setFromProjectionMatrix(m4);
    const out = { calls: 0, triangles: 0, points: 0, byGroup: {} };
    const walk = (root, label) => {
      const g = { calls: 0, triangles: 0, points: 0 };
      root?.traverseVisible((o) => {
        if (!o.isMesh && !o.isPoints) return;
        const geo = o.geometry;
        if (o.frustumCulled !== false) {
          if (!geo.boundingSphere) geo.computeBoundingSphere();
          sphere.copy(geo.boundingSphere).applyMatrix4(o.matrixWorld);
          if (!frustum.intersectsSphere(sphere)) return;
        }
        const inst = geo.isInstancedBufferGeometry ? geo.instanceCount : 1;
        if (!inst) return;
        g.calls++;
        if (o.isPoints) g.points += geo.drawRange.count === Infinity ? geo.attributes.position.count : geo.drawRange.count;
        else g.triangles += ((geo.index ? geo.index.count : geo.attributes.position.count) / 3) * inst;
      });
      out.byGroup[label] = g;
      out.calls += g.calls;
      out.triangles += g.triangles;
      out.points += g.points;
    };
    walk(buildings?.group, 'buildings');
    walk(roads?.group, 'roads');
    walk(roads?.lightGroup, 'streetLights');
    walk(trees?.group, 'trees');
    out.buildings = buildings ? { count: src.buildings.count, ...buildings.stats, backlog: buildings.backlog, aviationLights: buildings.aviation.count } : null;
    out.roads = roads ? { count: src.roads.count, ...roads.stats, backlog: roads.backlog } : null;
    out.trees = trees ? { ...trees.stats, backlog: trees.backlog } : null;
    out.timings = city.timings;
    out.exclusions = city.exclusions ?? null;
    out.ready = city.ready;
    return out;
  }

  /** Test helper: run updates until all streaming work around the camera is done. */
  city.settle = async (maxFrames = 2000) => {
    for (let i = 0; i < maxFrames; i++) {
      update(0, ctx);
      if (city.ready) {
        // let in-flight worker jobs land
        update(0, ctx);
        if (city.ready) return i;
      }
      await new Promise((r) => setTimeout(r, 4));
    }
    return -1;
  };

  return {
    update,
    dispose() {
      buildings?.dispose();
      roads?.dispose();
      trees?.dispose();
      pool?.dispose();
      facade.dispose();
      roadMat.dispose();
      lightMat.dispose();
    },
  };
}
