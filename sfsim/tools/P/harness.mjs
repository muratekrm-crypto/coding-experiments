// Shared Node harness for agent P's headless flight tests: loads fdm/jsbsim.wasm + the aircraft bundles,
// provides a flat test world (3 km runway + grass + optional water) and simple "pilot" helpers.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { loadJSBSimModule } from '../../src/aircraft/fdm/jsbsim.js';
import { FlightModel } from '../../src/aircraft/fdm/flightmodel.js';
import { FDM_CONFIGS } from '../../src/aircraft/fdm/configs.js';
import { KT, FT, FPM, dirOfHeading } from '../../src/core/geo.js';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export { THREE, KT, FT, FPM, FDM_CONFIGS };
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

let modPromise = null;
/** JSBSim module: WebAssembly build, or the pure-JS build when FDM=js is set in the environment. */
export function loadModule(logs = []) {
  if (!modPromise) {
    const onLog = (l, t) => { logs.push([l, t]); if (l >= 4) console.log('[jsbsim]', t.trim()); };
    if (process.env.FDM === 'js') {
      modPromise = import(pathToFileURL(path.join(ROOT, 'fdm/jsbsim-asm.js')).href).then((m) => loadJSBSimModule({ factory: m.default, onLog }));
    } else {
      const wasmBytes = fs.readFileSync(path.join(ROOT, 'fdm/jsbsim.wasm'));
      modPromise = loadJSBSimModule({ wasmBytes, onLog });
    }
  }
  return modPromise;
}
export function loadBundle(id) {
  const index = JSON.parse(fs.readFileSync(path.join(ROOT, 'fdm/aircraft.json'), 'utf8'));
  return JSON.parse(fs.readFileSync(path.join(ROOT, index.aircraft[id].file), 'utf8'));
}

/**
 * Flat test world: elevation `elev` (m), a runway (width 60 m, length 3000 m) starting at the origin along heading `hdg`,
 * grass elsewhere, and water beyond `waterBeyond` m from the origin (optional).
 */
export function makeWorld({ elev = 3, hdg = 0, length = 3000, width = 60, waterBeyond = Infinity, colliders = [] } = {}) {
  const d = dirOfHeading(hdg);
  const n = new THREE.Vector3(0, 1, 0);
  return {
    runway: { x0: 0, z0: 0, dir: d, length, width, hdg, elev },
    getGround(x, z, refY, out = { normal: new THREE.Vector3() }) {
      const along = x * d.x + z * d.z, across = -x * d.z + z * d.x;
      out.normal = out.normal || new THREE.Vector3(); out.normal.copy(n);
      if (Math.hypot(x, z) > waterBeyond) { out.height = 0; out.type = 'water'; out.water = true; out.friction = 0.05; out.name = 'water'; return out; }
      out.height = elev; out.water = false;
      if (along >= -60 && along <= length && Math.abs(across) <= width / 2) { out.type = 'runway'; out.friction = 0.8; out.name = 'rwy'; }
      else { out.type = 'ground'; out.friction = 0.55; out.name = 'terrain'; }
      return out;
    },
    collideSphere(c, r) {
      for (const o of colliders) if (c.distanceTo(o.center) < r + o.radius) return { name: o.name };
      return null;
    },
  };
}

export async function makeAircraft(id, world, opts = {}) {
  const mod = await loadModule();
  const fm = new FlightModel(mod, id, loadBundle(id), world, opts);
  return fm;
}

/** Runway spawn like core/spawns.js (30 m past the threshold, on the centreline). */
export function runwaySpawn(world, { back = 30, flaps = 0.33 } = {}) {
  const r = world.runway;
  return { id: 'test-rwy', position: new THREE.Vector3(r.dir.x * back, r.elev, r.dir.z * back), heading: r.hdg, onGround: true, speed: 0,
    config: { flaps, gear: 1, throttle: 0, brakes: 1 } };
}
export function airSpawn({ x = 0, z = 0, altFt = 3000, hdg = 0, kt = 100, flaps = 0, gear = 0, throttle = 0.65 } = {}) {
  return { id: 'test-air', position: new THREE.Vector3(x, altFt * FT, z), heading: hdg, onGround: false, speed: kt * KT, altitude: altFt * FT,
    config: { flaps, gear, throttle, brakes: 0 } };
}

/** Position along / across the runway axis (m) */
export function runwayCoords(world, p) {
  const d = world.runway.dir;
  return { along: p.x * d.x + p.z * d.z, across: -p.x * d.z + p.z * d.x };
}

/**
 * A small autopilot-like "test pilot" working directly on fm.cmd (bypasses the keyboard layer):
 * holds pitch attitude / bank / heading with PD loops.
 */
export class TestPilot {
  constructor(fm) { this.fm = fm; this.iPitch = 0; this.iBank = 0; }
  q() { return this.fm.fdm.getH(this.fm.h.q) * 180 / Math.PI; }
  p() { return this.fm.fdm.getH(this.fm.h.p) * 180 / Math.PI; }
  pitchTo(theta, dt, k = {}) {
    const s = this.fm.state, kp = k.kp ?? 0.06, kd = k.kd ?? 0.05, ki = k.ki ?? 0.02;
    const e = theta - s.pitch;
    if (this.fm.cfg.fbw && !s.onGround) {                   // C*-type laws integrate the stick themselves: P-D only
      this.fm.cmd.pitch = clamp(e * 0.05 - this.q() * 0.03, -1, 1);
      return;
    }
    this.iPitch = clamp(this.iPitch + e * dt * ki, -0.5, 0.5);
    this.fm.cmd.pitch = clamp(e * kp - this.q() * kd + this.iPitch, -1, 1);
  }
  /** Hold a vertical speed (m/s): FBW -> stick is a g demand; conventional -> pitch attitude loop. */
  vsTo(vsT, dt) {
    const s = this.fm.state;
    if (this.fm.cfg.fbw) { this.fm.cmd.pitch = clamp((vsT - s.verticalSpeed) * 0.025 - this.q() * 0.01, -0.6, 0.6); return; }
    this.pitchTo(s.pitch + clamp((vsT - s.verticalSpeed) * 0.3, -2, 2), dt, { kp: 0.05, kd: 0.06, ki: 0.03 });
  }
  altTo(altM, dt, maxVs = 8) { this.vsTo(clamp((altM - this.fm.state.altitudeMSL) * 0.08, -maxVs, maxVs), dt); }
  bankTo(phi, dt, k = {}) {
    const s = this.fm.state, kp = k.kp ?? 0.04, kd = k.kd ?? 0.02;
    const e = phi - s.roll;
    if (this.fm.cfg.fbw && !s.onGround && this.fm.typeId === 'a320') { this.fm.cmd.roll = clamp(e * 0.025 - this.p() * 0.01, -0.6, 0.6); return; }
    this.iBank = clamp(this.iBank + e * dt * 0.01, -0.2, 0.2);
    this.fm.cmd.roll = clamp(e * kp - this.p() * kd + this.iBank, -1, 1);
  }
  headingTo(hdg, dt, maxBank = 25) {
    const e = ((hdg - this.fm.state.heading + 540) % 360) - 180;
    this.bankTo(clamp(e * 1.5, -maxBank, maxBank), dt);
  }
  coordinate(k = 0.05) { this.fm.cmd.yaw = clamp(this.fm.state.beta * k, -1, 1); }
}

export function fmt(n, d = 1) { return Number.isFinite(n) ? n.toFixed(d) : String(n); }
