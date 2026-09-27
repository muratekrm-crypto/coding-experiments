// Camera modes. Each mode writes rig.out = { pos, look | quat, fov, near, roll, clearance, avoid }.
// The rig (camera/index.js) supplies the target pose (the DISPLAYED aircraft: live or replay),
// applies ground/obstacle clearance, and sets the three.js camera.
import * as THREE from 'three';
import { Spring, AngleSpring, VecSpring, smoothstep, clamp, wrapAngle } from './spring.js';
import { nearestVista } from './vistas.js';

const UP = new THREE.Vector3(0, 1, 0);
const _v = new THREE.Vector3();
const _w = new THREE.Vector3();
const _f = new THREE.Vector3();
const _e = new THREE.Euler();
const _q = new THREE.Quaternion();

/** Heading-style yaw of a direction (0 = north/-Z, + = east/+X). */
const yawOf = (d) => Math.atan2(d.x, -d.z);

// ------------------------------------------------------------------------------------------
// CHASE — critically damped follow, look-ahead along the flight path, drag-orbit that eases back
// ------------------------------------------------------------------------------------------
export class ChaseMode {
  constructor() {
    this.name = 'chase';
    this.yaw = new AngleSpring();
    this.pitch = new Spring();
    this.lag = new VecSpring();
    this.fov = new Spring(60);
    this.look = new VecSpring();
    this.zoom = 1;
    this.orbitYaw = 0;
    this.orbitPitch = 0;
    this.release = 10;
    this.autoYaw = 0;
    this.prevYaw = NaN;
    this.yawRate = 0;
  }

  reset() {
    this.orbitYaw = 0;
    this.orbitPitch = 0;
    this.autoYaw = 0;
  }

  drag(dx, dy) {
    this.orbitYaw -= dx * 0.006;
    this.orbitPitch = clamp(this.orbitPitch + dy * 0.005, -1.2, 1.35);
    this.release = 0;
  }

  wheel(d) {
    this.zoom = clamp(this.zoom * Math.exp(d * 0.0012), 0.35, 6);
  }

  recenter() {
    this.orbitYaw = 0;
    this.orbitPitch = 0;
    this.zoom = 1;
  }

  update(rig, dt) {
    const info = rig.info;
    const D = info.chase.distance * this.zoom;
    const H = info.chase.height * Math.pow(this.zoom, 0.85);
    // reference direction: nose on the ground / at low speed, flight path when flying
    const nose = _f.set(0, 0, -1).applyQuaternion(rig.quat);
    const speed = rig.speed;
    const w = rig.onGround ? 0.25 * smoothstep(25, 70, speed) : smoothstep(10, 45, speed);
    const dir = _v.copy(nose).multiplyScalar(1 - w);
    if (speed > 0.5) dir.addScaledVector(rig.velocity, w / speed);
    if (dir.lengthSq() < 1e-6) dir.copy(nose);
    dir.normalize();
    const targetYaw = yawOf(dir);
    const targetPitch = Math.asin(clamp(dir.y, -1, 1)) * 0.5;
    if (rig.crashed) this.autoYaw += dt * 0.15;
    else this.autoYaw *= Math.exp(-dt * 2);
    const Ty = rig.onGround ? 0.3 : 0.42;
    if (rig.snap || !Number.isFinite(this.prevYaw)) {
      this.yaw.reset(targetYaw);
      this.pitch.reset(targetPitch);
      this.yawRate = 0;
    } else {
      // feed-forward of the turn rate: a critically damped follower lags ~T·rate behind a steady
      // turn; leading the target by most of that keeps the aircraft near the centre in turns
      const raw = dt > 0 ? wrapAngle(targetYaw - this.prevYaw) / dt : 0;
      this.yawRate += (clamp(raw, -2, 2) - this.yawRate) * Math.min(1, dt / 0.25);
      this.yaw.step(targetYaw + this.yawRate * Ty * 0.75, Ty, dt);
      this.pitch.step(targetPitch, 0.7, dt);
    }
    this.prevYaw = targetYaw;
    // user orbit eases back after a short hold
    this.release += dt;
    if (!rig.dragging && this.release > 1.3) {
      const k = Math.exp(-dt / 0.55);
      this.orbitYaw = wrapAngle(this.orbitYaw) * k;
      this.orbitPitch *= k;
    }
    const cy = this.yaw.x + this.orbitYaw + this.autoYaw;
    const cp = clamp(this.pitch.x - this.orbitPitch * 0.9, -1.3, 1.3);
    const fwd = _w.set(Math.sin(cy) * Math.cos(cp), Math.sin(cp), -Math.cos(cy) * Math.cos(cp));
    // camera offset from the aircraft (behind + above), lagged a touch for a sense of mass
    const off = _v.copy(fwd).multiplyScalar(-D).addScaledVector(UP, H * Math.cos(this.orbitPitch * 0.8));
    if (rig.snap) this.lag.reset(off);
    else this.lag.step(off, 0.09, dt);
    rig.out.pos.copy(rig.target).add(this.lag.x);
    // look slightly ahead of the aircraft along its path, a bit above the CG
    const ahead = _f.copy(rig.velocity).multiplyScalar(0.22);
    const maxAhead = D * 0.45;
    if (ahead.length() > maxAhead) ahead.setLength(maxAhead);
    // look slightly below the aircraft: it sits a little above the screen centre (clear of the
    // HUD strip the UI draws along the bottom) with the runway / terrain below it
    const lookTarget = ahead.add(rig.target).addScaledVector(UP, -H * 0.18);
    if (rig.snap) this.look.reset(lookTarget);
    else this.look.step(lookTarget, 0.06, dt);
    rig.out.look = rig.out.lookV.copy(this.look.x);
    rig.out.quat = null;
    rig.out.roll = -THREE.MathUtils.degToRad(rig.state?.roll ?? 0) * 0.08;
    const fovT = 58 + 9 * smoothstep(60, 260, speed);
    rig.out.fov = rig.snap ? this.fov.reset(fovT).x : this.fov.step(fovT, 1.2, dt);
    rig.out.near = 0.15;
    rig.out.clearance = 1.2;
    rig.out.avoid = true;
  }
}

// ------------------------------------------------------------------------------------------
// COCKPIT — pilot's eye, head-look drag, subtle G / buffet / runway-roll motion
// ------------------------------------------------------------------------------------------
export class CockpitMode {
  constructor() {
    this.name = 'cockpit';
    this.lookYaw = new Spring();
    this.lookPitch = new Spring();
    this.yawT = 0;
    this.pitchT = 0;
    this.zoom = 1;
    this.fov = new Spring(70);
    this.headY = new Spring();
    this.headX = new Spring();
    this.t = 0;
  }

  reset() {
    this.yawT = 0;
    this.pitchT = 0;
  }

  drag(dx, dy) {
    this.yawT = clamp(this.yawT - dx * 0.0045, -2.7, 2.7);
    this.pitchT = clamp(this.pitchT - dy * 0.0045, -1.2, 1.35);
  }

  wheel(d) {
    this.zoom = clamp(this.zoom * Math.exp(d * 0.001), 0.45, 1.45);
  }

  recenter() {
    this.yawT = 0;
    this.pitchT = 0;
    this.zoom = 1;
  }

  update(rig, dt) {
    const info = rig.info;
    const st = rig.state ?? {};
    this.t += dt;
    const base = THREE.MathUtils.degToRad(info.cockpitPitch ?? -6);
    if (rig.snap) {
      this.lookYaw.reset(this.yawT);
      this.lookPitch.reset(this.pitchT);
    }
    this.lookYaw.step(this.yawT, 0.08, dt);
    this.lookPitch.step(this.pitchT, 0.08, dt);
    // head motion: sinks under G, rattles on the runway, buffets near the stall
    const g = Number.isFinite(st.gForce) ? st.gForce : 1;
    const gy = clamp(-(g - 1) * 0.014, -0.06, 0.03);
    this.headY.step(gy, 0.25, dt);
    const lat = clamp(-(st.angularVelocity?.y ?? 0) * 0.02, -0.02, 0.02);
    this.headX.step(lat, 0.3, dt);
    const roll = rig.onGround ? clamp(rig.speed / 40, 0, 1) * 0.0022 : 0;
    const buffet = st.stallWarning ? 0.004 : 0;
    const turb = clamp((st.angularVelocity ? Math.hypot(st.angularVelocity.x, st.angularVelocity.z) : 0) * 0.002, 0, 0.002);
    const amp = roll + buffet + turb;
    const t = this.t;
    const nx = amp * (Math.sin(t * 37.1) * 0.6 + Math.sin(t * 23.3 + 1.3) * 0.4);
    const ny = amp * (Math.sin(t * 41.7 + 0.4) * 0.6 + Math.sin(t * 29.1 + 2.1) * 0.4);
    const eye = _v.copy(info.cockpitEye);
    eye.x += this.headX.x + nx;
    eye.y += this.headY.x + ny;
    rig.out.pos.copy(eye).applyQuaternion(rig.quat).add(rig.target);
    _e.set(base + this.lookPitch.x + ny * 2, this.lookYaw.x + nx * 1.5, 0, 'YXZ');
    rig.out.quat = rig.out.quatV.copy(rig.quat).multiply(_q.setFromEuler(_e));
    rig.out.look = null;
    rig.out.roll = 0;
    const fovT = (info.cockpitFov ?? 70) * this.zoom;
    rig.out.fov = rig.snap ? this.fov.reset(fovT).x : this.fov.step(fovT, 0.15, dt);
    rig.out.near = 0.05;
    rig.out.clearance = -Infinity; // the cockpit moves with the aircraft
    rig.out.avoid = false;
  }
}

// ------------------------------------------------------------------------------------------
// ORBIT — free orbit around the aircraft (world-aligned)
// ------------------------------------------------------------------------------------------
export class OrbitMode {
  constructor() {
    this.name = 'orbit';
    this.az = new AngleSpring(0);
    this.el = new Spring(0.25);
    this.dist = new Spring(30);
    this.azT = 0;
    this.elT = 0.25;
    this.distT = 30;
    this.idle = 0;
  }

  enter(rig, camera) {
    // start from the current camera direction so switching modes does not jump the angle
    const d = _v.copy(camera.position).sub(rig.target);
    const len = d.length();
    const R = rig.info.radius;
    this.distT = clamp(len > 1 && len < R * 12 ? len : rig.info.chase.distance * 1.2, R * 1.2, R * 14);
    this.azT = Math.atan2(d.x, d.z);
    this.elT = clamp(Math.asin(clamp(d.y / Math.max(len, 1e-3), -1, 1)), -0.2, 1.4);
    if (!(len > 1 && len < R * 12)) {
      const nose = _f.set(0, 0, -1).applyQuaternion(rig.quat);
      this.azT = Math.atan2(-nose.x, -nose.z) + 0.8;
      this.elT = 0.28;
    }
    this.az.reset(this.azT);
    this.el.reset(this.elT);
    this.dist.reset(this.distT);
  }

  drag(dx, dy) {
    this.azT -= dx * 0.006;
    this.elT = clamp(this.elT + dy * 0.005, -0.25, 1.45);
    this.idle = 0;
  }

  wheel(d) {
    this.distT *= Math.exp(d * 0.0012);
  }

  recenter() {
    this.elT = 0.25;
  }

  update(rig, dt) {
    const R = rig.info.radius;
    this.distT = clamp(this.distT, R * 1.1, R * 25);
    this.idle += dt;
    if (this.idle > 6 && !rig.dragging) this.azT += dt * 0.05; // gentle drift when idle
    if (rig.snap) {
      this.az.reset(this.azT);
      this.el.reset(this.elT);
      this.dist.reset(this.distT);
    }
    const az = this.az.step(this.azT, 0.18, dt);
    const el = this.el.step(this.elT, 0.18, dt);
    const r = this.dist.step(this.distT, 0.25, dt);
    rig.out.pos.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(r).add(rig.target);
    rig.out.look = rig.out.lookV.copy(rig.target);
    rig.out.quat = null;
    rig.out.roll = 0;
    rig.out.fov = 55;
    rig.out.near = 0.2;
    rig.out.clearance = 0.8;
    rig.out.avoid = true;
  }
}

// ------------------------------------------------------------------------------------------
// TOWER — SFO tower cab near the airport, else the nearest scenic vista, else a roadside spotter;
// tracks the aircraft with a long lens (FOV zoom).
// ------------------------------------------------------------------------------------------
export class TowerMode {
  constructor() {
    this.name = 'tower';
    this.site = null;
    this.pos = new THREE.Vector3();
    this.look = new VecSpring();
    this.fov = new Spring(30);
    this.zoom = 1;
    this.label = '';
  }

  reset() {
    this.site = null;
  }

  drag() {}

  wheel(d) {
    this.zoom = clamp(this.zoom * Math.exp(d * 0.0012), 0.25, 4);
  }

  recenter() {
    this.zoom = 1;
  }

  /** Chooses a camera site for the target; returns true when the site changed (cut). */
  choose(rig, force = false) {
    const p = rig.target;
    // in fog, only sites that can actually see the aircraft
    const vis = visibility(rig, p);
    const maxD = Math.min(16000, vis * 0.75);
    const cab = rig.ctx.airports?.towerCab;
    const candidates = [];
    if (cab && Number.isFinite(cab.x)) {
      const d = Math.hypot(cab.x - p.x, cab.z - p.z);
      if (d < Math.min(7000, maxD)) candidates.push({ id: 'sfo-tower', name: 'SFO Tower', x: cab.x, y: cab.y, z: cab.z, d: d * 0.7 });
    }
    const v = nearestVista(p.x, p.z, maxD);
    if (v) candidates.push({ ...v, y: rig.groundHeight(v.x, v.z) + v.agl, d: Math.hypot(v.x - p.x, v.z - p.z) });
    // a site must see the aircraft: no terrain in between, and not deeper in fog than its range
    const sees = (c) => {
      _f.set(c.x, c.y, c.z);
      return c.d < Math.min(vis, visibility(rig, _f)) * 0.75 && lineOfSight(rig, _f, p);
    };
    let best = candidates.sort((a, b) => a.d - b.d).find(sees) ?? null;
    if (!best) {
      // roadside spotter: off to the side of the track, ~500 m away, on the ground / shore
      const vel = rig.velocity;
      const side = _v.set(-vel.z, 0, vel.x);
      if (side.lengthSq() < 1e-4) side.set(1, 0, 0);
      side.normalize();
      const ahead = _w.copy(vel).setY(0);
      if (ahead.lengthSq() > 1) ahead.normalize().multiplyScalar(600);
      const off = Math.max(60, Math.min(500, vis * 0.3));
      if (ahead.lengthSq() > 1) ahead.setLength(Math.min(600, off * 1.2));
      // try both sides of the track, then climb until the aircraft is in sight
      for (const sgn of [1, -1]) {
        const x = p.x + side.x * off * sgn + ahead.x;
        const z = p.z + side.z * off * sgn + ahead.z;
        const g = Math.max(rig.groundHeight(x, z), 0);
        for (const up of [2, 15, 40, 90]) {
          const cand = { id: 'spotter', name: 'Spotter', x, z, y: g + up, d: off };
          if (lineOfSight(rig, _f.set(cand.x, cand.y, cand.z), p)) {
            best = cand;
            break;
          }
        }
        if (best) break;
      }
      if (!best) best = { id: 'spotter', name: 'Spotter', x: p.x + side.x * off, z: p.z + side.z * off, y: p.y + 20, d: off };
    }
    const cur = this.site;
    if (!force && cur) {
      const dCur = Math.hypot(cur.x - p.x, cur.z - p.z) * (cur.id === 'sfo-tower' ? 0.7 : 1);
      const tooFar = dCur > (cur.id === 'spotter' ? Math.min(3500, vis * 0.8) : maxD);
      if (!tooFar && (best.id === cur.id || best.d > dCur * 0.7)) return false;
    }
    this.site = best;
    this.label = best.name;
    this.pos.set(best.x, best.y, best.z);
    return true;
  }

  update(rig, dt) {
    const cut = this.choose(rig, rig.snap || !this.site) || rig.snap;
    rig.out.pos.copy(this.pos);
    if (cut) this.look.reset(rig.target);
    else this.look.step(rig.target, 0.12, dt);
    rig.out.look = rig.out.lookV.copy(this.look.x);
    rig.out.quat = null;
    rig.out.roll = 0;
    const dist = this.pos.distanceTo(rig.target);
    const R = rig.info.radius;
    const fovT = clamp(THREE.MathUtils.radToDeg(2 * Math.atan((R * 3.2) / Math.max(dist, 1))) / this.zoom, 1.2, 60);
    rig.out.fov = cut ? this.fov.reset(fovT).x : this.fov.step(fovT, 0.6, dt);
    rig.out.near = 1.0;
    rig.out.clearance = 1.5;
    rig.out.avoid = false;
    rig.out.cut = cut;
  }
}

// ------------------------------------------------------------------------------------------
// FLYBY — camera placed ahead of the aircraft, holds still as it passes, then repositions
// ------------------------------------------------------------------------------------------
export class FlybyMode {
  constructor() {
    this.name = 'flyby';
    this.pos = new THREE.Vector3();
    this.valid = false;
    this.side = 1;
    this.look = new VecSpring();
    this.fov = new Spring(45);
    this.zoom = 1;
    this.t = 0;
  }

  reset() {
    this.valid = false;
  }

  drag() {}

  wheel(d) {
    this.zoom = clamp(this.zoom * Math.exp(d * 0.0012), 0.3, 3);
  }

  recenter() {
    this.valid = false;
  }

  place(rig) {
    const R = rig.info.radius;
    const vel = rig.velocity;
    const speed = rig.speed;
    const fwd = speed > 2 ? _f.copy(vel).divideScalar(speed) : _f.set(0, 0, -1).applyQuaternion(rig.quat);
    const lead = clamp(speed * 3.2, R * 5, 900);
    const side = _v.crossVectors(fwd, UP);
    if (side.lengthSq() < 1e-4) side.set(1, 0, 0);
    side.normalize().multiplyScalar(this.side * (R * 1.3 + 8 + speed * 0.06));
    this.pos.copy(rig.target).addScaledVector(fwd, lead).add(side);
    this.pos.y += rig.onGround ? -rig.info.gearHeight * 0.3 + 1.2 : clamp(-R * 0.5 + (Math.random() - 0.4) * R, -R, R);
    const gh = rig.groundHeight(this.pos.x, this.pos.z);
    this.pos.y = Math.max(this.pos.y, gh + 1.6);
    // keep the fly-by point in sight of where the aircraft will pass (hills, ridges)
    const pass = _w.copy(rig.target).addScaledVector(fwd, lead);
    for (let k = 0; k < 4 && !lineOfSight(rig, this.pos, pass); k++) this.pos.y += R + 12;
    this.side = -this.side;
    this.t = 0;
    this.valid = true;
  }

  update(rig, dt) {
    this.t += dt;
    let cut = false;
    if (!this.valid || rig.snap) {
      this.place(rig);
      cut = true;
    } else {
      const toAc = _v.copy(rig.target).sub(this.pos);
      const d = toAc.length();
      const passed = rig.speed > 2 && toAc.dot(rig.velocity) > 0;
      const R = rig.info.radius;
      if ((passed && d > Math.max(R * 7, rig.speed * 2.5)) || d > 2500 || (this.t > 25 && rig.speed < 2)) {
        this.place(rig);
        cut = true;
      }
    }
    rig.out.pos.copy(this.pos);
    if (cut) this.look.reset(rig.target);
    else this.look.step(rig.target, 0.05, dt);
    rig.out.look = rig.out.lookV.copy(this.look.x);
    rig.out.quat = null;
    rig.out.roll = 0;
    const dist = this.pos.distanceTo(rig.target);
    const R = rig.info.radius;
    const fovT = clamp(THREE.MathUtils.radToDeg(2 * Math.atan((R * 2.6) / Math.max(dist, 1))) / this.zoom, 8, 62);
    rig.out.fov = cut ? this.fov.reset(fovT).x : this.fov.step(fovT, 0.4, dt);
    rig.out.near = 0.5;
    rig.out.clearance = 1.2;
    rig.out.avoid = false;
    rig.out.cut = cut;
  }
}

/** True when the terrain does not block the segment a→b (sampled; cheap: ~12 height queries). */
export function lineOfSight(rig, a, b, n = 12) {
  for (let i = 1; i < n; i++) {
    const f = i / n;
    const x = a.x + (b.x - a.x) * f;
    const y = a.y + (b.y - a.y) * f;
    const z = a.z + (b.z - a.z) * f;
    if (y < rig.groundHeight(x, z) + 0.5) return false;
  }
  return true;
}

/** Meteorological visibility (m) around p from the env system (Karl the Fog), else 50 km. */
export function visibility(rig, p) {
  const v = rig.ctx.env?.visibilityAt?.(p.x, p.y, p.z);
  return Number.isFinite(v) && v > 0 ? Math.min(v, 50000) : 50000;
}

export const MODE_ORDER = ['chase', 'cockpit', 'orbit', 'tower', 'flyby'];
