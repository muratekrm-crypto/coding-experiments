// Airports system (SFO + OAK): pavement with FAA markings, airfield lighting, structures (control
// tower, terminals, jet bridges, ALS piers, masts), parked airliners, windsocks, signs, world surfaces
// and obstacles. Contract: CONTRACTS.md "Airports". Sets ctx.airports.
import * as THREE from 'three';
import { RUNWAYS, AIRPORTS, getRunway, ilsDeviation, runwayAt, runwayFrame } from './runways.js';
import { SPAWNS, getSpawn, GATE_SPAWN_STAND } from './spawns.js';
import { FLATTEN_ZONES } from './flatten.js';
import { AIRPORT_EXCLUSIONS } from './exclusions.js';
import { getLayout, AIRPORT_CODES, runwayPolygons } from './layout.js';
import { createSurfaceSampler } from './surface.js';
import { createPavement, bakeFloodPools } from './pavement.js';
import { createMarkings } from './markings.js';
import { generateLights } from './lightlist.js';
import { createLights, updateLightUniforms } from './lights.js';
import { papiColors, papiWhiteCount } from './papi.js';
import { buildStructures } from './structures.js';
import { createStructureMaterial } from './structmat.js';
import { createParkedAircraft, parkedObstacles } from './parked.js';
import { createWindsocks } from './windsock.js';
import { createSigns } from './signs.js';
import { createObstacleProvider } from './obstacles.js';

/**
 * @param {object} ctx engine context
 * @returns {Promise<{update(dt:number, ctx:object):void}>}
 */
export async function init(ctx) {
  const t0 = performance.now();
  const root = new THREE.Group();
  root.name = 'airports';
  ctx.scene.add(root);
  const progress = (label, fraction) => ctx.bus?.emit('loading:progress', { label, fraction });
  const shadows = ctx.settings?.quality !== 'low';

  const surfaces = {};
  const lightUniforms = [];
  const perAirport = {};
  const structMat = createStructureMaterial();
  const windsocks = [];
  const stands = [];

  for (const [k, code] of AIRPORT_CODES.entries()) {
    progress(`Airports: ${code}`, k / AIRPORT_CODES.length);
    const layout = getLayout(code);
    const y0 = layout.elevation;

    // world surface (O(1) grid lookup)
    const sampler = createSurfaceSampler({
      name: code,
      height: y0,
      layers: [
        { type: 'apron', polygons: layout.aprons },
        { type: 'taxiway', polygons: layout.taxiways },
        { type: 'runway', polygons: runwayPolygons(layout) },
      ],
    });
    surfaces[code] = sampler;
    ctx.world.addSurface({ name: code, sample: sampler.sample });

    const group = new THREE.Group();
    group.name = `airport-${code}`;
    root.add(group);

    // pavement + paint
    const pools = bakeFloodPools(layout);
    const pavement = createPavement(ctx, layout, { poolTexture: pools.texture, poolBox: pools.box });
    group.add(pavement);
    const lightData = generateLights(layout);
    const lights = createLights(ctx, lightData, `airport-lights-${code}`);
    lightUniforms.push(lights.material.uniforms);
    const markings = createMarkings(ctx, layout, lights.material.uniforms);
    group.add(markings);

    // structures (one merged mesh) + parked aircraft + signs
    const st = buildStructures(layout);
    const structures = new THREE.Mesh(st.builder.toGeometry(), structMat);
    structures.name = `structures-${code}`;
    structures.castShadow = shadows;
    structures.receiveShadow = shadows;
    structures.matrixAutoUpdate = false;
    group.add(structures);
    const obstacleShapes = [...st.obstacles];
    let parked = null;
    if (st.parked.length) {
      parked = createParkedAircraft(st.parked, y0);
      parked.castShadow = shadows;
      group.add(parked);
      obstacleShapes.push(...parkedObstacles(st.parked, y0));
    }
    for (const s of layout.stands) {
      stands.push({ airport: code, ...s, occupied: st.parked.includes(s) });
    }
    const signs = createSigns(layout, structMat.userData.uniforms);
    if (signs) group.add(signs);
    windsocks.push(...st.windsocks);

    group.add(lights); // additive sprites last
    const obstacles = createObstacleProvider(`${code} airport`, obstacleShapes);
    ctx.world.addObstacle(obstacles);

    perAirport[code] = {
      layout,
      pavement,
      markings,
      lights,
      structures,
      parked,
      signs,
      obstacles,
      lightStats: lightData.stats,
      lightCount: lightData.count,
    };
  }

  const socks = createWindsocks(windsocks);
  socks.mesh.castShadow = shadows;
  root.add(socks.mesh);

  const sfo = getLayout('SFO');
  const tower = sfo.tower;
  ctx.airports = {
    RUNWAYS,
    SPAWNS,
    AIRPORTS,
    FLATTEN_ZONES,
    EXCLUSIONS: AIRPORT_EXCLUSIONS,
    /** Same list, lower-case alias read by the city system. */
    exclusions: AIRPORT_EXCLUSIONS,
    getRunway,
    getSpawn,
    ilsDeviation,
    runwayAt,
    runwayFrame,
    papiColors,
    papiWhiteCount,
    /** Eye position inside the SFO tower cab (tower camera), looking out over the runways. */
    towerCab: { x: tower.x, y: sfo.elevation + tower.cabBase + 0.2, z: tower.z, lookAt: { x: 480, y: sfo.elevation, z: 180 } },
    /** Samplers: ctx.airports.surfaces.SFO.sample(x, z) -> {height, type, friction} | null. */
    surfaces,
    /** Gate stands {airport, ref, x, z, heading (nose-in), kind, length, span, occupied}. */
    stands,
    gateSpawnStand: GATE_SPAWN_STAND,
    /** Taxiway centerlines {ref, lane, pts: Float64Array [x, z, …]} per airport, for AI traffic. */
    taxiways: Object.fromEntries(AIRPORT_CODES.map((c) => [c, getLayout(c).centerlines])),
    /** Runway holding positions {x, z, dx, dz (toward runway), w, sign, taxiway, runway} per airport. */
    holds: Object.fromEntries(AIRPORT_CODES.map((c) => [c, getLayout(c).holds])),
    root,
    debug: perAirport,
  };
  if (ctx.bootTimings) ctx.bootTimings.airportsBuild = Math.round(performance.now() - t0);
  progress('Airports ready', 1);

  let time = 0;
  const wind = { speedKt: 8, fromDeg: 280 };
  return {
    update(dt, c = ctx) {
      time += dt;
      const night = c.env?.nightFactor ?? 0;
      for (const u of lightUniforms) updateLightUniforms(u, c, time);
      for (const code of AIRPORT_CODES) perAirport[code].pavement.userData.uniforms.uNight.value = night;
      structMat.userData.uniforms.uNight.value = night;
      const w = c.settings?.wind ?? wind;
      socks.update(dt, w, night);
    },
  };
}
