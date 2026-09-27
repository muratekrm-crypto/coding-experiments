// Visual effects around the player aircraft: crash fireball / smoke column / debris / ditching
// splash, touchdown tyre smoke, wingtip vapour, LEX vortices, jet exhaust haze and afterburner.
// Draw calls: smoke pool 1, fire pool 1, debris 1, vapour 2, afterburner 2 (only when visible).
import * as THREE from 'three';
import { ParticlePool, COLOR_FIRE } from './particles.js';
import { getGlowTexture, getSmokeTexture, mulberry } from './billboard.js';
import { Ribbon } from './trails.js';
import { dirFromHeading, KT } from '../core/geo.js';

const _v = new THREE.Vector3();
const _w = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _m = new THREE.Matrix4();
const _s = new THREE.Vector3();
const _c1 = new THREE.Vector3();
const _c2 = new THREE.Vector3();
const _c3 = new THREE.Vector3();
const rand = mulberry(1234);
const R = (a, b) => a + (b - a) * rand();
const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export class Effects {
  constructor(ctx) {
    this.ctx = ctx;
    this.smoke = new ParticlePool({ max: 900, map: getSmokeTexture(), blending: 'normal', name: 'fx-smoke' });
    this.fire = new ParticlePool({ max: 360, map: getGlowTexture(), blending: 'additive', name: 'fx-fire' });
    this.debris = new Debris(32);
    this.vapour = [new Ribbon(56, { life: 1.3 }), new Ribbon(56, { life: 1.3 })];
    this.group = new THREE.Group();
    this.group.name = 'aircraft-effects';
    this.group.add(this.smoke.mesh, this.fire.mesh, this.debris.mesh, ...this.vapour.map((r) => r.mesh));
    ctx.scene.add(this.group);
    this.wreck = null;
    this.flames = null;
    this.acc = { exhaust: 0, wreckFire: 0, wreckSmoke: 0, lex: 0, debrisSmoke: 0 };
    this.model = null;
  }

  /** New/other model: (re)build the afterburner meshes. */
  attach(model) {
    this.flames?.dispose();
    this.flames = null;
    this.model = model;
    const ab = model.info.exhausts.filter((e) => e.afterburner);
    if (ab.length) this.flames = new Afterburner(model, ab);
    for (const r of this.vapour) r.clear();
  }

  reset() {
    this.smoke.clear();
    this.fire.clear();
    this.debris.clear();
    for (const r of this.vapour) r.clear();
    this.wreck = null;
  }

  /**
   * Crash: returns { hide, water } so the caller can hide/darken the model.
   * @param {THREE.Vector3} pos world position   @param {THREE.Vector3} vel last world velocity
   */
  crash(pos, vel, model) {
    const g = this.ctx.world.groundAt(pos.x, pos.z, {});
    const water = g.type === 'water';
    const speed = vel.length();
    const s = THREE.MathUtils.clamp(model.info.span / 11, 0.8, 3);
    const gy = g.height;
    this.wreck = { pos: pos.clone(), water, t: 0, s, ground: gy };
    this.wreck.pos.y = Math.max(gy + 0.5, Math.min(pos.y, gy + 3));
    const hide = water ? false : speed > 35;
    if (water) {
      for (let i = 0; i < 110; i++) {
        const a = rand() * Math.PI * 2;
        const h = R(3, 14) * s;
        this.smoke.emit({
          x: pos.x + Math.cos(a) * R(0, 3) * s, y: gy + 0.3, z: pos.z + Math.sin(a) * R(0, 3) * s,
          vx: Math.cos(a) * h * 0.6 + vel.x * 0.25, vy: R(6, 24) * Math.sqrt(s), vz: Math.sin(a) * h * 0.6 + vel.z * 0.25,
          buoy: -9.8, drag: 0.35, life: R(1.4, 3.0), size0: 1.2 * s, size1: R(4, 8) * s,
          r: 0.93, g: 0.96, b: 1.0, a: 0.85,
        });
      }
      for (let i = 0; i < 40; i++) {
        const a = rand() * Math.PI * 2;
        this.smoke.emit({
          x: pos.x, y: gy + 1.5 * s, z: pos.z, vx: Math.cos(a) * R(4, 10) * s, vy: R(1, 2.5) * s, vz: Math.sin(a) * R(4, 10) * s,
          buoy: 0.3, drag: 0.8, life: R(4, 7), size0: 3 * s, size1: R(10, 18) * s, r: 0.9, g: 0.93, b: 0.96, a: 0.3,
        });
      }
    } else {
      for (let i = 0; i < 70; i++) {
        _v.set(R(-1, 1), R(-0.2, 1), R(-1, 1)).normalize().multiplyScalar(R(4, 20) * Math.sqrt(s));
        this.fire.emit({
          x: pos.x + R(-2, 2) * s, y: this.wreck.pos.y + R(0, 2) * s, z: pos.z + R(-2, 2) * s,
          vx: _v.x + vel.x * 0.15, vy: _v.y + R(3, 9), vz: _v.z + vel.z * 0.15,
          drag: 1.4, buoy: 5, life: R(0.9, 2.4), size0: R(2.5, 5) * s, size1: R(8, 16) * s, mode: COLOR_FIRE, a: 0.5,
        });
      }
      for (let i = 0; i < 50; i++) {
        this.smoke.emit({
          x: pos.x + R(-3, 3) * s, y: this.wreck.pos.y + R(0, 3), z: pos.z + R(-3, 3) * s,
          vx: R(-5, 5) + vel.x * 0.1, vy: R(5, 14), vz: R(-5, 5) + vel.z * 0.1,
          drag: 0.6, buoy: 1.2, life: R(5, 10), size0: 4 * s, size1: R(14, 26) * s, r: 0.12, g: 0.11, b: 0.1, a: 0.85,
        });
      }
      this.debris.burst(pos, vel, s, gy, model);
    }
    return { hide, water };
  }

  /** Tyre smoke on touchdown. */
  touchdown(payload, state, model, holder) {
    const gs = payload?.groundSpeed ?? state.groundSpeed ?? 0;
    const vs = Math.abs(payload?.verticalSpeed ?? state.verticalSpeed ?? 1);
    if (gs < 12) return;
    const s = THREE.MathUtils.clamp(model.info.span / 11, 0.8, 3);
    const k = THREE.MathUtils.clamp(gs / 45, 0.4, 1.6) * THREE.MathUtils.clamp(0.6 + vs / 2.5, 0.6, 1.8);
    holder.updateWorldMatrix(true, false);
    const vel = state.velocity || _w.set(0, 0, 0);
    for (const w of model.info.mainWheels) {
      _v.copy(w).applyMatrix4(model.group.matrixWorld);
      const n = Math.round(6 + 8 * k);
      for (let i = 0; i < n; i++) {
        this.smoke.emit({
          x: _v.x + R(-0.3, 0.3), y: _v.y + 0.15, z: _v.z + R(-0.3, 0.3),
          vx: vel.x * R(0.05, 0.25) + R(-1, 1), vy: R(0.3, 1.5), vz: vel.z * R(0.05, 0.25) + R(-1, 1),
          drag: 1.2, buoy: 0.3, life: R(1.2, 2.6) * Math.sqrt(k), size0: 0.4 * s, size1: R(2.5, 4.5) * s * Math.sqrt(k),
          r: 0.86, g: 0.86, b: 0.86, a: 0.55,
        });
      }
    }
  }

  update(dt, t, state, model, holder, camera, env) {
    const ctx = this.ctx;
    // wind (blows towards fromDeg + 180)
    const wind = ctx.settings?.wind;
    if (wind) {
      const d = dirFromHeading((wind.fromDeg ?? 0) + 180);
      const sp = (wind.speedKt ?? 0) * KT;
      this.smoke.wind.set(d.x * sp, 0, d.z * sp);
      this.fire.wind.copy(this.smoke.wind).multiplyScalar(0.5);
    }
    const light = env.light;
    if (dt > 0 && model && state && !state.crashed) this._continuous(dt, t, state, model, holder);
    if (dt > 0 && this.wreck) this._wreck(dt);
    if (dt > 0) this.debris.update(dt, this.ctx.world, this.smoke);
    this.smoke.update(dt, camera, light);
    this.fire.update(dt, camera, 1);
    for (const r of this.vapour) r.update(dt, camera, light);
    this.flames?.update(dt, t, state);
  }

  _continuous(dt, t, state, model, holder) {
    const info = model.info;
    const mw = model.group.matrixWorld;
    const vel = state.velocity || _w.set(0, 0, 0);
    const s = THREE.MathUtils.clamp(info.span / 11, 0.8, 3);
    const v = state.airspeed ?? vel.length();
    // wingtip vapour
    const humid = 0.55 + 0.45 * (this.ctx.settings?.fog ?? 0.35);
    const g = state.gForce ?? 1;
    const aoa = state.aoa ?? 0;
    const vap = Math.min(1, smooth(3.0, 6.0, g) + smooth(12, 22, aoa) * 0.6) * smooth(55, 110, v) * humid;
    info.wingtips.forEach((p, i) => {
      _v.copy(p).applyMatrix4(mw);
      this.vapour[i].push(_v, vap * 0.6, 0.35 * s);
    });
    // LEX vortices (fighter at high AoA)
    if (info.lex && aoa > 13 && v > 45) {
      this.acc.lex += dt;
      const k = smooth(13, 25, aoa) * humid;
      while (this.acc.lex > 0.02) {
        this.acc.lex -= 0.02;
        for (const p of info.lex) {
          _v.copy(p).applyMatrix4(mw);
          this.smoke.emit({
            x: _v.x, y: _v.y, z: _v.z, vx: vel.x * 0.9, vy: vel.y * 0.9, vz: vel.z * 0.9,
            drag: 2.5, life: R(0.25, 0.5), size0: 0.6, size1: 2.8, r: 1, g: 1, b: 1, a: 0.35 * k,
          });
        }
      }
    }
    // sparks + dust where the airframe scrapes the ground (belly landing, wingtip strike)
    if (state.scraping && (state.groundSpeed ?? vel.length()) > 2) {
      const gh = model.designGearHeight;
      const L = info.length;
      let low = null;
      for (const c of [info.wingtips[0], info.wingtips[1], _c1.set(0, -gh * 0.7, 0), _c2.set(0, -gh * 0.35, L * 0.42), _c3.set(0, -gh * 0.55, -L * 0.42)]) {
        _v.set(c.x, c.y, c.z).applyMatrix4(mw);
        if (!low || _v.y < low.y) low = (this._low = this._low || new THREE.Vector3()).copy(_v);
      }
      const sp = state.groundSpeed ?? vel.length();
      const n = Math.min(8, 2 + Math.round(sp / 10));
      for (let i = 0; i < n; i++) {
        this.fire.emit({
          x: low.x + R(-0.4, 0.4), y: low.y + 0.1, z: low.z + R(-0.4, 0.4),
          vx: vel.x * R(0.2, 0.6) + R(-3, 3), vy: R(1.5, 6), vz: vel.z * R(0.2, 0.6) + R(-3, 3),
          buoy: -9.8, drag: 0.4, life: R(0.25, 0.7), size0: R(0.12, 0.3), size1: 0.05,
          r: 1, g: R(0.55, 0.85), b: 0.25, a: 1, rot: 0, spin: 0,
        });
      }
      if (rand() < 0.5) {
        this.smoke.emit({
          x: low.x, y: low.y + 0.3, z: low.z, vx: vel.x * 0.2, vy: R(0.5, 1.5), vz: vel.z * 0.2,
          drag: 1.2, buoy: 0.3, life: R(1, 2), size0: 0.8 * s, size1: 4 * s, r: 0.55, g: 0.52, b: 0.48, a: 0.35,
        });
      }
    }
    // subtle jet exhaust haze at high thrust (not in afterburner: flames handle that)
    const thr = state.throttle ?? 0;
    if (info.engine === 'jet' && thr > 0.55 && (state.engineRpm ?? 0) > 0.5) {
      this.acc.exhaust += dt;
      const k = smooth(0.55, 1.0, thr) * (info.exhausts[0]?.afterburner ? 0.35 : 1);
      while (this.acc.exhaust > 0.035) {
        this.acc.exhaust -= 0.035;
        for (const e of info.exhausts) {
          _v.copy(e.pos).applyMatrix4(mw);
          model.group.getWorldQuaternion(_q);
          _s.copy(e.dir).applyQuaternion(_q);
          this.smoke.emit({
            x: _v.x, y: _v.y, z: _v.z,
            vx: vel.x * 0.5 + _s.x * 25, vy: vel.y * 0.5 + _s.y * 25, vz: vel.z * 0.5 + _s.z * 25,
            drag: 1.5, buoy: 0.4, life: R(0.8, 1.6), size0: e.radius * 1.2, size1: e.radius * 7,
            r: 0.62, g: 0.62, b: 0.62, a: 0.05 * k,
          });
        }
      }
    }
  }

  _wreck(dt) {
    const w = this.wreck;
    w.t += dt;
    const s = w.s;
    if (w.water) {
      // steam / spray for a few seconds
      if (w.t < 8) {
        this.acc.wreckSmoke += dt;
        while (this.acc.wreckSmoke > 0.15) {
          this.acc.wreckSmoke -= 0.15;
          this.smoke.emit({
            x: w.pos.x + R(-2, 2) * s, y: w.ground + 0.5, z: w.pos.z + R(-2, 2) * s, vx: R(-1, 1), vy: R(1, 3), vz: R(-1, 1),
            buoy: 0.5, drag: 0.5, life: R(3, 5), size0: 2 * s, size1: 8 * s, r: 0.92, g: 0.94, b: 0.96, a: 0.3 * (1 - w.t / 8),
          });
        }
      }
      return;
    }
    const fireK = w.t < 25 ? 1 : Math.max(0, 1 - (w.t - 25) / 15);
    const smokeK = w.t < 60 ? 1 : Math.max(0, 1 - (w.t - 60) / 40);
    if (fireK > 0) {
      this.acc.wreckFire += dt;
      while (this.acc.wreckFire > 0.03) {
        this.acc.wreckFire -= 0.03;
        this.fire.emit({
          x: w.pos.x + R(-2.2, 2.2) * s, y: w.pos.y + R(-0.5, 0.5), z: w.pos.z + R(-2.2, 2.2) * s,
          vx: R(-0.8, 0.8), vy: R(2, 5), vz: R(-0.8, 0.8), drag: 1, buoy: 3.5,
          life: R(0.5, 1.3), size0: R(1.5, 2.8) * s * fireK, size1: R(3, 6) * s * fireK, mode: COLOR_FIRE, a: 0.55,
        });
      }
    }
    if (smokeK > 0) {
      this.acc.wreckSmoke += dt;
      while (this.acc.wreckSmoke > 0.11) {
        this.acc.wreckSmoke -= 0.11;
        const c = R(0.1, 0.22);
        this.smoke.emit({
          x: w.pos.x + R(-1.5, 1.5) * s, y: w.pos.y + 1.5 * s, z: w.pos.z + R(-1.5, 1.5) * s,
          vx: R(-1, 1), vy: R(5, 9), vz: R(-1, 1), drag: 0.22, buoy: 1.2,
          life: R(11, 17), size0: 3 * s, size1: R(22, 34) * s, r: c, g: c * 0.97, b: c * 0.95, a: 0.75 * smokeK,
        });
      }
    }
  }

  dispose() {
    this.group.removeFromParent();
    this.smoke.dispose();
    this.fire.dispose();
    this.debris.dispose();
    for (const r of this.vapour) r.dispose();
    this.flames?.dispose();
  }
}

// -------------------------------------------------------------------------------------------
class Debris {
  constructor(n) {
    this.n = n;
    const geo = new THREE.IcosahedronGeometry(0.5, 0);
    geo.scale(1, 0.35, 0.8);
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, metalness: 0.25, flatShading: true });
    this.mesh = new THREE.InstancedMesh(geo, mat, n);
    this.mesh.name = 'fx-debris';
    this.mesh.castShadow = true;
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.items = [];
    const c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      this.items.push({ p: new THREE.Vector3(), v: new THREE.Vector3(), q: new THREE.Quaternion(), ax: new THREE.Vector3(), w: 0, s: new THREE.Vector3(1, 1, 1), rest: false, smoke: false });
      this.mesh.setColorAt(i, c.setScalar(0.2));
    }
  }

  clear() {
    this.mesh.count = 0;
    this.active = 0;
  }

  burst(pos, vel, s, gy, model) {
    const c = new THREE.Color();
    const tints = [0x1e1e1e, 0x2b2927, 0x3a3836, 0x9a9a9a, 0xdddddd];
    this.active = this.n;
    this.mesh.count = this.n;
    this.items.forEach((it, i) => {
      it.p.copy(pos);
      it.p.y = Math.max(pos.y, gy + 0.5);
      _v.set(R(-1, 1), R(0.2, 1.2), R(-1, 1)).normalize().multiplyScalar(R(6, 26));
      it.v.copy(vel).multiplyScalar(R(0.1, 0.45)).add(_v);
      it.ax.set(R(-1, 1), R(-1, 1), R(-1, 1)).normalize();
      it.w = R(3, 12);
      it.q.identity();
      const k = R(0.4, 1.6) * Math.sqrt(s);
      it.s.set(k * R(0.6, 1.8), k * R(0.5, 1.2), k * R(0.6, 2.0));
      it.rest = false;
      it.smoke = i % 3 === 0;
      this.mesh.setColorAt(i, c.set(tints[i % tints.length]));
    });
    this.mesh.instanceColor.needsUpdate = true;
  }

  update(dt, world, smokePool) {
    if (!this.mesh.count) return;
    const out = {};
    this._acc = (this._acc || 0) + dt;
    const puff = this._acc > 0.08;
    if (puff) this._acc = 0;
    this.items.forEach((it, i) => {
      if (!it.rest) {
        it.v.y -= 9.81 * dt;
        it.p.addScaledVector(it.v, dt);
        _q.setFromAxisAngle(it.ax, it.w * dt);
        it.q.premultiply(_q);
        const gh = world.groundAt(it.p.x, it.p.z, out).height;
        const half = it.s.y * 0.2;
        if (it.p.y < gh + half) {
          it.p.y = gh + half;
          if (out.type === 'water') {
            it.rest = true;
            it.s.multiplyScalar(0.001); // sinks
          } else if (Math.abs(it.v.y) < 2.5) {
            it.rest = true;
          } else {
            it.v.y *= -0.3;
            it.v.x *= 0.55;
            it.v.z *= 0.55;
            it.w *= 0.6;
          }
        }
        if (puff && it.smoke && smokePool) {
          smokePool.emit({ x: it.p.x, y: it.p.y, z: it.p.z, vy: 1, drag: 0.8, buoy: 0.8, life: R(1.5, 3), size0: 0.6, size1: 3, r: 0.18, g: 0.17, b: 0.16, a: 0.5 });
        }
      }
      _m.compose(it.p, it.q, it.s);
      this.mesh.setMatrixAt(i, _m);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.mesh.dispose?.();
  }
}

// -------------------------------------------------------------------------------------------
let flameTex = null;
function getFlameTexture() {
  if (flameTex) return flameTex;
  const c = document.createElement('canvas');
  c.width = 16;
  c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 0, 128);
  // canvas top = v 1 = the nozzle end of the cones
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.35, 'rgba(255,255,255,0.75)');
  grd.addColorStop(0.75, 'rgba(255,255,255,0.25)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 16, 128);
  flameTex = new THREE.CanvasTexture(c);
  flameTex.colorSpace = THREE.SRGBColorSpace;
  return flameTex;
}

/** Afterburner plume: outer orange cone, blue-white core, shock diamonds, nozzle glow. */
class Afterburner {
  constructor(model, exhausts) {
    this.model = model;
    const parts = [];
    const glowParts = [];
    const col = (g, c) => {
      const n = g.attributes.position.count;
      const a = new Float32Array(n * 3);
      const cc = new THREE.Color(c);
      for (let i = 0; i < n; i++) {
        a[i * 3] = cc.r;
        a[i * 3 + 1] = cc.g;
        a[i * 3 + 2] = cc.b;
      }
      g.setAttribute('color', new THREE.BufferAttribute(a, 3));
      return g;
    };
    const cone = (r0, r1, len, c) => {
      // top (v = 1) at the nozzle, pointing +Z (aft)
      const g = new THREE.CylinderGeometry(r0, r1, len, 18, 1, true);
      g.translate(0, -len / 2, 0);
      g.rotateX(-Math.PI / 2); // tip -> +Z (aft)
      return col(g, c);
    };
    for (const e of exhausts) {
      const r = e.radius;
      const place = (g) => g.translate(e.pos.x, e.pos.y, e.pos.z);
      parts.push(place(cone(r * 0.92, r * 0.3, 5.6, 0x8a2e0c)));
      parts.push(place(cone(r * 0.72, r * 0.12, 3.4, 0x7a4414)));
      parts.push(place(cone(r * 0.5, r * 0.06, 2.0, 0x42507a)));
      for (let k = 0; k < 5; k++) {
        const d = new THREE.SphereGeometry(1, 10, 6);
        const sc = r * (0.42 - k * 0.05);
        d.scale(sc, sc, sc * 1.6);
        d.translate(0, 0, 0.55 + k * 0.62);
        const uv = d.attributes.uv;
        for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5, 0.97);
        parts.push(place(col(d, k === 0 ? 0xc8a890 : 0x9a7050)));
      }
      const disc = new THREE.CircleGeometry(r * 0.95, 20);
      disc.translate(e.pos.x, e.pos.y, e.pos.z - 0.25);
      glowParts.push(col(disc, 0xff8840));
    }
    const merged = mergeSimple(parts);
    this.material = new THREE.MeshBasicMaterial({
      map: getFlameTexture(),
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      toneMapped: false,
      opacity: 0,
    });
    this.mesh = new THREE.Mesh(merged, this.material);
    this.mesh.name = 'afterburner';
    this.mesh.renderOrder = 6;
    this.mesh.visible = false;
    this.glowMaterial = new THREE.MeshBasicMaterial({
      map: getGlowTexture(),
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
      opacity: 0,
    });
    this.glow = new THREE.Mesh(mergeSimple(glowParts), this.glowMaterial);
    this.glow.name = 'nozzle-glow';
    this.glow.renderOrder = 6;
    this.glow.visible = false;
    // flames scale along +Z from the nozzle plane: use a pivot group at the exhaust z
    this.pivot = new THREE.Group();
    const z0 = exhausts[0].pos.z;
    this.pivot.position.z = z0;
    this.mesh.position.z = -z0;
    this.pivot.add(this.mesh);
    model.group.add(this.pivot, this.glow);
    this.t = 0;
  }

  update(dt, t, s) {
    const thr = s?.throttle ?? 0;
    const rpm = s?.engineRpm ?? 0;
    const alive = !s?.crashed;
    const ab = alive ? (typeof s?.afterburner === 'number' ? s.afterburner : smooth(0.93, 1.0, thr) * smooth(0.75, 0.95, rpm)) : 0;
    this.t += dt;
    const fl = 0.9 + 0.1 * Math.sin(this.t * 53) * Math.sin(this.t * 31.7) + (dt > 0 ? (rand() - 0.5) * 0.08 : 0);
    this.mesh.visible = ab > 0.01;
    this.material.opacity = ab * (0.85 + 0.15 * fl);
    this.pivot.scale.set(1, 1, (0.55 + 0.45 * ab) * fl);
    const glow = alive ? Math.max(ab, 0.35 * smooth(0.6, 0.95, thr) * smooth(0.5, 0.9, rpm)) : 0;
    this.glow.visible = glow > 0.01;
    this.glowMaterial.opacity = glow;
  }

  dispose() {
    this.pivot.removeFromParent();
    this.glow.removeFromParent();
    this.mesh.geometry.dispose();
    this.glow.geometry.dispose();
    this.material.dispose();
    this.glowMaterial.dispose();
  }
}

function mergeSimple(list) {
  let vc = 0;
  let ic = 0;
  for (const g of list) {
    vc += g.attributes.position.count;
    ic += g.index ? g.index.count : g.attributes.position.count;
  }
  const pos = new Float32Array(vc * 3);
  const uv = new Float32Array(vc * 2);
  const col = new Float32Array(vc * 3);
  const idx = new Uint32Array(ic);
  let vo = 0;
  let io = 0;
  for (const g of list) {
    const n = g.attributes.position.count;
    pos.set(g.attributes.position.array.subarray(0, n * 3), vo * 3);
    uv.set(g.attributes.uv.array.subarray(0, n * 2), vo * 2);
    col.set(g.attributes.color.array.subarray(0, n * 3), vo * 3);
    if (g.index) {
      for (let k = 0; k < g.index.count; k++) idx[io + k] = g.index.array[k] + vo;
      io += g.index.count;
    } else {
      for (let k = 0; k < n; k++) idx[io + k] = vo + k;
      io += n;
    }
    vo += n;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  return out;
}
