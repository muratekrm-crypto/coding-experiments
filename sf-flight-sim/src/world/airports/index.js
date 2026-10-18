// Airports system (SFO + OAK): physics surfaces + obstacles, ctx.airports, and the rendering —
// pavement with shader-drawn FAA markings, taxi paint, signs, instanced airfield lights (ALSF-2
// rabbit, PAPI, beacon…), terminals with the International Terminal's wing roof, the SFO control
// tower, jet bridges, parked generic airliners, masts, ALS piers, wind-driven windsocks and grass
// verges toning down the imagery beside the pavement. Built once (verges over the first frames), ≈ 16 draws.
import * as THREE from 'three';
import { RUNWAYS, getRunway, runwayFrame, glidePathHeight, runwayAt, finalApproachPoint, AIRPORT_ELEVATION } from './runways.js';
import { SPAWNS, getSpawn } from './spawns.js';
import { AIRPORT_EXCLUSIONS } from './exclusions.js';
import { FLATTEN_ZONES } from './flatten.js';
import { papiIndication } from './papi.js';
import { buildAirfield, buildAirfieldObstacles, buildAllLights, TOWER } from './airfield.js';
import { createDesignatorAtlas } from './glyphs.js';
import { buildPavementGeometry, buildFloodMap, createPavementMaterial } from './pavement.js';
import { buildMarkingsGeometry, createMarkingsMaterial } from './markings.js';
import { buildSigns } from './signs.js';
import { createLightsMesh } from './lights.js';
import { buildStructuresGeometry, createStructureMaterial } from './structures.js';
import { createAirlinerInstances } from './airliner.js';
import { createWindsocks } from './windsock.js';
import { buildVergeField, createVergeMesh } from './verge.js';

/** Night factor when the env system is missing (sandboxes): from the PDT clock, late September. */
function fallbackNight(h) {
  const sunrise = 7.05;
  const sunset = 19.1;
  if (h > sunrise + 0.6 && h < sunset - 0.4) return 0;
  if (h <= sunrise - 0.6 || h >= sunset + 0.7) return 1;
  if (h < 12) return Math.min(1, Math.max(0, (sunrise + 0.6 - h) / 1.2));
  return Math.min(1, Math.max(0, (h - (sunset - 0.4)) / 1.1));
}

/**
 * @param {object} ctx engine context
 * @returns {Promise<{update(dt:number, ctx:object):void, dispose():void}>}
 */
export async function init(ctx) {
  const t0 = performance.now();
  const progress = (label, fraction) => ctx.bus?.emit('loading:progress', { label, fraction });
  progress('Airports: runways…', 0.05);

  const fields = [buildAirfield('SFO'), buildAirfield('OAK')];
  const byId = Object.fromEntries(fields.map((f) => [f.id, f]));
  const tModel = performance.now();

  // --- physics -----------------------------------------------------------------------------
  const removers = [];
  const obstacles = {};
  for (const f of fields) {
    if (ctx.world?.addSurface) removers.push(ctx.world.addSurface(f.surface));
    obstacles[f.id] = buildAirfieldObstacles(f);
    if (ctx.world?.addObstacle) removers.push(ctx.world.addObstacle(obstacles[f.id]));
  }
  const lights = buildAllLights(fields);
  const sfo = byId.SFO;

  // --- public handle ------------------------------------------------------------------------
  const papiByKey = new Map(lights.papis.map((p) => [`${p.airport} ${p.runway}`, p]));
  const group = new THREE.Group();
  group.name = 'airports';
  const stats = { drawCalls: 0, triangles: 0, lights: lights.list.count, initMs: 0 };
  ctx.airports = {
    RUNWAYS,
    SPAWNS,
    getRunway,
    getSpawn,
    runwayFrame,
    runwayAt,
    glidePathHeight,
    finalApproachPoint,
    elevation: AIRPORT_ELEVATION,
    /** SFO tower cab eye point (tower camera). */
    towerCab: sfo.tower ? { x: sfo.tower.x, y: sfo.elevation + TOWER.eye, z: sfo.tower.z } : { x: -424, y: 63, z: 599 },
    towerCabs: Object.fromEntries(fields.filter((f) => f.data.tower).map((f) => [f.id, f.tower ? { x: f.tower.x, y: f.elevation + TOWER.eye, z: f.tower.z } : { x: f.data.tower.x, y: f.elevation + Math.max(f.data.tower.h - 4, 20), z: f.data.tower.z }])),
    /** world.addSurface providers ({ sample(x, z) }) by airport. */
    surfaces: Object.fromEntries(fields.map((f) => [f.id, f.surface])),
    obstacles,
    exclusions: AIRPORT_EXCLUSIONS,
    flattenZones: FLATTEN_ZONES,
    /** PAPI bars: [{ airport, runway, distM, glideDeg, units [{x,y,z,angleDeg}] }] */
    papis: lights.papis,
    /** Approach lighting systems: [{ airport, runway, kind, lengthM, pierM, pavedM, stations }] */
    als: lights.als,
    /** PAPI indication ('WWRR' …, left→right from the approach) seen from `viewer` {x,y,z}. */
    papiIndication(runwayId, airport = 'SFO', viewer) {
      const rw = getRunway(runwayId, airport);
      const p = rw && papiByKey.get(`${airport} ${rw.id}`);
      return p && viewer ? papiIndication(p, viewer) : null;
    },
    /**
     * Overture taxiway / taxilane centrelines for AI taxi routing, by airport:
     * `{ SFO: [{ ref, kind, pts }…], OAK: […] }` — `ref` the taxiway name ('A', 'M5', '' if unnamed),
     * `kind` 'taxiway' | 'taxilane', `pts` a FLAT [x0, z0, x1, z1, …] polyline (local metres).
     */
    taxiPaths: Object.fromEntries(fields.map((f) => [f.id, f.data.taxiLines])),
    /**
     * Gate stands by airport: `{ SFO: [{ ref, airport, facade {x,z}, normal {x,z}, nose {x,z},
     * heading {x,z} (unit, nose → terminal), left {x,z}, parked null|'narrow'|'wide', scale, bridge }…] }`.
     */
    stands: Object.fromEntries(fields.map((f) => [f.id, f.stands])),
    windsocks: fields.flatMap((f) => f.windsocks),
    group,
    stats: () => ({ ...stats }),
  };
  progress('Airports: pavement…', 0.3);

  // --- rendering -----------------------------------------------------------------------------
  const renderer = ctx.renderer;
  const glyphs = createDesignatorAtlas(renderer);
  const disposables = [glyphs];
  const night = { value: 0 };
  const perField = [];
  const structMat = createStructureMaterial();
  structMat.userData.uniforms.uNight = night;
  const markMat = createMarkingsMaterial();
  disposables.push(structMat, markMat);
  for (const f of fields) {
    const flood = buildFloodMap(f);
    const pavMat = createPavementMaterial({ glyphs, flood, axisDeg: f.id === 'SFO' ? 27.8 : 40 });
    pavMat.userData.uniforms.uNight = night;
    const pavGeo = buildPavementGeometry(f);
    const pav = new THREE.Mesh(pavGeo, pavMat);
    pav.name = `${f.id}-pavement`;
    pav.receiveShadow = true;
    group.add(pav);
    const markGeo = buildMarkingsGeometry(f);
    const marks = new THREE.Mesh(markGeo, markMat);
    marks.name = `${f.id}-markings`;
    marks.receiveShadow = true;
    marks.renderOrder = 1;
    group.add(marks);
    const sGeo = buildStructuresGeometry(f);
    if (sGeo) {
      const st = new THREE.Mesh(sGeo, structMat);
      st.name = `${f.id}-structures`;
      st.castShadow = true;
      st.receiveShadow = true;
      group.add(st);
      disposables.push(sGeo);
    }
    for (const kind of ['narrow', 'wide']) {
      const stands = f.stands.filter((s) => s.parked === kind);
      if (!stands.length) continue;
      const mesh = createAirlinerInstances(kind, stands, f.elevation, night);
      group.add(mesh);
      disposables.push(mesh.geometry, mesh.material);
    }
    disposables.push(flood.texture, pavMat, pavGeo, markGeo);
    perField.push({ f, pavMat });
  }
  // grass verges: tone down the pale imagery band along every pavement edge (1 draw, multiply
  // blend). Cosmetic and ~0.1–0.2 s of CPU, so it is built in update(): one airfield per frame.
  const vergeJob = { fields: [], verge: null, disposed: false };
  const stepVerge = () => {
    if (vergeJob.fields.length < fields.length) {
      vergeJob.fields.push(buildVergeField(fields[vergeJob.fields.length]));
      return;
    }
    vergeJob.verge = createVergeMesh(vergeJob.fields);
    vergeJob.fields = null;
    group.add(vergeJob.verge.mesh);
    stats.drawCalls++;
    stats.triangles += vergeJob.verge.stats.quads * 2;
  };
  progress('Airports: lights…', 0.75);
  const signs = buildSigns(renderer, fields);
  if (signs) group.add(signs.mesh);
  const lightMesh = createLightsMesh(lights.list.toArray());
  group.add(lightMesh.mesh);
  const socks = createWindsocks(fields.flatMap((f) => f.windsocks.map((w) => ({ x: w.x, y: f.elevation, z: w.z }))));
  group.add(socks.mesh);
  ctx.scene.add(group);

  group.traverse((o) => {
    if (!o.isMesh) return;
    stats.drawCalls++;
    const g = o.geometry;
    const tris = (g.index ? g.index.count : g.attributes.position.count) / 3;
    stats.triangles += tris * (o.isInstancedMesh ? o.count : g.isInstancedBufferGeometry ? g.instanceCount : 1);
  });
  stats.initMs = Math.round(performance.now() - t0);
  stats.modelMs = Math.round(tModel - t0);
  progress('Airports ready', 1);

  const camPos = new THREE.Vector3();
  let wind = ctx.settings?.wind;
  const offWind = ctx.bus?.on?.('settings:changed', ({ key, value }) => {
    if (key === 'wind') wind = value;
  });

  return {
    update(dt, c = ctx) {
      const n = c.env?.nightFactor ?? fallbackNight(c.settings?.timeOfDay ?? 12);
      night.value = n;
      markMat.userData.uniforms.uNight.value = n;
      const cam = c.camera;
      const size = c.renderer.getDrawingBufferSize(_size);
      markMat.userData.uniforms.uPxWorld.value = (2 * Math.tan(((cam.fov ?? 60) * Math.PI) / 360)) / Math.max(size.y, 1);
      if (!vergeJob.verge && !vergeJob.disposed) stepVerge();
      lightMesh.update(c, n);
      signs?.update(n);
      socks.update(dt, c.settings?.wind ?? wind);
      // hide the light set when far above / away: it is only ~1 draw, but skip vertex work
      cam.getWorldPosition(camPos);
      lightMesh.mesh.visible = camPos.y < 9000;
    },
    dispose() {
      offWind?.();
      for (const r of removers) r();
      ctx.scene.remove(group);
      lightMesh.dispose();
      signs?.dispose();
      socks.dispose();
      for (const d of disposables) d.dispose?.();
      vergeJob.disposed = true;
      vergeJob.verge?.dispose();
      if (ctx.airports?.group === group) ctx.airports = null;
    },
  };
}

const _size = new THREE.Vector2();
