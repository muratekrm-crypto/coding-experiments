// Landmarks system: hero objects of the Bay Area (bridges, towers, sites).
//
// * Every landmark is procedural, at its real position (refData.js, baked from Overture) with
//   published dimensions (see the per-landmark modules). Collision primitives are registered for
//   ALL landmarks immediately at init (cheap); the visuals build progressively, nearest first
//   (time-sliced generators: a short synchronous slice in init, then a few ms per frame).
// * ONE shared material (per-vertex colour/PBR/night emissive) → 1–4 draw calls per landmark
//   (base / far-only / mid-detail / near-detail meshes switched by camera distance).
// * All light sprites live in one THREE.Points; the Bay Lights LEDs in one LineSegments.
// * ctx.landmarks = { list, bridgePaths, exclusions, stats(), ready, get(id), root } — CONTRACTS.md.
//
// update() never throws: a landmark that fails to build is dropped and logged once.

import { makeLandmarkMaterial, makeLightMaterial, makeLedMaterial, LM_UNIFORMS } from './materials.js';
import { LightSet, LIGHT, LIGHT_COLORS } from './lights.js';
import { Mesher } from './mesher.js';
import { ObstacleSet } from './collision.js';
import { LANDMARK_EXCLUSIONS } from './exclusions.js';
import { LANDMARKS } from './registry.js';

const BUILD_BUDGET_INIT_MS = 250; // synchronous building inside init (nearest landmarks first)
const BUILD_BUDGET_FRAME_MS = 4; // per-frame slice afterwards
const GEOMETRY_SLICE = 12000; // vertices packed per build step (≈ 0.5–1 ms) when converting a mesher
const TIERS = ['base', 'farOnly', 'mid', 'near'];
const SHADOW_DIST = 3500; // meshes nearer than this cast sun shadows
const LOD_SCALE = { low: 0.6, medium: 0.85, high: 1 };

/** Fallback night factor when the env system is absent (sandboxes): from the clock time. */
export function fallbackNight(settings) {
  const t = settings?.timeOfDay ?? 16.5;
  // late-September San Francisco: sunrise ≈ 7:00, sunset ≈ 19:05 PDT
  const fromNoon = Math.abs(t - 13.05);
  return Math.min(1, Math.max(0, (fromNoon - 5.6) / 1.2));
}

/** Distance from point p to an axis-aligned box {min, max}. */
function boxDist(bb, p) {
  const { min, max } = bb;
  const dx = Math.max(min[0] - p.x, 0, p.x - max[0]);
  const dy = Math.max(min[1] - p.y, 0, p.y - max[1]);
  const dz = Math.max(min[2] - p.z, 0, p.z - max[2]);
  return Math.hypot(dx, dy, dz);
}

/**
 * Registers every landmark's collision primitives. Pure (no THREE) — shared by init and tests.
 * @returns {{def, obstacles: ObstacleSet|null, bbox}[]}
 */
export function registerObstacles(world, kit, defs = LANDMARKS) {
  const out = [];
  for (const def of defs) {
    const e = { def, obstacles: null, bbox: null };
    try {
      const set = new ObstacleSet(def.id, def.label ?? def.name.en);
      def.obstacles?.(set, kit);
      if (set.prims.length) {
        set.build();
        world?.addObstacle?.(set.provider());
        e.obstacles = set;
        e.bbox = { min: set.min.slice(), max: set.max.slice() };
      }
    } catch (err) {
      console.error(`[landmarks] obstacles for "${def.id}" failed`, err);
    }
    if (!e.bbox) {
      const r = def.radius ?? 100;
      e.bbox = { min: [def.x - r, 0, def.z - r], max: [def.x + r, (def.height ?? 50) + 10, def.z + r] };
    }
    out.push(e);
  }
  return out;
}

/** Public list entry + bridge paths (pure). */
export function describeLandmarks(defs, kit) {
  const list = [];
  const bridgePaths = {};
  for (const def of defs) {
    try {
      const item = {
        id: def.id,
        name: def.name,
        x: def.x,
        y: def.y ?? kit.ground(def.x, def.z, def.groundY ?? 0),
        z: def.z,
        height: def.height,
        kind: def.kind ?? 'landmark',
      };
      if (def.flyUnder) item.flyUnder = def.flyUnder;
      if (!def.hidden) list.push(item);
      if (def.bridgePath) bridgePaths[def.bridgePath.key] = def.bridgePath.get();
    } catch (err) {
      console.error(`[landmarks] metadata for "${def.id}" failed`, err);
    }
  }
  return { list, bridgePaths };
}

/** Ground query kit: terrain when loaded, else the baked fallback. */
export function makeKit(ctx) {
  const terrainHeight = (x, z) => {
    const t = ctx?.world?.terrain;
    if (t && typeof t.getHeight === 'function') {
      const h = t.getHeight(x, z);
      if (Number.isFinite(h)) return h;
    }
    return NaN;
  };
  return {
    THREE: ctx?.THREE,
    /** ground height (m MSL): terrain when loaded, else the baked fallback (or 0) */
    ground: (x, z, fallback = 0) => {
      const h = terrainHeight(x, z);
      return Number.isFinite(h) ? h : fallback;
    },
    hasTerrain: () => !!ctx?.world?.terrain,
  };
}

export async function init(ctx) {
  const tInit = performance.now();
  const { THREE } = ctx;
  const root = new THREE.Group();
  root.name = 'landmarks';
  ctx.scene.add(root);
  const fogUniforms = ctx.env?.fogUniforms ?? null;
  const material = makeLandmarkMaterial(THREE);
  const lightMat = makeLightMaterial(THREE, { fogUniforms });
  const ledMat = makeLedMaterial(THREE, { fogUniforms });
  const quality = () => ctx.settings?.quality ?? 'high';
  const kit = makeKit(ctx);
  ctx.bus?.emit('loading:progress', { label: 'Landmarks…', fraction: 0.05 });

  // ---- collision for every landmark, right away --------------------------------------------
  const tObs = performance.now();
  const entries = registerObstacles(ctx.world, kit).map((e) => ({
    ...e, meshes: [], lights: null, leds: null, built: false, failed: false, job: null, step: 0, lastD: Infinity,
  }));

  // ---- public API ------------------------------------------------------------------------------
  const tDesc = performance.now();
  const { list, bridgePaths } = describeLandmarks(LANDMARKS, kit);
  // build diagnostics: total build time, the longest single build step (and which landmark / step)
  const stats = { built: 0, total: entries.length, buildMs: 0, triangles: 0, meshes: 0, lights: 0, leds: 0, steps: 0, maxStepMs: 0, maxStep: '' };
  const initTimings = { materials: Math.round(tObs - tInit), obstacles: Math.round(tDesc - tObs), describe: 0, build: 0, total: 0 };
  initTimings.describe = Math.round(performance.now() - tDesc);
  const api = {
    list,
    bridgePaths,
    exclusions: LANDMARK_EXCLUSIONS,
    root,
    initTimings,
    /** Build/visibility statistics (visible meshes and their triangles this frame). */
    stats: () => {
      let visibleMeshes = 0, visibleTriangles = 0;
      for (const e of entries) {
        for (const m of e.meshes) {
          if (!m.visible) continue;
          visibleMeshes++;
          visibleTriangles += m.userData.triangles;
        }
      }
      return { ...stats, visibleMeshes, visibleTriangles, failed: entries.filter((e) => e.failed).map((e) => e.def.id) };
    },
    /** true once every landmark's visuals are built (or failed) */
    get ready() {
      return entries.every((e) => e.built || e.failed);
    },
    /** Landmark definition + state by id. */
    get: (id) => {
      const e = entries.find((x) => x.def.id === id);
      return e ? { def: e.def, built: e.built, meshes: e.meshes, obstacles: e.obstacles } : null;
    },
    /** Builds everything synchronously (tests / sandboxes / screenshots). */
    finishBuild: (maxMs = 20000) => {
      const t0 = performance.now();
      while (queue.length && performance.now() - t0 < maxMs) runQueue(50);
      return api.ready;
    },
  };
  ctx.landmarks = api;

  // ---- lights ----------------------------------------------------------------------------------
  let points = null;
  let ledLines = null;
  let lightsDirty = false;
  const rebuildLights = () => {
    lightsDirty = false;
    const all = new LightSet();
    const ledPos = [];
    const ledS = [];
    for (const e of entries) {
      if (e.lights) all.merge(e.lights);
      if (e.leds) {
        for (const v of e.leds.pos) ledPos.push(v);
        for (const v of e.leds.s) ledS.push(v);
      }
    }
    if (points) {
      points.geometry.dispose();
      root.remove(points);
      points = null;
    }
    if (all.count) {
      points = new THREE.Points(all.toGeometry(THREE), lightMat);
      points.name = 'landmark-lights';
      points.frustumCulled = false;
      points.renderOrder = 10;
      root.add(points);
    }
    stats.lights = all.count;
    if (ledLines) {
      ledLines.geometry.dispose();
      root.remove(ledLines);
      ledLines = null;
    }
    if (ledPos.length) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(ledPos, 3));
      g.setAttribute('aS', new THREE.Float32BufferAttribute(ledS, 1));
      g.computeBoundingSphere();
      ledLines = new THREE.LineSegments(g, ledMat);
      ledLines.name = 'bay-lights';
      ledLines.renderOrder = 9;
      root.add(ledLines);
    }
    stats.leds = ledS.length / 2;
  };

  // ---- shader warm-up ------------------------------------------------------------------------------
  // Compile the landmark programs now (behind the loading screen / start menu) rather than on the
  // frame the first landmark mesh appears (a visible hitch; ~1 s in software GL). compileAsync uses
  // KHR_parallel_shader_compile where available, so this does not block init.
  try {
    const r = ctx.renderer;
    if (r && typeof r.compile === 'function') {
      const warm = new THREE.Group();
      const wm = new Mesher().paint(0x808080).glow(0.1, 0.1, 0.1);
      wm.box(0, 0, 0, 1, 1, 1);
      const wGeo = wm.toGeometry(THREE);
      const wMesh = new THREE.Mesh(wGeo, material);
      wMesh.castShadow = wMesh.receiveShadow = true;
      const wl = new LightSet();
      wl.add(0, 0, 0, LIGHT_COLORS.red, 1, LIGHT.STEADY);
      const wPts = new THREE.Points(wl.toGeometry(THREE), lightMat);
      const wLed = new THREE.BufferGeometry();
      wLed.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 1, 0], 3));
      wLed.setAttribute('aS', new THREE.Float32BufferAttribute([0, 0], 1));
      warm.add(wMesh, wPts, new THREE.LineSegments(wLed, ledMat));
      const done = () => {
        wGeo.dispose();
        wPts.geometry.dispose();
        wLed.dispose();
      };
      if (typeof r.compileAsync === 'function') r.compileAsync(warm, ctx.camera, ctx.scene).then(done, done);
      else {
        r.compile(warm, ctx.camera, ctx.scene);
        done();
      }
    }
  } catch (err) {
    console.warn('[landmarks] shader warm-up skipped', err);
  }

  // ---- progressive building ---------------------------------------------------------------------
  const focus = new THREE.Vector3();
  const updateFocus = () => {
    const p = ctx.aircraft?.state?.position;
    if (p && Number.isFinite(p.x)) focus.copy(p);
    else focus.copy(ctx.camera.position);
  };
  // at init the aircraft is not spawned yet: use the spawn point when known
  try {
    const { getSpawn } = await import('../airports/spawns.js');
    const sp = getSpawn?.(ctx.settings?.spawnId);
    if (sp && Number.isFinite(sp.x)) focus.set(sp.x, sp.alt ?? 0, sp.z);
    else updateFocus();
  } catch {
    updateFocus();
  }

  const tierVisible = (tier, d, e) => {
    const lod = e.def.lod ?? {};
    const k = LOD_SCALE[quality()] ?? 1;
    const nearD = (lod.near ?? 1500) * k;
    const midD = (lod.mid ?? 7000) * k;
    const maxD = lod.max ?? 60000;
    if (tier === 'near') return d < nearD;
    if (tier === 'mid') return d < midD;
    if (tier === 'farOnly') return d >= midD && d < maxD;
    return d < maxD;
  };

  const applyLod = (e, cam) => {
    const d = boxDist(e.bbox, cam);
    e.lastD = d;
    for (const mesh of e.meshes) {
      const vis = tierVisible(mesh.userData.tier, d, e);
      mesh.visible = vis;
      mesh.castShadow = vis && d < SHADOW_DIST && mesh.userData.tier !== 'near';
    }
  };

  /**
   * One landmark's whole build as a time-sliceable job: the landmark's own generator (geometry
   * written into Meshers), then each tier packed into a BufferGeometry in GEOMETRY_SLICE-vertex
   * steps. Returns { result, geoms [[tier, BufferGeometry]] } for finalize().
   */
  function* buildJob(def) {
    const result = (yield* def.build(kit)) ?? {};
    const geoms = [];
    for (const tier of TIERS) {
      const m = result[tier];
      if (!m || m.vertexCount === 0) continue;
      yield;
      geoms.push([tier, yield* m.geometryJob(THREE, GEOMETRY_SLICE)]);
      result[tier] = null; // let the mesher's growable buffers go
    }
    return { result, geoms };
  }

  const finalize = (e, { result, geoms }) => {
    const { def } = e;
    const origin = result.origin ?? [def.x, 0, def.z];
    for (const [tier, geometry] of geoms) {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.name = `${def.id}:${tier}`;
      mesh.position.set(origin[0], origin[1], origin[2]);
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      mesh.receiveShadow = true;
      mesh.userData.tier = tier;
      mesh.userData.triangles = geometry.attributes.position.count / 3;
      root.add(mesh);
      e.meshes.push(mesh);
      stats.triangles += mesh.userData.triangles;
      stats.meshes++;
    }
    e.lights = result.lights ?? null;
    e.leds = result.leds ?? null;
    e.built = true;
    stats.built++;
    if (e.lights?.count || e.leds) lightsDirty = true;
    applyLod(e, ctx.camera.position);
  };

  let queue = entries.slice();
  const sortQueue = () => {
    queue = queue.filter((e) => !e.built && !e.failed);
    queue.sort((a, b) => boxDist(a.bbox, focus) - boxDist(b.bbox, focus));
  };
  sortQueue();

  const runQueue = (budgetMs) => {
    const t0 = performance.now();
    let t = t0;
    while (queue.length && t - t0 < budgetMs) {
      const e = queue[0];
      try {
        if (!e.job) {
          e.job = buildJob(e.def);
          e.step = 0;
        }
        const r = e.job.next();
        if (r.done) {
          queue.shift();
          e.job = null;
          finalize(e, r.value);
        }
        const t1 = performance.now();
        if (t1 - t > stats.maxStepMs) {
          stats.maxStepMs = t1 - t;
          stats.maxStep = `${e.def.id}#${e.step}`;
        }
        t = t1;
        e.step++;
        stats.steps++;
      } catch (err) {
        console.error(`[landmarks] building "${e.def.id}" failed`, err);
        e.failed = true;
        e.job = null;
        queue.shift();
        t = performance.now();
      }
    }
    stats.buildMs += performance.now() - t0;
    if (lightsDirty) rebuildLights();
  };

  const tBuild = performance.now();
  runQueue(BUILD_BUDGET_INIT_MS);
  initTimings.build = Math.round(performance.now() - tBuild);
  initTimings.total = Math.round(performance.now() - tInit);
  ctx.bus?.emit('loading:progress', { label: 'Landmarks', fraction: 1 });

  let resortIn = 0;
  const drawSize = new THREE.Vector2();
  return {
    update(dt, ctx2 = ctx) {
      try {
        const env = ctx2.env;
        const night = Number.isFinite(env?.nightFactor) ? env.nightFactor : fallbackNight(ctx2.settings);
        LM_UNIFORMS.uLmNight.value = night;
        LM_UNIFORMS.uLmTime.value = (LM_UNIFORMS.uLmTime.value + (dt || 0)) % 3600;
        const cam = ctx2.camera;
        ctx2.renderer.getDrawingBufferSize(drawSize);
        const tanHalf = Math.tan(((cam.fov ?? 60) * Math.PI) / 360);
        LM_UNIFORMS.uLmPixelAngle.value = (2 * tanHalf) / Math.max(1, drawSize.y);
        lightMat.uniforms.uPxScale.value = drawSize.y / (2 * tanHalf);
        if (queue.length) {
          if (--resortIn <= 0) {
            updateFocus();
            sortQueue();
            resortIn = 30;
          }
          runQueue(BUILD_BUDGET_FRAME_MS);
        }
        const cp = cam.position;
        for (const e of entries) {
          if (!e.built) continue;
          try {
            applyLod(e, cp);
          } catch (err) {
            console.error(`[landmarks] LOD for "${e.def.id}" failed`, err);
            for (const m of e.meshes) m.visible = false;
            e.built = false;
            e.failed = true;
          }
        }
      } catch (err) {
        console.error('[landmarks] update failed', err);
      }
    },
  };
}
