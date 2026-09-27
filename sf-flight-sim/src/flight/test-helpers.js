// Shared fixtures for the flight-model tests (not a test file itself): a flat mock world with a
// long paved runway, grass, the Bay / Pacific water and one obstacle, plus scripted pilots.
import { World } from '../core/world.js';
import { EventBus } from '../core/bus.js';
import { KT } from '../core/geo.js';
import { AIRCRAFT } from './aircraft-configs.js';
import { createFlightSim } from './sim.js';

/** Runway along heading 000 (north = −Z), centreline x = 0. */
export const RUNWAY = Object.freeze({ x: 0, zSouth: 2500, zNorth: -3500, width: 60, height: 3.0 });
export const GRASS_HEIGHT = 2.9;
export const WATER_X = -6000; // water west of this (Bay; Pacific west of −14 km)
export const TOWER = Object.freeze({ x: 400, z: -9000, r: 25, top: 400, label: 'Test Tower', name: 'tower' });

export function createMockWorld() {
  const world = new World();
  world.terrain = {
    getHeight: (x) => (x < WATER_X ? -12 : GRASS_HEIGHT),
    isWater: (x) => x < WATER_X,
    bounds: { minX: -30000, maxX: 30000, minZ: -30000, maxZ: 30000 },
  };
  const rw = { height: RUNWAY.height, type: 'runway', friction: 0.8 };
  world.addSurface({
    name: 'test-runway',
    sample: (x, z) =>
      Math.abs(x - RUNWAY.x) <= RUNWAY.width / 2 && z <= RUNWAY.zSouth && z >= RUNWAY.zNorth ? rw : null,
  });
  const hit = { name: TOWER.name, label: TOWER.label };
  world.addObstacle({
    name: 'tower',
    test: (x, y, z, r) => {
      const dx = x - TOWER.x;
      const dz = z - TOWER.z;
      const rr = TOWER.r + r;
      return dx * dx + dz * dz < rr * rr && y - r < TOWER.top ? hit : null;
    },
  });
  return world;
}

export const RUNWAY_SPAWN = Object.freeze({
  id: 'test-rwy', x: 0, z: 2300, alt: RUNWAY.height, heading: 0, onGround: true, speed: 0, flaps: 1, gearDown: true, throttle: 0,
});

export function airSpawn(over = {}) {
  return { id: 'test-air', x: 0, z: 0, alt: 600, heading: 0, onGround: false, speed: 100 * KT, flaps: 0, gearDown: false, throttle: 0.5, ...over };
}

export function neutralControls(state) {
  return {
    pitch: 0, roll: 0, yaw: 0, throttle: state?.throttle ?? 0, brake: 0,
    flapsDetent: state?.flapsDetent ?? 0, gearDown: state?.gearDown ?? true, parkingBrake: false, speedbrake: 0, lightsOn: true, trim: 0,
  };
}

/** Creates a sim on the mock world. settings: { wind: {speedKt, fromDeg}, flightAssist }. */
export function makeSim(id, { wind = { speedKt: 0, fromDeg: 270 }, flightAssist = true, spawn = RUNWAY_SPAWN } = {}) {
  const world = createMockWorld();
  const bus = new EventBus();
  const settings = { wind, flightAssist, invertPitch: false };
  const events = [];
  for (const t of ['aircraft:touchdown', 'aircraft:gear', 'aircraft:flaps', 'aircraft:stall']) bus.on(t, (p) => events.push({ t, ...p }));
  const sim = createFlightSim({ config: AIRCRAFT[id], world, bus, settings });
  sim.reset(spawn);
  const controls = neutralControls(sim.state);
  return { sim, world, bus, settings, events, controls, config: AIRCRAFT[id] };
}

/** Runs `seconds` of simulation at fixed dt; onFrame(state, t) may steer and return true to stop. */
export function run(sim, controls, seconds, onFrame, dt = 1 / 60) {
  const n = Math.round(seconds / dt);
  for (let i = 0; i < n; i++) {
    if (onFrame && onFrame(sim.state, i * dt) === true) return i * dt;
    sim.update(dt, controls);
    if (sim.state.crashed) return i * dt;
  }
  return seconds;
}

/**
 * Scripted take-off with throttle + pitch only (no rudder): full power, rotate at Vr to a target
 * pitch attitude, release (assist holds it). Returns lift-off distance / IAS (at the first moment all
 * wheels leave the ground for good) and the max centreline error up to lift-off.
 */
export function scriptedTakeoff(ctx, { rotatePitch, maxTime = 90 } = {}) {
  const { sim, controls, config } = ctx;
  const s = sim.state;
  const x0 = s.position.x;
  const z0 = s.position.z;
  controls.throttle = 1;
  const vr = config.vSpeeds.vr * KT;
  const target = rotatePitch ?? { c172: 8, b737: 8.5, fa18: 11 }[config.id] ?? 8;
  let liftoff = null;
  let cand = null;
  let maxLateral = 0;
  let maxPitchGround = -99;
  let d35 = null;
  run(sim, controls, maxTime, (st, t) => {
    if (d35 == null && st.altitudeAGL > 35 * 0.3048) d35 = Math.hypot(st.position.x - x0, st.position.z - z0);
    if (!liftoff) maxLateral = Math.max(maxLateral, Math.abs(st.position.x - x0));
    controls.pitch = st.ias >= vr && st.pitch < target && !liftoff ? 1 : 0;
    if (st.onGround) {
      cand = null;
      maxPitchGround = Math.max(maxPitchGround, st.pitch);
    } else if (!liftoff) {
      cand ??= { t, dist: Math.hypot(st.position.x - x0, st.position.z - z0), ias: st.ias / KT, lateral: maxLateral };
      if (t - cand.t > 1) liftoff = cand;
    }
    return !!liftoff && d35 != null && t > liftoff.t + 5;
  });
  return { liftoff, distance35ft: d35, maxLateral, maxPitchGround, crashed: s.crashed, crashReason: s.crashReason, scraped: false };
}

/**
 * Flies a trimmed aircraft (assist on) down to the runway holding a target sink rate with a simple
 * flight-path pilot (pitch = rate command), speed on the throttle, idle below 5 m; then brakes to a
 * stop. Returns the touchdown event and the outcome.
 */
export function scriptedLanding(ctx, { vsTarget = -0.762, brakeAfter = 2 } = {}) {
  const { sim, controls, config, bus } = ctx;
  const s = sim.state;
  const vref = config.vSpeeds.vref * KT;
  let tdEvent = null;
  const off = bus.on('aircraft:touchdown', (e) => (tdEvent ??= { ...e }));
  let td = null;
  let thrI = s.throttle;
  run(sim, controls, 180, (st, t) => {
    if (!td) {
      const V = Math.max(st.airspeed, 20);
      const gamma = st.verticalSpeed / V;
      const flare = st.altitudeAGL < 2;
      // exponential flare: the commanded sink shrinks with height (never steeper than vsTarget)
      const vsCmd = Math.max(vsTarget, -(0.1 * st.altitudeAGL + 0.3));
      controls.pitch = Math.max(-1, Math.min(1, (2.5 * ((vsTarget < -1.5 ? vsTarget : vsCmd) / V - gamma)) / config.laws.qMax));
      if (flare) controls.throttle = Math.max(0, controls.throttle - 0.5 / 60);
      else {
        thrI = Math.max(0, Math.min(1, thrI + (0.02 * (vref - st.ias)) / 60));
        controls.throttle = Math.max(0, Math.min(1, thrI + 0.05 * (vref - st.ias)));
      }
      if (st.onGround) td = { t, vs: st.verticalSpeed, ias: st.ias / KT, pitch: st.pitch };
    } else {
      controls.pitch = 0;
      controls.throttle = 0;
      controls.brake = t > td.t + brakeAfter ? 1 : 0;
      if (st.groundSpeed < 0.2 && t > td.t + 5) return true;
    }
    return false;
  });
  off();
  return { td, tdEvent, crashed: s.crashed, crashReason: s.crashReason, stoppedOn: s.groundType };
}
