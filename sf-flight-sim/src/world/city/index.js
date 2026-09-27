// City (agent D): buildings, roads, trees, street lights, piers for the SF Bay inner region.
//
//   create(engine, { onProgress }) -> system `engine.city`
//     .update(dt)                 streaming / LOD / fades / trees / lights (budgeted)
//     .whenIdle(timeoutMs)        Promise: resolves when everything around the camera is built
//     .getStats()                 { meshes, tris, calls, jobs, jobMs, pending, geoMB, lamps, trees }
//     .prebuild(position, ms)     build around a position now (used on 'spawn')
//     .dispose()
// URL params: cityDebug=1 (console stats every 5 s), cityWorkers=N, cityLod=near,city,far (m).
// Data: engine.data.buildings / roads / trees / piers (ARCHITECTURE.md §7). Geometry is built in
// Web Workers (workers.js) from the data; tall buildings (skyline) are always resident.

import * as THREE from 'three';
import { ORDER } from '../../core/engine.js';
import { resolveSpawn } from '../../core/spawns.js';
import { LOD_BY_QUALITY } from './config.js';
import { BuildPool } from './workers.js';
import { prepareCityData } from './source.js';
import { createBuildingMaterials, createRoadMaterial, FadePool } from './materials.js';
import { CityStreamer, makeBuildingMesh } from './streamer.js';
import { CityLights } from './lights.js';
import { CityTrees } from './trees.js';
import { createBuildingCollider } from './collide.js';

export async function create(engine, { onProgress } = {}) {
  const data = engine.data;
  if (!data?.buildings && !data?.roads && !data?.trees) {
    console.warn('[city] no buildings/roads/trees in engine.data — city disabled');
    onProgress?.(1);
    return null;
  }
  const params = engine.params || {};
  const settings = engine.settings;
  const lodCfg = () => LOD_BY_QUALITY[settings.get('quality')] || LOD_BY_QUALITY.high;
  const group = new THREE.Group();
  group.name = 'city';
  engine.scene.add(group);

  // ---------------------------------------------------------------- materials
  const bm = createBuildingMaterials(engine);
  const rm = createRoadMaterial(engine);
  const mats = {
    bDetail: bm.detail, bFar: bm.far, road: rm.material,
    bDetailFade: new FadePool(bm.detail), bFarFade: new FadePool(bm.far), roadFade: new FadePool(rm.material),
  };

  // ---------------------------------------------------------------- workers + data
  onProgress?.(0.05, 'city');
  const nWorkers = Number(params.cityWorkers) || Math.max(1, Math.min(lodCfg().workers, (navigator.hardwareConcurrency || 4) - 1));
  const pool = new BuildPool(nWorkers);
  const { msg, info } = prepareCityData(engine);
  let counts = null;
  try { counts = msg ? await pool.init(msg) : null; } catch (err) { console.warn('[city] worker init failed', err); }
  onProgress?.(0.25, 'city');

  const streamer = new CityStreamer(engine, pool, mats, counts, group);
  const lights = new CityLights(engine, group);
  let trees;
  try { trees = new CityTrees(engine, group, data.trees); } catch (err) {
    console.warn('[city] trees disabled', err);
    trees = new CityTrees(engine, group, null);
  }
  const skyMeshes = [];
  const t0 = performance.now();

  // skyline (always resident), street lamps, piers — built once
  const piersIn = (data.piers || []).filter((p) => Array.isArray(p.poly) && p.poly.length >= 3)
    .map((p) => ({ poly: p.poly.flat(), y: p.y }));
  const [skyRes, lampRes, pierRes] = await Promise.all([
    counts ? pool.run('sky', { q: 6 }).catch((e) => { console.warn('[city] skyline failed', e); return null; }) : null,
    counts ? pool.run('lights', {}).catch((e) => { console.warn('[city] lights failed', e); return null; }) : null,
    counts && piersIn.length ? pool.run('piers', { piers: piersIn, q: 6 }).catch((e) => { console.warn('[city] piers failed', e); return null; }) : null,
  ]);
  for (const g of skyRes?.groups || []) {
    const m = makeBuildingMesh(g.geo, mats.bDetail);
    m.castShadow = true; m.receiveShadow = true; m.layers.enable(2);
    m.name = 'city-skyline'; group.add(m); skyMeshes.push(m);
  }
  for (const g of pierRes?.groups || []) {
    const m = makeBuildingMesh(g.geo, mats.bDetail);
    m.castShadow = true; m.receiveShadow = true; m.name = 'city-piers'; group.add(m); skyMeshes.push(m);
  }
  if (skyRes?.lights) lights.setAviation(skyRes.lights);
  if (lampRes?.lights) lights.setLamps(lampRes.lights);
  const staticMs = performance.now() - t0;
  onProgress?.(0.45, 'city');

  // ---------------------------------------------------------------- settings
  const applySettings = () => {
    const q = lodCfg();
    const lodParam = params.cityLod ? String(params.cityLod).split(',').map(Number) : null;
    streamer.setRadii({
      near: lodParam?.[0] || q.near,
      city: lodParam?.[1] || settings.get('cityRadius') || 4000,
      far: lodParam?.[2] || settings.get('cityFarRadius') || 20000,
      bigFrac: q.tileBigFrac,
    });
    lights.setDensity(settings.get('lightsDensity') ?? 1);
    trees.setParams({ near: q.treeNear, far: q.treeFar, density: settings.get('treeDensity') ?? 0.85 });
  };
  applySettings();
  const onSettings = ({ key }) => {
    if (['quality', 'cityRadius', 'cityFarRadius', 'lightsDensity', 'treeDensity'].includes(key)) applySettings();
  };
  engine.events.on('settings', onSettings);

  // ---------------------------------------------------------------- shader warm-up
  // main.js calls renderer.compile(scene) during warm-up: keep one never-drawn proxy per material
  // variant (dither-fade clones included) in the scene so no program compiles mid-flight.
  const proxyGeo = new THREE.BufferGeometry();
  proxyGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0, 0, 0, 0], 3));
  proxyGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, -1e6, 0), 1);
  const proxies = [mats.bDetail, mats.bFar, mats.road, mats.bDetailFade.get(0.5), mats.bFarFade.get(0.5), mats.roadFade.get(0.5)].map((m) => {
    const p = new THREE.Mesh(proxyGeo, m);
    p.receiveShadow = true; p.castShadow = true; p.name = 'city-shader-proxy';
    group.add(p);
    return p;
  });
  let warm = true;
  engine.events.on('ready', () => { warm = false; });

  // ---------------------------------------------------------------- collision
  const collider = createBuildingCollider(engine, msg?.excluded);
  if (collider) engine.world.addColliderProvider(collider);

  // ---------------------------------------------------------------- prebuild
  const pcam = new THREE.PerspectiveCamera(60, 16 / 9, 1, 250000);
  async function prebuild(pos, limitMs = 8000, prog) {
    pcam.position.copy(pos);
    pcam.lookAt(pos.x, pos.y - 30, pos.z - 1000);
    pcam.updateMatrixWorld(true);
    const start = performance.now();
    streamer.boost = 1e6;
    let frames = 0;
    while (performance.now() - start < limitMs) {
      streamer.update(0.25, pcam);
      frames++;
      if (streamer.idle && frames > 2) break;
      prog?.(Math.min(1, (performance.now() - start) / limitMs));
      await new Promise((r) => setTimeout(r, 15));
    }
    streamer.boost = 2;
    return performance.now() - start;
  }
  let prebuildMs = 0;
  if (counts) {
    try {
      const sp = resolveSpawn(engine, params.spawn || 'sfo-01r');
      const p = params.pos ? new THREE.Vector3(...params.pos) : sp.position.clone().add(new THREE.Vector3(0, 60, 0));
      prebuildMs = await prebuild(p, Number(params.cityPrebuild) || 7000, (f) => onProgress?.(0.45 + 0.55 * f, 'city'));
    } catch (err) { console.warn('[city] prebuild failed', err); }
  }
  onProgress?.(1, 'city');

  let lastSpawn = 0;
  const onSpawn = () => { streamer.boost = 6; lastSpawn = performance.now(); trees.last.set(1e9, 0, 0); };
  engine.events.on('spawn', onSpawn);

  let dbgT = 0, updMs = 0;
  const _m = new THREE.Matrix4(), _f = new THREE.Frustum(), _s = new THREE.Sphere();
  const system = {
    name: 'city',
    order: ORDER.WORLD + 20,
    group,
    streamer,
    lights,
    trees,
    info,
    update(dt) {
      const tu = performance.now();
      const cam = engine.camera;
      streamer.update(dt, cam);
      trees.update(dt, cam, engine.height || 720);
      lights.update(cam, engine.height || 720, warm);
      // lit-window fractions by hour (offices empty late at night, homes until ~midnight)
      const h = engine.env.timeOfDay ?? 20;
      const hh = h < 12 ? h + 24 : h;           // 12..36
      const office = hh < 17 ? 0.9 : hh < 19 ? 0.9 - (hh - 17) * 0.1 : hh < 23 ? 0.7 - (hh - 19) * 0.1 : hh < 29 ? 0.3 - (hh - 23) * 0.035 : 0.09 + (hh - 29) * 0.15;
      const home = hh < 18 ? 0.55 : hh < 21 ? 0.55 + (hh - 18) * 0.15 : hh < 22.5 ? 1.0 : hh < 25 ? 1.0 - (hh - 22.5) * 0.26 : hh < 29 ? 0.35 - (hh - 25) * 0.06 : 0.12 + (hh - 29) * 0.1;
      bm.common.uLit.value.set(Math.min(1, Math.max(0.05, office)), Math.min(1, Math.max(0.08, home)));
      updMs += (performance.now() - tu - updMs) * 0.05;
      if (params.cityDebug && (dbgT += dt) > 5) { dbgT = 0; console.log('[city]', JSON.stringify(system.getStats())); }
    },
    /** Resolves once streaming around the camera is complete (or after timeoutMs). */
    whenIdle(timeoutMs = 60000) {
      const t1 = performance.now();
      return new Promise((resolve) => {
        let calm = 0, lastFrame = streamer.frame;
        const check = () => {
          if (streamer.frame !== lastFrame) { lastFrame = streamer.frame; calm = streamer.idle ? calm + 1 : 0; }
          if (calm >= 3 || performance.now() - t1 > timeoutMs) resolve(system.getStats());
          else setTimeout(check, 50);
        };
        check();
      });
    },
    prebuild: (pos, ms) => prebuild(pos, ms),
    getStats() {
      let skyTris = 0;
      for (const m of skyMeshes) skyTris += m.userData.tris;
      // visible (frustum-culled) triangles / draw calls by layer kind
      const cam = engine.camera;
      _m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
      _f.setFromProjectionMatrix(_m);
      const vis = { calls: 0, tris: 0, lod0: 0, lod1: 0, lod2: 0, lod3: 0, roads: 0, sky: 0 };
      group.traverse((o) => {
        if (!o.isMesh || !o.visible || o.isInstancedMesh) return;
        _s.copy(o.geometry.boundingSphere).applyMatrix4(o.matrixWorld);
        if (!_f.intersectsSphere(_s)) return;
        vis.calls++; vis.tris += o.userData.tris || 0;
      });
      for (const L of streamer.layers) {
        const o = L.mesh;
        if (!o || !o.visible) continue;
        _s.copy(o.geometry.boundingSphere).applyMatrix4(o.matrixWorld);
        if (!_f.intersectsSphere(_s)) continue;
        vis[L.kind === 'road' ? 'roads' : 'lod' + L.lod] += o.userData.tris;
      }
      for (const m of skyMeshes) { _s.copy(m.geometry.boundingSphere).applyMatrix4(m.matrixWorld); if (_f.intersectsSphere(_s)) vis.sky += m.userData.tris; }
      for (const k in vis) vis[k] = k === 'calls' ? vis[k] : Math.round(vis[k] / 1000);
      return {
        visible: vis, meshes: streamer.stats.meshes, residentKTris: Math.round((streamer.stats.tris + skyTris) / 1000), jobs: streamer.stats.jobs,
        jobMs: Math.round(streamer.stats.jobMs), pending: streamer.pendingCount, inflight: pool.inflight,
        geoMB: +(streamer.stats.geoBytes / 1048576).toFixed(1), lamps: lights.count, nearTrees: trees.nearCount,
        workers: pool.workers.length, updateMs: +updMs.toFixed(2), excluded: info.excluded, skipRoads: info.skipRoads, staticMs: Math.round(staticMs), prebuildMs: Math.round(prebuildMs),
        skyline: skyMeshes.length, lastJobs: streamer.stats.lastJobs.slice(-6), sinceSpawn: lastSpawn ? Math.round(performance.now() - lastSpawn) : null,
      };
    },
    dispose() {
      engine.events.off?.('settings', onSettings);
      engine.events.off?.('spawn', onSpawn);
      streamer.reset();
      for (const m of skyMeshes) { group.remove(m); m.geometry.dispose(); }
      for (const p of proxies) group.remove(p);
      proxyGeo.dispose();
      lights.dispose(); trees.dispose(); pool.dispose();
      mats.bDetailFade.dispose(); mats.bFarFade.dispose(); mats.roadFade.dispose();
      bm.detail.dispose(); bm.far.dispose(); rm.material.dispose();
      engine.scene.remove(group);
    },
  };
  return system;
}
