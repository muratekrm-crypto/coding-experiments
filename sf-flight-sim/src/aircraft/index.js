// Aircraft manager (ARCHITECTURE §9): owns the player aircraft — flight model (fdm/),
// controls & autopilot (controls/), systems & crash detection (systems/) — and the G2
// visual model (models/). Physics runs in fixedUpdate at 120 Hz; the render pose is
// interpolated with engine.time.alpha in update().
//
//   engine.aircraft = { types, player, spawn(typeId, spawn), reset(), setAssist(name, on) }
//   player = { typeId, def, state, pose, model, fdm, fcs, pilot, autopilot, systems }

import * as THREE from 'three';
import { AIRCRAFT_DEFS, AIRCRAFT_LIST } from './defs/index.js';
import { FlightModel } from './fdm/model.js';
import { PilotInput } from './controls/pilot.js';
import { FlightControls } from './controls/fcs.js';
import { Autopilot } from './controls/autopilot.js';
import { AircraftSystems, createState } from './systems/index.js';
import { DEG, clamp } from './fdm/util.js';

const ORDER_AIRCRAFT = 100;
const CRASH_TEXT = {
  water: 'Crashed into the water', terrain: 'Terrain impact', 'hard-landing': 'Hard landing — gear collapsed', 'gear-collapse': 'Gear collapsed',
  'belly-landing': 'Belly landing', 'wing-strike': 'Wing strike', 'engine-strike': 'Engine pod strike', 'prop-strike': 'Propeller strike',
  'tail-strike': 'Tail strike', collision: 'Collision', overstress: 'Structural failure (overstress)', overspeed: 'Structural failure (overspeed)',
};

export class AircraftManager {
  constructor(engine, modelsModule = null) {
    this.name = 'aircraft';
    this.order = ORDER_AIRCRAFT;
    this.engine = engine;
    this.types = AIRCRAFT_LIST.map((id) => ({ id, name: AIRCRAFT_DEFS[id].name, short: AIRCRAFT_DEFS[id].short }));
    this.player = null;
    this.currentSpawn = null;
    this.assists = { autoRudder: true, autoTrim: true, bankHold: true };
    this._models = modelsModule;
    this._seed = 1;
    this._view = 'external';
    this._off = [];
    const ev = engine.events;
    if (ev) {
      this._off.push(ev.on('camera-mode', ({ mode } = {}) => {
        this._view = mode === 'cockpit' ? 'cockpit' : 'external';
        try { this.player?.model?.setView?.(this._view); } catch (e) { console.warn('[aircraft] setView failed', e); }
      }));
    }
    try {
      const st = engine.settings;
      if (st?.get?.('assistAutoRudder') === false) this.assists.autoRudder = false;
      if (st?.get?.('assistAutoTrim') === false) this.assists.autoTrim = false;
      if (st?.get?.('assistBankHold') === false) this.assists.bankHold = false;
    } catch { /* ignore */ }
  }

  /** Enable/disable a piloting assist: 'autoRudder' | 'autoTrim'. */
  setAssist(name, on) {
    this.assists[name] = !!on;
    if (this.player) this.player.fcs.assist[name] = !!on;
  }

  /**
   * Spawn the player aircraft. `spawn` comes from core/spawns.js resolveSpawn():
   * { id, position, heading, onGround, speed (TAS m/s), altitude, config: { flaps, gear, throttle, brakes } }
   */
  spawn(typeId, spawn) {
    const engine = this.engine;
    if (!AIRCRAFT_DEFS[typeId]) typeId = 'c172';
    const def = AIRCRAFT_DEFS[typeId];
    const prev = this.player;
    spawn = spawn || { id: 'default', position: new THREE.Vector3(0, 0, 0), heading: 0, onGround: true, speed: 0, config: { flaps: 0, gear: 1, throttle: 0, brakes: 1 } };
    this.currentSpawn = spawn;
    const fdm = new FlightModel(def, { seed: 1000 + this._seed++ * 7919 });
    // Mild, random stall asymmetry: one wing lets go first (wing-drop tendency).
    const asym = fdm.cfg.aero.wing.stallAsym || 0;
    const side = Math.random() < 0.5 ? -1 : 1;
    for (const s of fdm.aero.surfaces.wing.list) s.asym = 1 - side * s.side * asym * (0.6 + 0.4 * Math.random());
    const state = createState();
    const systems = new AircraftSystems(fdm, def, state);
    const pilot = new PilotInput();
    const fcs = new FlightControls(fdm);
    Object.assign(fcs.assist, this.assists);
    const ap = new Autopilot(fdm.cfg.fcs, fdm.cfg.speeds);
    const world = engine.world;
    const cfg = spawn.config || {};
    const onGround = !!spawn.onGround;
    systems.configure(cfg, onGround);
    const trimKey = fdm.cfg.controls.trimType === 'stab' ? 'stab' : 'elevator';
    const sp = fdm.cfg.speeds;
    // Direct-law aircraft are rigged (fixed aileron/rudder tabs) for hands-off cruise.
    if (fdm.cfg.fcs.type !== 'fbw') {
      const rig = fdm.trimAirborne(new THREE.Vector3(0, 900, 0), 0, sp.cruise, 0, trimKey, true);
      fcs.rigAil = rig.aileron; fcs.rigRud = rig.rudder;
      fdm.ctl.aileron = 0; fdm.ctl.rudder = 0;
    }
    let throttle = 0, trimValue = 0;
    if (onGround) {
      // Take-off trim: trimmed for the initial climb speed in the spawn flap setting.
      const p = spawn.position.clone(); p.y += 300;
      const tr = fdm.trimAirborne(p, spawn.heading || 0, sp.takeoffTrim, 0, trimKey);
      trimValue = tr.trim;
      fdm.ctl.elevator = trimKey === 'elevator' && fdm.cfg.fcs.type !== 'fbw' ? trimValue : 0;
      fdm.ctl.stab = trimKey === 'stab' ? trimValue : 0;
      fdm.placeOnGround(world, spawn.position.x, spawn.position.z, spawn.heading || 0);
      fdm.engine.reset(true, 0, 0, fdm.atm, 0);
      throttle = 0;
      fdm.ctl.throttle = 0;
      fdm.ctl.brakeL = fdm.ctl.brakeR = 1;
    } else {
      const flapsOut = fdm.ctl.flapPos > 0.05;
      let v = spawn.speed || sp.cruise;
      const minV = flapsOut ? sp.approach : sp.minClean;
      if (v < minV) v = minV;
      const gamma = /final/.test(spawn.id || '') ? -3 * DEG : 0;
      const pos = spawn.position.clone();
      if (spawn.altitude !== undefined) pos.y = spawn.altitude;
      const tr = fdm.trimAirborne(pos, spawn.heading || 0, v, gamma, trimKey);
      trimValue = tr.trim;
      throttle = tr.throttle;
      fdm.ctl.aileron = fcs.rigAil || 0; fdm.ctl.rudder = fcs.rigRud || 0;
      fdm.ctl.brakeL = fdm.ctl.brakeR = 0;
    }
    fcs.reset(trimValue, onGround);
    pilot.reset(throttle);
    // 1 g specific force until the first physics step (HUD g-meter, camera effects)
    { const R = fdm.R, g = 9.80665; fdm.specific.set(R[3] * g, R[4] * g, R[5] * g); }
    fdm.ctl.throttle = throttle;
    fdm.sampleGround(world);
    fdm.writeState(state);
    systems.postStep(0, null, pilot, fcs, ap);
    state.crashed = false;

    // Visual model (reuse when the type is unchanged).
    let model = prev && prev.typeId === typeId ? prev.model : null;
    if (prev && prev.model && prev.model !== model) {
      try { prev.model.object3d?.parent?.remove(prev.model.object3d); prev.model.dispose?.(); } catch (e) { console.warn('[aircraft] model dispose failed', e); }
    }
    if (!model && this._models?.createAircraftModel && engine.scene) {
      try {
        model = this._models.createAircraftModel(typeId, engine);
        if (model?.object3d) engine.scene.add(model.object3d);
        model?.setView?.(this._view);
      } catch (e) { console.warn('[aircraft] createAircraftModel failed', e); model = null; }
    }
    const pose = { position: fdm.pos.clone(), quaternion: fdm.quat.clone() };
    const player = {
      typeId, def, state, pose, model, fdm, fcs, pilot, autopilot: ap, systems,
      prevPos: fdm.pos.clone(), prevQuat: fdm.quat.clone(),
    };
    systems.onTouchdown = (ev) => this._touchdown(player, ev);
    systems.onScrape = (ev) => this._scrape(player, ev);
    this.player = player;
    if (onGround) this._settle(player, 0.6);
    player.prevPos.copy(fdm.pos); player.prevQuat.copy(fdm.quat);
    pose.position.copy(fdm.pos); pose.quaternion.copy(fdm.quat);
    try { model?.update?.(state, pose, 0); } catch (e) { console.warn('[aircraft] model.update failed', e); }
    if (!prev || prev.typeId !== typeId) engine.events?.emit('aircraft-changed', { type: typeId });
    return player;
  }

  /** Let the gear settle at rest (brakes on), then zero the motion. */
  _settle(pl, seconds) {
    const n = Math.round(seconds * 120), dt = 1 / 120;
    const { fdm, fcs, pilot, state, autopilot, systems } = pl;
    const pb = state.controls.parkingBrake;
    state.controls.parkingBrake = true;
    for (let i = 0; i < n; i++) {
      fcs.update(dt, pilot, state, autopilot);
      fdm.step(dt, null, this.engine.world);
      fdm.writeState(state);
    }
    fdm.vel.set(0, 0, 0); fdm.omega.set(0, 0, 0); fdm.omegaDot.set(0, 0, 0);
    { const R = fdm.R, g = 9.80665; fdm.specific.set(R[3] * g, R[4] * g, R[5] * g); }
    for (const w of fdm.gear.wheels) { w.zf = 0; w.zl = 0; }
    fdm.gear.events.length = 0;
    state.controls.parkingBrake = pb;
    fdm.writeState(state);
    systems.postStep(0, null, pilot, fcs, autopilot);
    state.crashed = false;
  }

  /** Restart at the current spawn (Shift+R). */
  reset() {
    const e = this.engine, pl = this.player;
    const type = pl?.typeId || 'c172';
    const id = this.currentSpawn?.id;
    if (e.startFlight && id && id !== 'default') {
      e.startFlight({ aircraft: type, spawn: id, camera: e.cameraRig?.mode });
      return;
    }
    this.spawn(type, this.currentSpawn);
    e.events?.emit('spawn', { aircraft: type, spawn: this.currentSpawn, silent: false });
  }

  _touchdown(pl, ev) {
    const s = pl.state;
    if (ev.wheel === 'nose' && pl.fdm.gear.wheels[1].contact) return;
    this.engine.events?.emit('touchdown', { vs: -ev.vs, wheel: ev.wheel, speed: s.gs, position: s.position.clone() });
  }

  _scrape(pl, ev) {
    const e = this.engine;
    e.events?.emit('tailstrike', { part: ev.part, speed: ev.speed, position: pl.state.position.clone() });
    const tr = e.settings?.get?.('language') !== 'en';
    try { e.ui?.toast?.(tr ? 'Kuyruk sürtmesi!' : 'Tail strike!', { ms: 2000, kind: 'warn' }); } catch { /* ignore */ }
  }

  _crash(pl, info) {
    const s = pl.state;
    if (s.crashed) return;
    const speed = pl.fdm.vel.length();
    s.crashed = { reason: info.reason, part: info.part || '', text: CRASH_TEXT[info.reason] || info.reason, detail: info.detail || null };
    s.controls.autopilot.on = false;
    pl.autopilot.disengage();
    pl.fdm.vel.set(0, 0, 0); pl.fdm.omega.set(0, 0, 0);
    this.engine.events?.emit('crash', { reason: info.reason, position: s.position.clone(), speed, part: info.part || '' });
  }

  fixedUpdate(dt) {
    const pl = this.player;
    if (!pl || pl.state.crashed) return;
    const { fdm, fcs, pilot, state, autopilot: ap, systems } = pl;
    try {
      pl.prevPos.copy(fdm.pos); pl.prevQuat.copy(fdm.quat);
      // autopilot: disconnect on pilot input / ground
      if (ap.on && (pilot.pitchHeld || pilot.rollHeld || fdm.gear.wow)) ap.disengage();
      if (ap.on) ap.update(dt, state);
      systems.preStep(dt, pilot.throttle);
      fcs.update(dt, pilot, state, ap);
      fdm.step(dt, this.engine.env, this.engine.world);
      fdm.writeState(state);
      if (!Number.isFinite(fdm.pos.x + fdm.pos.y + fdm.pos.z + fdm.vel.x + fdm.quat.w)) throw new Error('non-finite FDM state');
      const crash = systems.postStep(dt, this.engine.world, pilot, fcs, ap);
      if (crash) this._crash(pl, crash);
    } catch (err) {
      if (!this._errLogged) { console.error('[aircraft] FDM step failed — freezing aircraft', err); this._errLogged = true; }
      fdm.pos.copy(pl.prevPos); fdm.quat.copy(pl.prevQuat); fdm.vel.set(0, 0, 0); fdm.omega.set(0, 0, 0);
      state.crashed = state.crashed || { reason: 'error', text: 'Flight model error' };
    }
  }

  update(dt) {
    const pl = this.player;
    if (!pl) return;
    const e = this.engine;
    let invert = false;
    try { invert = !!e.settings?.get?.('invertPitch'); } catch { /* ignore */ }
    pl.pilot.update(dt, e.input, { invertPitch: invert, crashed: !!pl.state.crashed });
    for (const a of pl.pilot.actions) {
      if (a === 'reset') { this.reset(); return; }
      if (pl.state.crashed) continue;
      if (a === 'autopilot') {
        if (pl.autopilot.on) pl.autopilot.disengage();
        else if (!pl.fdm.gear.wow && !pl.state.onGround) pl.autopilot.engage(pl.state);
      } else pl.systems.handleAction(a);
    }
    // Convenience: firewalling the throttle on the ground releases a set parking brake.
    const sc = pl.state.controls;
    if (sc.parkingBrake && pl.pilot.throttle > 0.6 && pl.state.onGround && !pl.state.crashed && pl.pilot.source !== 'none') {
      sc.parkingBrake = false;
      const tr = e.settings?.get?.('language') !== 'en';
      try { e.ui?.toast?.(tr ? 'Park freni bırakıldı' : 'Parking brake released', { ms: 1800 }); } catch { /* ignore */ }
    }
    // render pose interpolation
    const alpha = pl.state.crashed || e.time?.paused ? 1 : clamp(e.time?.alpha ?? 1, 0, 1);
    pl.pose.position.lerpVectors(pl.prevPos, pl.fdm.pos, alpha);
    pl.pose.quaternion.slerpQuaternions(pl.prevQuat, pl.fdm.quat, alpha);
    if (pl.model?.update) {
      try { pl.model.update(pl.state, pl.pose, dt); } catch (err) { if (!this._mErr) { console.warn('[aircraft] model.update failed', err); this._mErr = true; } }
    }
  }

  /** World-space pilot eye position for cameras: pose + quaternion * def.geometry.eye. */
  getEyePosition(out = new THREE.Vector3()) {
    const pl = this.player;
    if (!pl) return out.set(0, 0, 0);
    return out.fromArray(pl.def.geometry.eye).applyQuaternion(pl.pose.quaternion).add(pl.pose.position);
  }

  dispose() {
    for (const off of this._off) off?.();
    const m = this.player?.model;
    try { m?.object3d?.parent?.remove(m.object3d); m?.dispose?.(); } catch { /* ignore */ }
    this.player = null;
  }
}

/** System factory used by main.js. */
export async function create(engine, { onProgress } = {}) {
  let models = null;
  try { models = await import('./models/index.js'); } catch (e) { console.warn('[aircraft] models module failed to load — flying without visuals', e); }
  onProgress?.(1);
  return new AircraftManager(engine, models);
}
