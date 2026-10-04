// Shared helpers for the flight-model unit tests and experiments (not used by the app).
import { createFlightSim } from '../sim.js';
import { AIRCRAFT } from '../aircraft-configs.js';
import { createMockWorld, createRecordingBus } from './mock-world.js';

export const KT = 0.514444;
export const FPM = 0.00508;
export const DEG = Math.PI / 180;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/** Neutral controls object (what createInput publishes). */
export function neutralControls(over = {}) {
  return { pitch: 0, roll: 0, yaw: 0, throttle: 0, brake: 0, flapsDetent: 0, gearDown: true, parkingBrake: false, speedbrake: 0, lightsOn: true, trim: 0, ...over };
}

/**
 * Creates a sim on the mock world. opts: { world, wind {speedKt, fromDeg}, assist, runwayHeading }
 * Returns { sim, state, world, bus, settings, cfg }.
 */
export function makeSim(id, { world, wind = { speedKt: 0, fromDeg: 0 }, assist = true, runwayHeading = 284, tower } = {}) {
  world ??= createMockWorld({ runwayHeading, ...(tower !== undefined ? { tower } : {}) });
  const bus = createRecordingBus();
  const settings = { flightAssist: assist, wind };
  const cfg = AIRCRAFT[id];
  const sim = createFlightSim({ config: cfg, world, bus, settings });
  return { sim, state: sim.state, world, bus, settings, cfg };
}

/** Spawn lined up on the mock runway, `inset` m from its start. */
export function runwaySpawn(world, inset = 45, extra = {}) {
  const r = world.runway;
  return { id: 'test-rwy', x: r.dir.x * inset, z: r.dir.z * inset, alt: r.elevation, heading: r.heading, onGround: true, speed: 0, flaps: 1, gearDown: true, throttle: 0, ...extra };
}

/** Lateral offset (m, + = right) of a world point from the mock runway centreline. */
export function crossTrack(world, x, z) {
  const r = world.runway;
  return x * -r.dir.z + z * r.dir.x;
}

/** Distance along the runway centreline from its start. */
export function alongTrack(world, x, z) {
  const r = world.runway;
  return x * r.dir.x + z * r.dir.z;
}

/**
 * Throttle + pitch-only take-off: full power, rotate at Vr toward `targetPitch`, no rudder, no roll.
 * Returns { liftoff {t, dist, ias}, maxOff, crashed, reason, state }.
 */
export function takeoff(h, { targetPitch = 10, seconds = 150, untilAGL = 150, flaps = 1, rotateAt } = {}) {
  const { sim, state: st, world, cfg } = h;
  sim.reset(runwaySpawn(world, 45, { flaps }));
  const c = neutralControls({ throttle: 1, flapsDetent: st.flapsDetent, gearDown: true });
  const vr = (rotateAt ?? cfg.vSpeeds.vr) * KT;
  const a0 = alongTrack(world, st.position.x, st.position.z);
  let liftoff = null;
  let maxOff = 0;
  let t = 0;
  const dt = 1 / 60;
  for (; t < seconds; t += dt) {
    if (st.ias > vr) c.pitch = clamp((targetPitch - st.pitch) * 0.1 - st.angularVelocity.x * 0.4, -1, 1);
    if (!st.onGround && !liftoff) liftoff = { t, dist: alongTrack(world, st.position.x, st.position.z) - a0, ias: st.ias / KT };
    if (st.onGround || st.altitudeAGL < 5) maxOff = Math.max(maxOff, Math.abs(crossTrack(world, st.position.x, st.position.z)));
    if (liftoff && st.altitudeAGL > 30) c.gearDown = false;
    sim.update(dt, c);
    if (st.crashed || st.altitudeAGL > untilAGL) break;
  }
  return { liftoff, maxOff, crashed: st.crashed, reason: st.crashReason, t };
}

/** Runs the sim for `seconds` at 60 Hz, calling fn(t, controls) before every frame. */
export function run(h, seconds, c, fn, dt = 1 / 60) {
  const { sim, state } = h;
  let t = 0;
  for (; t < seconds - 1e-9; t += dt) {
    fn?.(t, c);
    sim.update(dt, c);
    if (state.crashed) break;
  }
  return t;
}
