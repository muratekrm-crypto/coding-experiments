// Aircraft systems: state object (ARCHITECTURE §9), flap / gear / spoiler actuators, lights,
// engine start/stop, fuel, warnings (stall, GPWS pull-up, overspeed, gear) and crash
// detection (ground/water impacts from the gear model, building/bridge collisions via
// world.collideSphere, structural overstress / overspeed).

import * as THREE from 'three';
import { DEG, G0, clamp, interp, moveToward } from '../fdm/util.js';

/** Fresh §9 state object (all fields present). */
export function createState() {
  return {
    position: new THREE.Vector3(), quaternion: new THREE.Quaternion(), velocity: new THREE.Vector3(), angularVelocity: new THREE.Vector3(),
    ias: 0, tas: 0, gs: 0, mach: 0, vs: 0, altitude: 0, agl: 0, heading: 0, pitch: 0, roll: 0, aoa: 0, beta: 0, gLoad: 1,
    onGround: true, crashed: false, stall: false, overspeed: false,
    controls: { pitch: 0, roll: 0, yaw: 0, throttle: 0, flaps: 0, flapsPos: 0, gear: 1, gearPos: 1, brakes: 0, parkingBrake: false,
      spoilers: 0, trim: 0, autopilot: { on: false, altitude: 0, heading: 0 } },
    engine: { running: true, rpm: 0, n1: 0, thrust: 0, power: 0, afterburner: 0 },
    surfaces: { aileron: 0, elevator: 0, rudder: 0, flaps: 0, spoilers: 0, steer: 0 },
    lights: { nav: true, beacon: true, strobe: true, landing: false, taxi: false },
    wheels: [
      { name: 'nose', compression: 0, onGround: false, spin: 0 },
      { name: 'mainL', compression: 0, onGround: false, spin: 0 },
      { name: 'mainR', compression: 0, onGround: false, spin: 0 },
    ],
    fuel: 1, warnings: { stall: false, pullUp: false, overspeed: false, gear: false },
    // ---- extras (documented in docs/agents/G1.md)
    fuelKg: 0, accel: new THREE.Vector3(), groundType: '', fcsMode: 'direct', stallWarning: 0,
    assists: { autoRudder: true, autoTrim: true, bankHold: true }, time: 0, stab: 0, flightPath: 0, turnRate: 0,
  };
}

const _c = new THREE.Vector3();
const _g = { normal: new THREE.Vector3() };
const GPWS_T = [4, 8, 12, 16, 20];

export class AircraftSystems {
  constructor(fdm, def, state) {
    this.fdm = fdm; this.def = def; this.cfg = fdm.cfg; this.s = state;
    this.flapIndex = 0;
    this.gearCmd = 1;
    this.spoilerCmd = 0;
    this.fuelKg = this.cfg.fuel.initialKg;
    this._gpwsT = 0;
    this._overT = 0;
    this._touchT = -10;
    this.crash = null;
  }

  /** Apply a spawn configuration { flaps 0..1, gear 0|1, throttle, brakes }. */
  configure(cfg, onGround) {
    const det = this.def.flaps.detents;
    let best = 0;
    for (let i = 0; i < det.length; i++) if (Math.abs(det[i] - (cfg.flaps || 0)) < Math.abs(det[best] - (cfg.flaps || 0))) best = i;
    this.flapIndex = best;
    const fp = det[best];
    const ctl = this.fdm.ctl;
    ctl.flapPos = fp; this._flapGeom(fp);
    const retract = this.def.geometry.gear.retractable;
    this.gearCmd = !retract || onGround ? 1 : cfg.gear ? 1 : 0;
    ctl.gearPos = this.gearCmd;
    this.spoilerCmd = 0; ctl.spoiler = 0;
    const s = this.s;
    s.controls.parkingBrake = !!(onGround && cfg.brakes);
    s.lights.nav = true; s.lights.beacon = true; s.lights.strobe = !onGround || true;
    s.lights.landing = onGround || fp > 0.3; s.lights.taxi = onGround;
    this.fuelKg = this.cfg.fuel.initialKg;
    this.crash = null;
    this._overT = 0;
  }

  _flapGeom(pos) {
    const f = this.def.flaps, ctl = this.fdm.ctl;
    ctl.flapDeg = interp(f.detents, f.anglesDeg, pos);
    ctl.slatDeg = f.slatsDeg ? interp(f.detents, f.slatsDeg, pos) : 0;
  }

  handleAction(a, ctx) {
    const s = this.s, det = this.def.flaps.detents;
    switch (a) {
      case 'gear':
        if (!this.def.geometry.gear.retractable) break;
        if (this.gearCmd === 1 && (this.fdm.gear.wow || s.onGround)) break;   // weight-on-wheels interlock
        this.gearCmd = this.gearCmd ? 0 : 1; break;
      case 'flapsDown': this.flapIndex = Math.min(det.length - 1, this.flapIndex + 1); break;
      case 'flapsUp': this.flapIndex = Math.max(0, this.flapIndex - 1); break;
      case 'parkingBrake': s.controls.parkingBrake = !s.controls.parkingBrake; break;
      case 'spoilers': if (this.cfg.controls.spoilerInFlight !== undefined || this.cfg.aero.speedbrakeArea) this.spoilerCmd = this.spoilerCmd ? 0 : 1; break;
      case 'landingLights': { const v = !(s.lights.landing || s.lights.taxi); s.lights.landing = v; s.lights.taxi = v; break; }
      case 'navLights': { const v = !(s.lights.nav && s.lights.strobe); s.lights.nav = v; s.lights.beacon = v; s.lights.strobe = v; break; }
      case 'engine': if (this.fdm.engine.running || this.fdm.engine.starting > 0) this.fdm.engine.stop(); else if (this.fuelKg > 0) this.fdm.engine.start(); break;
      default: break;
    }
  }

  /** Actuators + consumables, before the physics step. */
  preStep(dt, throttle) {
    const ctl = this.fdm.ctl, c = this.cfg.controls, det = this.def.flaps.detents;
    const target = det[this.flapIndex];
    ctl.flapPos = moveToward(ctl.flapPos, target, dt / Math.max(0.5, c.flapTime));
    this._flapGeom(ctl.flapPos);
    if (this.def.geometry.gear.retractable) ctl.gearPos = moveToward(ctl.gearPos, this.gearCmd, dt / Math.max(0.5, c.gearTime));
    // spoilers: A320 ground spoilers auto-extend on the ground at idle
    let sp = this.spoilerCmd * (this.fdm.gear.wow ? 1 : (c.spoilerInFlight ?? 1));
    if (c.spoilerInFlight !== undefined && this.fdm.gear.wow && throttle < 0.05 && this.s.gs > 20) sp = 1;
    ctl.spoiler = moveToward(ctl.spoiler, sp, dt / 1.2);
    ctl.throttle = throttle;
    // fuel
    this.fuelKg = Math.max(0, this.fuelKg - this.fdm.engine.fuelFlow * dt);
    if (this.fuelKg <= 0 && this.fdm.engine.running) this.fdm.engine.stop();
  }

  /** Warnings, crash checks and the non-physics state fields, after the physics step. */
  postStep(dt, world, pilot, fcs, ap) {
    const s = this.s, fdm = this.fdm, ctl = fdm.ctl, e = fdm.engine, lim = this.cfg.limits;
    s.time = fdm.time;
    // --- controls / surfaces / engine
    const sc = s.controls;
    sc.pitch = pilot.pitch; sc.roll = pilot.roll; sc.yaw = pilot.yaw; sc.throttle = ctl.throttle;
    sc.flaps = this.def.flaps.detents[this.flapIndex]; sc.flapsPos = ctl.flapPos;
    sc.gear = this.gearCmd; sc.gearPos = ctl.gearPos; sc.brakes = Math.max(pilot.brakes, sc.parkingBrake ? 1 : 0);
    sc.spoilers = this.spoilerCmd; sc.trim = fcs.trimNorm();
    sc.autopilot.on = !!ap.on; sc.autopilot.altitude = ap.altitude; sc.autopilot.heading = ap.heading;
    const sf = s.surfaces;
    sf.aileron = ctl.aileron; sf.elevator = ctl.elevator; sf.rudder = ctl.rudder; sf.flaps = ctl.flapPos; sf.spoilers = ctl.spoiler; sf.steer = ctl.steer;
    s.stab = ctl.stab;
    const se = s.engine;
    se.running = e.running; se.rpm = e.rpm; se.n1 = e.n1; se.thrust = e.thrust; se.power = e.power; se.afterburner = e.ab || 0;
    for (let i = 0; i < 3; i++) {
      const w = fdm.gear.wheels[i], o = s.wheels[i];
      o.compression = clamp(w.c / w.stroke, 0, 1); o.onGround = w.contact; o.spin = w.spin;
    }
    s.fuelKg = this.fuelKg; s.fuel = this.fuelKg / this.cfg.fuel.capacityKg;
    s.accel.copy(fdm.specific);
    s.groundType = fdm.gear.anyContact ? fdm.gear.groundType : '';
    s.fcsMode = fcs.mode;
    s.assists.autoRudder = fcs.assist.autoRudder; s.assists.autoTrim = fcs.assist.autoTrim; s.assists.bankHold = fcs.assist.bankHold;
    s.flightPath = s.tas > 5 ? Math.asin(clamp(s.vs / s.tas, -1, 1)) / DEG : 0;
    s.turnRate = -fdm.omega.y / DEG;

    // --- stall
    const ao = fdm.ao;
    const airborne = !fdm.gear.wow && s.ias > 12;
    const r0 = this.cfg.speeds.stallWarnRatio || 0.8;
    s.stallWarning = airborne ? clamp((ao.stallRatio - r0) / (1 - r0), 0, 1) : 0;
    s.stall = airborne && (ao.sepWing > 0.25 || ao.stallRatio > 1.02);
    s.warnings.stall = airborne && (s.stallWarning > 0 || s.stall);
    // --- overspeed
    s.overspeed = s.ias > lim.vne || (lim.mmo > 0 && s.mach > lim.mmo);
    s.warnings.overspeed = s.overspeed;
    // --- gear warning
    s.warnings.gear = this.def.geometry.gear.retractable && ctl.gearPos < 0.99 && !fdm.gear.anyContact && s.agl < 152 && ctl.throttle < 0.35 && s.vs < 1;
    // --- GPWS (4 Hz)
    this._gpwsT -= dt;
    if (this._gpwsT <= 0) { this._gpwsT = 0.25; s.warnings.pullUp = this._gpws(world); }

    // --- crash detection
    const events = fdm.gear.events;
    for (const ev of events) {
      if (ev.type === 'touchdown') { this.onTouchdown?.(ev); }
      else if (ev.type === 'scrape') { this.onScrape?.(ev); }
      else if (ev.type === 'crash' && !this.crash) this.crash = { reason: ev.reason, part: ev.part || ev.wheel || '', detail: ev };
    }
    events.length = 0;
    if (!this.crash && fdm.pos.y < fdm.groundH - 1.5 && fdm.contactActive) this.crash = { reason: fdm.groundWater ? 'water' : 'terrain' };
    if (!this.crash && world && world.collideSphere && fdm.pos.y < 900) {
      const R = fdm.R, P = fdm.pos;
      for (const sp of this.cfg.spheres) {
        _c.set(P.x + R[0] * sp[0] + R[1] * sp[1] + R[2] * sp[2], P.y + R[3] * sp[0] + R[4] * sp[1] + R[5] * sp[2], P.z + R[6] * sp[0] + R[7] * sp[1] + R[8] * sp[2]);
        const hit = world.collideSphere(_c, sp[3]);
        if (hit) { this.crash = { reason: 'collision', part: hit.name || 'object' }; break; }
      }
    }
    if (!this.crash) {
      const gl = s.gLoad;
      const over = gl > lim.nPos * lim.ultimate || gl < lim.nNeg * lim.ultimate;
      this._overT = over && !fdm.gear.anyContact ? this._overT + dt : 0;
      if (this._overT > 0.12) this.crash = { reason: 'overstress', g: gl };
      if (s.ias > lim.vne * lim.overspeedCrash || (lim.mmo > 0 && s.mach > lim.mmo + (lim.mmo > 1 ? 0.25 : 0.12))) this.crash = { reason: 'overspeed' };
    }
    return this.crash;
  }

  _gpws(world) {
    const s = this.s, fdm = this.fdm;
    if (!world || fdm.gear.anyContact || s.agl < 10 || s.crashed) return false;
    const sink = -s.vs;
    const mode1 = s.agl < 750 && sink > 5 + s.agl * 0.06;
    const landingCfg = fdm.ctl.gearPos > 0.9 && fdm.ctl.flapPos > 0.3;
    let ahead = false;
    const v = fdm.vel;
    for (const t of GPWS_T) {
      const y = fdm.pos.y + (v.y < 0 ? v.y : v.y * 0.3) * t;
      const h = world.getGround(fdm.pos.x + v.x * t, fdm.pos.z + v.z * t, Infinity, _g).height;
      if (y - h < 25 + 2 * t) { ahead = true; break; }
    }
    if (landingCfg && s.agl < 400 && sink < 7) ahead = false;
    return mode1 || ahead;
  }
}
