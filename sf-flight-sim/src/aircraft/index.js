// Aircraft visuals system (CONTRACTS.md system #6): builds the player aircraft model for
// ctx.aircraft (swapping on 'aircraft:changed'), copies state.position/quaternion every frame,
// drives control surfaces / gear / props / lights, and runs the effects (crash, tyre smoke,
// vapour, afterburner, exhaust).
//
// Public API (also exposed as ctx.aircraftVisual):
//   getAircraftVisual() -> { id, model, holder, info, cockpitEye(out), setCockpitView(on), hidden }
//   info (BODY frame, already corrected for config.gearHeight):
//     { cockpitEye: Vector3, cockpitFov, chase: {distance, height}, radius, span, length, gearHeight }
import * as THREE from 'three';
import { createModel } from './models/index.js';
import { AircraftLights, createLandingSpot, updateLandingSpot } from './lights.js';
import { Effects } from './effects.js';
import { getFallbackEnv } from './materials.js';

let current = null;

/** The live aircraft visual (or null before init). */
export function getAircraftVisual() {
  return current?.api ?? null;
}

export async function init(ctx) {
  const sys = new AircraftVisuals(ctx);
  current = sys;
  ctx.aircraftVisual = sys.api;
  return {
    update: (dt) => sys.update(dt),
    dispose: () => sys.dispose(),
  };
}

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** 0 = full daylight, 1 = night, from the env sun direction (or the time-of-day setting). */
export function darkness(ctx) {
  const sy = ctx.env?.sunDirection?.y;
  if (typeof sy === 'number') return 1 - smooth(-0.1, 0.14, sy);
  const h = ctx.settings?.timeOfDay ?? 12;
  const dayness = Math.min(smooth(5.6, 7.4, h), 1 - smooth(18.6, 20.2, h));
  return 1 - dayness;
}

class AircraftVisuals {
  constructor(ctx) {
    this.ctx = ctx;
    this.holder = new THREE.Group();
    this.holder.name = 'player-aircraft';
    ctx.scene.add(this.holder);
    this.cache = new Map();
    this.entry = null;
    this.aircraft = null;
    this.t = 0;
    this.dy = 0;
    this.dz = 0;
    this.wheels = [];
    this.cockpit = ctx.cameraMode === 'cockpit';
    this.lastVel = new THREE.Vector3();
    this.crashFx = null;
    this.spot = createLandingSpot();
    ctx.scene.add(this.spot, this.spot.target);
    this.effects = new Effects(ctx);
    this.info = null;
    const self = this;
    this.api = {
      get id() {
        return self.entry?.model.id ?? null;
      },
      get model() {
        return self.entry?.model ?? null;
      },
      get holder() {
        return self.holder;
      },
      get info() {
        return self.info;
      },
      get hidden() {
        return !!self.crashFx?.hide;
      },
      cockpitEye(out = new THREE.Vector3()) {
        return out.copy(self.info?.cockpitEye ?? out.set(0, 1, -1));
      },
      setCockpitView(on) {
        self.setCockpit(on);
      },
    };
    this.offs = [
      ctx.bus.on('aircraft:changed', (a) => this.setAircraft(a || ctx.aircraft, true)),
      ctx.bus.on('camera:mode', ({ mode }) => this.setCockpit(mode === 'cockpit')),
      ctx.bus.on('aircraft:crash', (p) => this.onCrash(p)),
      ctx.bus.on('aircraft:touchdown', (p) => this.onTouchdown(p)),
      ctx.bus.on('sim:reset', () => this.restore()),
    ];
    if (ctx.aircraft) this.setAircraft(ctx.aircraft, true);
  }

  getEntry(id) {
    let e = this.cache.get(id);
    if (!e) {
      const model = createModel(id, this.ctx.renderer);
      e = { model, lights: new AircraftLights(model) };
      this.cache.set(id, e);
    }
    return e;
  }

  setAircraft(a, forceReset = false) {
    if (!a) return;
    const id = a.id || a.config?.id || 'c172';
    const e = this.getEntry(id);
    if (this.entry !== e) {
      if (this.entry) this.holder.remove(this.entry.model.group);
      this.entry = e;
      this.holder.add(e.model.group);
      this.effects.attach(e.model);
    }
    const m = e.model;
    const cfg = a.config || {};
    const gh = Number(cfg.gearHeight);
    // vertical: wheels at rest touch y = -gearHeight; fore/aft: main wheels over the flight
    // model's main-wheel contact points (config.gear.wheels), so tyres sit where physics touches.
    this.dy = gh > 0 ? m.designGearHeight - gh : 0;
    this.dz = 0;
    const cw = cfg.gear?.wheels?.filter((w) => !w.steer);
    if (cw?.length && m.info.mainWheels?.length) {
      const cz = cw.reduce((acc, w) => acc + w.z, 0) / cw.length;
      const mz = m.info.mainWheels.reduce((acc, w) => acc + w.z, 0) / m.info.mainWheels.length;
      this.dz = THREE.MathUtils.clamp(cz - mz, -2.5, 2.5);
    }
    this.wheels = (cfg.gear?.wheels || []).map((w) => {
      const name = m.info.suspension?.[w.name];
      return { bone: name ? m.bones[name] : null, stat: w.staticCompression ?? 0 };
    });
    const mi = m.info;
    const up = new THREE.Vector3(0, this.dy, this.dz);
    this.info = {
      id,
      cockpitEye: mi.cockpitEye.clone().add(up),
      cockpitFov: mi.cockpitFov,
      cockpitPitch: mi.cockpitPitch ?? 0,
      chase: { ...mi.chase },
      radius: mi.radius,
      span: mi.span,
      length: mi.length,
      gearHeight: gh > 0 ? gh : m.designGearHeight,
    };
    this.aircraft = a;
    if (forceReset) {
      this.restore();
      this.effects.reset();
    }
    m.setCockpitView(this.cockpit);
    this.lastVel.set(0, 0, 0);
  }

  setCockpit(on) {
    this.cockpit = !!on;
    this.entry?.model.setCockpitView(this.cockpit);
  }

  /** Undo crash darkening/hiding/sinking. */
  restore() {
    this.crashFx = null;
    const m = this.entry?.model;
    if (!m) return;
    m.group.visible = true;
    m.group.position.set(0, this.dy, this.dz);
    m.group.quaternion.identity();
    m.materials.ext.color.setScalar(1);
    m.materials.ext.emissiveIntensity = 0.9;
    m.materials.glass.opacity = m.materials.glass.userData.opacity ?? m.materials.glass.opacity;
  }

  onCrash(p) {
    const m = this.entry?.model;
    const s = p?.state || this.aircraft?.state;
    if (!m || !s) return;
    const vel = this.lastVel.lengthSq() > 0 ? this.lastVel : s.velocity || new THREE.Vector3();
    const res = this.effects.crash(s.position, vel, m);
    this.crashFx = { ...res, t: 0 };
    if (res.hide) m.group.visible = false;
    else if (!res.water) {
      m.materials.ext.color.setRGB(0.16, 0.15, 0.14);
      m.materials.ext.emissiveIntensity = 0;
    }
  }

  onTouchdown(p) {
    const e = this.entry;
    const s = this.aircraft?.state;
    if (!e || !s) return;
    this.effects.touchdown(p, s, e.model, this.holder);
  }

  update(dt) {
    const ctx = this.ctx;
    const a = ctx.aircraft;
    if (!a) {
      this.holder.visible = false;
      return;
    }
    if (a !== this.aircraft) this.setAircraft(a, true);
    const e = this.entry;
    const m = e.model;
    const s = a.state;
    this.holder.visible = true;
    this.t += dt;
    this.holder.position.copy(s.position);
    this.holder.quaternion.copy(s.quaternion);
    // ditched: sink slowly, nose down
    const c = this.crashFx;
    if (c) {
      c.t += dt;
      if (c.water) {
        const k = Math.min(1, c.t / 14);
        m.group.position.set(0, this.dy - k * k * m.info.radius * 0.6, this.dz);
        m.group.quaternion.setFromAxisAngle(new THREE.Vector3(1, 0, 0), -k * 0.35);
        if (c.t > 16) m.group.visible = false;
      }
    }
    m.animate(s, dt, this.t);
    this.suspension(s);
    this.holder.updateMatrixWorld(true);
    const dark = darkness(ctx);
    const landingOn = e.lights.update(this.t, s, ctx.camera, dark) && m.group.visible;
    updateLandingSpot(this.spot, m, landingOn, dark);
    this.effects.update(dt, this.t, s, m, this.holder, ctx.camera, { light: 0.22 + 0.78 * (1 - dark) });
    if (!s.crashed && s.velocity) this.lastVel.copy(s.velocity);
    this.applyEnv(m, dark);
  }

  /** Oleo/spring travel per wheel: at rest (static compression) the model is as authored. */
  suspension(s) {
    const comp = s.gearCompression;
    if (!this.wheels?.length) return;
    for (let i = 0; i < this.wheels.length; i++) {
      const w = this.wheels[i];
      if (!w.bone) continue;
      const c = Array.isArray(comp) || ArrayBuffer.isView(comp) ? comp[i] ?? w.stat : w.stat;
      const off = THREE.MathUtils.clamp(c - w.stat, -0.6, 0.6);
      w.bone.position.copy(w.bone.userData.restPos);
      w.bone.position.y += off;
    }
  }

  applyEnv(m, dark) {
    const env = this.ctx.scene.environment ? null : getFallbackEnv(this.ctx.renderer);
    const k = env ? 0.15 + 0.85 * (1 - dark) : 1;
    for (const mat of [m.materials.ext, m.materials.int]) {
      if (mat.envMap !== env) {
        mat.envMap = env;
        mat.needsUpdate = true;
      }
      mat.envMapIntensity = k;
    }
    const g = m.materials.glass;
    if (g.envMap !== env) {
      g.envMap = env;
      g.needsUpdate = true;
    }
    g.envMapIntensity = 1.6 * k;
  }

  dispose() {
    for (const off of this.offs) off();
    for (const e of this.cache.values()) {
      e.lights.dispose();
      e.model.dispose();
    }
    this.cache.clear();
    this.effects.dispose();
    this.holder.removeFromParent();
    this.spot.removeFromParent();
    this.spot.target.removeFromParent();
    if (current === this) current = null;
  }
}
