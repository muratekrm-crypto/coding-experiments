// Ambient life (system #6): AI aircraft on the SFO/OAK approaches and departures, GA and a tour
// helicopter, ferries / sailboats / container ships / tugs with foam wakes, cars and trucks on the
// bridges and freeways (GPU-animated), seagulls, and every navigation / landing / head- and tail-light.
//
// Everything is deterministic: a pure function of (seed, ambient clock) plus a small memo of decisions
// that depend on the player (skipped spawns, go-arounds, holds). Honors settings.traffic (off = nothing
// rendered, empty ctx.ambient lists, obstacle provider inert).
//
// ctx.ambient = {
//   aircraft: [{ id, x, y, z (m), heading/pitch/roll (deg), type 'airliner'|'heavy'|'regional'|'ga'|'heli',
//                callsign 'BAY452', airline, speed (m/s), vs (m/s), altitude (m MSL), onGround, gear 0..1,
//                phase 'approach'|'final'|'landing'|'rollout'|'taxi'|'lineup'|'takeoff'|'climb'|'cruise'|
//                'go-around'|'rejected', runway 'SFO 28L' (airport + id; '' for GA), runwayId '28L',
//                airport 'SFO', thrust 0..1 }],
//   boats:    [{ id, x, y, z, heading, type 'ferry'|'smallferry'|'sailboat'|'container'|'tug', name, speed (m/s),
//                length (m) }],
//   enabled, time (ambient clock, s), root (THREE.Group), runways, stats(),
//   debug: { setTime(T), flights, boats, birds, rebuildTraffic(), vehiclesNear(x, z, r) },
// }
// The lists are pooled objects mutated in place every frame (copy what you keep).
import * as THREE from 'three';
import { resolveRunways } from './airfields.js';
import { createFlightTraffic, FLIGHT_TYPES } from './flights.js';
import { createBoatTraffic } from './boats.js';
import { createPlayerSnapshot, readPlayer } from './conflict.js';
import { createVehicleMaterial } from './materials.js';
import { InstancedFleet } from './fleet.js';
import { createLightSprites } from './lights.js';
import { createWakes, WAKE_PARAMS } from './wakes.js';
import { createBirdFlocks } from './birds.js';
import { buildAirliner, buildRegional, buildGA, buildHeli, AIRCRAFT_LIGHTS } from './models/aircraft.js';
import { buildFerry, buildSailboat, buildContainerShip, buildTug, BOAT_LIGHTS } from './models/boats.js';
import { buildGull } from './models/misc.js';
import { bridgeLanePaths, roadDataPaths, packPaths, splitLongPaths, createVehicleSelector, fallbackBridgePaths, roadDensity, roadSpeedFactor, vehicleAt } from './roads.js';
import { createTrafficRenderer } from './traffic.js';

const DEG = Math.PI / 180;

/** Livery accent colours (sRGB hex) by airline index (see flights.js AIRLINES) — generic, no branding. */
export const AIRLINE_COLORS = [0x1f4fa0, 0x0f8a88, 0xd4891a, 0xb3302b, 0x2e7d42, 0x4a3a8c, 0x2b5d8a, 0x6b3f2a];
const GA_COLORS = [0x1f4fa0, 0x0f8a88, 0xb3302b, 0xc0392b, 0x2e7d42, 0x333a44];
const BOAT_COLORS = {
  ferry: [0x2d6e4e, 0x1d4f8c, 0x23395b, 0x9b2d2d],
  smallferry: [0x2d6e4e, 0x1d4f8c, 0x23395b, 0x9b2d2d],
  sailboat: [0xffffff, 0x1c2e4a, 0xffffff, 0x2a5d8f, 0xffffff, 0x7a1f1f],
  container: [0x1b2f4f, 0x6b2420],
  tug: [0xa3261f, 0x1f5e3a],
};
const BOAT_MODEL = { ferry: 'ferry', smallferry: 'ferry', sailboat: 'sailboat', container: 'container', tug: 'tug' };
const BOAT_SCALE = { ferry: 1, smallferry: 0.74, sailboat: 1, container: 1, tug: 1 };
const VEHICLE_BUDGET = { low: 1500, medium: 2300, high: 3000 };
const OBSTACLE_R = { airliner: 19, heavy: 27, regional: 15, ga: 6, heli: 7 };

/** Night factor from the local clock when no env system provides one (late-September SF). */
export function nightFromHour(h) {
  h = ((h % 24) + 24) % 24;
  const s = (a, b, x) => Math.min(1, Math.max(0, (x - a) / (b - a)));
  if (h >= 12) return s(18.95, 19.9, h);
  return 1 - s(6.25, 7.2, h);
}

const LIGHT_COLORS = {
  navL: [1.0, 0.06, 0.03],
  navR: [0.1, 1.0, 0.28],
  tail: [1.0, 1.0, 0.95],
  strobe: [1.0, 1.0, 1.0],
  beacon: [1.0, 0.08, 0.035],
  land: [1.0, 0.94, 0.82],
  taxi: [1.0, 0.94, 0.82],
  mast: [1.0, 0.96, 0.86],
  port: [1.0, 0.06, 0.03],
  stbd: [0.1, 1.0, 0.28],
  stern: [1.0, 0.96, 0.86],
  deck: [1.0, 0.78, 0.48],
};
const LIGHT_SIZE = { navL: 0.45, navR: 0.45, tail: 0.4, strobe: 0.7, beacon: 0.5, land: 1.6, taxi: 0.9, mast: 0.5, port: 0.45, stbd: 0.45, stern: 0.45, deck: 1.4 };
const LIGHT_CONE = { navL: 0.17, navR: 0.17, tail: 0.3, land: 0.9, taxi: 0.8, mast: -0.35, port: 0.17, stbd: 0.17, stern: 0.3 };

/**
 * Creates the ambient system (also used directly by tests and the sandbox).
 * @param {object} ctx engine context (scene, settings, world, bus, camera, renderer?, env?, airports?, landmarks?, city?)
 * @param {{seed?: number, fallbackBridges?: boolean, roads?: object, startTime?: number}} [opts]
 */
export function createAmbient(ctx, opts = {}) {
  const settings = ctx.settings ?? { traffic: true, timeOfDay: 12, quality: 'high' };
  const seed = opts.seed ?? 1;
  const root = new THREE.Group();
  root.name = 'ambient';
  ctx.scene?.add(root);

  // --- logic -------------------------------------------------------------------------------------------
  const gout = { height: 0, type: 'ground', friction: 0.8 };
  const groundAt = ctx.world ? (x, z) => ctx.world.groundAt(x, z, gout).height : null;
  const runways = resolveRunways(ctx.airports?.RUNWAYS, { groundAt: ctx.world?.terrain || ctx.world?.surfaces?.length ? groundAt : null });
  const flights = createFlightTraffic({ runways, seed });
  const boats = createBoatTraffic({ seed, windFrom: settings.wind?.fromDeg ?? 280 });
  const birds = createBirdFlocks({ seed });
  const player = createPlayerSnapshot();

  // --- rendering ---------------------------------------------------------------------------------------
  const shadows = !!ctx.renderer?.shadowMap?.enabled && settings.quality === 'high';
  const acMat = createVehicleMaterial({ roughness: 0.38, metalness: 0.1 });
  const fleets = {
    airliner: new InstancedFleet(buildAirliner(), acMat, 40, { castShadow: shadows, name: 'ambient-airliners' }),
    regional: new InstancedFleet(buildRegional(), acMat, 16, { castShadow: shadows, name: 'ambient-regionals' }),
    ga: new InstancedFleet(buildGA(), acMat, 6, { castShadow: shadows, name: 'ambient-ga' }),
    heli: new InstancedFleet(buildHeli(), acMat, 4, { castShadow: shadows, name: 'ambient-helis' }),
  };
  const boatMat = createVehicleMaterial({ roughness: 0.62, metalness: 0.02, windowColor: 0xffd9a8 });
  const boatCounts = { ferry: 0, sailboat: 0, container: 0, tug: 0 };
  for (const m of boats.members) boatCounts[BOAT_MODEL[m.type]]++;
  const boatFleets = {
    ferry: new InstancedFleet(buildFerry(), boatMat, boatCounts.ferry + 2, { name: 'ambient-ferries' }),
    sailboat: new InstancedFleet(buildSailboat(), boatMat, boatCounts.sailboat + 2, { name: 'ambient-sailboats' }),
    container: new InstancedFleet(buildContainerShip(), boatMat, boatCounts.container + 1, { name: 'ambient-ships' }),
    tug: new InstancedFleet(buildTug(), boatMat, boatCounts.tug + 1, { name: 'ambient-tugs' }),
  };
  const birdMat = createVehicleMaterial({ lambert: true });
  const birdFleet = new InstancedFleet(buildGull(), birdMat, birds.total, { name: 'ambient-gulls' });
  const fogUniforms = ctx.env?.fogUniforms ?? null;
  const lights = createLightSprites({ capacity: 1200, fogUniforms });
  const wakes = createWakes({ capacity: boats.members.length, fogUniforms });
  for (const f of Object.values(fleets)) root.add(f.mesh);
  for (const f of Object.values(boatFleets)) root.add(f.mesh);
  root.add(birdFleet.mesh, lights.points, wakes.mesh);
  const vehicleUniforms = [acMat.uniforms, boatMat.uniforms, birdMat.uniforms];

  // --- road traffic (GPU) ------------------------------------------------------------------------------
  let traffic = null;
  let trafficData = null; // { pack, alloc } for the CPU mirror (debug)
  let trafficStats = { paths: 0, vehicles: 0, texels: 0, buildMs: 0 };
  const terrain = ctx.world?.terrain ?? null;
  const getHeight = terrain ? (x, z) => terrain.getHeight(x, z) : () => 0;
  const isWater = terrain?.isWater ? (x, z) => terrain.isWater(x, z) : () => false;
  const _c = new THREE.Color();
  function buildTraffic() {
    const t0 = performance.now();
    const bp = ctx.landmarks?.bridgePaths ?? (opts.fallbackBridges ? fallbackBridgePaths() : null);
    const R = opts.roads ?? ctx.city?.roads ?? null;
    const paths = splitLongPaths([...bridgeLanePaths(bp), ...roadDataPaths(R, { getHeight, isWater })]);
    if (!paths.length) return false;
    const pack = packPaths(paths, { getHeight: terrain ? getHeight : null });
    const budget = VEHICLE_BUDGET[settings.quality] ?? 3000;
    const alloc = createVehicleSelector(pack, { budget, seed: seed + 11, srgbToLinear: (v) => _c.setRGB(v, v, v, THREE.SRGBColorSpace).r });
    const p0 = ctx.aircraft?.state?.position ?? ctx.camera?.position;
    alloc.update(p0?.x ?? 0, p0?.z ?? 0, true);
    traffic?.dispose();
    if (traffic) root.remove(traffic.group);
    traffic = createTrafficRenderer({ pack, alloc, fogUniforms });
    trafficData = { pack, alloc };
    root.add(traffic.group);
    trafficStats = { paths: pack.entries.length, vehicles: alloc.count, texels: pack.width * pack.height, buildMs: Math.round(performance.now() - t0) };
    return true;
  }
  let disposed = false;
  buildTraffic();
  // No city system (failed / sandbox)? Load the roads data ourselves, without blocking init.
  if (!opts.roads && !ctx.city?.roads && ctx.data?.binary && !opts.fallbackBridges) {
    loadRoadsFallback(ctx)
      .then((R) => {
        if (R && !disposed) {
          opts.roads = R;
          buildTraffic();
        }
      })
      .catch((err) => console.warn('[ambient] roads data unavailable', err?.message ?? err));
  }

  // --- ctx.ambient (read by the map and audio) -----------------------------------------------------------
  const acPool = [];
  for (let i = 0; i < 64; i++) acPool.push({ id: 0, x: 0, y: 0, z: 0, heading: 0, pitch: 0, roll: 0, type: 'airliner', callsign: '', airline: '', speed: 0, vs: 0, altitude: 0, onGround: false, phase: '', runway: '', runwayId: '', airport: '', thrust: 0, gear: 1 });
  const boatPool = boats.boats.map(() => ({ id: 0, x: 0, y: 0, z: 0, heading: 0, type: 'ferry', name: '', speed: 0, length: 0 }));
  const api = {
    aircraft: [],
    boats: [],
    enabled: settings.traffic !== false,
    time: opts.startTime ?? 0,
    root,
    runways,
    stats() {
      return {
        aircraft: flights.count,
        boats: boats.count,
        vehicles: traffic ? traffic.count : 0,
        lights: lights.count,
        birds: birdFleet.n,
        traffic: trafficStats,
        flightEvents: { ...flights.stats },
        drawCalls: countDrawCalls(),
      };
    },
    debug: {
      flights,
      boats,
      birds,
      /** Jumps the ambient clock (flights are a pure function of time; memoised decisions reset). */
      setTime(T) {
        api.time = T;
        for (const st of flights.streams) for (const s of st.ring) s.k = -2147483648;
      },
      rebuildTraffic: buildTraffic,
      /** CPU mirror of the GPU road traffic: vehicles within `r` m of (x, z) right now (debug / tests). */
      vehiclesNear(x, z, r = 300) {
        if (!trafficData) return [];
        const out = [];
        const o = {};
        const density = roadDensity(ctx.env?.timeOfDay ?? settings.timeOfDay ?? 12);
        for (let i = 0; i < trafficData.alloc.count; i++) {
          vehicleAt(trafficData.pack, trafficData.alloc, i, drive, o);
          if (!o.visible || trafficData.alloc.car[i * 4 + 3] > density) continue;
          if (Math.hypot(o.x - x, o.z - z) < r) out.push({ i, x: +o.x.toFixed(1), y: +o.y.toFixed(2), z: +o.z.toFixed(1) });
        }
        return out;
      },
    },
  };
  ctx.ambient = api;

  function countDrawCalls() {
    let n = 0;
    root.traverse((o) => {
      if ((o.isMesh || o.isPoints) && o.visible && o.parent?.visible !== false) n++;
    });
    return n;
  }

  // --- obstacle provider (cheap spheres; only when enabled) -----------------------------------------------
  const obstacle = {
    name: 'ambient',
    test(x, y, z, r) {
      if (!api.enabled) return null;
      const F = flights.flights;
      for (let i = 0; i < flights.count; i++) {
        const f = F[i];
        if (f.fade < 0.5) continue;
        const R = (OBSTACLE_R[f.type] ?? 15) + r;
        const dy = y - (f.y + 3 * f.scale);
        if (dy > R || dy < -R) continue;
        const dx = x - f.x;
        const dz = z - f.z;
        if (dx * dx + dy * dy + dz * dz < R * R) return { name: 'ambient-aircraft', label: f.callsign };
      }
      if (y - r > 60) return null;
      const B = boats.boats;
      for (let i = 0; i < boats.count; i++) {
        const b = B[i];
        const half = b.length * 0.5 * BOAT_SCALE[b.type];
        const dx = x - b.x;
        const dz = z - b.z;
        if (dx * dx + dz * dz > (half + r + 20) * (half + r + 20)) continue;
        // capsule along the hull, up to the superstructure / mast height
        const h = b.heading * DEG;
        const ux = Math.sin(h);
        const uz = -Math.cos(h);
        const along = Math.max(-half, Math.min(half, dx * ux + dz * uz));
        const px = dx - ux * along;
        const pz = dz - uz * along;
        const rad = b.type === 'sailboat' ? 2 : b.beam * 0.5 * BOAT_SCALE[b.type];
        const top = b.type === 'container' ? 45 : b.type === 'sailboat' ? 14 : 10;
        if (px * px + pz * pz < (rad + r) * (rad + r) && y - r < top) return { name: 'ambient-boat', label: b.name };
      }
      return null;
    },
  };
  const removeObstacle = ctx.world?.addObstacle ? ctx.world.addObstacle(obstacle) : null;

  // --- settings --------------------------------------------------------------------------------------------
  const offSettings = ctx.bus?.on?.('settings:changed', ({ key, value }) => {
    if (key === 'traffic') setEnabled(value !== false);
    if (key === 'wind') boats.setWind(value?.fromDeg ?? 280);
    if (key === 'quality' && traffic) buildTraffic();
  });
  function setEnabled(on) {
    api.enabled = on;
    root.visible = on;
    if (!on) {
      api.aircraft.length = 0;
      api.boats.length = 0;
    }
  }
  setEnabled(settings.traffic !== false);

  // --- per-frame -------------------------------------------------------------------------------------------
  const v = new THREE.Vector3();
  const d = new THREE.Vector3();
  const bufSize = new THREE.Vector2();
  let drive = 0;

  function lightScale() {
    const cam = ctx.camera;
    const r = ctx.renderer;
    let h = 540;
    if (r?.getDrawingBufferSize) h = r.getDrawingBufferSize(bufSize).y;
    const fov = cam?.fov ?? 60;
    return h / (2 * Math.tan((fov * Math.PI) / 360));
  }

  function addBodyLights(list, m, s, fade, night, T, seedN, active, landOn) {
    const me = m.elements;
    for (let k = 0; k < list.length; k++) {
      const L = list[k];
      const kind = L.kind;
      let I;
      switch (kind) {
        case 'navL':
        case 'navR':
        case 'tail':
          I = 0.35 + 2.6 * night;
          break;
        case 'strobe': {
          if (!active) continue;
          const t = (T + seedN * 0.37 + (L.phase ?? 0)) % 1.3;
          const f1 = Math.exp(-(((t - 0.03) / 0.018) ** 2));
          const f2 = Math.exp(-(((t - 0.17) / 0.018) ** 2));
          I = (f1 + f2) * (7 + 9 * night);
          break;
        }
        case 'beacon': {
          const t = (T + seedN * 0.53 + (L.phase ?? 0)) % 1.05;
          I = Math.exp(-(((t - 0.06) / 0.04) ** 2)) * (1.8 + 3.5 * night);
          break;
        }
        case 'land':
          I = landOn * (2.2 + 9 * night);
          break;
        case 'taxi':
          I = landOn > 0.1 && active ? 0.6 + 2.5 * night : 0;
          break;
        case 'mast':
        case 'port':
        case 'stbd':
        case 'stern':
          I = 2.6 * night;
          break;
        case 'deck':
          I = 1.6 * night;
          break;
        default:
          I = 0;
      }
      I *= fade;
      if (I < 0.01) continue;
      v.set(L.p[0], L.p[1], L.p[2]).applyMatrix4(m);
      const c = LIGHT_COLORS[kind];
      const cone = LIGHT_CONE[kind];
      if (L.dir && cone !== undefined) {
        d.set(me[0] * L.dir[0] + me[4] * L.dir[1] + me[8] * L.dir[2], me[1] * L.dir[0] + me[5] * L.dir[1] + me[9] * L.dir[2], me[2] * L.dir[0] + me[6] * L.dir[1] + me[10] * L.dir[2]).normalize();
        lights.add(v.x, v.y, v.z, c[0] * I, c[1] * I, c[2] * I, LIGHT_SIZE[kind] * s, d.x, d.y, d.z, cone);
      } else {
        lights.add(v.x, v.y, v.z, c[0] * I, c[1] * I, c[2] * I, LIGHT_SIZE[kind] * s);
      }
    }
  }

  const sampleBoat = [];
  for (let i = 0; i < boats.members.length; i++) sampleBoat.push((T, out) => boats.sampleMember(i, T, out));

  function update(dt) {
    if (!api.enabled) return;
    if (!ctx.manual) flights.prebuild(1.5); // remaining flight tracks, time-sliced (≈ 5 ms each)
    const T = (api.time += dt);
    const hour = ctx.env?.timeOfDay ?? settings.timeOfDay ?? 12;
    const night = ctx.env?.nightFactor ?? nightFromHour(hour);
    readPlayer(ctx.aircraft?.state, player);
    flights.update(T, player, hour);
    boats.update(T);
    for (let i = 0; i < vehicleUniforms.length; i++) {
      const u = vehicleUniforms[i];
      u.uTime.value = T % 3600;
      u.uNight.value = night;
    }
    lights.begin();

    // aircraft
    for (const k in fleets) fleets[k].begin();
    const F = flights.flights;
    for (let i = 0; i < flights.count; i++) {
      const f = F[i];
      const fleet = fleets[f.model];
      if (!fleet || f.fade <= 0.001) continue;
      const hex = f.type === 'ga' || f.type === 'heli' ? GA_COLORS[f.livery % GA_COLORS.length] : AIRLINE_COLORS[f.livery % AIRLINE_COLORS.length];
      const m = fleet.add(f.x, f.y, f.z, f.heading, f.pitch, f.roll, f.scale, f.gear, f.flaps, f.fade, (f.seed % 628) * 0.01, hex);
      if (!m) continue;
      const active = f.phase !== 'taxi' && f.phase !== 'lineup';
      addBodyLights(AIRCRAFT_LIGHTS[f.model], m, f.scale, f.fade, night, T, f.seed, active, f.land);
    }
    for (const k in fleets) fleets[k].end();

    // boats + wakes
    const camP = ctx.camera?.position;
    const camX = camP ? camP.x : 0;
    const camZ = camP ? camP.z : 0;
    for (const k in boatFleets) boatFleets[k].begin();
    wakes.begin();
    const B = boats.boats;
    const foamLight = 1 - 0.85 * night;
    for (let i = 0; i < boats.count; i++) {
      const b = B[i];
      const model = BOAT_MODEL[b.type];
      const cols = BOAT_COLORS[b.type];
      const m = boatFleets[model].add(b.x, b.y, b.z, b.heading, b.pitch, b.roll, BOAT_SCALE[b.type], 1, 0, b.fade, b.sail * DEG, cols[b.livery % cols.length]);
      if (m && night > 0.02) addBodyLights(BOAT_LIGHTS[model], m, BOAT_SCALE[b.type], b.fade, night, T, b.seed, true, 0);
      if (b.speed > 0.3) {
        const R = WAKE_PARAMS[b.type]?.range ?? 6000;
        const dx = b.x - camX;
        const dz = b.z - camZ;
        if (dx * dx + dz * dz < R * R) wakes.add(b, sampleBoat[i], T, foamLight, i);
      }
    }
    for (const k in boatFleets) boatFleets[k].end();
    wakes.end(T);

    // birds near the camera
    const cam = ctx.camera?.position;
    if (cam) birds.update(T, cam.x, cam.y, cam.z, birdFleet);

    lights.end();
    const scale = lightScale();
    lights.material.uniforms.uScale.value = scale;

    // road traffic: follow the camera (re-selects only after it moved ~500 m)
    if (traffic) {
      if (cam && trafficData.alloc.update(cam.x, cam.z)) {
        traffic.refresh();
        trafficStats.vehicles = trafficData.alloc.count;
      }
      drive += dt * roadSpeedFactor(hour);
      traffic.update(drive, roadDensity(hour), night, scale);
    }

    // ctx.ambient lists (pooled objects, no allocation)
    const A = api.aircraft;
    A.length = 0;
    for (let i = 0; i < flights.count && i < acPool.length; i++) {
      const f = F[i];
      if (f.fade < 0.05) continue;
      const o = acPool[A.length];
      o.id = f.id;
      o.x = f.x;
      o.y = f.y;
      o.z = f.z;
      o.heading = f.heading;
      o.type = f.type;
      o.callsign = f.callsign;
      o.airline = f.airline;
      o.speed = f.speed;
      o.vs = f.vs;
      o.altitude = f.y;
      o.onGround = f.onGround;
      o.phase = f.phase;
      o.runway = f.runway;
      o.runwayId = f.runwayId;
      o.airport = f.airport;
      o.thrust = f.thrust;
      o.pitch = f.pitch;
      o.roll = f.roll;
      o.gear = f.gear;
      A.push(o);
    }
    const BB = api.boats;
    BB.length = 0;
    for (let i = 0; i < boats.count; i++) {
      const b = B[i];
      const o = boatPool[i];
      o.id = b.id;
      o.x = b.x;
      o.y = b.y;
      o.z = b.z;
      o.heading = b.heading;
      o.type = b.type;
      o.name = b.name;
      o.speed = b.speed;
      o.length = b.length * BOAT_SCALE[b.type];
      BB.push(o);
    }
  }

  return {
    api,
    root,
    update,
    dispose() {
      disposed = true;
      offSettings?.();
      removeObstacle?.();
      traffic?.dispose();
      ctx.scene?.remove(root);
    },
  };
}

// The data agent's roads loader, if present (import.meta.glob keeps this module loadable without it).
const ROAD_LOADERS = import.meta.glob('../data/roads.js');
async function loadRoadsFallback(ctx) {
  const load = ROAD_LOADERS['../data/roads.js'];
  if (!load) return null;
  const mod = await load();
  const fn = mod.loadRoads ?? mod.default;
  if (typeof fn !== 'function') return null;
  return fn(await ctx.data.binary('roads.bin'));
}

/** System entry (CONTRACTS.md): inits after landmarks, before the player's aircraft visuals. */
export async function init(ctx) {
  ctx.bus?.emit('loading:progress', { label: 'Ambient traffic…', fraction: 0 });
  const params = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
  const seed = params?.has('ambientSeed') ? Number(params.get('ambientSeed')) || 1 : 1;
  const amb = createAmbient(ctx, { seed });
  // one update at t = 0 so everything is in place on the first rendered frame (pause-safe: dt = 0)
  amb.update(0);
  ctx.bus?.emit('loading:progress', { label: 'Ambient traffic', fraction: 1 });
  return { update: (dt) => amb.update(dt) };
}

export { FLIGHT_TYPES };
