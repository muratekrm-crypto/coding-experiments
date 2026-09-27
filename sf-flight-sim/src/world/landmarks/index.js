// Landmarks system: the hero structures of the Bay Area (bridges, towers, civic buildings,
// Alcatraz, the Port of Oakland cranes). See CONTRACTS.md "Landmarks".
//
//   init(ctx)  registers every obstacle and sets ctx.landmarks = { list, bridgePaths, exclusions }
//              immediately (cheap, analytic), then builds geometry nearest-first: a first batch
//              within a small time budget during init, the rest progressively in update().
//   update()   LOD switching (full detail near the camera), light animation, shared uniforms.
import * as THREE from 'three';
import { createMaterials, updateSharedUniforms, LM_UNIFORMS } from './lib/materials.js';
import { LightPoints } from './lib/lights.js';
import { registerObstacle } from './lib/collide.js';
import { LANDMARK_EXCLUSIONS } from './exclusions.js';
import { createLandmarkDescriptors } from './registry.js';
import { getSpawn } from '../airports/spawns.js';

const INIT_BUDGET_MS = 450; // geometry built synchronously during init (nearest first)
const FRAME_BUDGET_MS = 5; // progressive build budget per frame afterwards

/**
 * @param {object} ctx engine context
 */
export async function init(ctx) {
  const t0 = performance.now();
  const root = new THREE.Group();
  root.name = 'landmarks';
  ctx.scene.add(root);

  const mats = createMaterials();
  const lights = new LightPoints();
  const descriptors = createLandmarkDescriptors(ctx);

  // --- obstacles, list, paths (cheap, immediately available)
  const obstacles = [];
  const list = [];
  const bridgePaths = {};
  for (const d of descriptors) {
    if (d.shapes) obstacles.push(registerObstacle(ctx.world, d.id, d.name.en, d.shapes));
    if (d.info) list.push({ id: d.id, name: d.name, ...d.info });
    if (d.paths) Object.assign(bridgePaths, d.paths);
  }
  ctx.landmarks = {
    list,
    bridgePaths,
    exclusions: LANDMARK_EXCLUSIONS,
    /** debug / tests */
    obstacles,
    root,
    materials: mats,
    stats: (camera = null) => stats(root, camera),
  };
  ctx.bus?.emit('loading:progress', { label: 'Landmarks…', fraction: 0.2 });

  // --- progressive geometry build, nearest to the spawn (or camera) first
  const spawn = safeSpawn(ctx);
  const ref = spawn ? new THREE.Vector3(spawn.x, spawn.alt ?? 300, spawn.z) : ctx.camera.position.clone();
  const queue = descriptors.filter((d) => d.build).sort((a, b) => a.distanceTo(ref) - b.distanceTo(ref));
  const built = [];
  let lightsObj = null;
  let lightsDirty = false;

  let current = null; // generator-based build in progress: { d, it }
  const finish = (d, res) => {
    if (!res) return;
    if (!res.center) {
      // defensive: derive a bounding sphere when a builder did not report one
      const box = new THREE.Box3();
      for (const k of ['near', 'far', 'always']) if (res[k]) box.expandByObject(res[k]);
      const sph = box.isEmpty() ? new THREE.Sphere(new THREE.Vector3(), 1) : box.getBoundingSphere(new THREE.Sphere());
      res.center = sph.center;
      res.radius ??= sph.radius;
    }
    // solid meshes cast/receive the env's (aircraft-centred) sun shadows; see-through lattices
    // and emissive details must not (their depth pass would ignore the lattice cut-outs)
    for (const k of ['near', 'far', 'always']) {
      res[k]?.traverse((o) => {
        if (!o.isMesh) return;
        const m = o.material;
        const solid = m && !m.alphaToCoverage && !m.transparent && !m.isMeshBasicMaterial;
        o.castShadow = solid;
        o.receiveShadow = solid;
      });
    }
    const holder = new THREE.Group();
    holder.name = `landmark-${d.id}`;
    for (const k of ['near', 'far', 'always']) if (res[k]) holder.add(res[k]);
    if (res.far) res.far.visible = false;
    root.add(holder);
    built.push({ d, res, holder, state: 'near' });
    lightsDirty = true;
  };
  const refreshLights = () => {
    if (!lightsDirty) return;
    lightsDirty = false;
    if (lightsObj) {
      root.remove(lightsObj);
      lightsObj.geometry.dispose();
    }
    lightsObj = lights.count ? lights.build() : null;
    if (lightsObj) root.add(lightsObj);
  };

  /** Runs build steps (whole builds or generator steps) until the time budget is spent. */
  const stepBuild = (budgetMs) => {
    const tb = performance.now();
    while (current || queue.length) {
      const d = current ? current.d : queue.shift();
      try {
        if (!current) {
          const r = d.build(mats, lights, ctx);
          if (r && typeof r.next === 'function') current = { d, it: r };
          else finish(d, r);
        } else {
          const n = current.it.next();
          if (n.done) {
            current = null;
            finish(d, n.value);
          }
        }
      } catch (err) {
        // one broken landmark must never take the others (or the system update) down
        console.error(`[landmarks] building "${d.id}" failed`, err);
        current = null;
      }
      if (performance.now() - tb >= budgetMs) break;
    }
  };

  stepBuild(Math.max(0, INIT_BUDGET_MS - (performance.now() - t0)));
  refreshLights();
  ctx.bus?.emit('loading:progress', { label: 'Landmarks…', fraction: 1 });

  const camPos = new THREE.Vector3();
  let time = 0;

  return {
    update(dt, c = ctx) {
      if (!c?.camera) return;
      time += dt;
      updateSharedUniforms(c, dt);
      // progressive build (manual/test mode: finish everything at once for deterministic captures)
      if (current || queue.length) {
        camPos.copy(c.camera.position);
        if (!current) queue.sort((a, b) => a.distanceTo(camPos) - b.distanceTo(camPos));
        stepBuild(c.manual ? Infinity : FRAME_BUDGET_MS);
        refreshLights();
      }
      // LOD
      camPos.copy(c.camera.position);
      for (const b of built) {
        const r = b.res;
        const dist = Math.max(0, camPos.distanceTo(r.center) - (r.radius ?? 0));
        const nearDist = r.nearDist ?? 2500;
        const hideDist = r.hideDist ?? Infinity;
        let state = b.state;
        if (dist < nearDist * 0.92) state = 'near';
        else if (dist > nearDist * 1.08) state = dist > hideDist ? 'hidden' : 'far';
        if (state !== b.state) {
          b.state = state;
          if (r.near) r.near.visible = state === 'near' || (!r.far && state !== 'hidden');
          if (r.far) r.far.visible = state === 'far';
          if (r.always) r.always.visible = state !== 'hidden';
        }
        if (r.update) {
          try {
            r.update(c, time, dist);
          } catch (err) {
            console.error(`[landmarks] update of "${b.d.id}" failed — disabling it`, err);
            r.update = null;
          }
        }
      }
      if (lightsObj) lights.update(c, time);
    },
    dispose() {
      for (const o of obstacles) o.remove?.();
      ctx.scene.remove(root);
    },
    /** For tests/debugging. */
    get pending() {
      return queue.length + (current ? 1 : 0);
    },
    uniforms: LM_UNIFORMS,
  };
}

function safeSpawn(ctx) {
  try {
    return getSpawn(ctx.settings?.spawnId);
  } catch {
    return null;
  }
}

const _frustum = new THREE.Frustum();
const _m4 = new THREE.Matrix4();
const _sphere = new THREE.Sphere();

/**
 * Draw calls / triangles of the visible landmark objects. With a camera, objects outside its
 * frustum are skipped (what the renderer would draw).
 */
function stats(root, camera = null) {
  let calls = 0;
  let tris = 0;
  if (camera) {
    camera.updateMatrixWorld();
    _m4.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    _frustum.setFromProjectionMatrix(_m4);
  }
  root.traverseVisible((o) => {
    if (!o.isMesh && !o.isPoints) return;
    const g = o.geometry;
    if (camera && o.frustumCulled !== false) {
      if (!g.boundingSphere) g.computeBoundingSphere();
      _sphere.copy(o.isInstancedMesh ? (o.boundingSphere ?? g.boundingSphere) : g.boundingSphere).applyMatrix4(o.matrixWorld);
      if (!_frustum.intersectsSphere(_sphere)) return;
    }
    calls++;
    if (o.isMesh) {
      const n = g.index ? g.index.count / 3 : g.attributes.position.count / 3;
      tris += n * (o.isInstancedMesh ? o.count : 1);
    }
  });
  return { calls, triangles: Math.round(tris) };
}
