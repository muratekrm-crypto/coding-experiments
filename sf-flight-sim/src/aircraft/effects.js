// Aircraft effects: crash fireball + smoke column + debris, ditching splash, touchdown tyre smoke,
// sparks / spray while scraping, wingtip vortices / LEX vapour at high AoA or G (stronger in fog),
// contrails above ~8000 m. Everything is pooled: 2 particle draw calls + 1 instanced debris call.
//
// Effects are driven by the VISUAL state (live or replayed) plus discrete events (touchdown,
// crash), so an instant replay re-creates them at the right moments.
import * as THREE from 'three';
import { ParticlePool } from './particles.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const rand = (a, b) => a + Math.random() * (b - a);

const _v = new THREE.Vector3();
const _w = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _m = new THREE.Matrix4();
const _s = new THREE.Vector3();
const _g = { height: 0, type: 'ground', friction: 0.8 };
const NONE = Object.freeze([]);
const NO_ANCHORS = Object.freeze({});

// Per-frame emitters describe a particle on the pool's reusable `spec` and call spawn(): emit()'s
// 18 numeric arguments are boxed on every call (~250 B of garbage per particle). These tiny
// setters inline.
function at(P, x, y, z) {
  P.x = x;
  P.y = y;
  P.z = z;
}
function moving(P, vx, vy, vz) {
  P.vx = vx;
  P.vy = vy;
  P.vz = vz;
}
function sized(P, life, size0, size1) {
  P.life = life;
  P.size0 = size0;
  P.size1 = size1;
}
function tinted(P, r, g, b, a) {
  P.r = r;
  P.g = g;
  P.b = b;
  P.a = a;
}
function behaves(P, drag, buoyancy, spin, fadeIn, heat) {
  P.drag = drag;
  P.buoyancy = buoyancy;
  P.spin = spin;
  P.fadeIn = fadeIn;
  P.heat = heat;
}

/** Ground / water under (x, z) via the world (sea level without one). Reuses one object. */
function groundUnder(world, x, z) {
  if (world?.groundAt) return world.groundAt(x, z, _g);
  _g.height = 0;
  _g.type = 'ground';
  return _g;
}

/**
 * Splash (ditching) or fireball? The flight model names every water contact "Ditched in …"; any
 * other reason (obstacles, terrain, hard landings) burns, even over water: a bridge-tower hit
 * 170 m above the strait is a fireball whose wreckage then falls into the water. Without a
 * reason (other emitters) only an impact right at a water surface counts as a ditching. Names
 * such as "Bay Bridge" or "Pacific Crest" airline traffic never decide it.
 * @param {string} reason crash reason (English sentence from the flight model)
 * @param {string} [groundType] ground type under the aircraft
 * @param {{x:number,y:number,z:number}} pos impact position (world)
 * @param {object} [world] ctx.world (groundAt)
 * @param {number} [reach=3] how far above the water surface still counts (m)
 */
export function isWaterImpact(reason, groundType, pos, world, reach = 3) {
  if (/^\s*ditch/i.test(reason ?? '')) return true;
  if (reason) return false;
  if (!pos) return groundType === 'water';
  const g = groundUnder(world, pos.x, pos.z);
  return (g.type === 'water' || groundType === 'water') && pos.y - g.height < reach;
}

/** Instanced debris chunks with simple ballistic physics + ground bounce. */
class Debris {
  constructor(ctx, max = 36) {
    this.ctx = ctx;
    this.max = max;
    const g = new THREE.BoxGeometry(1, 1, 1);
    this.material = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.75, metalness: 0.25 });
    this.mesh = new THREE.InstancedMesh(g, this.material, max);
    this.mesh.name = 'fx-debris';
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = true;
    this.items = [];
    this.ground = { height: 0, type: 'ground', friction: 0.8 };
    /** @type {null | ((x:number, y:number, z:number, size:number, speed:number) => void)} a piece hit the water */
    this.onSplash = null;
    for (let i = 0; i < max; i++) this.mesh.setColorAt(i, new THREE.Color(1, 1, 1));
  }

  clear() {
    this.items.length = 0;
    this.mesh.count = 0;
  }

  /**
   * Throws the wreckage out from pos with the impact velocity. settled = the pieces already lie
   * on the ground around pos (back from a replay): none of them is left floating in the air.
   */
  spawn(pos, vel, scale, colors, settled = false) {
    this.clear();
    const n = this.max;
    const c = new THREE.Color();
    const world = this.ctx.world;
    for (let i = 0; i < n; i++) {
      const big = i < 6;
      const sz = scale * (big ? rand(0.35, 0.7) : rand(0.08, 0.3));
      const spread = settled ? scale * rand(1, 12) : 0;
      const a = rand(0, Math.PI * 2);
      const item = {
        p: new THREE.Vector3(pos.x + rand(-1, 1) * scale * 0.3 + Math.cos(a) * spread, pos.y + rand(0, 0.5) * scale * 0.2, pos.z + rand(-1, 1) * scale * 0.3 + Math.sin(a) * spread),
        v: settled ? new THREE.Vector3() : new THREE.Vector3(vel.x * rand(0.15, 0.55) + rand(-12, 12), Math.abs(vel.y) * 0.1 + rand(4, 18), vel.z * rand(0.15, 0.55) + rand(-12, 12)),
        r: new THREE.Euler(settled ? 0 : rand(0, 6), rand(0, 6), settled ? 0 : rand(0, 6)),
        w: settled ? new THREE.Vector3() : new THREE.Vector3(rand(-8, 8), rand(-8, 8), rand(-8, 8)),
        s: new THREE.Vector3(sz * rand(0.6, 2.2), sz * rand(0.08, 0.4), sz * rand(0.5, 1.4)),
        rest: settled,
        sink: 0,
      };
      if (settled) {
        const g = groundUnder(world, item.p.x, item.p.z);
        item.p.y = g.height + item.s.y * 0.5;
        if (g.type === 'water') item.sink = 4; // sunk long ago
      }
      this.items.push(item);
      c.set(colors[i % colors.length] ?? '#888888');
      if (Math.random() < 0.35) c.multiplyScalar(0.18); // charred
      this.mesh.setColorAt(i, c);
    }
    this.mesh.count = n;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    this.update(0);
  }

  /** Copy of the wreckage (positions, spin, colours) so a replay can't destroy the live one. */
  snapshot() {
    if (!this.items.length) return null;
    return {
      items: this.items.map((it) => ({ p: it.p.clone(), v: it.v.clone(), r: it.r.clone(), w: it.w.clone(), s: it.s.clone(), rest: it.rest, sink: it.sink })),
      colors: this.mesh.instanceColor ? this.mesh.instanceColor.array.slice() : null,
    };
  }

  restore(snap) {
    this.clear();
    if (!snap) return;
    for (const it of snap.items) this.items.push(it);
    if (snap.colors && this.mesh.instanceColor) {
      this.mesh.instanceColor.array.set(snap.colors);
      this.mesh.instanceColor.needsUpdate = true;
    }
    this.mesh.count = this.items.length;
    this.update(0);
  }

  update(dt) {
    if (!this.items.length) return;
    const world = this.ctx.world;
    for (let i = 0; i < this.items.length; i++) {
      const it = this.items[i];
      if (dt > 0 && !it.rest) {
        it.v.y -= 9.81 * dt;
        it.v.multiplyScalar(Math.exp(-0.15 * dt));
        it.p.addScaledVector(it.v, dt);
        it.r.x += it.w.x * dt;
        it.r.y += it.w.y * dt;
        it.r.z += it.w.z * dt;
        const g = world?.groundAt ? world.groundAt(it.p.x, it.p.z, this.ground) : ((this.ground.height = 0), (this.ground.type = 'ground'), this.ground);
        const floor = g.height + it.s.y * 0.5;
        if (it.p.y < floor) {
          if (g.type === 'water') {
            if (it.sink === 0) this.onSplash?.(it.p.x, g.height, it.p.z, it.s.x, -it.v.y);
            it.sink += dt;
            it.v.multiplyScalar(Math.exp(-3 * dt));
            if (it.sink > 4) it.rest = true;
          } else {
            it.p.y = floor;
            if (Math.abs(it.v.y) < 1.5) {
              it.v.set(0, 0, 0);
              it.w.set(0, 0, 0);
              it.rest = true;
              // lie flat on the ground
              it.r.x = Math.round(it.r.x / Math.PI) * Math.PI;
              it.r.z = Math.round(it.r.z / Math.PI) * Math.PI;
            } else {
              it.v.y = -it.v.y * 0.3;
              it.v.x *= 0.55;
              it.v.z *= 0.55;
              it.w.multiplyScalar(0.6);
            }
          }
        }
      }
      _q.setFromEuler(it.r);
      _s.copy(it.s).multiplyScalar(it.sink > 0 ? Math.max(0, 1 - it.sink / 4) : 1);
      _m.compose(it.p, _q, _s);
      this.mesh.setMatrixAt(i, _m);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.material.dispose();
    this.mesh.dispose?.();
  }
}

/** Trail emitter: emits evenly spaced particles along the path an anchor travelled. */
class Trail {
  constructor() {
    this.last = new THREE.Vector3();
    this.valid = false;
    this.carry = 0;
    this.px = 0.5; // current emission point (doubles from the start: stores stay in place)
    this.py = 0.5;
    this.pz = 0.5;
  }

  reset() {
    this.valid = false;
    this.carry = 0;
  }

  /**
   * Calls fn(trail) every `spacing` metres between the last and the current position, with the
   * point in trail.px / py / pz. fn is a long-lived emitter (no per-frame closures); per-frame
   * parameters travel on its owner.
   */
  step(p, spacing, fn, maxPerStep = 40) {
    if (!this.valid) {
      this.last.copy(p);
      this.valid = true;
      this.carry = 0;
      return;
    }
    const d = this.last.distanceTo(p);
    if (d > 600) {
      this.last.copy(p);
      this.carry = 0;
      return;
    }
    let t = spacing - this.carry;
    let n = 0;
    while (t <= d && n < maxPerStep) {
      const f = t / d;
      this.px = this.last.x + (p.x - this.last.x) * f;
      this.py = this.last.y + (p.y - this.last.y) * f;
      this.pz = this.last.z + (p.z - this.last.z) * f;
      fn(this);
      t += spacing;
      n++;
    }
    this.carry = (this.carry + d) % spacing;
    this.last.copy(p);
  }
}

export class Effects {
  constructor(ctx) {
    this.ctx = ctx;
    this.group = new THREE.Group();
    this.group.name = 'aircraft-effects';
    this.smoke = new ParticlePool({ max: 4000, additive: false, ctx, name: 'fx-smoke' });
    this.glow = new ParticlePool({ max: 1200, additive: true, ctx, name: 'fx-glow' });
    this.debris = new Debris(ctx);
    // wreckage falling into the water throws up spray (bridge / ship / tower hits over the Bay)
    this.debris.onSplash = (x, y, z, size, speed) => this.debrisSplash(x, y, z, size, speed);
    this.group.add(this.smoke.mesh, this.glow.mesh, this.debris.mesh);
    this.model = null;
    this.config = null;
    this.tipTrails = [new Trail(), new Trail()];
    this.conTrails = [];
    // trail emitters, created once (per-frame parameters: this.tipK / tipA / conK)
    this.tipK = 0;
    this.tipA = 0;
    this.conK = 0;
    this.emitTip = (tr) => {
      const sc = this.scale;
      const P = this.smoke.spec;
      at(P, tr.px, tr.py, tr.pz);
      moving(P, rand(-0.3, 0.3), rand(-0.3, 0.3), rand(-0.3, 0.3));
      sized(P, rand(0.35, 0.8) * (0.6 + this.tipK), 0.12 * sc, 0.7 * sc);
      tinted(P, 0.97, 0.98, 1.0, this.tipA);
      behaves(P, 0.5, 0, 0, 0.05, 0);
      this.smoke.spawn();
    };
    // thin behind the engines, spreading slowly; the long fade-in leaves the real gap of clear
    // air (~100 m) between the engines and where the trail condenses
    this.emitCon = (tr) => {
      const P = this.smoke.spec;
      at(P, tr.px, tr.py, tr.pz);
      moving(P, rand(-0.12, 0.12), rand(-0.04, 0.04), rand(-0.12, 0.12));
      sized(P, rand(8, 11), 0.6, rand(4, 6));
      tinted(P, 0.98, 0.99, 1.0, 0.42 * this.conK);
      behaves(P, 0.04, 0, 0, 0.09, 0);
      this.smoke.spawn();
    };
    this.crash = null; // { pos, t, water, sc, elevated }
    this.stashed = null; // live crash site kept aside during a replay
    this.tyre = 0;
    this.tyreStrength = 0;
    this.time = 0;
    this.scale = 1;
    this.lowest = new THREE.Vector3();
  }

  /** New aircraft model: anchors (body frame) and paint colours for debris. */
  setModel(model, config) {
    this.model = model;
    this.config = config ?? null;
    this.scale = clamp((model?.info?.radius ?? 8) / 8, 0.6, 3);
    this.clear();
  }

  clear() {
    this.smoke.clear();
    this.glow.clear();
    this.debris.clear();
    this.resetTrails();
    this.crash = null;
    this.tyre = 0;
  }

  resetTrails() {
    for (let i = 0; i < this.tipTrails.length; i++) this.tipTrails[i].reset();
    for (let i = 0; i < this.conTrails.length; i++) this.conTrails[i].reset();
  }

  /** body-frame point -> world (pose: { position, quaternion }) */
  toWorld(p, pose, out) {
    return out.set(p[0] ?? p.x, p[1] ?? p.y, p[2] ?? p.z).applyQuaternion(pose.quaternion).add(pose.position);
  }

  // ---------------------------------------------------------------------------------- events
  touchdown(e, pose, velocity) {
    const gs = e?.groundSpeed ?? velocity.length();
    if (gs < 12) return;
    const sink = Math.abs(e?.verticalSpeed ?? 1);
    this.tyre = 0.35;
    this.tyreStrength = clamp(0.35 + gs / 90 + sink / 4, 0.3, 1.6);
    this.emitTyreSmoke(pose, velocity, 1.6);
  }

  emitTyreSmoke(pose, velocity, burst = 1) {
    const wheels = this.model?.wheelContacts ?? NONE;
    const sc = this.scale;
    const k = this.tyreStrength * burst;
    for (let wi = 0; wi < wheels.length; wi++) {
      const w = wheels[wi];
      if (w.role === 'nose') continue;
      this.toWorld(w.pos, pose, _w);
      const n = Math.round(3 * k);
      const P = this.smoke.spec;
      for (let i = 0; i < n; i++) {
        at(P, _w.x + rand(-0.3, 0.3), _w.y + 0.2, _w.z + rand(-0.3, 0.3));
        moving(P, velocity.x * 0.25 + rand(-1.5, 1.5), rand(0.3, 1.4), velocity.z * 0.25 + rand(-1.5, 1.5));
        sized(P, rand(1.4, 2.8), 0.5 * sc, rand(2.5, 4.5) * sc);
        tinted(P, 0.86, 0.86, 0.86, 0.42 * clamp(k, 0.4, 1));
        behaves(P, 1.6, 0.25, rand(-0.6, 0.6), 0.05, 0);
        this.smoke.spawn();
      }
    }
  }

  /**
   * Does the wreck fall from the impact point (the fire riding the main piece of wreckage down)?
   * Yes after an obstacle hit well above the ground (bridge tower, skyscraper) and after ANY
   * non-ditching impact over water (a ship's superstructure a few metres up): nothing can keep
   * burning in mid-air there — the wreck drops into the water and the fire goes out as it sinks.
   * A ground impact burns where it hit.
   */
  fallingWreck(water, p, g) {
    if (water) return false;
    return p.y - g.height > (this.model?.info?.radius ?? 8) + 5 || g.type === 'water';
  }

  /**
   * Crash transition: fireball/smoke/debris or a splash. Returns true when the model should hide.
   * @param {{reason?:string, water?:boolean, groundType?:string}} crash  `water` decides splash vs
   *   fire (see isWaterImpact; computed from the reason when missing)
   * @param {{position:THREE.Vector3, quaternion:THREE.Quaternion}} pose impact pose
   * @param {THREE.Vector3} velocity impact velocity (world m/s, NOT the zeroed post-crash state)
   */
  crashed(crash, pose, velocity) {
    const p = pose.position;
    const water = crash?.water ?? isWaterImpact(crash?.reason ?? '', crash?.groundType, p, this.ctx.world, 3 * this.scale);
    const speed = velocity.length();
    const sc = this.scale;
    const g = groundUnder(this.ctx.world, p.x, p.z);
    const elevated = this.fallingWreck(water, p, g);
    this.crash = { pos: p.clone(), t: 0, water, sc, elevated };
    if (water) {
      const surface = g.type === 'water' ? g.height : Math.max(p.y - 1, 0);
      const n = Math.round(150 * clamp(speed / 50, 0.5, 1.4));
      for (let i = 0; i < n; i++) {
        const a = rand(0, Math.PI * 2);
        const r = rand(1, 12);
        const up = rand(6, 26) * clamp(speed / 45, 0.5, 1.3);
        this.smoke.emit(
          p.x + Math.cos(a) * sc * rand(0.5, 2.5), surface + 0.3, p.z + Math.sin(a) * sc * rand(0.5, 2.5),
          Math.cos(a) * r + velocity.x * 0.3, up, Math.sin(a) * r + velocity.z * 0.3,
          rand(1.2, 3.0), rand(0.3, 0.8) * sc, rand(2.2, 5) * sc,
          0.95, 0.97, 1.0, rand(0.55, 0.9),
          0.4, -9.8, rand(-0.5, 0.5), 0.02, 0,
        );
      }
      if (speed > 45) this.debris.spawn(p, velocity, 2 * sc, this.model?.debrisColors ?? ['#dddddd']);
      for (let i = 0; i < 25; i++) {
        // big mist puffs start high enough that the water plane doesn't slice them flat
        this.smoke.emit(
          p.x + rand(-4, 4) * sc, surface + rand(0.5, 3) + 3.5 * sc, p.z + rand(-4, 4) * sc,
          rand(-2, 2) + velocity.x * 0.1, rand(0.5, 2.5), rand(-2, 2) + velocity.z * 0.1,
          rand(3, 6), 3 * sc, 12 * sc, 0.93, 0.95, 0.98, 0.45, 0.9, 0.2, rand(-0.2, 0.2), 0.08, 0,
        );
      }
      return speed > 45;
    }
    // impact flash (one big, very short white-hot glow) + burning fragments thrown out
    this.glow.emit(p.x, p.y + sc, p.z, 0, 2, 0, 0.18, 4 * sc, 11 * sc, 1.0, 0.9, 0.7, 0.9, 0, 0, 0, 0, 1);
    for (let i = 0; i < 40; i++) {
      _v.set(rand(-1, 1), rand(0.2, 1.2), rand(-1, 1)).normalize().multiplyScalar(rand(12, 34));
      this.glow.emit(
        p.x, p.y + sc * 0.5, p.z,
        _v.x + velocity.x * 0.3, _v.y, _v.z + velocity.z * 0.3,
        rand(0.8, 2.2), rand(0.25, 0.5) * Math.sqrt(sc), 0.05,
        1.0, 0.72, 0.4, 1.0,
        0.35, -9.8, 0, 0, 1,
      );
    }
    // fireball: many smaller, varied flame puffs (a few big ones overlapping saturate to a white
    // ball), smeared along the wreck's path
    const vl = Math.max(velocity.length(), 1);
    for (let i = 0; i < 64; i++) {
      _v.set(rand(-1, 1), rand(-0.1, 1), rand(-1, 1)).normalize().multiplyScalar(rand(6, 20) * Math.sqrt(sc));
      const along = rand(0, 3) * sc;
      this.glow.emit(
        p.x + rand(-1, 1) * sc + (velocity.x / vl) * along, p.y + rand(0.2, 1.6) * sc, p.z + rand(-1, 1) * sc + (velocity.z / vl) * along,
        _v.x + velocity.x * 0.25, _v.y + 3, _v.z + velocity.z * 0.25,
        rand(0.6, 1.8), rand(0.8, 1.6) * sc, rand(3.5, 6.5) * sc,
        1.0, rand(0.4, 0.68), rand(0.1, 0.28), 0.27,
        1.6, 6, rand(-1.5, 1.5), 0.04, 1,
      );
    }
    for (let i = 0; i < 50; i++) {
      const k = rand(0.14, 0.24); // sooty grey-brown, lit by the scene light in the shader
      this.smoke.emit(
        p.x + rand(-2, 2) * sc, p.y + rand(0.5, 2.5) * sc, p.z + rand(-2, 2) * sc,
        rand(-5, 5) + velocity.x * 0.15, rand(4, 9), rand(-5, 5) + velocity.z * 0.15,
        rand(4, 8), rand(2, 3.5) * sc, rand(9, 15) * sc,
        k, k * 0.93, k * 0.86, 0.6,
        0.9, 2.5, rand(-0.3, 0.3), 0.12, 0,
      );
    }
    // an airframe can't be left hanging on a bridge tower: elevated hits always break it up
    const hide = speed > 25 || elevated;
    if (hide) this.debris.spawn(p, velocity, 3 * sc, this.model?.debrisColors ?? ['#dddddd', '#888888']);
    return hide;
  }

  /** Spray where a piece of wreckage hits the water. */
  debrisSplash(x, y, z, size, speed) {
    const k = clamp(size, 0.2, 2.5);
    const n = Math.round(clamp(2 + size * 3 + speed / 10, 2, 9));
    for (let i = 0; i < n; i++) {
      const a = rand(0, Math.PI * 2);
      const r = rand(0.5, 3) * k;
      this.smoke.emit(
        x + Math.cos(a) * 0.3 * k, y + 0.2, z + Math.sin(a) * 0.3 * k,
        Math.cos(a) * r, rand(3, 9) * Math.sqrt(k) * clamp(speed / 25, 0.4, 1.4), Math.sin(a) * r,
        rand(0.8, 1.8), 0.25 * k + 0.2, rand(1.5, 3) * k + 0.6,
        0.95, 0.97, 1.0, rand(0.5, 0.8),
        0.5, -9.8, rand(-0.5, 0.5), 0.02, 0,
      );
    }
  }

  /**
   * Where the cameras should look after an elevated impact (bridge tower, skyscraper, a ship): the
   * main piece of wreckage falling and burning (at the water surface once it sank), and how fast
   * it moves (`outVel`, for the cameras' tracking). null otherwise.
   */
  wreckFocus(out, outVel = null) {
    const c = this.crash;
    const main = this.debris.items[0];
    if (!c?.elevated || !main) return null;
    out.copy(main.p);
    if (outVel) outVel.copy(main.v);
    if (main.sink > 0) {
      out.y = Math.max(out.y, groundUnder(this.ctx.world, out.x, out.z).height);
      outVel?.set(0, 0, 0);
    }
    return out;
  }

  /** Puts the live crash site (wreck, fire, column) aside while a replay re-creates the crash. */
  stash() {
    this.stashed = this.crash ? { crash: { ...this.crash, pos: this.crash.pos.clone() }, debris: this.debris.snapshot() } : null;
  }

  /** Back from the replay: the live crash site exactly as it was. Returns false when none was kept. */
  unstash() {
    const s = this.stashed;
    this.stashed = null;
    if (!s) return false;
    this.crash = s.crash;
    this.debris.restore(s.debris);
    return true;
  }

  /**
   * Back from a replay after a crash with nothing stashed: the crash site keeps burning and the
   * wreckage lies on the ground (sunk in the water).
   */
  restoreCrash(crash, state, hidden) {
    const p = state.position;
    const water = crash?.water ?? isWaterImpact(crash?.reason ?? '', state?.groundType, p, this.ctx.world, 3 * this.scale);
    const g = groundUnder(this.ctx.world, p.x, p.z);
    const elevated = this.fallingWreck(water, p, g);
    this.crash = { pos: p.clone(), t: 8, water, sc: this.scale, elevated };
    if (hidden && !water) {
      _v.set(p.x, g.height, p.z);
      this.debris.spawn(_v, _w.set(0, 0, 0), 3 * this.scale, this.model?.debrisColors ?? ['#dddddd'], true);
    }
  }

  // ---------------------------------------------------------------------------------- per frame
  /**
   * @param {number} dt visual dt (0 = frozen)
   * @param {object} vs visual state
   * @param {{position:THREE.Vector3, quaternion:THREE.Quaternion}} pose
   * @param {THREE.Vector3} velocity world m/s of the shown aircraft
   */
  update(dt, vs, pose, velocity) {
    const env = this.ctx.env;
    const night = env?.nightFactor ?? 0;
    // smoke tint: sunlit by day, dim blue-grey by night
    const L = 1 - 0.86 * night;
    this.smoke.uniforms.uLight.value.setRGB(L * 1.0, L * 0.99, L * 0.97 + 0.03 * night);
    const vh = this.ctx.renderer?.domElement?.height || 1080;
    this.smoke.uniforms.uViewH.value = vh;
    this.glow.uniforms.uViewH.value = vh;
    if (dt > 0 && vs && pose) {
      this.time += dt;
      this.emitContinuous(dt, vs, pose, velocity);
    }
    this.smoke.update(dt);
    this.glow.update(dt);
    this.debris.update(dt);
  }

  emitContinuous(dt, vs, pose, velocity) {
    const model = this.model;
    const sc = this.scale;
    const anchors = model?.anchors ?? NO_ANCHORS;
    const V = vs.airspeed ?? velocity.length();
    const p = pose.position;

    // --- tyre smoke right after a touchdown (wheels spinning up)
    if (this.tyre > 0) {
      this.tyre -= dt;
      this.emitTyreSmoke(pose, velocity, 0.5);
    }

    // --- crash site: smoke column + fire / mist
    if (this.crash && vs.crashed) {
      const c = this.crash;
      c.t += dt;
      let x = c.pos.x;
      let y = c.pos.y;
      let z = c.pos.z;
      let burning = !c.water;
      if (c.elevated) {
        // the fire rides the main piece of wreckage down (a burning trail) and keeps burning where
        // it comes to rest; wreckage that sank in the water stops burning
        const main = this.debris.items[0];
        if (main) {
          x = main.p.x;
          y = main.p.y;
          z = main.p.z;
          if (main.sink > 0) burning = false;
        } else burning = c.t < 20;
      }
      if (c.water) {
        if (c.t < 8 && Math.random() < dt * 6) {
          const surface = groundUnder(this.ctx.world, x, z).height;
          const P = this.smoke.spec;
          at(P, x + rand(-3, 3) * sc, surface + 0.5, z + rand(-3, 3) * sc);
          moving(P, rand(-1, 1), rand(0.3, 1.5), rand(-1, 1));
          sized(P, rand(3, 5), 2 * sc, 7 * sc);
          tinted(P, 0.92, 0.94, 0.97, 0.35);
          behaves(P, 0.8, 0.3, 0, 0.1, 0);
          this.smoke.spawn();
        }
      } else if (burning) {
        // a rising, drifting column (narrow at the base, spreading with height)
        const smokeRate = 9 * Math.max(0.15, 1 - c.t / 120);
        let n = smokeRate * dt + Math.random();
        const P = this.smoke.spec;
        while (n >= 1) {
          n--;
          const k = rand(0.12, 0.22);
          at(P, x + rand(-1.2, 1.2) * sc, y + rand(0, 1) * sc, z + rand(-1.2, 1.2) * sc);
          moving(P, rand(-0.6, 0.6) + 2.5, rand(5, 8), rand(-0.6, 0.6) + 1.0);
          sized(P, rand(10, 16), rand(1.5, 2.5) * sc, rand(12, 22) * sc);
          tinted(P, k, k * 0.95, k * 0.9, 0.5);
          behaves(P, 0.12, 1.0, rand(-0.2, 0.2), 0.06, 0);
          this.smoke.spawn();
        }
        if (c.t < 50) {
          let f = 16 * (1 - c.t / 50) * dt + Math.random();
          const G = this.glow.spec;
          while (f >= 1) {
            f--;
            at(G, x + rand(-2, 2) * sc, y + rand(0, 0.8) * sc, z + rand(-2, 2) * sc);
            moving(G, rand(-0.5, 0.5), rand(2, 5), rand(-0.5, 0.5));
            sized(G, rand(0.5, 1.1), rand(0.8, 1.6) * sc, rand(2.5, 4) * sc);
            tinted(G, 1.0, 0.7, 0.35, 0.8);
            behaves(G, 0.8, 2.5, rand(-1, 1), 0.1, 1);
            this.glow.spawn();
          }
        }
      }
    }
    if (vs.crashed) return;

    // --- sparks (or spray on water) while scraping the airframe
    if (vs.scraping && velocity.lengthSq() > 4) {
      this.lowestPoint(pose, this.lowest);
      const water = vs.groundType === 'water';
      const gs = velocity.length();
      const n = Math.min(22, Math.round(gs / 3) + 4);
      const L = this.lowest;
      const P = this.smoke.spec;
      const G = this.glow.spec;
      for (let i = 0; i < n; i++) {
        if (water) {
          at(P, L.x, Math.max(L.y, 0) + 0.1, L.z);
          moving(P, velocity.x * 0.5 + rand(-3, 3), rand(2, 7), velocity.z * 0.5 + rand(-3, 3));
          sized(P, rand(0.6, 1.3), 0.3 * sc, 2.2 * sc);
          tinted(P, 0.95, 0.97, 1, 0.55);
          behaves(P, 0.8, -9.8, 0, 0.05, 0);
          this.smoke.spawn();
        } else {
          at(G, L.x + rand(-0.3, 0.3), L.y + 0.05, L.z + rand(-0.3, 0.3));
          moving(G, velocity.x * rand(0.4, 0.8) + rand(-4, 4), rand(1, 6), velocity.z * rand(0.4, 0.8) + rand(-4, 4));
          sized(G, rand(0.25, 0.7), rand(0.22, 0.42) * Math.sqrt(this.scale), 0.06);
          tinted(G, 1.0, rand(0.65, 0.85), rand(0.3, 0.45), 1.0);
          behaves(G, 0.6, -9.8, 0, 0, 1);
          this.glow.spawn();
        }
      }
      if (!water && Math.random() < 0.5) {
        at(P, L.x, L.y + 0.2, L.z);
        moving(P, velocity.x * 0.2, rand(0.3, 1), velocity.z * 0.2);
        sized(P, rand(1, 2), 0.4 * sc, 2.5 * sc);
        tinted(P, 0.55, 0.53, 0.5, 0.35);
        behaves(P, 1.5, 0.3, 0, 0.1, 0);
        this.smoke.spawn();
      }
    }

    if (vs.onGround || V < 25) {
      this.resetTrails();
      return;
    }

    // --- wingtip vortices / vapour: high AoA or G, much easier in humid air (Karl the Fog)
    let fog = 0;
    try {
      fog = clamp(this.ctx.env?.marineDensityAt?.(p.x, p.y, p.z) ?? 0, 0, 1);
    } catch {
      fog = 0;
    }
    const humid = 0.35 + 0.65 * fog;
    const aoa = vs.aoa ?? 0;
    const g = vs.gForce ?? 1;
    let k = Math.max(smooth(9, 17, aoa) * smooth(45, 90, V), smooth(3, 6.5, g)) * humid;
    if (fog > 0.1) k = Math.max(k, smooth(4, 10, aoa) * fog * 0.8);
    this.tipK = k;
    this.tipA = 0.32 * k;
    for (let i = 0; i < 2; i++) {
      const tip = i === 0 ? anchors.wingtipL : anchors.wingtipR;
      if (!tip) continue;
      const tr = this.tipTrails[i];
      if (k < 0.05) {
        tr.reset();
        continue;
      }
      this.toWorld(tip, pose, _w);
      tr.step(_w, Math.max(0.6, 0.6 * sc), this.emitTip);
    }
    // LEX / over-wing vapour (Hornet signature): a cloud riding along with the aircraft
    if (anchors.lex && (aoa > 10 || g > 4) && V > 60) {
      const kv = Math.max(smooth(10, 20, aoa), smooth(4, 7, g)) * (0.55 + 0.45 * humid);
      const n = Math.round(kv * 9);
      for (let li = 0; li < anchors.lex.length; li++) {
        const lp = anchors.lex[li];
        const P = this.smoke.spec;
        for (let i = 0; i < n; i++) {
          // a sheet of condensation from the LEX apex back over the wing root
          const f = Math.random();
          _v.set(lp[0] * (0.6 + 0.6 * f) + rand(-0.2, 0.2), lp[1] + 0.15 + f * 0.5 + rand(0, 0.25), lp[2] + f * 4.5);
          this.toWorld(_v, pose, _w);
          at(P, _w.x, _w.y, _w.z);
          moving(P, velocity.x * 0.95, velocity.y * 0.95, velocity.z * 0.95);
          sized(P, rand(0.1, 0.22), rand(0.5, 0.9), rand(1.4, 2.4));
          tinted(P, 0.97, 0.98, 1.0, 0.55 * kv);
          behaves(P, 0.2, 0, 0, 0.25, 0);
          this.smoke.spawn();
        }
      }
    }

    // --- contrails above ~8000 m
    const alt = vs.altitudeMSL ?? p.y;
    const kc = smooth(7600, 8800, alt);
    const ex = anchors.exhausts ?? NONE;
    this.conK = kc;
    for (let i = 0; i < ex.length; i++) {
      const tr = this.conTrails[i] ?? (this.conTrails[i] = new Trail());
      if (kc <= 0.01) {
        tr.reset();
        continue;
      }
      this.toWorld(ex[i], pose, _w);
      tr.step(_w, 2.2, this.emitCon, 160);
    }
  }

  /** Lowest airframe point (config hard points, else model anchors) in world space. */
  lowestPoint(pose, out) {
    const pts = this.config?.hardPoints ?? NONE;
    let best = Infinity;
    out.copy(pose.position);
    for (let i = 0; i < pts.length; i++) {
      this.toWorld(pts[i], pose, _v);
      if (_v.y < best) {
        best = _v.y;
        out.copy(_v);
      }
    }
    if (best === Infinity && this.model?.anchors?.belly) this.toWorld(this.model.anchors.belly, pose, out);
    return out;
  }

  /** Draw calls this frame (for budgets/tests). */
  stats() {
    return { smoke: this.smoke.count, glow: this.glow.count, debris: this.debris.mesh.count };
  }

  dispose() {
    this.smoke.dispose();
    this.glow.dispose();
    this.debris.dispose();
    this.group.removeFromParent();
  }
}
