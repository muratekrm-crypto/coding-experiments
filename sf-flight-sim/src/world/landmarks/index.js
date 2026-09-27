// Landmarks system (agent E): Golden Gate Bridge, Bay Bridge (+ The Bay Lights), Transamerica
// Pyramid, Salesforce Tower, Coit Tower, Sutro Tower, Alcatraz, Ferry Building, City Hall,
// Palace of Fine Arts, Oracle Park, Port of Oakland cranes.
//
// Everything is procedural (geometry + canvas textures) and positioned from engine.data.landmarks
// (Overture/OSM-derived deck centrelines, coastline crossings, footprints) with built-in fallbacks.
// Registers: building exclusions (before the city is created), deck surfaces, one collider provider.
//
// Public API (engine.landmarks):
//   list()                      -> [{ key, name, position: Vector3 }]  (for maps / spawns / camera)
//   get(key)                    -> landmark record { key, name, group, info }
//   colliders.query(center, r)  -> hit | null (also registered with engine.world)
import * as THREE from 'three';
import { ORDER } from '../../core/engine.js';
import { createMaterialKit } from './lib/materials.js';
import { LightSprites } from './lib/lights.js';
import { ColliderSet } from './lib/collide.js';
import { wireUniforms } from './lib/wires.js';
import { buildGoldenGate } from './goldenGate.js';
import { BridgeTraffic } from './lib/traffic.js';

/** Optional builders loaded lazily so a failing file never takes the others down. */
const BUILDERS = [
  ['goldenGate', 'Golden Gate Bridge', async () => ({ build: buildGoldenGate })],
  ['bayBridge', 'Bay Bridge', async () => { const m = await import('./bayBridge.js'); return { build: m.buildBayBridge }; }],
  ['towers', 'Downtown towers', async () => { const m = await import('./towers.js'); return { build: m.buildTowers }; }],
  ['sites', 'Sites', async () => { const m = await import('./sites.js'); return { build: m.buildSites }; }],
];

export async function create(engine, { onProgress } = {}) {
  const t0 = performance.now();
  const world = engine.world;
  const data = engine.data || null;
  const warned = new Set();
  const warnOnce = (k, ...a) => { if (!warned.has(k)) { warned.add(k); console.warn('[landmarks]', ...a); } };
  if (!data?.landmarks) warnOnce('nodata', 'engine.data.landmarks missing — using built-in fallback positions');

  // Ground height: registered terrain provider (what is rendered) -> baked DEM -> 0.
  const hasTerrain = () => !!world.terrain;
  const H = (x, z) => {
    if (hasTerrain()) { const h = world.getTerrainHeight(x, z); if (Number.isFinite(h)) return h; }
    if (data?.sampleHeight) return data.sampleHeight(x, z);
    return 0;
  };

  const root = new THREE.Group(); root.name = 'landmarks';
  engine.scene.add(root);
  const kit = createMaterialKit();
  const lights = new LightSprites();
  const colliders = new ColliderSet(250);
  const records = [];
  const lods = [];
  const animators = [];

  const traffic = new BridgeTraffic();
  const ctx = {
    engine, data, kit, lights, colliders, H, root, traffic,
    trafficDensity: Math.max(0, Math.min(1, engine.settings.get('traffic') ?? 0.85)),
    addSurface: (s) => world.addSurface(s),
    addExclusion: (z) => world.addBuildingExclusion(z),
    addAnimator: (fn) => animators.push(fn),
    warnOnce,
  };

  for (let i = 0; i < BUILDERS.length; i++) {
    const [key, name, load] = BUILDERS[i];
    onProgress?.(i / BUILDERS.length, name);
    try {
      const mod = await load();
      const res = mod?.build?.(ctx);
      const items = Array.isArray(res) ? res : res ? [res] : [];
      for (const r of items) {
        if (!r?.group) continue;
        root.add(r.group);
        if (r.lods) lods.push(...r.lods);
        records.push({ key: r.key || key, name: r.name || name, group: r.group, info: r.info || {}, position: r.position || r.info?.mid || null });
      }
    } catch (err) {
      if (!/Failed to fetch|Cannot find module|error loading dynamically imported module/i.test(String(err?.message))) console.error(`[landmarks] ${name} failed`, err);
      else warnOnce('missing-' + key, `${name} module not available`);
    }
    await new Promise((r) => setTimeout(r, 0));
  }

  const lightMesh = lights.build();
  if (lightMesh) { lightMesh.layers.enable(2); root.add(lightMesh); }
  let tr = null;
  try { tr = traffic.build(); if (tr) { tr.lights.layers.enable(2); root.add(tr.bodies, tr.lights); } } catch (e) { console.error('[landmarks] traffic failed', e); }
  const trafficBase = ctx.trafficDensity;
  const applyTraffic = () => { if (!tr) return; const d = engine.settings.get('traffic') ?? 0.85; tr.bodies.visible = tr.lights.visible = d > 0.05; const n = Math.round(tr.bodies.geometry.attributes.aLane.count * Math.min(1, d / Math.max(0.05, trafficBase))); tr.bodies.geometry.instanceCount = n; tr.lights.geometry.instanceCount = n * 2; };
  applyTraffic();

  world.addColliderProvider((center, radius) => colliders.query(center, radius));

  // LOD distances scale a little with the quality preset
  let lodScale = 1;
  const applyQuality = () => { const q = engine.settings.get('quality'); lodScale = q === 'low' ? 0.6 : q === 'medium' ? 0.8 : q === 'ultra' ? 1.4 : 1; };
  applyQuality();
  engine.events.on('settings', ({ key }) => { if (key === 'quality') applyQuality(); if (key === 'traffic' || key === 'quality') applyTraffic(); });

  const cam = new THREE.Vector3(), tmp = new THREE.Vector3(), ab = new THREE.Vector3();
  const segDist = (p, a, b) => { ab.subVectors(b, a); const t = Math.max(0, Math.min(1, tmp.subVectors(p, a).dot(ab) / (ab.lengthSq() || 1))); return tmp.copy(a).addScaledVector(ab, t).distanceTo(p); };

  console.info(`[landmarks] built ${records.length} landmarks in ${(performance.now() - t0).toFixed(0)} ms, ${colliders.items.length} colliders, ${lights.count} lights`);
  onProgress?.(1, 'landmarks');

  return {
    name: 'landmarks',
    order: ORDER.WORLD,
    root, colliders,
    list() { return records.map((r) => ({ key: r.key, name: r.name, position: r.position })); },
    get(key) { return records.find((r) => r.key === key) || null; },
    update(dt, t) {
      const c = engine.camera;
      cam.copy(c.position);
      const hPx = engine.sharedUniforms.uResolution.value.y || engine.height || 1080;
      wireUniforms.uPixelAngle.value = (2 * Math.tan((c.fov * Math.PI) / 360)) / Math.max(1, hPx) / (c.zoom || 1);
      for (const l of lods) {
        const d = l.seg ? segDist(cam, l.seg[0], l.seg[1]) : cam.distanceTo(l.center);
        const vis = d >= (l.minDist ?? -1) * lodScale && d < (l.maxDist ?? Infinity) * lodScale;
        if (l.obj.visible !== vis) l.obj.visible = vis;
      }
      if (lightMesh) lightMesh.visible = engine.env.nightFactor > 0.01 || lightMesh.userData.hasDay;
      if (tr) tr.lights.visible = engine.env.nightFactor > 0.01 && tr.bodies.geometry.instanceCount > 0;
      for (const fn of animators) fn(dt, t, cam);
    },
    dispose() {
      root.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
      engine.scene.remove(root);
    },
  };
}
