// Airports system (SFO + OAK). OWNED BY THE AIRPORT AGENT. Contract: see CONTRACTS.md.
//
// init(ctx):
//   - registers exactly-flat paved surfaces with ctx.world.addSurface (name 'SFO' / 'OAK';
//     sample(x,z) → {height, type: 'runway'|'taxiway'|'apron', friction})
//   - registers one obstacle provider ('airports': control tower, parked airliners, masts, piers)
//   - adds the meshes (≈ 11 draw calls for both airports; geometry built once)
//   - sets ctx.airports = { RUNWAYS, SPAWNS, surfaces, lights, root, towerCab:{x,y,z}, obstacles }
//     for other systems (e.g. a 'tower' camera can sit at towerCab) and debugging
// update(dt, ctx): PAPI colours for the current camera, beacon, strobes, windsocks, night level.
import * as THREE from 'three';
import { latLonToLocal } from '../../core/geo.js';
import { AIRPORT_DATA } from './airport-data.js';
import { RUNWAYS, RUNWAY_STRIPS } from './runways.js';
import { SPAWNS } from './spawns.js';
import { createAirportSurface } from './surfaces.js';
import { buildPavement } from './pavement.js';
import { buildLights, makeLightPool, COLORS } from './lights.js';
import { buildStructures, AIRCRAFT_SIZES } from './structures.js';
import { buildSigns } from './signs.js';
import {
  makeNoiseTexture,
  makeAsphaltTexture,
  makeConcreteTexture,
  makeGlyphAtlas,
  makeHoldShortTexture,
} from './textures.js';

/** SFO ATCT (2016), between Terminals 1 and 2. */
export const TOWER_LATLON = { lat: 37.6166, lon: -122.3844 };

/** Fallback night level from the clock when the env system doesn't provide ctx.env.nightFactor. */
export function nightFromTime(h) {
  const t = ((h % 24) + 24) % 24;
  const morning = 1 - Math.min(1, Math.max(0, (t - 5.6) / 1.4));
  const evening = Math.min(1, Math.max(0, (t - 18.9) / 1.4));
  return Math.max(morning, evening);
}

function leadInLines(data) {
  const out = [];
  for (const g of data.SFO.gates) {
    const L = AIRCRAFT_SIZES[g.type].length;
    const r = (g.heading * Math.PI) / 180;
    const fx = Math.sin(r);
    const fz = -Math.cos(r);
    const a = [g.x + fx * (L / 2 - 1.5), g.z + fz * (L / 2 - 1.5)];
    const b = [g.x - fx * (L / 2 + 35), g.z - fz * (L / 2 + 35)];
    out.push({ flat: [a[0], a[1], b[0], b[1]], height: data.SFO.elevation + 0.02 });
    // stop bar at the nose position
    const px = -fz;
    const pz = fx;
    const c = [g.x + fx * (L / 2 - 1.5), g.z + fz * (L / 2 - 1.5)];
    out.push({ flat: [c[0] - px * 2.5, c[1] - pz * 2.5, c[0] + px * 2.5, c[1] + pz * 2.5], height: data.SFO.elevation + 0.02 });
  }
  return out;
}

export async function init(ctx) {
  const { scene, renderer, bus } = ctx;
  bus?.emit('loading:progress', { label: 'Airports: textures…', fraction: 0.3 });

  // --- world surfaces -----------------------------------------------------------------------------
  const surfaces = { SFO: createAirportSurface('SFO'), OAK: createAirportSurface('OAK') };
  const unsub = [ctx.world.addSurface(surfaces.SFO), ctx.world.addSurface(surfaces.OAK)];

  // --- shared textures / uniforms -----------------------------------------------------------------
  const pool = makeLightPool(AIRPORT_DATA.SFO.masts, renderer);
  const shared = {
    noise: makeNoiseTexture(renderer),
    asphalt: makeAsphaltTexture(renderer, { seed: 3, cracks: 8, patches: 2 }),
    asphalt2: makeAsphaltTexture(renderer, { seed: 17, cracks: 12, patches: 3 }),
    concrete: makeConcreteTexture(renderer),
    glyphs: makeGlyphAtlas(renderer),
    hold: makeHoldShortTexture(renderer),
    pool: { uniform: { value: pool.texture }, rect: pool.rect },
    night: { value: 0 },
    time: { value: 0 },
    pointScale: { value: 600 },
    sockDroop: { value: 0.5 },
    sockWind: { value: 0.5 },
  };

  const root = new THREE.Group();
  root.name = 'airports';

  // --- pavement -----------------------------------------------------------------------------------
  bus?.emit('loading:progress', { label: 'Airports: runways…', fraction: 0.32 });
  const pavement = buildPavement({ strips: RUNWAY_STRIPS, data: AIRPORT_DATA, shared, leadIns: leadInLines(AIRPORT_DATA) });
  root.add(pavement);

  // --- structures ---------------------------------------------------------------------------------
  const towerPos = latLonToLocal(TOWER_LATLON.lat, TOWER_LATLON.lon);
  const structures = buildStructures({ data: AIRPORT_DATA, runways: RUNWAYS, surfaces, shared, tower: towerPos });
  root.add(structures.group);
  unsub.push(ctx.world.addObstacle({ name: 'airports', test: (x, y, z, r) => structures.obstacles.test(x, y, z, r) }));

  // --- lights -------------------------------------------------------------------------------------
  const [tx, ty, tz] = structures.towerTop;
  const lights = buildLights({
    strips: RUNWAY_STRIPS,
    runways: RUNWAYS,
    data: AIRPORT_DATA,
    surfaces,
    shared,
    beacon: structures.beacon,
    extraStatic: [
      { p: [tx, ty, tz], color: COLORS.red, size: 2.2, intensity: 2 },
      { p: [tx + 9.5, ty - 7.5, tz], color: COLORS.red, size: 1.6, intensity: 1.5 },
      { p: [tx - 9.5, ty - 7.5, tz], color: COLORS.red, size: 1.6, intensity: 1.5 },
    ],
  });
  root.add(lights.static, lights.dynamic);

  // --- signs --------------------------------------------------------------------------------------
  const signs = buildSigns({ strips: RUNWAY_STRIPS, data: AIRPORT_DATA, surfaces, shared, renderer });
  root.add(signs.mesh);
  scene.add(root);

  ctx.airports = { RUNWAYS, SPAWNS, surfaces, lights, root, towerCab: structures.towerCab, obstacles: structures.obstacles };

  const size = new THREE.Vector2();
  const camPos = new THREE.Vector3();
  return {
    root,
    surfaces,
    lights,
    structures,
    signs,
    update(dt, c = ctx) {
      const env = c.env;
      const night = typeof env?.nightFactor === 'number' ? env.nightFactor : nightFromTime(c.settings?.timeOfDay ?? 12);
      shared.night.value = night;
      shared.time.value = c.time?.elapsed ?? 0;
      const cam = c.camera;
      c.renderer.getDrawingBufferSize(size);
      // pixels per meter at 1 m distance (drawing-buffer pixels, what gl_PointSize uses)
      shared.pointScale.value = (size.y * (cam.zoom ?? 1)) / (2 * Math.tan(((cam.fov ?? 60) * Math.PI) / 360));
      cam.getWorldPosition(camPos);
      lights.update(camPos, shared.time.value);
      structures.update(dt, c);
      signs.update();
    },
    dispose() {
      unsub.forEach((u) => u());
      scene.remove(root);
      root.traverse((o) => {
        o.geometry?.dispose?.();
        if (o.material) [].concat(o.material).forEach((m) => m.dispose());
      });
      for (const k of ['noise', 'asphalt', 'asphalt2', 'concrete', 'glyphs', 'hold']) shared[k].dispose();
      pool.texture.dispose();
      signs.dispose();
    },
  };
}
