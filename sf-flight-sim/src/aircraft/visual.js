// One aircraft's visual: model + lights + prop discs, posed from a flight state every frame.
// The state can be the live flight state or a replay frame (same field names).
import * as THREE from 'three';
import { buildAircraftModel } from './models/index.js';
import { createLightSprites } from './lights.js';
import { buildCockpit } from './cockpit/index.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const num = (v, d = 0) => (Number.isFinite(v) ? v : d);

/** Normalised animation inputs shared by all model rigs. */
export function createVisualState() {
  return {
    elevator: 0,
    aileron: 0,
    rudder: 0,
    flapDeg: 0,
    gear: 1,
    compression: [],
    steer: 0,
    rpm: 0,
    throttle: 0,
    propAngle: 0,
    propRate: 0,
    propBlur: 0,
    discAngle: 0,
    fanAngle: 0,
    wheelAngle: [],
    wheelRate: [],
    speedbrake: 0,
    ab: 0,
    aoa: 0,
    airspeed: 0,
    groundSpeed: 0,
    onGround: false,
    crashed: false,
    lightsOn: false,
    time: 0,
  };
}

/**
 * Updates the visual state from a flight state. dt: seconds of (visual) time.
 */
export function updateVisualState(vs, state, model, dt, cockpitView = false) {
  vs.dt = dt;
  vs.cockpitView = cockpitView;
  const s = state.surfaces ?? {};
  vs.elevator = clamp(num(s.elevator), -1, 1);
  vs.aileron = clamp(num(s.aileron), -1, 1);
  vs.rudder = clamp(num(s.rudder), -1, 1);
  const maxDeg = model.info.maxFlapDeg || 30;
  const flaps01 = clamp(num(state.flaps), 0, 1);
  let deg = Number.isFinite(state.flapsAngle) ? state.flapsAngle : flaps01 * maxDeg;
  // scripted states (capture tools) sometimes set only `flaps`
  if (flaps01 > 0.02 && !(deg > 0.1)) deg = flaps01 * maxDeg;
  vs.flapDeg = clamp(deg, 0, 60);
  vs.gear = model.info.retractableGear ? clamp(Number.isFinite(state.gearPosition) ? state.gearPosition : state.gearDown === false ? 0 : 1, 0, 1) : 1;
  vs.steer = clamp(num(state.steering), -1, 1);
  vs.steerDeg = vs.steer * (model.info.steerMaxDeg ?? 30);
  vs.rpm = clamp(num(state.engineRpm, num(state.throttle)), 0, 1.1);
  vs.throttle = clamp(num(state.throttle), 0, 1);
  vs.speedbrake = clamp(num(state.speedbrake), 0, 1);
  vs.ab = clamp(num(state.afterburner), 0, 1);
  vs.aoa = num(state.aoa);
  vs.gForce = num(state.gForce, 1);
  vs.airspeed = num(state.airspeed);
  vs.groundSpeed = num(state.groundSpeed);
  vs.onGround = !!state.onGround;
  vs.crashed = !!state.crashed;
  vs.lightsOn = state.lightsOn !== false;
  vs.time += dt;

  // propeller / fan (rev/s from the model's RPM curve; a stopped engine keeps its blades still)
  const rate = vs.crashed ? 0 : model.desc.propRevPerSec ? model.desc.propRevPerSec(vs.rpm) : vs.rpm * 40;
  vs.propRate += (rate - vs.propRate) * Math.min(1, dt * 3);
  vs.propBlur = vs.propRate > 7 ? 1 : 0;
  vs.propAngle = (vs.propAngle + vs.propRate * TAU * dt) % TAU;
  vs.discAngle = (vs.discAngle + (0.35 + 0.25 * vs.rpm) * dt) % TAU;
  vs.fanAngle = (vs.fanAngle + Math.min(vs.propRate, 1.6 + 2.2 * vs.rpm) * TAU * dt) % TAU;

  // gear legs: compression = max over the leg's wheels; wheels roll with ground speed
  const comp = state.gearCompression;
  for (const w of model.gear) {
    let c = 0;
    if (comp) for (const i of w.indices ?? [w.index]) c = Math.max(c, num(comp[i]));
    vs.compression[w.index] = c;
    const touching = comp ? c > 0.002 : vs.onGround;
    const target = touching ? -vs.groundSpeed / Math.max(w.radius, 0.05) : (vs.wheelRate[w.index] ?? 0) * Math.exp(-dt * (vs.gear < 0.95 ? 3 : 0.35));
    vs.wheelRate[w.index] = target;
    vs.wheelAngle[w.index] = ((vs.wheelAngle[w.index] ?? 0) + target * dt) % TAU;
  }
  return vs;
}

/**
 * Builds and drives one aircraft's visuals.
 */
export class AircraftVisual {
  /**
   * @param {object} ctx engine context (renderer/env used if present)
   * @param {string} id aircraft id
   * @param {object} config flight config (gear, gearHeight, cockpitEye…)
   */
  constructor(ctx, id, config) {
    this.ctx = ctx;
    this.model = buildAircraftModel(id, config, { renderer: ctx?.renderer, env: ctx?.env });
    this.root = this.model.root;
    this.vs = createVisualState();
    this.lights = createLightSprites(this.model.lights, this.model.landingLight, ctx?.env);
    this.root.add(this.lights.points);
    this.cockpitView = false;
    this.flashTime = Math.random() * 2;
  }

  get info() {
    return this.model.info;
  }

  /** Cockpit interior on/off (only rendered in the cockpit camera). */
  setCockpitView(on) {
    this.cockpitView = !!on;
    if (this.cockpitView && this.model.cockpit === undefined) {
      try {
        this.model.cockpit = buildCockpit(this.model, this.ctx);
      } catch (err) {
        console.error('[aircraft] cockpit build failed', err);
        this.model.cockpit = null;
      }
    }
    if (this.model.cockpit) this.model.cockpit.root.visible = this.cockpitView;
  }

  /**
   * Poses the model from `state`. dt: visual seconds (keeps running during replay).
   * opts: { night, viewportHeight, cockpitView }
   */
  update(state, dt, opts = {}) {
    const m = this.model;
    const vs = updateVisualState(this.vs, state, m, dt, !!opts.cockpitView);
    m.animate(vs);
    // burnt look after a crash (not after ditching in the Bay)
    m.setCharred(vs.crashed && !/ditch|water|bay|pacific/i.test(state.crashReason ?? '') ? 1 : 0);
    // prop discs: opacity by blur, very faint from inside the cockpit
    for (const d of m.discs) {
      const u = d.mesh.material.uniforms;
      const blur = vs.crashed ? 0 : clamp((vs.propRate - 5) / 6, 0, 1);
      const base = d.def.opacity ?? 0.3;
      u.uOpacity.value = blur * base * (opts.cockpitView ? d.def.cockpitOpacity ?? 0.12 : 1);
      u.uAngle.value = vs.discAngle;
      d.mesh.visible = blur > 0.001;
    }
    if (this.cockpitView && this.model.cockpit) this.model.cockpit.update(state, vs, dt, opts.night ?? 0);
    this.flashTime += dt;
    const lit = !vs.crashed;
    const engineOn = vs.rpm > 0.05;
    this.lights.update(
      this.flashTime,
      {
        nav: lit && (vs.lightsOn || (opts.night ?? 0) > 0.5),
        strobe: lit && vs.lightsOn && (!vs.onGround || vs.groundSpeed > 15),
        beacon: lit && engineOn,
        landing: lit && vs.lightsOn,
      },
      opts.night ?? 0,
      opts.viewportHeight ?? 540,
    );
    return vs;
  }

  dispose() {
    this.lights.dispose();
    this.model.dispose();
  }
}

export { THREE };
