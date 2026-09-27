// Browser-free test harness for the flight model: fake engine (flat world at 4 m MSL with a
// paved runway strip, optional wind/turbulence), manager creation and scripted runs.
import * as THREE from 'three';
import { Emitter } from '../../src/core/events.js';
import { AircraftManager } from '../../src/aircraft/index.js';

export const KT = 0.514444, FT = 0.3048, FPM = 0.00508, DEG = Math.PI / 180;

export function makeWorld({ elev = 4, runwayHalfWidth = 30, grass = false } = {}) {
  return {
    surfaces: [],
    getTerrainHeight() { return elev; },
    isWater() { return false; },
    getGround(x, z, refY = Infinity, out = { normal: new THREE.Vector3() }) {
      out.normal = out.normal || new THREE.Vector3();
      out.height = elev; out.normal.set(0, 1, 0); out.water = false;
      const onRwy = !grass && Math.abs(x) < runwayHalfWidth;
      out.type = onRwy ? 'runway' : 'ground'; out.friction = onRwy ? 0.8 : 0.55; out.name = onRwy ? 'rwy' : 'terrain';
      return out;
    },
    collideSphere() { return null; },
  };
}

export function makeEngine({ wind = [0, 0, 0], turbulence = 0, world } = {}) {
  const env = { wind: new THREE.Vector3(...wind), weather: { turbulence } };
  return {
    events: new Emitter(), env, world: world || makeWorld(), settings: { get: () => undefined },
    time: { alpha: 1, paused: false }, input: null, scene: null, params: {},
  };
}

export function makeManager(engine) { return new AircraftManager(engine, null); }

export function groundSpawn(heading = 0, flaps = 0.33) {
  return { id: 'test-ground', position: new THREE.Vector3(0, 4, 0), heading, onGround: true, speed: 0, config: { flaps, gear: 1, throttle: 0, brakes: 1 } };
}
export function airSpawn(altM, kt, heading = 0, flaps = 0, gear = 0, id = 'test-air') {
  return { id, position: new THREE.Vector3(0, altM, 0), altitude: altM, heading, onGround: false, speed: kt * KT, config: { flaps, gear, throttle: 0.5, brakes: 0 } };
}

/** Run `seconds` of fixed steps; cb(t, pl) may return 'stop'. */
export function run(mgr, seconds, cb) {
  const dt = 1 / 120, n = Math.round(seconds / dt);
  const pl = mgr.player;
  for (let i = 0; i < n; i++) {
    const t = i * dt;
    if (cb && cb(t, pl) === 'stop') return t;
    mgr.fixedUpdate(dt);
    if (pl.state.crashed) return t;
  }
  return seconds;
}

/** Use the autopilot plumbing to fly a custom flight-path / bank command. */
export function customAP(pl, fn) {
  const ap = pl.autopilot;
  ap.on = true;
  ap.update = (dt, st) => { const r = fn(st) || {}; ap.phiCmd = (r.phi ?? 0) * DEG; ap.gammaCmd = (r.gamma ?? 0) * DEG; };
}
export function releaseAP(pl) { pl.autopilot.on = false; }

/** Pilot stick helper (bypasses keyboard processing). */
export function stick(pl, { pitch, roll, yaw, throttle, brakes } = {}) {
  const p = pl.pilot;
  if (pitch !== undefined) { p.pitch = pitch; p.pitchHeld = Math.abs(pitch) > 0.001; }
  if (roll !== undefined) { p.roll = roll; p.rollHeld = Math.abs(roll) > 0.001; }
  if (yaw !== undefined) { p.yaw = yaw; p.yawHeld = Math.abs(yaw) > 0.001; }
  if (throttle !== undefined) p.throttle = throttle;
  if (brakes !== undefined) p.brakes = brakes;
}

export const fmt = (v, d = 1) => (Number.isFinite(v) ? v.toFixed(d) : String(v));
