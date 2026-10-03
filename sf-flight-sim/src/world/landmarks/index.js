// Landmarks system: hero objects of the Bay Area (bridges, towers, sites).
//
// * Every landmark is procedural, at its real position (refData.js, baked from Overture) with
//   published dimensions. Collision primitives are registered for ALL landmarks immediately at
//   init (cheap); the visuals build progressively, nearest first (time-sliced generators).
// * One shared material (per-vertex colour/PBR/emissive) → 1–4 draw calls per landmark
//   (base / far-only / mid-detail / near-detail meshes, switched by camera distance).
// * All light sprites live in one THREE.Points; Bay Lights LEDs in one LineSegments.
// * ctx.landmarks = { list, bridgePaths, exclusions, stats() } — see CONTRACTS.md.
//
// update() is guarded: a broken landmark is dropped, the system never throws.

import { makeLandmarkMaterial, makeLightMaterial, makeLedMaterial, LM_UNIFORMS } from './materials.js';
import { LightSet } from './lights.js';
import { ObstacleSet } from './collision.js';
import { LANDMARK_EXCLUSIONS } from './exclusions.js';
import { LANDMARKS } from './registry.js';

const BUILD_BUDGET_INIT_MS = 700; // synchronous building inside init (nearest landmarks first)
const BUILD_BUDGET_FRAME_MS = 5; // per-frame slice afterwards

/** Fallback night factor when the env system is absent (sandboxes): from the clock time. */
function fallbackNight(settings) {
  const t = settings?.timeOfDay ?? 16.5;
  // late-September San Francisco: sunrise ≈ 7:00, sunset ≈ 19:05
  const fromNoon = Math.abs(t - 13.05);
  return Math.min(1, Math.max(0, (fromNoon - 5.6) / 1.2));
}

export async function init(ctx) {
  const { THREE } = ctx;
  const root = new THREE.Group();
  root.name = 'landmarks';
  ctx.scene.add(root);
  const material = makeLandmarkMaterial(THREE);
  const lightMat = makeLightMaterial(THREE);
  const ledMat = makeLedMaterial(THREE);
  const quality = () => ctx.settings?.quality ?? 'high';

  const terrainHeight = (x, z) => {
    const t = ctx.world?.terrain;
    if (t && typeof t.getHeight === 'function') {
      const h = t.getHeight(x, z);
      if (Number.isFinite(h)) return h;
    }
    return NaN;
  };
  const kit = {
    THREE,
    /** ground height (m MSL): terrain when loaded, else the baked fallback (or 0) */
    ground: (x, z, fallback = 0) => {
      const h = terrainHeight(x, z);
      return Number.isFinite(h) ? h : fallback;
    },
    hasTerrain: () => !!ctx.world?.terrain,
  };

  // ---- collision for every landmark, right away --------------------------------------------
  const entries = [];
  for (const def of LANDMARKS) {
    const e = { def, meshes: [], lights: null, leds: null, built: false, failed: false, job: null, bbox: null };
    try {
      const set = new ObstacleSet(def.id, def.label ?? def.name.en);
      def.obstacles?.(set, kit);
      if (set.prims.length) {
        set.build();
        ctx.world.addObstacle(set.provider());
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
    entries.push(e);
  }

  // ---- public API ------------------------------------------------------------------------------
  const list = [];
  const bridgePaths = {};
  for (const { def } of entries) {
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
  const stats = { built: 0, total: entries.length, buildMs: 0, triangles: 0, meshes: 0, lights: 0 };
  ctx.landmarks = {
    list,
    bridgePaths,
    exclusions: LANDMARK_EXCLUSIONS,
    root,
    stats: () => ({ ...stats, visibleMeshes: root.children.filter((c) => c.visible).length }),
    /** true once every landmark's visuals are built */
    get ready() {
      return stats.built + entries.filter((e) => e.failed).length >= entries.length;
    },
  };

  // ---- lights ----------------------------------------------------------------------------------
  let points = null;
  let ledLines = null;
  const rebuildLights = () => {
    const all = new LightSet();
    const ledPos = [], ledS = [];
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
  };

  // ---- progressive building ---------------------------------------------------------------------
  const focus = new THREE.Vector3();
  const updateFocus = () => {
    const p = ctx.aircraft?.state?.position;
    if (p) focus.copy(p);
    else focus.copy(ctx.camera.position);
  };
  // at init: the camera may not be placed yet; use the spawn point when known
  try {
    const { getSpawn } = await import('../airports/spawns.js');
    const sp = getSpawn?.(ctx.settings?.spawnId);
    if (sp && Number.isFinite(sp.x)) focus.set(sp.x, sp.alt ?? 0, sp.z);
    else updateFocus();
  } catch {
    updateFocus();
  }

  const distTo = (e, p) => {
    const { min, max } = e.bbox;
    const dx = Math.max(min[0] - p.x, 0, p.x - max[0]);
    const dy = Math.max(min[1] - p.y, 0, p.y - max[1]);
    const dz = Math.max(min[2] - p.z, 0, p.z - max[2]);
    return Math.hypot(dx, dy, dz);
  };

  const finalize = (e, result) => {
    const { def } = e;
    const origin = result.origin ?? [def.x, 0, def.z];
    const tiers = ['base', 'farOnly', 'mid', 'near'];
    for (const tier of tiers) {
      const m = result[tier];
      if (!m || m.vertexCount === 0) continue;
      const geometry = m.toGeometry(THREE);
      const mesh = new THREE.Mesh(geometry, material);
      mesh.name = `${def.id}:${tier}`;
      mesh.position.set(origin[0], origin[1], origin[2]);
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      mesh.castShadow = tier === 'base' || tier === 'mid';
      mesh.receiveShadow = true;
      mesh.userData.tier = tier;
      root.add(mesh);
      e.meshes.push(mesh);
      stats.triangles += geometry.attributes.position.count / 3;
      stats.meshes++;
    }
    e.lights = result.lights ?? null;
    e.leds = result.leds ?? null;
    e.built = true;
    stats.built++;
    if (e.lights || e.leds) rebuildLights();
    applyLod(e, ctx.camera.position);
  };

  const applyLod = (e, cam) => {
    const lod = e.def.lod ?? {};
    const d = distTo(e, cam);
    const nearD = (lod.near ?? 1500) * (quality() === 'low' ? 0.6 : 1);
    const midD = (lod.mid ?? 7000) * (quality() === 'low' ? 0.7 : 1);
    const maxD = lod.max ?? 60000;
    for (const mesh of e.meshes) {
      const t = mesh.userData.tier;
      mesh.visible = t === 'near' ? d < nearD : t === 'mid' ? d < midD : t === 'farOnly' ? d >= midD && d < maxD : d < maxD;
    }
  };

  let queue = entries.slice();
  const sortQueue = () => {
    queue = queue.filter((e) => !e.built && !e.failed);
    queue.sort((a, b) => distTo(a, focus) - distTo(b, focus));
  };
  sortQueue();

  const runQueue = (budgetMs) => {
    const t0 = performance.now();
    while (queue.length && performance.now() - t0 < budgetMs) {
      const e = queue[0];
      try {
        if (!e.job) e.job = e.def.build(kit);
        const r = e.job.next();
        if (r.done) {
          queue.shift();
          finalize(e, r.value ?? {});
          e.job = null;
        }
      } catch (err) {
        console.error(`[landmarks] building "${e.def.id}" failed`, err);
        e.failed = true;
        e.job = null;
        queue.shift();
      }
    }
    stats.buildMs += performance.now() - t0;
  };

  ctx.bus?.emit('loading:progress', { label: 'Landmarks…', fraction: 0.1 });
  runQueue(BUILD_BUDGET_INIT_MS);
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
        // env fog uniforms (by reference) when env provides them
        if (env?.fogUniforms && !lightMat.userData.envFog) {
          Object.assign(lightMat.uniforms, env.fogUniforms);
          Object.assign(ledMat.uniforms, env.fogUniforms);
          lightMat.userData.envFog = true;
          lightMat.needsUpdate = true;
          ledMat.needsUpdate = true;
        }
        if (queue.length) {
          resortIn -= 1;
          if (resortIn <= 0) {
            updateFocus();
            sortQueue();
            resortIn = 30;
          }
          runQueue(BUILD_BUDGET_FRAME_MS);
        }
        const cp = cam.position;
        for (const e of entries) if (e.built) applyLod(e, cp);
      } catch (err) {
        console.error('[landmarks] update failed', err);
      }
    },
  };
}
