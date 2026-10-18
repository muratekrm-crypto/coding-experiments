// Scripted flights for the audio sandbox and the headless offline checks (sandbox/audio.check.mjs).
// Each script kinematically drives a flight-state object exactly shaped like the flight model's
// `state` (CONTRACTS.md), so the REAL audio system (src/audio/index.js) can run against it — live
// in the sandbox (with speech) or inside an OfflineAudioContext (rendered + analysed).
import * as THREE from 'three';
import { EventBus } from '../src/core/bus.js';
import { fallbackRunways, runwayById } from '../src/audio/atc.js';

const KT = 0.514444;
const FT = 0.3048;
const DEG = Math.PI / 180;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
/** Piecewise-linear interpolation over [[t, v], …]. */
export function keys(t, k) {
  if (t <= k[0][0]) return k[0][1];
  for (let i = 1; i < k.length; i++) {
    if (t <= k[i][0]) {
      const [t0, v0] = k[i - 1];
      const [t1, v1] = k[i];
      return lerp(v0, v1, (t - t0) / (t1 - t0));
    }
  }
  return k[k.length - 1][1];
}

/** Minimal aircraft configs (used when the flight module's AIRCRAFT lacks an entry). */
export const FALLBACK_CONFIGS = {
  c172: {
    id: 'c172', name: 'Cessna 172S Skyhawk', engine: 'piston', engineCount: 1, length: 8.28, gearHeight: 1.15, retractableGear: false,
    cockpitEye: [-0.28, 0.55, -0.15], vSpeeds: { vr: 55, vne: 163, stall: 40, stallClean: 48 },
    gear: { wheels: [{ name: 'nose', x: 0, z: -1.21, staticCompression: 0.08 }, { name: 'left', x: -1.27, z: 0.43, staticCompression: 0.06 }, { name: 'right', x: 1.27, z: 0.43, staticCompression: 0.06 }] },
    engineSpec: { type: 'piston', staticThrust: 2400, rpmIdle: 0.25, rpmStatic: 0.89, spoolUp: 0.35, spoolDown: 0.5 },
  },
  b737: {
    id: 'b737', name: 'Boeing 737-800', engine: 'jet', engineCount: 2, length: 39.5, gearHeight: 2.6, retractableGear: true,
    cockpitEye: [-0.5, 1.2, -16.5], vSpeeds: { vr: 147, vref: 141, vne: 340, mmo: 0.82, stall: 114 },
    gear: { wheels: [{ name: 'nose', x: 0, z: -14.4, staticCompression: 0.15 }, { name: 'left', x: -2.86, z: 1.2, staticCompression: 0.2 }, { name: 'right', x: 2.86, z: 1.2, staticCompression: 0.2 }] },
    engineSpec: { type: 'jet', thrust: 121000, idleN1: 0.2, idleThrust: 0.03, spoolTauLo: 2.6, spoolTauHi: 0.9 },
  },
  fa18: {
    id: 'fa18', name: 'F/A-18 Hornet', engine: 'jet', engineCount: 2, length: 17.1, gearHeight: 1.9, retractableGear: true,
    cockpitEye: [0, 1.0, -5.6], vSpeeds: { vr: 135, vref: 140, vne: 700, mmo: 1.8, stall: 112 },
    gear: { wheels: [{ name: 'nose', x: 0, z: -4.6, staticCompression: 0.12 }, { name: 'left', x: -1.55, z: 0.8, staticCompression: 0.1 }, { name: 'right', x: 1.55, z: 0.8, staticCompression: 0.1 }] },
    engineSpec: { type: 'jet', thrust: 48900, thrustWet: 79000, afterburner: true, abThreshold: 0.95, idleN1: 0.2, idleThrust: 0.035, spoolTauLo: 1.5, spoolTauHi: 0.45 },
  },
};

/** Configs from the flight module when available (falls back per aircraft). */
export async function loadConfigs() {
  const out = { ...FALLBACK_CONFIGS };
  try {
    const m = await import('../src/flight/index.js');
    for (const id of Object.keys(out)) {
      const c = m.AIRCRAFT?.[id];
      if (c?.engineSpec && c?.gear?.wheels?.length) out[id] = c;
    }
  } catch {
    /* flight module unavailable: fallbacks */
  }
  return out;
}

/** Runway table: the airport module's RUNWAYS when available, else the ATC fallback table. */
export async function loadRunways() {
  try {
    const m = await import('../src/world/airports/runways.js');
    if (m.RUNWAYS?.length) return m.RUNWAYS;
  } catch {
    /* airport module unavailable */
  }
  return fallbackRunways();
}

/** A flight-state object shaped like the flight model's (CONTRACTS.md). */
export function makeState(config) {
  const wheels = config.gear?.wheels ?? [];
  return {
    position: new THREE.Vector3(), quaternion: new THREE.Quaternion(), velocity: new THREE.Vector3(), angularVelocity: new THREE.Vector3(),
    airspeed: 0, ias: 0, mach: 0, groundSpeed: 0, verticalSpeed: 0, altitudeMSL: 0, altitudeAGL: 0,
    heading: 0, pitch: 0, roll: 0, aoa: 0, sideslip: 0, gForce: 1,
    throttle: 0, engineRpm: 0, thrust: 0, afterburner: 0,
    flaps: 0, flapsDetent: 0, flapsAngle: 0, gearDown: true, gearPosition: 1, gearCompression: wheels.map((w) => w.staticCompression ?? 0.05),
    steering: 0, brake: 0, parkingBrake: false, speedbrake: 0, surfaces: { elevator: 0, aileron: 0, rudder: 0 }, trim: 0,
    onGround: true, groundType: 'runway', scraping: false, stall: false, stallWarning: false, crashed: false, crashReason: null,
    lightsOn: true, wind: new THREE.Vector3(), time: 0, config,
  };
}

/** Engine lag model mirroring src/flight/engine.js (engineRpm: piston fraction of 2700 / jet N1). */
export function createScriptEngine(config) {
  const e = config.engineSpec ?? {};
  const piston = (config.engine ?? e.type) === 'piston';
  const n = config.engineCount ?? 1;
  const s = { power: 0, rpm: piston ? e.rpmIdle ?? 0.25 : e.idleN1 ?? 0.2, ab: 0, thrust: 0, running: true };
  function update(dt, thr, V = 0) {
    if (!s.running) {
      s.rpm = Math.max(0, s.rpm - dt * 0.6);
      s.thrust = 0;
      s.ab = 0;
      return s;
    }
    if (piston) {
      const tau = thr > s.power ? e.spoolUp ?? 0.35 : e.spoolDown ?? 0.5;
      s.power += (thr - s.power) * Math.min(1, dt / tau);
      const idle = e.rpmIdle ?? 0.25;
      const target = Math.min(1.04, idle + ((e.rpmStatic ?? 0.89) - idle) * Math.pow(s.power, 0.75) + (Math.max(V, 0) / 62) * (0.18 - 0.07 * s.power));
      s.rpm += (target - s.rpm) * Math.min(1, dt / 0.6);
      s.thrust = (e.staticThrust ?? 2400) * (0.04 + 0.96 * s.power) * Math.max(0, 1 - (17.4 * V) / (e.staticThrust ?? 2400));
    } else {
      const idle = e.idleN1 ?? 0.2;
      const abThr = e.abThreshold ?? 0.95;
      const dry = e.afterburner ? Math.min(thr / abThr, 1) : thr;
      const target = idle + (1 - idle) * dry;
      const x = clamp((s.rpm - idle) / (1 - idle), 0, 1);
      const tau = (e.spoolTauHi ?? 0.9) + ((e.spoolTauLo ?? 2.6) - (e.spoolTauHi ?? 0.9)) * (1 - x) * (1 - x);
      s.rpm += (target - s.rpm) * Math.min(1, dt / (target > s.rpm ? tau : tau * 0.8));
      const abT = e.afterburner && thr > abThr && x > 0.85 ? 0.4 + 0.6 * Math.min((thr - abThr) / (1 - abThr), 1) : 0;
      s.ab += clamp(abT - s.ab, -3 * dt, 1.5 * dt);
      const xf = clamp((s.rpm - idle) / (1 - idle), 0, 1.05);
      s.thrust = n * (e.thrust ?? 1e5) * ((e.idleThrust ?? 0.03) + (1 - (e.idleThrust ?? 0.03)) * Math.pow(xf, 1.6)) + n * ((e.thrustWet ?? e.thrust ?? 0) - (e.thrust ?? 0)) * s.ab;
    }
    return s;
  }
  return { s, update, piston };
}

/**
 * Kinematic rig: set x/y/z, heading/pitch/roll, speed (horizontal m/s), vs (m/s), throttle; call
 * step(dt) to integrate and write everything into `st`.
 */
export function createRig(config) {
  const st = makeState(config);
  const eng = createScriptEngine(config);
  const euler = new THREE.Euler(0, 0, 0, 'YXZ');
  const rig = {
    st, eng, config,
    x: 0, y: 0, z: 0, heading: 0, pitch: 0, roll: 0, speed: 0, vs: 0, groundY: 0, throttle: 0,
    onGround: true, wheelsOn: null, // null = all wheels per onGround, else [nose, left, right] booleans
    place(x, z, heading, { y, groundY = 0 } = {}) {
      this.x = x;
      this.z = z;
      this.heading = heading;
      this.groundY = groundY;
      this.y = y ?? groundY + (config.gearHeight ?? 1.5);
      this.write(0);
      return this;
    },
    /** Point at distance d ahead along the current heading (+ lateral offset to the right). */
    ahead(d, right = 0) {
      const h = this.heading * DEG;
      return { x: this.x + Math.sin(h) * d + Math.cos(h) * right, z: this.z - Math.cos(h) * d + Math.sin(h) * right };
    },
    step(dt) {
      if (st.crashed) {
        // like src/flight/sim.js: once crashed nothing is integrated any more — airspeed, AoA, ground
        // speed, rpm, scraping… stay frozen at their pre-impact values (only the thrust is cut)
        st.thrust = 0;
        st.afterburner = 0;
        st.time += dt;
        return;
      }
      const h = this.heading * DEG;
      this.x += Math.sin(h) * this.speed * dt;
      this.z -= Math.cos(h) * this.speed * dt;
      this.y += this.vs * dt;
      if (this.onGround) this.y = this.groundY + (config.gearHeight ?? 1.5);
      eng.update(dt, this.throttle, Math.hypot(this.speed, this.vs));
      this.write(dt);
    },
    write(dt) {
      const h = this.heading * DEG;
      st.position.set(this.x, this.y, this.z);
      euler.set(this.pitch * DEG, -h, -this.roll * DEG, 'YXZ');
      st.quaternion.setFromEuler(euler);
      st.velocity.set(Math.sin(h) * this.speed, this.vs, -Math.cos(h) * this.speed);
      st.airspeed = Math.hypot(this.speed, this.vs);
      st.ias = st.airspeed;
      st.mach = st.airspeed / 340;
      st.groundSpeed = this.speed;
      st.verticalSpeed = this.vs;
      st.altitudeMSL = this.y;
      st.altitudeAGL = Math.max(0, this.y - this.groundY - (config.gearHeight ?? 1.5));
      st.heading = ((this.heading % 360) + 360) % 360;
      st.pitch = this.pitch;
      st.roll = this.roll;
      st.throttle = this.throttle;
      st.engineRpm = eng.s.rpm;
      st.thrust = eng.s.thrust;
      st.afterburner = eng.s.ab;
      st.onGround = this.onGround;
      const wheels = config.gear?.wheels ?? [];
      for (let i = 0; i < wheels.length; i++) {
        const on = this.wheelsOn ? this.wheelsOn[i] : this.onGround;
        st.gearCompression[i] = on ? (wheels[i].staticCompression ?? 0.05) * (1 + 0.04 * Math.sin(st.time * 23 + i * 2)) : 0;
      }
      st.time += dt;
    },
  };
  return rig;
}

const tmpV = new THREE.Vector3();
const tmpQ = new THREE.Quaternion();
/**
 * Places ctx.camera for a camera mode around the rig ('chase' | 'cockpit' | 'flyby' | 'tower' | 'orbit').
 * cam = { mode, dist, height, point {x,y,z} (flyby/tower fixed point) }.
 */
export function placeCamera(ctx, rig, cam) {
  const c = ctx.camera;
  const st = rig.st;
  if (ctx.cameraMode !== 'replay') ctx.cameraMode = cam.mode;
  if (cam.mode === 'cockpit') {
    const e = rig.config.cockpitEye ?? [0, 1, -2];
    tmpV.set(e[0], e[1], e[2]).applyQuaternion(st.quaternion).add(st.position);
    c.position.copy(tmpV);
    c.quaternion.copy(st.quaternion);
  } else if (cam.mode === 'chase' || cam.mode === 'orbit') {
    const dist = cam.dist ?? Math.max(12, (rig.config.length ?? 10) * 1.6);
    const hgt = cam.height ?? dist * 0.22;
    const target = cam.target?.position ?? st.position; // e.g. the replayed visual
    // behind the aircraft along its heading (not its pitch), like a chase camera with lag
    tmpQ.setFromAxisAngle(tmpV.set(0, 1, 0), -st.heading * DEG);
    tmpV.set(cam.side ?? 0, hgt, dist).applyQuaternion(tmpQ).add(target);
    c.position.copy(tmpV);
    c.lookAt(target);
  } else {
    const p = cam.point ?? { x: 0, y: 2, z: 0 };
    c.position.set(p.x, p.y, p.z);
    c.lookAt(st.position);
  }
  c.updateMatrixWorld();
}

/** Context stand-in with just what the audio system reads (offline checks; the sandbox uses createContext). */
export function createAudioTestContext({ runways, camera = new THREE.PerspectiveCamera(65, 16 / 9, 0.1, 150000) } = {}) {
  const bus = new EventBus();
  const settings = {
    volume: 0.8, callouts: true, traffic: true, wind: { speedKt: 8, fromDeg: 280 }, spawnId: 'sfo-28r', aircraftId: 'c172',
    set(k, v) {
      this[k] = v;
      bus.emit('settings:changed', { key: k, value: v });
    },
  };
  const ground = { height: 0, type: 'water', friction: 0.8 };
  return {
    THREE, bus, settings, camera, time: { elapsed: 0, dt: 0, frame: 0 },
    aircraft: null, aircraftVisual: null, cameraMode: 'chase', paused: false, manual: true,
    ambient: { aircraft: [] },
    world: {
      heightAt: () => 0,
      groundAt(x, z, out = ground) {
        out.height = 0;
        out.type = 'water';
        out.friction = 0.8;
        return out;
      },
    },
    airports: { RUNWAYS: runways ?? fallbackRunways() },
  };
}

/** Start of a runway end (falls back to its threshold). */
function rwStart(rw) {
  return rw.start ?? rw.threshold;
}

// ---------------------------------------------------------------------------------------------
// Scripts: { id, label, aircraft, seconds, spawn, camera, setup(run), step(run, t, dt) }
// run = { rig, ctx, emit(type, payload), traffic: [], cam: {...}, rw(id) }

export const SCRIPTS = [
  {
    id: 'c172-takeoff',
    label: 'C172 run-up & take-off (chase)',
    aircraft: 'c172',
    seconds: 32,
    spawn: 'sfo-28r',
    camera: { mode: 'chase', dist: 13, height: 3 },
    setup(run) {
      const rw = run.rw('SFO-28R');
      const s = rwStart(rw);
      run.rig.place(s.x + rw.dir.x * 45, s.z + rw.dir.z * 45, rw.headingTrue, { groundY: rw.elevation ?? 4 });
      run.rig.st.flaps = 1 / 3;
      run.rig.st.groundType = 'runway';
    },
    step(run, t, dt) {
      const r = run.rig;
      const st = r.st;
      r.throttle = keys(t, [[0, 0], [3, 0], [4.5, 1]]);
      const V = r.speed;
      if (r.onGround) {
        const a = 2.7 * r.eng.s.power - 0.0011 * V * V - (V > 0.2 ? 0.15 : 0);
        r.speed = Math.max(0, V + a * dt);
        st.aoa = 0;
        if (r.speed > 27) r.wheelsOn = [false, true, true]; // rotation: nose wheel off
        r.pitch = r.speed > 27 ? Math.min(8, r.pitch + dt * 4) : 0;
        if (r.speed > 29.5) {
          r.onGround = false;
          r.wheelsOn = null;
          run.liftoff = t;
        }
      } else {
        r.speed = Math.min(37, V + dt * 0.9);
        r.vs = Math.min(3.6, r.vs + dt * 1.6);
        st.aoa = 6;
        st.groundType = 'water';
      }
      st.flaps = keys(t, [[0, 1 / 3], [24, 1 / 3], [26.5, 0]]);
    },
  },
  {
    id: 'c172-stall',
    label: 'C172 cockpit: cruise, power off, stall horn, buffet',
    aircraft: 'c172',
    seconds: 24,
    spawn: 'bay-tour',
    camera: { mode: 'cockpit' },
    setup(run) {
      run.rig.place(3000, -12000, 320, { y: 900, groundY: 0 });
      run.rig.onGround = false;
      run.rig.speed = 54;
      run.rig.throttle = 0.75;
      run.rig.eng.s.power = 0.75;
      run.rig.eng.s.rpm = 0.9;
      run.rig.st.gearCompression.fill(0);
    },
    step(run, t) {
      const r = run.rig;
      const st = r.st;
      r.throttle = keys(t, [[0, 0.75], [5, 0.75], [6.5, 0], [18.5, 0], [19.5, 1]]);
      r.speed = keys(t, [[0, 54], [5, 54], [15, 25], [18.5, 23], [21, 30], [24, 40]]);
      st.aoa = keys(t, [[0, 2], [5, 2], [11, 8], [13.5, 13.5], [16, 16.5], [17.5, 17.5], [18.5, 17], [20, 3]]);
      st.stallWarning = st.aoa > 13;
      st.stall = st.aoa > 16.3;
      r.pitch = st.aoa - 2;
      r.vs = st.stall ? -6 : keys(t, [[0, 0], [6, 0], [12, -1], [18, -2], [21, -5], [24, 0]]);
    },
  },
  {
    id: 'b737-approach',
    label: '737 approach, callouts, touchdown, rollout (chase)',
    aircraft: 'b737',
    seconds: 93,
    spawn: 'final-28r',
    camera: { mode: 'chase', dist: 58, height: 11 },
    setup(run) {
      const rw = run.rig && run.rw('SFO-28R');
      run.td = null;
      // 1250 ft above the touchdown zone, on the extended centreline
      const d = (228 / 6 + 140 / 3.9) * 73; // metres before the touchdown point
      const tdx = rw.threshold.x + rw.dir.x * 350;
      const tdz = rw.threshold.z + rw.dir.z * 350;
      const r = run.rig;
      r.place(tdx - rw.dir.x * d, tdz - rw.dir.z * d, rw.headingTrue, { y: (rw.elevation ?? 4) + (r.config.gearHeight ?? 2.6) + 380, groundY: rw.elevation ?? 4 });
      r.onGround = false;
      r.speed = 76;
      r.vs = -6;
      r.throttle = 0.5;
      r.eng.s.rpm = 0.6;
      const st = r.st;
      st.gearDown = false;
      st.gearPosition = 0;
      st.flaps = 0.6;
      st.gearCompression.fill(0);
      st.aoa = 4;
    },
    step(run, t, dt) {
      const r = run.rig;
      const st = r.st;
      if (t >= 0.5 && !run.gearCmd) {
        run.gearCmd = true;
        st.gearDown = true;
        run.emit('aircraft:gear', { down: true });
      }
      if (run.gearCmd) st.gearPosition = Math.min(1, st.gearPosition + dt / 7);
      st.flaps = keys(t, [[0, 0.6], [12, 0.6], [18, 1]]);
      const agl = st.altitudeAGL;
      if (!run.td) {
        r.throttle = agl < 12 ? 0.02 : 0.5;
        r.speed = keys(t, [[0, 76], [20, 72]]);
        if (agl < 12) r.vs = Math.min(-0.9, r.vs + dt * 2.2); // flare
        else r.vs = agl > 152 ? -6 : Math.min(-3.9, r.vs + dt * 1.5); // 3° glide below 500 ft
        r.pitch = agl < 12 ? 4 : 2;
        if (agl <= 0.05) {
          run.td = t;
          r.onGround = true;
          r.wheelsOn = [false, true, true];
          run.emit('aircraft:touchdown', { verticalSpeed: r.vs, groundSpeed: r.speed });
          r.vs = 0;
          st.groundType = 'runway';
        }
      } else {
        const k = t - run.td;
        if (k > 1.8) r.wheelsOn = null; // nose wheel down
        r.pitch = Math.max(0, 4 - k * 2.5);
        st.speedbrake = keys(k, [[0, 0], [0.4, 0], [1.2, 1]]);
        r.throttle = keys(k, [[0, 0], [2, 0], [3, 0.72], [10, 0.72], [12, 0]]); // reverse thrust (spool-up)
        r.speed = Math.max(12, r.speed - dt * (k < 1 ? 1 : 2.7));
        st.flaps = 1;
      }
    },
  },
  {
    id: 'b737-takeoff',
    label: '737 take-off roll & climb, seen from beside the runway',
    aircraft: 'b737',
    seconds: 44,
    spawn: 'sfo-28r',
    camera: { mode: 'flyby' },
    setup(run) {
      const rw = run.rw('SFO-28R');
      const s = rwStart(rw);
      const r = run.rig;
      r.place(s.x + rw.dir.x * 60, s.z + rw.dir.z * 60, rw.headingTrue, { groundY: rw.elevation ?? 4 });
      r.st.flaps = 0.25;
      // camera 120 m left of the centreline, 700 m down the runway, 8 m up
      const p = r.ahead(700, -120);
      run.cam.point = { x: p.x, y: (rw.elevation ?? 4) + 8, z: p.z };
    },
    step(run, t, dt) {
      const r = run.rig;
      const st = r.st;
      r.throttle = keys(t, [[0, 0], [3, 0], [5, 0.95]]);
      st.brake = t < 11 ? 1 : 0; // standing take-off: brakes held until the engines are stable
      if (r.onGround && t < 11) r.speed = 0;
      else if (r.onGround) {
        const T = r.eng.s.thrust / (2 * 121000);
        r.speed = Math.max(0, r.speed + dt * (3.2 * T - 0.00012 * r.speed * r.speed - 0.05));
        if (r.speed > 74) {
          r.wheelsOn = [false, true, true];
          r.pitch = Math.min(15, r.pitch + dt * 3);
        }
        if (r.speed > 79) {
          r.onGround = false;
          r.wheelsOn = null;
          run.liftoff = t;
        }
      } else {
        r.speed = Math.min(88, r.speed + dt * 1.2);
        r.vs = Math.min(12, r.vs + dt * 4);
        st.aoa = 8;
        if (t - run.liftoff > 3 && !run.gearUp) {
          run.gearUp = true;
          st.gearDown = false;
          run.emit('aircraft:gear', { down: false });
        }
        if (run.gearUp) st.gearPosition = Math.max(0, st.gearPosition - dt / 7);
      }
    },
  },
  {
    id: 'fa18-flyby',
    label: 'Hornet afterburner fly-by (doppler) and pull-up',
    aircraft: 'fa18',
    seconds: 20,
    spawn: 'bay-tour',
    camera: { mode: 'flyby', point: { x: 0, y: 3, z: -9000 } },
    setup(run) {
      const r = run.rig;
      // eastbound, passes 70 m north of the camera, 60 m up, at t ≈ 12 s. It starts 2.3 km out: its
      // sound needs ~3.7 s to arrive, so measurements start after that (no silent pre-roll in them)
      r.place(-190 * 12, -9070, 90, { y: 63, groundY: 0 });
      r.onGround = false;
      r.speed = 190;
      r.throttle = 1;
      r.eng.s.rpm = 1;
      r.eng.s.ab = 1;
      r.st.gearDown = false;
      r.st.gearPosition = 0;
      r.st.gearCompression.fill(0);
    },
    step(run, t) {
      const r = run.rig;
      r.vs = keys(t, [[0, 0], [13, 0], [15, 60]]);
      r.pitch = keys(t, [[0, 2], [13, 2], [15, 20]]);
      r.st.aoa = keys(t, [[0, 3], [13, 3], [14, 12], [16, 8]]);
    },
  },
  {
    id: 'fa18-cockpit',
    label: 'Hornet cockpit: military power → afterburner → idle',
    aircraft: 'fa18',
    seconds: 14,
    spawn: 'bay-tour',
    camera: { mode: 'cockpit' },
    setup(run) {
      const r = run.rig;
      r.place(2000, -15000, 300, { y: 1500, groundY: 0 });
      r.onGround = false;
      r.speed = 160;
      r.throttle = 0.9;
      r.eng.s.rpm = 0.92;
      r.st.gearDown = false;
      r.st.gearPosition = 0;
      r.st.gearCompression.fill(0);
    },
    step(run, t, dt) {
      const r = run.rig;
      r.throttle = keys(t, [[0, 0.9], [3, 0.9], [3.5, 1], [8, 1], [8.5, 0]]);
      r.speed = clamp(r.speed + dt * (r.eng.s.ab > 0.1 ? 8 : -2), 120, 240);
      r.st.aoa = 4;
    },
  },
  {
    id: 'jet-warnings',
    label: '737 cockpit: stick shaker, overspeed clacker',
    aircraft: 'b737',
    seconds: 12,
    spawn: 'bay-tour',
    camera: { mode: 'cockpit' },
    setup(run) {
      const r = run.rig;
      r.place(3000, -12000, 320, { y: 2000, groundY: 0 });
      r.onGround = false;
      r.speed = 120;
      r.throttle = 0.6;
      r.eng.s.rpm = 0.75;
      r.st.gearDown = false;
      r.st.gearPosition = 0;
      r.st.gearCompression.fill(0);
    },
    step(run, t) {
      const r = run.rig;
      const st = r.st;
      st.stallWarning = t > 2 && t < 5;
      st.aoa = st.stallWarning ? 12 : 3;
      r.speed = t > 6 && t < 9.5 ? 182 : 120; // > VMO 340 kt
    },
  },
  {
    id: 'c172-taxi-grass',
    label: 'C172 cockpit, rolling: taxiway → grass → taxiway, brakes',
    aircraft: 'c172',
    seconds: 14,
    spawn: 'sfo-28r',
    camera: { mode: 'cockpit' },
    setup(run) {
      const rw = run.rw('SFO-28R');
      const s = rwStart(rw);
      run.rig.place(s.x + 300, s.z + 300, rw.headingTrue, { groundY: rw.elevation ?? 4 });
      run.rig.speed = 9;
      run.rig.throttle = 0.25;
      run.rig.eng.s.power = 0.25;
      run.rig.eng.s.rpm = 0.42;
    },
    step(run, t) {
      const r = run.rig;
      r.st.groundType = t < 4.5 ? 'taxiway' : t < 9.5 ? 'grass' : 'taxiway';
      r.speed = keys(t, [[0, 9], [10, 9], [13, 0]]);
      r.throttle = t < 10 ? 0.25 : 0;
      r.st.brake = t > 10 ? 1 : 0;
    },
  },
  {
    id: 'b737-belly',
    label: '737 gear-up belly landing: scrape & slide',
    aircraft: 'b737',
    seconds: 10,
    spawn: 'sfo-28r',
    camera: { mode: 'chase', dist: 60, height: 10 },
    setup(run) {
      const rw = run.rw('SFO-28R');
      const r = run.rig;
      r.place(rw.threshold.x + rw.dir.x * 400, rw.threshold.z + rw.dir.z * 400, rw.headingTrue, { groundY: rw.elevation ?? 4 });
      r.speed = 65;
      r.throttle = 0;
      r.st.gearDown = false;
      r.st.gearPosition = 0;
      r.st.gearCompression.fill(0);
      r.wheelsOn = [false, false, false];
    },
    step(run, t, dt) {
      const r = run.rig;
      r.st.scraping = r.speed > 0.5;
      r.speed = Math.max(0, r.speed - dt * 7.5);
    },
  },
  {
    id: 'c172-crash',
    label: 'C172 stalled dive into terrain (state frozen at impact, like the flight model)',
    aircraft: 'c172',
    seconds: 12, // the debris settles ≤ ~5 s after the impact (4.6 s): then nothing may sound
    spawn: 'bay-tour',
    camera: { mode: 'chase', dist: 30, height: 8 },
    setup(run) {
      const r = run.rig;
      r.place(-6000, -15000, 270, { y: 260, groundY: 120 });
      r.onGround = false;
      r.speed = 45;
      r.vs = -30;
      r.throttle = 0.8;
      r.eng.s.rpm = 0.95;
      r.eng.s.power = 0.8;
      r.st.groundType = 'ground';
      r.st.gearCompression.fill(0);
      // stalled / spinning: high AoA, stall warning + buffet right up to the impact
      r.st.aoa = 19;
      r.st.stallWarning = true;
      r.st.stall = true;
    },
    step(run) {
      const r = run.rig;
      if (!r.st.crashed && r.y <= r.groundY + 1.5) {
        // the real flight model leaves airspeed/AoA/ground speed/scraping at their last values
        r.st.crashed = true;
        r.st.crashReason = 'Crashed into terrain';
        r.st.scraping = true;
        r.st.onGround = true;
        run.emit('aircraft:crash', { reason: r.st.crashReason, state: r.st });
      }
    },
  },
  {
    id: 'c172-ditch',
    label: 'C172 ditching in the Bay (splash; state frozen at impact)',
    aircraft: 'c172',
    seconds: 11, // the droplets settle ≤ ~4 s after the impact (3.3 s): then nothing may sound
    spawn: 'bay-tour',
    camera: { mode: 'chase', dist: 30, height: 8 },
    setup(run) {
      const r = run.rig;
      r.place(3000, -12000, 320, { y: 60, groundY: -1.15 });
      r.onGround = false;
      r.speed = 40;
      r.vs = -18;
      r.throttle = 0.3;
      r.eng.s.rpm = 0.6;
      r.st.gearCompression.fill(0);
    },
    step(run) {
      const r = run.rig;
      if (!r.st.crashed && r.y <= 1.2) {
        r.st.crashed = true;
        r.st.crashReason = 'Ditched in the Bay';
        run.emit('aircraft:crash', { reason: r.st.crashReason, state: r.st });
      }
    },
  },
  {
    id: 'bridge-crash',
    label: '737 flies into the Bay Bridge deck over the water (boom, not splash)',
    aircraft: 'b737',
    seconds: 5,
    spawn: 'bay-tour',
    camera: { mode: 'chase', dist: 58, height: 11 },
    setup(run) {
      const r = run.rig;
      r.place(2600, -20000, 340, { y: 62, groundY: -2.6 });
      r.onGround = false;
      r.speed = 85;
      r.vs = 0;
      r.throttle = 0.6;
      r.eng.s.rpm = 0.8;
      r.st.gearDown = false;
      r.st.gearPosition = 0;
      r.st.gearCompression.fill(0);
      r.st.groundType = 'water';
    },
    step(run, t) {
      const r = run.rig;
      if (!r.st.crashed && t >= 1.5) {
        r.st.crashed = true;
        r.st.crashReason = 'Collided with Bay Bridge';
        run.emit('aircraft:crash', { reason: r.st.crashReason, state: r.st });
      }
    },
  },
  {
    id: 'traffic-flyover',
    label: 'AI traffic: airliner departure overhead, helicopter, Cessna',
    aircraft: 'c172',
    seconds: 18,
    spawn: 'sfo-28r',
    camera: { mode: 'chase', dist: 13, height: 3 },
    setup(run) {
      const rw = run.rw('SFO-28R');
      const s = rwStart(rw);
      run.rig.place(s.x - rw.dir.z * 160, s.z + rw.dir.x * 160, rw.headingTrue, { groundY: rw.elevation ?? 4 });
      run.rig.throttle = 0;
      run.rig.st.groundType = 'taxiway';
      run.traffic.push(
        { x: 0, y: 0, z: 0, heading: rw.headingTrue, type: 'airliner', callsign: 'GGA417', airline: 'Golden Gate Airways', phase: 'climb', runway: 'SFO-28R', speed: Math.hypot(85, 9), vs: 9 },
        { x: 0, y: 0, z: 0, heading: 0, type: 'heli', callsign: 'N91HT', airline: 'Bay Heli Tours', phase: 'tour', runway: '', speed: 45 },
      );
      run.base = { x: run.rig.x, z: run.rig.z, dir: rw.dir };
    },
    step(run, t) {
      const b = run.base;
      // airliner climbing out along the runway, passing ~150 m overhead at t ≈ 7 s
      const a = run.traffic[0];
      const along = (t - 7) * 85;
      a.x = b.x + b.dir.x * along + b.dir.z * 60;
      a.z = b.z + b.dir.z * along - b.dir.x * 60;
      a.y = 150 + (t - 7) * 9;
      // helicopter crossing 300 m ahead, from left to right, at 120 m
      const h = run.traffic[1];
      h.x = b.x + b.dir.x * 300 + -b.dir.z * (t - 12) * 45;
      h.z = b.z + b.dir.z * 300 + b.dir.x * (t - 12) * 45;
      h.y = 120;
      h.heading = (run.rig.heading + 90) % 360;
    },
  },
  {
    id: 'traffic-release',
    label: 'AI fly-bys: despawn release, pooled-entry swap, departure fade-in (no pops)',
    aircraft: 'c172',
    seconds: 13,
    spawn: 'sfo-28r',
    camera: { mode: 'flyby', point: { x: 0, y: 20, z: -6000 } },
    setup(run) {
      // the ownship idles 3 km from the camera (quiet); the camera listens to the AI traffic
      run.rig.place(0, -3000, 0, { groundY: 4 });
      run.rig.st.groundType = 'taxiway';
      // ctx.ambient.aircraft is a list of POOLED entry objects (src/ambient/index.js): when one
      // aircraft despawns, the next one's data moves into its entry
      run.pool = [0, 1].map(() => ({ x: 0, y: 0, z: 0, heading: 90, type: '', callsign: '', airline: '', phase: '', runway: '', speed: 0, alpha: 1 }));
      run.cam.point = { x: 0, y: 20, z: -6000 };
    },
    step(run, t) {
      const fill = (e, o) => Object.assign(e, o);
      // (published speed/heading match the scripted motion: the fly-by doppler is computed from them)
      const jet = { type: 'airliner', callsign: 'GGA417', airline: 'Golden Gate Airways', phase: 'climb', runway: 'SFO-28R', speed: 4, heading: 90, vs: 0 };
      const heli = { type: 'heli', callsign: 'N91HT', airline: 'Bay Heli Tours', phase: 'tour', runway: '', speed: 20, heading: 180, vs: 0 };
      const dep = { type: 'airliner', callsign: 'PCR88', airline: 'Pacific Crest', phase: 'takeoff', runway: 'SFO-28R', speed: 3, heading: 270, vs: 0 };
      const list = run.traffic;
      list.length = 0;
      // 0–4 s: the airliner holds 120 m from the camera (slowly crossing), the helicopter 900 m away
      // 4 s: the airliner despawns; the helicopter's data moves into entry 0 (pool compaction)
      // 7 s: a departure appears 200 m away and fades in over 3 s (visual alpha 0 → 1)
      if (t < 4) {
        list.push(fill(run.pool[0], { ...jet, x: -30 + 4 * t, y: 20, z: -6000 - 116, alpha: 1 }));
        list.push(fill(run.pool[1], { ...heli, x: 900, y: 150, z: -6000 + 20 * t, alpha: 1 }));
      } else {
        list.push(fill(run.pool[0], { ...heli, x: 900, y: 150, z: -6000 + 20 * t, alpha: 1 }));
        if (t >= 7) list.push(fill(run.pool[1], { ...dep, x: 150 - 3 * (t - 7), y: 20, z: -6000 + 130, alpha: Math.min(1, (t - 7) / 3) }));
      }
    },
  },
  {
    id: 'c172-grass-landing',
    label: 'C172 lands on grass: thud + swish, no tyre squeal (vs the same landing on pavement)',
    aircraft: 'c172',
    seconds: 6,
    spawn: 'sfo-28r',
    camera: { mode: 'chase', dist: 13, height: 3 },
    surface: 'grass',
    twin: { surface: 'runway' }, // the checks also render this variant and compare
    setup(run) {
      const r = run.rig;
      run.td = null;
      r.place(-3000, 3000, 298, { y: 4 + 1.15 + 6, groundY: 4 });
      r.onGround = false;
      r.speed = 28;
      r.vs = -2.2;
      r.throttle = 0.1;
      r.eng.s.rpm = 0.45;
      r.st.flaps = 1;
      r.st.groundType = run.script.surface ?? 'grass';
      r.st.gearCompression.fill(0);
    },
    step(run, t, dt) {
      const r = run.rig;
      if (!run.td) {
        r.vs = Math.min(-1.5, r.vs + dt * 0.4);
        r.pitch = 5;
        if (r.st.altitudeAGL <= 0.02) {
          run.td = t;
          r.onGround = true;
          r.wheelsOn = [false, true, true];
          run.emit('aircraft:touchdown', { verticalSpeed: r.vs, groundSpeed: r.speed, groundType: r.st.groundType });
          r.vs = 0;
        }
      } else {
        if (t - run.td > 0.8) r.wheelsOn = null;
        r.pitch = Math.max(0, 5 - (t - run.td) * 5);
        r.speed = Math.max(0, r.speed - dt * 3.5);
      }
    },
  },
  {
    id: 'replay',
    label: 'Instant replay plays the recorded sound (sim frozen)',
    aircraft: 'c172',
    seconds: 18,
    spawn: 'sfo-28r',
    camera: { mode: 'chase', dist: 14, height: 3 },
    setup(run) {
      const rw = run.rw('SFO-28R');
      const s = rwStart(rw);
      run.rig.place(s.x + rw.dir.x * 45, s.z + rw.dir.z * 45, rw.headingTrue, { groundY: rw.elevation ?? 4 });
      run.rig.speed = 8;
      run.rig.throttle = 0.1;
      run.path = [];
      run.holder = new THREE.Object3D();
      run.ctx.aircraftVisual = { holder: run.holder, info: {} };
    },
    step(run, t) {
      const r = run.rig;
      if (t < 8.5) {
        // record: 4 s near idle, then 4 s at full power, taxiing at a steady 8 m/s
        r.throttle = t < 4 ? 0.1 : 1;
        run.path.push({ t, x: r.x, y: r.y, z: r.z });
        run.holder.position.set(r.x, r.y, r.z);
      } else {
        if (!run.replaying) {
          run.replaying = true;
          run.ctx.paused = true; // the sim freezes; only the visual replays
          run.ctx.cameraMode = 'replay';
          run.emit('replay:state', { active: true });
          run.cam.target = run.holder; // the replay camera follows the replayed visual
          r.speed = 0;
          r.throttle = 0;
        }
        // the visual retraces the recorded path from t = 0.5 s at real speed
        const tr = 0.5 + (t - 8.5);
        const k = run.path.findIndex((p) => p.t >= tr);
        const p = run.path[k < 0 ? run.path.length - 1 : k];
        run.holder.position.set(p.x, p.y, p.z);
      }
      run.holder.updateMatrixWorld();
    },
  },
  {
    id: 'traffic-cut',
    label: 'AI fly-by across camera cuts: chase ↔ tower (doppler right at once, no swoop)',
    aircraft: 'c172',
    seconds: 12,
    spawn: 'sfo-28r',
    settings: { callouts: false }, // no radio squelch inside the measured cut windows
    camera: { mode: 'chase', dist: 13, height: 3 },
    setup(run) {
      // the ownship is parked with its engine off: only the AI airliner sounds
      const r = run.rig;
      r.place(0, 0, 0, { groundY: 4 });
      r.eng.s.running = false;
      r.eng.s.rpm = 0;
      r.st.groundType = 'taxiway';
      run.ai = { type: 'airliner', callsign: 'FGL180', airline: 'Fog City Air', phase: 'approach', runway: 'SFO-28R', speed: 75, heading: 90, vs: -3, x: 0, y: 0, z: -400, alpha: 1 };
      run.traffic.push(run.ai);
      run.truth = 1;
    },
    step(run, t) {
      // eastbound 75 m/s on a 3 m/s descent, 400 m north of the parked aircraft: it approaches the
      // chase camera (doppler ≈ 1.2) while it recedes from the tower point (≈ 0.83)
      const a = run.ai;
      const vx = Math.sqrt(75 * 75 - 3 * 3);
      a.x = -1500 + vx * t;
      a.y = 300 - 3 * t;
      // cuts at 3 s (→ tower), 6 s (→ chase), 9 s (→ tower)
      const tower = (t >= 3 && t < 6) || t >= 9;
      run.cam.mode = tower ? 'tower' : 'chase';
      run.cam.point = { x: -3000, y: 60, z: -1000 };
    },
    /** extra per-frame log: the fly-by voice's doppler and the exact value (both cameras still) */
    log(run, sys) {
      const a = run.ai;
      const c = run.ctx.camera.position;
      const dx = a.x - c.x;
      const dy = a.y - c.y;
      const dz = a.z - c.z;
      const d = Math.hypot(dx, dy, dz);
      const vx = Math.sqrt(75 * 75 - 9);
      const away = (vx * dx - 3 * dy) / d;
      const tg = sys.trafficTargets.find((x) => x.active);
      return { dop: tg ? tg.doppler : null, truth: 343 / (343 + away), aiDist: d };
    },
  },
  {
    id: 'traffic-cut-swap',
    label: 'AI fly-bys across camera cuts that hand the voice to another aircraft (quiet far jet ↔ loud near one)',
    aircraft: 'c172',
    seconds: 11,
    spawn: 'sfo-28r',
    settings: { callouts: false }, // no radio squelch inside the measured cut windows
    camera: { mode: 'chase', dist: 13, height: 3 },
    setup(run) {
      // the ownship is parked with its engine off: only the AI airliners sound. A (2.6 km from the
      // chase camera) is out of range of the tower point and B (≈ 250 m from it) out of range of the
      // chase camera: every cut re-assigns the voice from one aircraft to the other (+22 dB)
      const r = run.rig;
      r.place(0, 0, 0, { groundY: 4 });
      r.eng.s.running = false;
      r.eng.s.rpm = 0;
      r.st.groundType = 'taxiway';
      const vxB = Math.sqrt(80 * 80 - 6 * 6);
      run.ais = [
        { type: 'airliner', callsign: 'FGL180', airline: 'Fog City Air', phase: 'approach', runway: 'SFO-28R', speed: 75, heading: 90, vs: 0, x: -2600, y: 400, z: -800, alpha: 1, v: { x: 75, y: 0, z: 0 }, p0: { x: -2600, y: 400, z: -800 } },
        { type: 'airliner', callsign: 'BYL2060', airline: 'Bay Line', phase: 'climb', runway: 'SFO-28L', speed: 80, heading: 270, vs: 6, x: 5300, y: 150, z: 3800, alpha: 1, v: { x: -vxB, y: 6, z: 0 }, p0: { x: 5300, y: 150, z: 3800 } },
      ];
      for (const a of run.ais) run.traffic.push(a);
    },
    step(run, t) {
      for (const a of run.ais) {
        a.x = a.p0.x + a.v.x * t;
        a.y = a.p0.y + a.v.y * t;
        a.z = a.p0.z + a.v.z * t;
      }
      // cuts at 3 s (→ tower), 6 s (→ chase), 9 s (→ tower)
      const tower = (t >= 3 && t < 6) || t >= 9;
      run.cam.mode = tower ? 'tower' : 'chase';
      run.cam.point = { x: 5000, y: 60, z: 4000 };
    },
    /** extra per-frame log: which aircraft the voice follows, its doppler and the exact value */
    log(run, sys) {
      const i = sys.trafficSlots.findIndex((k) => k !== null);
      const tg = i >= 0 ? sys.trafficTargets[i] : null;
      const a = i >= 0 ? run.ais.find((x) => x.callsign === sys.trafficSlots[i]) : null;
      if (!a || !tg?.active) return { cs: null, dop: null, truth: null };
      const c = run.ctx.camera.position;
      const dx = a.x - c.x;
      const dy = a.y - c.y;
      const dz = a.z - c.z;
      const d = Math.hypot(dx, dy, dz);
      const away = (a.v.x * dx + a.v.y * dy + a.v.z * dz) / d;
      return { cs: a.callsign, dop: tg.doppler, truth: 343 / (343 + away), aiDist: d };
    },
  },
  {
    id: 'resume-far',
    label: 'Long pause (voices asleep), 737 seen from 400 m: silence for the travel time, then a fade-in',
    aircraft: 'b737',
    seconds: 13,
    spawn: 'bay-tour',
    camera: { mode: 'chase', dist: 400, height: 60 },
    settings: { callouts: false }, // no radio squelch inside the measured resume window
    setup(run) {
      const r = run.rig;
      r.place(3000, -12000, 320, { y: 1000, groundY: 0 });
      r.onGround = false;
      r.speed = 110;
      r.throttle = 0.8;
      r.eng.s.rpm = 0.85;
      r.st.gearDown = false;
      r.st.gearPosition = 0;
      r.st.gearCompression.fill(0);
    },
    step(run, t) {
      run.ctx.paused = t >= 2 && t < 8; // long enough for every voice to fade and sleep (4.5 s)
    },
  },
  {
    id: 'resume-near',
    label: 'Long pause (voices asleep), 737 chase at 58 m: no step onset when the sound comes back',
    aircraft: 'b737',
    seconds: 11,
    spawn: 'bay-tour',
    camera: { mode: 'chase', dist: 58, height: 11 },
    settings: { callouts: false }, // no radio squelch inside the measured resume window
    setup(run) {
      const r = run.rig;
      r.place(3000, -12000, 320, { y: 1000, groundY: 0 });
      r.onGround = false;
      r.speed = 110;
      r.throttle = 0.8;
      r.eng.s.rpm = 0.85;
      r.st.gearDown = false;
      r.st.gearPosition = 0;
      r.st.gearCompression.fill(0);
    },
    step(run, t) {
      run.ctx.paused = t >= 2 && t < 8; // long enough for every voice to fade and sleep (4.5 s)
    },
  },
  {
    id: 'resume-short-far',
    label: 'Short pause, 737 seen from 400 m: the sound plays straight on after the resume (no hole)',
    aircraft: 'b737',
    seconds: 8,
    spawn: 'bay-tour',
    camera: { mode: 'chase', dist: 400, height: 60 },
    settings: { callouts: false },
    setup(run) {
      const r = run.rig;
      r.place(3000, -12000, 320, { y: 1000, groundY: 0 });
      r.onGround = false;
      r.speed = 110;
      r.throttle = 0.8;
      r.eng.s.rpm = 0.85;
      r.st.gearDown = false;
      r.st.gearPosition = 0;
      r.st.gearCompression.fill(0);
    },
    step(run, t) {
      run.ctx.paused = t >= 2.5 && t < 3.7; // > the old 0.7 s sleep, < the delay-line length
    },
  },
  {
    id: 'pause-cuts',
    label: 'Pause/resume ramps and camera cuts (click check)',
    aircraft: 'b737',
    seconds: 12,
    spawn: 'bay-tour',
    camera: { mode: 'chase', dist: 58, height: 11 },
    // the same flight watched from the chase camera instead of the cockpit (6–8 s): after the cut to
    // the fly-by point at 8 s both must play exactly the same sound out of the delay lines
    twin: { cockpitView: 'chase' },
    setup(run) {
      const r = run.rig;
      r.place(3000, -12000, 320, { y: 1000, groundY: 0 });
      r.onGround = false;
      r.speed = 110;
      r.throttle = 0.8;
      r.eng.s.rpm = 0.85;
      r.st.gearDown = false;
      r.st.gearPosition = 0;
      r.st.gearCompression.fill(0);
    },
    step(run, t) {
      run.ctx.paused = t >= 2 && t < 4;
      const ck = run.script.cockpitView ?? 'cockpit';
      const modes = ['chase', 'chase', 'chase', 'chase', 'chase', 'chase', ck, ck, 'flyby', 'flyby', 'chase', 'chase'];
      run.cam.mode = modes[Math.min(11, Math.floor(t))];
      if (run.cam.mode === 'flyby' && !run.cam.point) {
        const p = run.rig.ahead(400, 80);
        run.cam.point = { x: p.x, y: 1000, z: p.z };
      }
    },
  },
];

/**
 * Prepares a script run against a context: creates the rig, sets ctx.aircraft, returns
 * { step(t, dt) } which advances the script, places the camera and publishes AI traffic.
 */
export function createRun(script, ctx, configs, runways) {
  const config = configs[script.aircraft];
  const rig = createRig(config);
  const run = {
    script, rig, ctx, traffic: [],
    cam: { ...script.camera },
    emit: (type, payload) => ctx.bus.emit(type, payload),
    rw: (id) => runwayById(id, runways) ?? runwayById(id, fallbackRunways()),
  };
  ctx.settings.spawnId = script.spawn;
  if (script.settings) Object.assign(ctx.settings, script.settings); // e.g. { callouts: false }
  ctx.paused = false;
  script.setup(run);
  // setup() changes the rig after place() (engine rpm, speed, airborne…): publish that state now,
  // so the very first audio frame already sees it (not an idle engine spooling up in frame 1)
  rig.write(0);
  ctx.ambient = { aircraft: run.traffic };
  ctx.aircraft = { id: script.aircraft, config, sim: null, state: rig.st };
  placeCamera(ctx, rig, run.cam);
  run.step = (t, dt) => {
    if (dt > 0) {
      script.step(run, t, dt);
      rig.step(dt);
    }
    ctx.time.elapsed = t;
    ctx.time.dt = dt;
    ctx.time.frame++;
    placeCamera(ctx, rig, run.cam);
  };
  return run;
}

export { KT, FT };
