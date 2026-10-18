// City system: ~255k Overture buildings (worker-built merged tiles, near/far LOD, procedural
// facades, night windows, aviation lights, obstacle grid), draped road ribbons with sidewalks and
// street lights, and instanced trees (3D near, billboards far). See CONTRACTS.md.
//
// ctx.city = {
//   roads      the data agent's loaded roads object (src/data/roads.js format; reused by ambient traffic)
//   roadInfo   { normalized, CLASS, CLASS_NAMES, FLAGS, count, classOf(i), flagsOf(i), lanesOf(i),
//                levelOf(i), widthOf(i) (carriageway m), isDrawn(i), surfaceHeight(x, z, cls),
//                deckHeightAt(i, s) / deckHeight(i, x, z) (drawn surface y of road i — bridge decks
//                incl.), isDrawnAt(i, s) (not cut: tunnel / open water / landmark deck), elevatedDecks }
//                (s = arc length in m from polyline i's first vertex)
//   stats()    { calls, triangles, points, byGroup {buildings, roads, streetLights, trees},
//                buildings, roads, trees (streaming counters), timings, exclusions, ready }
//   ready      true when nothing is left to stream around the camera
//   timings    init breakdown (ms); profile { updateMs, maxMs, … }
//   settle(n)  async: update until streaming around the camera is done (tests / sandboxes)
//   step(dt)   one update without rendering (benchmarks)
// }
// The building obstacle provider ('city-buildings') answers {name: 'building', label?}.
import * as THREE from 'three';
import { LOD, ROAD, ROAD_NAMES, RF, ROAD_LIFT, TILE, ELEVATED_DECKS } from './config.js';
import { loadSources } from './sources.js';
import { BuildingSystem } from './buildings.js';
import { RoadSystem, roadWidth } from './roads.js';
import { TreeSystem, PALM_ROWS } from './trees.js';
import { createFacadeMaterial } from './facadeMaterial.js';
import { createRoadMaterial } from './roadMaterial.js';
import { createStreetLightMaterial } from './lights.js';
import { WorkerPool } from './workerPool.js';
import { loadExclusions, loadAirfields, loadRunways, compileExclusions, applyExclusions, compileRunwayClearance } from './exclusions.js';
import { MASK } from './roadGeometry.js';
import { buildLaneCoverage } from './coverage.js';
import { isDrawnRoad } from './data.js';

/** Main-thread time (ms) per frame for all city streaming work (buildings + roads + trees). */
const FRAME_BUDGET_MS = 4;
/** Every streaming subsystem gets at least this slice per frame so none starves. */
const MIN_SLICE_MS = 0.6;

/** `?roadDecks=elevated` (testing) — the default is config ELEVATED_DECKS. */
function elevatedFromUrl() {
  try {
    const v = new URLSearchParams(globalThis.location?.search ?? '').get('roadDecks');
    return v === 'elevated' ? true : v === 'ground' ? false : undefined;
  } catch {
    return undefined;
  }
}

/**
 * @param {object} ctx engine context
 * @param {object} [opts] sandbox/test overrides: { sources } (pre-loaded/mock sources),
 *   { elevatedDecks } (raise decks by the data's z-order level; default config ELEVATED_DECKS)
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
  // module imports run in parallel with the data fetches
  let exclP = loadExclusions();
  const airfieldsP = loadAirfields();
  const runwaysP = ctx.airports?.RUNWAYS ? Promise.resolve(ctx.airports.RUNWAYS) : loadRunways();
  const src = opts.sources ?? (await loadSources(ctx, { onProgress: (l, f) => emit(`City: ${l}`, f * 0.8) }));
  city.timings.load = Math.round(performance.now() - t0);
  Object.assign(city.timings, src.timings ?? {});
  const tm = performance.now();

  const terrain = () => ctx.world?.terrain;
  const heightAt = (x, z) => {
    const t = terrain();
    const h = t ? t.getHeight(x, z) : 0;
    return Number.isFinite(h) ? h : 0;
  };
  // open water at sea level (terrain heights there are the seabed); null-safe before terrain exists
  const isWater = (x, z) => {
    const t = terrain();
    return t?.isWater ? !!t.isWater(x, z) : t ? t.getHeight(x, z) < -0.5 : false;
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
  // each exclusion entry is applied once (ctx.landmarks.exclusions / ctx.airports.exclusions are the
  // same objects as the modules' exports: re-applying them would cost ~10 ms in a frame)
  const appliedEntries = new WeakSet();
  const applyEx = (list) => {
    if (!buildings || !list?.length) return 0;
    const fresh = list.filter((e) => e && typeof e === 'object' && !appliedEntries.has(e));
    if (!fresh.length) return 0;
    for (const e of fresh) appliedEntries.add(e);
    const t = performance.now();
    const hit = applyExclusions(src.buildings, compileExclusions(fresh));
    buildings.invalidate(hit);
    city.timings.exclusionsCpu = Math.round((city.timings.exclusionsCpu ?? 0) + performance.now() - t);
    return hit.length;
  };
  if (src.buildings && src.buildings.count) {
    pool = new WorkerPool(lod.workers);
    buildings = new BuildingSystem(ctx, src.buildings, { lod, pool, material: facade, heightAt, isWater });
    facade.userData.uniforms.uFadeStart.value = lod.minorBuildings - lod.fade;
    facade.userData.uniforms.uFadeEnd.value = lod.minorBuildings;
  }
  city.timings.buildings = Math.round(performance.now() - tm);
  const tx = performance.now();
  emit('City: exclusions', 0.85);
  // exclusion modules (landmark hero models, airport terminals) — may appear late
  let exFound = {};
  const checkExclusionModules = async () => {
    const p = exclP ?? loadExclusions();
    exclP = null;
    const { list, found } = await p;
    const key = JSON.stringify(found);
    if (key !== JSON.stringify(exFound) && list.length) {
      exFound = found;
      const n = applyEx(list);
      city.exclusions = { ...found, excludedBuildings: (city.exclusions?.excludedBuildings ?? 0) + n };
    }
    return found;
  };
  await checkExclusionModules();
  city.timings.exclusions = Math.round(performance.now() - tx);

  // --- roads -----------------------------------------------------------------------------------
  const t1 = performance.now();
  let roads = null;
  if (src.roads && src.roads.count) {
    // built-up land cover → sidewalks (hi-res raster where available)
    const lcs = { water: 0, tree: 0, built: 0, grass: 0 };
    const hiB = src.landcoverHi?.bounds;
    const urbanAt = src.landcover
      ? (x, z) => {
          const L = hiB && x > hiB.minX && x < hiB.maxX && z > hiB.minZ && z < hiB.maxZ ? src.landcoverHi : src.landcover;
          return L.sample(x, z, lcs).built > 0.3;
        }
      : null;
    const elevatedDecks = opts.elevatedDecks ?? elevatedFromUrl() ?? ELEVATED_DECKS;
    roads = new RoadSystem(ctx, src.roads, { lod, material: roadMat, lightMaterial: lightMat, heightAt, maskAt, urbanAt, elevatedDecks });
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
    /** Overture z-order level (0 ground, > 0 above, < 0 below) */
    levelOf: (i) => (R?.level ? R.level[i] : 0),
    /** carriageway width (m) the city draws for road i */
    widthOf: (i) => (R ? roadWidth(R.cls[i], R.lanes ? R.lanes[i] : 0, R.flags ? R.flags[i] : 0) : 0),
    /** is road i drawn as a ribbon (not a footpath / tunnel)? */
    isDrawn: (i) => !!R && isDrawnRoad(R.cls[i]) && !((R.flags?.[i] ?? 0) & RF.TUNNEL),
    /** y of the drawn road surface at (x, z) (terrain + the class's ribbon lift) */
    surfaceHeight: (x, z, cls = ROAD.PRIMARY) => heightAt(x, z) + (ROAD_LIFT[cls] ?? 0.4),
    /**
     * y of road i's drawn surface at arc length s (m from its first vertex): the bridge deck the
     * city draws (straight between the bridge's ends, over creeks too; raised by level when
     * elevatedDecks), else terrain + lift. Traffic placed with it rides on the drawn ribbons.
     */
    deckHeightAt: (i, s) => (roads ? roads.deckHeightAt(i, s) : 0),
    /** Same as deckHeightAt for a point (x, z) on/near road i (projected onto the polyline). */
    deckHeight: (i, x, z) => (roads ? roads.deckHeight(i, x, z) : heightAt(x, z) + (ROAD_LIFT[R?.cls[i]] ?? 0.4)),
    /**
     * Is road i drawn at arc length s? false in tunnels, over open water (> 300 m bridge spans, roads
     * that are not bridges), on airport pavement and where a landmark bridge model carries the road
     * (ctx.landmarks.bridgePaths) — traffic should not run there on the city's map road.
     */
    isDrawnAt: (i, s) => (roads ? roads.isDrawnAt(i, s) : false),
    /** true when decks are raised by the data's z-order level */
    elevatedDecks: !!roads?.elevate,
  };
  city.timings.roads = Math.round(performance.now() - t1);

  // --- trees -----------------------------------------------------------------------------------
  const t2 = performance.now();
  // no trees on airfields (grass between runways): the airport flatten-zone polygons
  const airfields = compileExclusions(await airfieldsP);
  // …nor in the runway strips / approach zones (outside the airfield outlines at SFO's and OAK's
  // shores); ctx.airports.RUNWAYS replaces the module's list when it appears (see update)
  let runwaysUsed = await runwaysP;
  let runwayClear = compileRunwayClearance(runwaysUsed);
  const inAirfield = (x, z) => {
    if (runwayClear.test(x, z)) return true;
    for (const a of airfields) if (x > a.minX && x < a.maxX && z > a.minZ && z < a.maxZ && a.test(x, z)) return true;
    return false;
  };
  let trees = null;
  // street-tree candidates: residential / tertiary pieces overlapping a tree block (bbox test)
  const pieceBox = (p) => {
    if (p.box) return p.box;
    let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
    for (let i = 0; i < p.pts.length; i += 2) {
      a = Math.min(a, p.pts[i]);
      c = Math.max(c, p.pts[i]);
      b = Math.min(b, p.pts[i + 1]);
      d = Math.max(d, p.pts[i + 1]);
    }
    return (p.box = [a, b, c, d]);
  };
  // every drawn (non-tunnel) piece overlapping a block — trees keep their trunks off carriageways
  const roadPieces = (x0, z0, x1, z1) => {
    if (!roads) return null;
    const out = [];
    const m = 20;
    const scan = (map, size, prefix) => {
      const tx0 = Math.floor((x0 - m - TILE.originX) / size);
      const tx1 = Math.floor((x1 + m - TILE.originX) / size);
      const tz0 = Math.floor((z0 - m - TILE.originZ) / size);
      const tz1 = Math.floor((z1 + m - TILE.originZ) / size);
      for (let tz = tz0; tz <= tz1; tz++) {
        for (let tx = tx0; tx <= tx1; tx++) {
          const t = map.get(`${prefix}${tx},${tz}`);
          if (!t) continue;
          for (const p of t.pieces) {
            if (p.flags & RF.TUNNEL) continue;
            const bx = pieceBox(p);
            if (bx[2] < x0 - m || bx[0] > x1 + m || bx[3] < z0 - m || bx[1] > z1 + m) continue;
            out.push(p);
          }
        }
      }
    };
    scan(roads.minor, TILE.size, 'F');
    scan(roads.major, TILE.size * TILE.coarseFactor, 'C');
    return out;
  };
  const streets = (x0, z0, x1, z1) => {
    if (!roads) return [];
    const out = [];
    const m = 15;
    const tx0 = Math.floor((x0 - m - TILE.originX) / TILE.size);
    const tx1 = Math.floor((x1 + m - TILE.originX) / TILE.size);
    const tz0 = Math.floor((z0 - m - TILE.originZ) / TILE.size);
    const tz1 = Math.floor((z1 + m - TILE.originZ) / TILE.size);
    for (let tz = tz0; tz <= tz1; tz++) {
      for (let tx = tx0; tx <= tx1; tx++) {
        const t = roads.minor.get(`F${tx},${tz}`);
        if (!t) continue;
        for (const p of t.pieces) {
          if ((p.cls !== ROAD.RESIDENTIAL && p.cls !== ROAD.TERTIARY) || p.flags & (RF.BRIDGE | RF.TUNNEL)) continue;
          const bx = pieceBox(p);
          if (bx[2] < x0 - m || bx[0] > x1 + m || bx[3] < z0 - m || bx[1] > z1 + m) continue;
          out.push(p);
        }
      }
    }
    return out;
  };
  if (src.landcover || roads) {
    trees = new TreeSystem(
      ctx,
      {
        landcover: src.landcover,
        landcoverHi: src.landcoverHi,
        heightAt,
        maskAt,
        blocked: (x, z) => inAirfield(x, z) || (buildings ? buildings.grid.footprintAt(x, z, 2.5) >= 0 : false),
        streets,
        roadPieces,
        palms: PALM_ROWS,
      },
      lod,
    );
  }
  city.timings.trees = Math.round(performance.now() - t2);
  // main-thread CPU spent in init after the fetches (every main-thread decode — roads, plus the
  // buildings / landcover fallbacks when workers are unavailable — prepare + system setup; worker
  // decodes and the awaited module imports / network waits are not counted)
  city.timings.mainThreadCpu =
    (city.timings.decodeMain ?? 0) + (city.timings.prepareBuildings ?? 0) + (city.timings.prepareRoads ?? 0) +
    (city.timings.exclusionsCpu ?? 0) + city.timings.buildings + city.timings.roads + city.timings.trees;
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
  let seenBridgePaths = null;
  let seenBridgeCount = 0;
  const camPos = new THREE.Vector3();

  const profile = { updateMs: 0, maxMs: 0, frames: 0 };
  city.profile = profile;
  function update(dt, c = ctx) {
    const tu = performance.now();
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
    // landmark bridge decks (ctx.landmarks.bridgePaths): the map's copy of those roads is not drawn
    const bp = ctx.landmarks?.bridgePaths ?? null;
    if (roads) {
      let n = 0;
      if (bp) for (const k in bp) n++;
      if (bp !== seenBridgePaths || n !== seenBridgeCount) {
        seenBridgePaths = bp;
        seenBridgeCount = n;
        const t = performance.now();
        const cov = bp ? buildLaneCoverage(bp) : null;
        if ((cov?.signature ?? '') !== (roads._coverage?.signature ?? '')) roads.setCoverage(cov);
        city.timings.coverageCpu = Math.round(performance.now() - t);
      }
    }
    // exclusion modules that appear after start (dev): re-check a few times
    if (recheckAt.length && elapsed > recheckAt[0] && !checking && !(exFound.landmarks && exFound.airports)) {
      recheckAt.shift();
      checking = true;
      checkExclusionModules().finally(() => (checking = false));
    }
    // runways published (or replaced) by the airport system after the city started
    const rw = ctx.airports?.RUNWAYS;
    if (Array.isArray(rw) && rw.length && rw !== runwaysUsed) {
      runwaysUsed = rw;
      const next = compileRunwayClearance(rw);
      if (next.count !== runwayClear.count) trees?.invalidate();
      runwayClear = next;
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
    // ONE main-thread budget for all city streaming per frame (buildings first: their work is
    // mostly handing jobs to the workers; roads and trees share the rest, each always progressing)
    const frameEnd = tu + FRAME_BUDGET_MS;
    const left = () => Math.max(MIN_SLICE_MS, frameEnd - performance.now());
    let tb = performance.now();
    if (buildings) {
      buildings.aviation.material.uniforms.uNight.value = night;
      buildings.aviation.material.uniforms.uScale.value = scale;
      buildings.update(dt, view, Math.min(2, left()));
    }
    profile.bMax = Math.max(profile.bMax ?? 0, performance.now() - tb);
    // alternate which of roads / trees gets first pick of the remaining budget
    const windKt = ctx.settings?.wind?.speedKt ?? 8;
    const wind = THREE.MathUtils.clamp(0.3 + windKt / 12, 0.3, 2.5);
    const stepTrees = () => {
      const t = performance.now();
      trees?.update(dt, cam, wind, camPos, Math.min(2.5, left()));
      profile.tMax = Math.max(profile.tMax ?? 0, performance.now() - t);
    };
    const roadsFirst = (profile.frames & 1) === 0;
    if (!roadsFirst) stepTrees();
    tb = performance.now();
    roads?.update(dt, view, night, Math.min(2.5, left()));
    profile.rMax = Math.max(profile.rMax ?? 0, performance.now() - tb);
    if (roadsFirst) stepTrees();
    city.ready = !(buildings?.backlog || roads?.backlog || trees?.backlog);
    const ms = performance.now() - tu;
    profile.frames++;
    profile.updateMs += (ms - profile.updateMs) * 0.05;
    if (ms > profile.maxMs) profile.maxMs = ms;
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
      root?.updateMatrixWorld();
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

  /** Test/benchmark helper: one update with the given dt (no render). */
  city.step = (dt = 1 / 60) => update(dt, ctx);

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
