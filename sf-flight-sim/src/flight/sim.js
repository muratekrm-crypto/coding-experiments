// 6-DOF flight simulator core: rigid body (mass, principal inertia) with quaternion attitude,
// integrated in fixed-size substeps (≤ 1/240 s) carved out of the variable frame dt.
// Per substep: kinematics → ground probe → air data → control laws → actuators (rate limits,
// flaps, gear, speedbrake, nosewheel) → engine → aero/thrust/gravity → gear & hard-point contacts →
// semi-implicit Euler integration → obstacle checks. Zero allocations in the hot loop.
import * as THREE from 'three';
import { KT } from '../core/geo.js';
import { G0, RHO0, isa, tasFromCas } from './atmosphere.js';
import { createEngine } from './engine.js';
import { createContacts } from './contacts.js';
import { createLaws } from './laws.js';
import { trimLevelFlight } from './trim.js';
import { updateKinematics, probeGround, updateAirData, updateFlapAero, computeForces, setAttitude } from './forces.js';

const H_MAX = 1 / 240;
const DEG = Math.PI / 180;
const RAD = 180 / Math.PI;
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const num = (v, d) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const NEUTRAL = Object.freeze({ pitch: 0, roll: 0, yaw: 0, throttle: 0, brake: 0, flapsDetent: 0, gearDown: true, parkingBrake: false, speedbrake: 0, lightsOn: true, trim: 0 });
const DEFAULT_SPAWN = Object.freeze({ x: 0, z: 0, alt: 0, heading: 0, onGround: true, speed: 0, flaps: 1, gearDown: true, throttle: 0 });

/**
 * Creates a flight simulator for one aircraft.
 * @param {{config:object, world?:object, bus?:object, settings?:object}} opts
 * @returns {{state:object, reset(spawn:object):void, update(dt:number, controls:object):void, config:object, core:object}}
 */
export function createFlightSim({ config, world = null, bus = null, settings = null } = {}) {
  const cfg = config;
  const nd = cfg.flapDetents.length;
  const maxFlap = Math.max(...cfg.flapDetents) || 1;
  const state = {
    position: new THREE.Vector3(),
    quaternion: new THREE.Quaternion(),
    velocity: new THREE.Vector3(),
    angularVelocity: new THREE.Vector3(),
    airspeed: 0, ias: 0, mach: 0, groundSpeed: 0, verticalSpeed: 0, altitudeMSL: 0, altitudeAGL: 0,
    heading: 0, pitch: 0, roll: 0, aoa: 0, sideslip: 0, gForce: 1,
    throttle: 0, engineRpm: 0, thrust: 0, afterburner: 0,
    flaps: 0, flapsDetent: 0, flapsAngle: 0,
    gearDown: true, gearPosition: 1, gearCompression: cfg.gear.wheels.map(() => 0),
    steering: 0, brake: 0, parkingBrake: false, speedbrake: 0,
    surfaces: { elevator: 0, aileron: 0, rudder: 0 },
    trim: 0,
    onGround: true, groundType: 'ground', scraping: false,
    stall: false, stallWarning: false, crashed: false, crashReason: null,
    lightsOn: true,
    wind: new THREE.Vector3(),
    time: 0,
    config: cfg,
  };

  const engine = createEngine(cfg.propulsion, cfg.engineCount);
  const contacts = createContacts(cfg);
  const laws = createLaws(cfg);
  const noseW = cfg.gear.wheels.find((w) => w.steerable);
  const mains = cfg.gear.wheels.filter((w) => !w.steerable);
  const mainZ = mains.reduce((s, w) => s + w.z, 0) / Math.max(mains.length, 1);
  const L = cfg.length;
  const B = cfg.wingspan;
  const probes = [
    [0, 0, 0],
    [0, 0, -0.42 * L],
    [0, 0, 0.4 * L],
    [-0.3 * B, 0, 0],
    [0.3 * B, 0, 0],
  ];
  const env = { T: 0, p: 0, rho: 0, a: 0 };

  const S = {
    cfg, A: cfg.aero, world, settings, bus, engine,
    m: cfg.mass,
    Ix: cfg.inertia.Iyy, // three-frame principal inertia: X = pitch, Y = yaw, Z = roll
    Iy: cfg.inertia.Izz,
    Iz: cfg.inertia.Ixx,
    pos: state.position, vel: state.velocity, quat: state.quaternion, w: state.angularVelocity,
    R: new Float64Array(9), wwx: 0, wwy: 0, wwz: 0, theta: 0, phi: 0, psi: 0,
    gnd: { height: 0.5, type: 'ground', friction: 0.8 }, groundH: 0, groundType: 'ground', hAGL: 0,
    windProbe: { x: 0.5, y: 0.5, z: 0.5, agl: 0.5, t: 0.5 },
    rho: RHO0, pres: 101325, sos: 340.3, windX: 0, windY: 0, windZ: 0,
    vbx: 0, vby: 0, vbz: 0, V: 0, alpha: 0, beta: 0, pA: 0, qA: 0, rA: 0, qbar: 0, mach: 0, ias: 0,
    gs: 0, track: 0,
    wheelbase: noseW ? Math.abs(mainZ - noseW.z) : 5,
    steerMaxRad: cfg.gear.steerMaxDeg * DEG, steerAngle: 0, steer: 0,
    tailTheta: cfg.tailStrikeDeg * DEG,
    de: 0, da: 0, dr: 0, cmdE: 0, cmdA: 0, cmdR: 0, cmdSteer: 0, trim: 0, trimRate: 0,
    flapIdx: 0, flapAngle: 0, flapCache: NaN, dCL0: 0, clMax: cfg.aero.flaps.clMax[0], dCD: 0, dCm: 0,
    gearDown: true, gearPos: 1, sb: 0, sbCmd: 0, brakeCmd: 0, brakeEff: 0, parkingBrake: false, lightsOn: true,
    throttle: 0,
    ai: { alpha: 0, beta: 0, phat: 0, qhat: 0, rhat: 0, de: 0, da: 0, dr: 0, tailq: 1, dCL0: 0, clMax: 1, dCD: 0, dCm: 0, gear: 0, sb: 0, ge: 1, mach: 0, cl0: 0.5, clMaxEff: 1.5, CLw: 0.5 },
    co: { CL: 0, CD: 0, CY: 0, Cl: 0, Cm: 0, Cn: 0, aPk: 0.3, aNk: -0.3, stall: 0 },
    aPk: 0.3, aNk: -0.3, stallFrac: 0,
    Fx: 0, Fy: 0, Fz: 0, Mx: 0, My: 0, Mz: 0,
    wowAny: false, wowNose: false, wowMain: false, scraping: false, contactType: null,
    enginePos: cfg.propulsion.positions,
    airTime: 0, t: 0, h: 0.5 / 240, gF: 1,
    crashed: false, crashReason: null,
    collideDist: 0, collideT: 0,
    crash: null,
  };
  S.crash = (reason) => {
    if (S.crashed) return;
    S.crashed = true;
    S.crashReason = reason;
    S.vel.set(0, 0, 0);
    S.w.set(0, 0, 0);
    engine.thrust = 0;
    engine.afterburner = 0;
    engine.rpm = 0;
  };

  function readControls(c) {
    S.throttle = clamp(num(c.throttle, S.throttle), 0, 1);
    const fi = clamp(Math.round(num(c.flapsDetent, S.flapIdx)), 0, nd - 1);
    if (fi !== S.flapIdx) {
      S.flapIdx = fi;
      bus?.emit('aircraft:flaps', { detent: fi });
    }
    if (cfg.retractableGear && typeof c.gearDown === 'boolean' && c.gearDown !== S.gearDown) {
      // weight-on-wheels interlock: the gear cannot be raised on the ground
      if (c.gearDown || !(S.wowAny || S.wowMain)) {
        S.gearDown = c.gearDown;
        bus?.emit('aircraft:gear', { down: S.gearDown });
      }
    }
    S.brakeCmd = clamp(num(c.brake, 0), 0, 1);
    S.parkingBrake = !!c.parkingBrake;
    S.brakeEff = S.parkingBrake ? 1 : S.brakeCmd;
    const sbv = typeof c.speedbrake === 'boolean' ? (c.speedbrake ? 1 : 0) : num(c.speedbrake, 0);
    S.sbCmd = cfg.hasSpeedbrake ? clamp(sbv, 0, 1) : 0;
    if (typeof c.lightsOn === 'boolean') S.lightsOn = c.lightsOn;
    S.trimRate = clamp(num(c.trim, 0), -1, 1);
  }

  function actuators() {
    const h = S.h;
    const CT = cfg.controls;
    const G = cfg.gear;
    S.de += Math.max(-CT.elevatorRate * h, Math.min(CT.elevatorRate * h, S.cmdE - S.de));
    S.da += Math.max(-CT.aileronRate * h, Math.min(CT.aileronRate * h, S.cmdA - S.da));
    S.dr += Math.max(-CT.rudderRate * h, Math.min(CT.rudderRate * h, S.cmdR - S.dr));
    const ft = Math.max(0, Math.min(1, (S.gs - 3) / 22));
    const f = ft * ft * (3 - 2 * ft);
    S.steerMaxRad = (G.steerMaxDeg + (G.steerHighSpeedDeg - G.steerMaxDeg) * f) * DEG;
    const target = S.wowAny ? Math.max(-1, Math.min(1, S.cmdSteer)) * S.steerMaxRad : 0;
    const ss = G.steerRate * DEG * h;
    S.steerAngle += Math.max(-ss, Math.min(ss, target - S.steerAngle));
    S.steer = S.steerAngle / (G.steerMaxDeg * DEG);
    const fs = cfg.flapRate * h;
    S.flapAngle += Math.max(-fs, Math.min(fs, cfg.flapDetents[S.flapIdx] - S.flapAngle));
    if (cfg.retractableGear) {
      const gs = h / cfg.gearTime;
      S.gearPos += Math.max(-gs, Math.min(gs, (S.gearDown ? 1 : 0) - S.gearPos));
    }
    const bs = h / 1.5;
    S.sb += Math.max(-bs, Math.min(bs, S.sbCmd - S.sb));
  }

  function integrate() {
    const h = S.h;
    const m = S.m;
    const vel = S.vel;
    const pos = S.pos;
    vel.x += (S.Fx / m) * h;
    vel.y += (S.Fy / m) * h;
    vel.z += (S.Fz / m) * h;
    pos.x += vel.x * h;
    pos.y += vel.y * h;
    pos.z += vel.z * h;
    const w = S.w;
    const wx = w.x;
    const wy = w.y;
    const wz = w.z;
    w.x = wx + ((S.Mx - (S.Iz - S.Iy) * wy * wz) / S.Ix) * h;
    w.y = wy + ((S.My - (S.Ix - S.Iz) * wz * wx) / S.Iy) * h;
    w.z = wz + ((S.Mz - (S.Iy - S.Ix) * wx * wy) / S.Iz) * h;
    const q = S.quat;
    const qx = q.x;
    const qy = q.y;
    const qz = q.z;
    const qw = q.w;
    const hh = 0.5 * h;
    const ox = w.x;
    const oy = w.y;
    const oz = w.z;
    let nx = qx + (qw * ox + qy * oz - qz * oy) * hh;
    let ny = qy + (qw * oy + qz * ox - qx * oz) * hh;
    let nz = qz + (qw * oz + qx * oy - qy * ox) * hh;
    let nw = qw + (-qx * ox - qy * oy - qz * oz) * hh;
    const inv = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz + nw * nw);
    // write the components directly: Quaternion.set(x, y, z, w) is too big to be inlined and
    // passing 4 doubles to a non-inlined call boxes them (garbage every substep)
    q._x = nx * inv;
    q._y = ny * inv;
    q._z = nz * inv;
    q._w = nw * inv;
    q._onChangeCallback();
  }

  function checkObstacles() {
    const h = S.h;
    if (!world || !world.obstacles || world.obstacles.length === 0) return;
    const vel = S.vel;
    S.collideDist += Math.sqrt(vel.x * vel.x + vel.y * vel.y + vel.z * vel.z) * h;
    S.collideT += h;
    const r = cfg.collisionRadius;
    if (S.collideDist < 0.7 * r && S.collideT < 1 / 15) return;
    S.collideDist = 0;
    S.collideT = 0;
    if (S.wowAny && S.gs < 1.5) return; // parked / taxiing at walking pace: never "collide" at the gate
    const R = S.R;
    const pos = S.pos;
    for (let i = 0; i < probes.length; i++) {
      const p = probes[i];
      const x = pos.x + R[0] * p[0] + R[1] * p[1] + R[2] * p[2];
      const y = pos.y + R[3] * p[0] + R[4] * p[1] + R[5] * p[2];
      const z = pos.z + R[6] * p[0] + R[7] * p[1] + R[8] * p[2];
      const hit = world.collide(x, y, z, r);
      if (hit) {
        S.crash(`Collided with ${hit.label ?? hit.name ?? 'an obstacle'}`);
        return;
      }
    }
  }

  function step(c) {
    const h = S.h;
    S.t += h;
    updateKinematics(S);
    probeGround(S);
    updateAirData(S);
    const vel = S.vel;
    S.gs = Math.sqrt(vel.x * vel.x + vel.z * vel.z);
    S.track = Math.atan2(vel.x, -vel.z);
    if (S.trimRate !== 0) S.trim = clamp(S.trim + S.trimRate * cfg.controls.trimRate * h, -1, 1);
    laws.run(S, c, settings?.flightAssist !== false);
    actuators();
    updateFlapAero(S);
    engine.update(S);
    computeForces(S);
    if (S.hAGL < contacts.reach) contacts.apply(S);
    else contacts.clear(S);
    if (S.crashed) return;
    if (S.hAGL < -0.5) {
      S.crash(S.groundType === 'water' ? (S.pos.x > -14000 ? 'Ditched in the Bay' : 'Ditched in the Pacific') : 'Crashed into terrain');
      return;
    }
    const R = S.R;
    const mg = S.m * G0;
    const gRaw = (S.Fx * R[1] + (S.Fy + mg) * R[4] + S.Fz * R[7]) / mg;
    S.gF += (gRaw - S.gF) * Math.min(1, h / 0.05);
    if (S.wowAny) {
      if (S.airTime > 0.5) bus?.emit('aircraft:touchdown', { verticalSpeed: vel.y, groundSpeed: S.gs, runway: S.contactType });
      S.airTime = 0;
    } else S.airTime += h;
    integrate();
    checkObstacles();
  }

  function refresh() {
    updateKinematics(S);
    probeGround(S);
    updateAirData(S);
    const vel = S.vel;
    state.airspeed = S.V;
    state.ias = S.ias;
    state.mach = S.mach;
    state.groundSpeed = Math.sqrt(vel.x * vel.x + vel.z * vel.z);
    state.verticalSpeed = vel.y;
    state.altitudeMSL = S.pos.y;
    state.altitudeAGL = Math.max(0, S.hAGL - cfg.gearHeight);
    state.heading = (((S.psi * RAD) % 360) + 360) % 360;
    state.pitch = S.theta * RAD;
    state.roll = S.phi * RAD;
    state.aoa = S.alpha * RAD;
    state.sideslip = S.beta * RAD;
    state.gForce = S.gF;
    state.throttle = S.throttle;
    state.engineRpm = engine.rpm;
    state.thrust = engine.thrust;
    state.afterburner = engine.afterburner;
    state.flaps = S.flapAngle / maxFlap;
    state.flapsDetent = S.flapIdx;
    state.flapsAngle = S.flapAngle;
    state.gearDown = S.gearDown;
    state.gearPosition = S.gearPos;
    for (let i = 0; i < contacts.count; i++) state.gearCompression[i] = contacts.comp[i];
    state.steering = S.steer;
    state.brake = S.brakeEff;
    state.parkingBrake = S.parkingBrake;
    state.speedbrake = S.sb;
    state.surfaces.elevator = S.de;
    state.surfaces.aileron = S.da;
    state.surfaces.rudder = S.dr;
    state.trim = S.trim;
    state.onGround = S.wowAny || S.scraping;
    state.groundType = S.contactType ?? S.groundType;
    state.scraping = S.scraping;
    state.crashed = S.crashed;
    state.crashReason = S.crashReason;
    state.lightsOn = S.lightsOn;
    state.wind.x = S.windX;
    state.wind.y = S.windY;
    state.wind.z = S.windZ;
    state.time = S.t;
    // stall (with hysteresis) and warning
    const air = !S.wowAny && S.V > 10 && !S.crashed;
    const a = S.alpha;
    let stall = state.stall;
    if (!air) stall = false;
    else if (!stall && (a > S.aPk + 0.5 * DEG || a < S.aNk - 0.5 * DEG)) stall = true;
    else if (stall && a < S.aPk - 1 * DEG && a > S.aNk + 1 * DEG) stall = false;
    if (stall !== state.stall) {
      state.stall = stall;
      bus?.emit('aircraft:stall', { stall });
    }
    state.stallWarning = air && (stall || a > S.aPk - 3.5 * DEG);
  }

  function reset(spawn) {
    const sp = spawn ?? DEFAULT_SPAWN;
    S.crashed = false;
    S.crashReason = null;
    S.t = 0;
    S.airTime = spawn?.onGround === false ? 10 : 0;
    S.collideDist = 0;
    S.collideT = 0;
    state.stall = false;
    engine.reset();
    const notch = clamp(Math.round(num(sp.flaps, 0)), 0, 3);
    S.flapIdx = clamp(cfg.spawnFlaps?.[notch] ?? notch, 0, nd - 1);
    S.flapAngle = cfg.flapDetents[S.flapIdx];
    S.flapCache = NaN;
    const onGround = !!sp.onGround;
    S.gearDown = !cfg.retractableGear || onGround || sp.gearDown !== false;
    S.gearPos = S.gearDown ? 1 : 0;
    S.sb = 0;
    S.sbCmd = 0;
    S.brakeCmd = 0;
    S.parkingBrake = !!sp.parkingBrake;
    S.brakeEff = S.parkingBrake ? 1 : 0;
    S.lightsOn = true;
    S.de = S.da = S.dr = 0;
    S.cmdE = S.cmdA = S.cmdR = S.cmdSteer = 0;
    S.steerAngle = 0;
    S.steer = 0;
    S.gF = 1;
    S.trimRate = 0;
    const psi = num(sp.heading, 0) * DEG;
    const x = num(sp.x, 0);
    const z = num(sp.z, 0);
    const gh = world ? world.groundAt(x, z, S.gnd).height : 0;
    S.vel.set(0, 0, 0);
    S.w.set(0, 0, 0);
    if (onGround) {
      S.pos.set(x, gh + cfg.gearHeight, z);
      setAttitude(S.quat, psi, 0, 0);
      S.throttle = clamp(num(sp.throttle, 0), 0, 1);
      S.trim = cfg.takeoffTrim;
      contacts.reset(true);
      S.wowAny = S.wowNose = S.wowMain = true;
      S.scraping = false;
      S.contactType = null;
      updateKinematics(S);
      probeGround(S);
      updateAirData(S);
      updateFlapAero(S);
      engine.update(S, 0);
      computeForces(S);
    } else {
      S.pos.set(x, Math.max(num(sp.alt, 300), gh + cfg.gearHeight + 10), z);
      contacts.reset(false);
      S.wowAny = S.wowNose = S.wowMain = false;
      S.scraping = false;
      S.contactType = null;
      setAttitude(S.quat, psi, 0, 0);
      updateKinematics(S);
      probeGround(S);
      updateFlapAero(S);
      isa(S.pos.y, env);
      const vs = Math.sqrt((2 * S.m * G0) / (RHO0 * cfg.wingArea * S.clMax));
      const ias = Math.max(num(sp.speed, 0), 1.3 * vs);
      const tas = tasFromCas(ias, env.p, env.a, env.rho);
      const tr = trimLevelFlight(S, tas, psi);
      S.throttle = tr.throttle;
      S.trim = tr.de;
      S.de = S.cmdE = tr.de;
    }
    laws.reset(S, onGround, x, z, psi);
    refresh();
  }

  /**
   * Advances the simulation by dt seconds (clamped to 0.1 s) with the given controls.
   * @param {number} dt
   * @param {object} controls see CONTRACTS.md (pitch, roll, yaw, throttle, brake, flapsDetent, …)
   */
  function update(dt, controls) {
    const c = controls ?? NEUTRAL;
    readControls(c);
    if (!(dt > 0) || S.crashed) {
      if (S.crashed && dt > 0) S.t += Math.min(dt, 0.1);
      refresh();
      return;
    }
    const d = dt > 0.1 ? 0.1 : dt;
    const n = Math.ceil(d / H_MAX - 1e-9);
    S.h = d / n; // read by every stage (a double argument would be boxed per call)
    for (let i = 0; i < n; i++) {
      step(c);
      if (S.crashed) break;
    }
    if (!S.crashed && !S.wowAny) {
      if (S.ias > cfg.vSpeeds.vne * KT * 1.25) S.crash('Structural failure (overspeed)');
      else if (S.gF > cfg.gLimit * 1.5 || S.gF < cfg.gLimitNeg * 1.5) S.crash('Structural failure (over-g)');
    }
    refresh();
  }

  reset(DEFAULT_SPAWN);
  return { state, reset, update, config: cfg, core: S, laws, contacts };
}
