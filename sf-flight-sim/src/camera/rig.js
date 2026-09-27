// Camera rig: the five camera modes, independent of DOM/input plumbing (see index.js) so it can
// be unit-tested with a fake world + target.
//
//   chase   critically-damped follow behind/above along the flight path, drag = temporary orbit
//   cockpit pilot's eye (cockpitEye), mouse head-look, G-induced head motion, near plane 0.05
//   orbit   free orbit around the aircraft (drag / wheel), slow auto-rotate when idle
//   tower   nearest fixed ground spot (SFO tower, Golden Gate vista points, ...) with FOV zoom
//   flyby   placed ahead of the path, holds still while the aircraft passes, re-positions
import * as THREE from 'three';
import { latLonToLocal } from '../core/geo.js';
import {
  clamp,
  smoothDamp,
  smoothDampAngle,
  clampAboveGround,
  sphericalOffset,
  yawBehind,
  fovToFrame,
  pickSpot,
  isTeleport,
  flybyPoint,
  wrapAngle,
} from './math.js';

export const CAMERA_MODES = ['chase', 'cockpit', 'orbit', 'tower', 'flyby'];

/** Fixed "tower" viewpoints (alt = metres MSL, raised above terrain if needed). */
export const TOWER_SPOTS = [
  { name: 'SFO Tower', lat: 37.6166, lon: -122.3844, alt: 70 },
  { name: 'SFO 28 approach (Coyote Point)', lat: 37.5925, lon: -122.3163, alt: 12 },
  { name: 'Battery Spencer (Golden Gate)', lat: 37.8277, lon: -122.483, alt: 92 },
  { name: 'Hawk Hill', lat: 37.8267, lon: -122.4995, alt: 280 },
  { name: 'Fort Point', lat: 37.8105, lon: -122.4769, alt: 14 },
  { name: 'Coit Tower', lat: 37.8024, lon: -122.4058, alt: 150 },
  { name: 'Twin Peaks', lat: 37.7544, lon: -122.4477, alt: 290 },
  { name: 'Treasure Island', lat: 37.8235, lon: -122.3706, alt: 25 },
  { name: 'Oakland Tower', lat: 37.7213, lon: -122.2208, alt: 70 },
  { name: 'San Bruno Mountain', lat: 37.6905, lon: -122.4344, alt: 400 },
  { name: 'Ocean Beach', lat: 37.7597, lon: -122.5108, alt: 22 },
  { name: 'Half Moon Bay', lat: 37.5134, lon: -122.5012, alt: 30 },
  { name: 'San Carlos', lat: 37.5119, lon: -122.2495, alt: 25 },
  { name: 'Angel Island (Mt Livermore)', lat: 37.8609, lon: -122.4344, alt: 240 },
  { name: 'Sausalito', lat: 37.8591, lon: -122.4853, alt: 30 },
].map((s) => ({ ...s, ...latLonToLocal(s.lat, s.lon) }));

const NEAR = { chase: 0.25, cockpit: 0.05, orbit: 0.25, tower: 1.0, flyby: 0.3, crash: 0.3 };
const FAR = 120000;

const _v = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _q2 = new THREE.Quaternion();
const _e = new THREE.Euler();
const _o = { x: 0, y: 0, z: 0 };
const Y = new THREE.Vector3(0, 1, 0);
const X = new THREE.Vector3(1, 0, 0);

export class CameraRig {
  /**
   * @param {{camera:THREE.PerspectiveCamera, world:object, getTarget:()=>object|null}} o
   *   getTarget() -> { position, quaternion, velocity, state, info:{cockpitEye, cockpitFov, chase:{distance,height}, radius} }
   *   spots: optional tower viewpoints (defaults to TOWER_SPOTS)
   */
  constructor({ camera, world, getTarget, spots = null }) {
    this.camera = camera;
    this.world = world;
    this.getTarget = getTarget;
    /** fixed viewpoints for the tower mode ({name, x, z, alt}) */
    this.spots = spots || TOWER_SPOTS;
    this.mode = 'chase';
    this.time = 0;
    this.lastInput = -1e9;
    this.dragging = false;
    this.snapNext = true;
    this.prevPos = null;
    this.zoom = { chase: 1, cockpit: 1, orbit: 1, tower: 1, flyby: 1 };
    this.c = { yaw: 0, pitch: 0.2, dist: 20, oYaw: 0, oPitch: 0, vy: { v: 0 }, vp: { v: 0 }, vd: { v: 0 }, voy: { v: 0 }, vop: { v: 0 }, roll: 0 };
    this.k = { yaw: 0, pitch: 0, hx: 0, hy: 0, hz: 0, vx: { v: 0 }, vyy: { v: 0 }, vz: { v: 0 } };
    this.o = { yaw: 0, pitch: 0.3, dist: 30, init: false };
    this.t = { idx: -1, fov: 30, vf: { v: 0 }, pos: new THREE.Vector3() };
    this.f = { placed: false, pos: new THREE.Vector3(), d0: 0, side: 1, n: 0, fov: 40, vf: { v: 0 } };
    this.x = { yaw: 0 }; // crash orbit
    this.lookTarget = new THREE.Vector3();
  }

  setMode(mode) {
    if (!CAMERA_MODES.includes(mode) || mode === this.mode) return false;
    const prev = this.mode;
    this.mode = mode;
    // entering: initialise from the current camera so nothing jumps unexpectedly
    const T = this.getTarget?.();
    if (T && mode === 'orbit') {
      _v.copy(this.camera.position).sub(T.position);
      const d = _v.length() || 30;
      this.o.dist = prev === 'cockpit' ? T.info.chase.distance * 1.2 : clamp(d, T.info.radius * 1.2, 5000);
      this.o.yaw = prev === 'cockpit' ? this.c.yaw : Math.atan2(_v.x, _v.z);
      this.o.pitch = prev === 'cockpit' ? 0.25 : Math.asin(clamp(_v.y / d, -0.99, 0.99));
      this.zoom.orbit = 1;
    }
    if (mode === 'flyby') this.f.placed = false;
    if (mode === 'tower') this.t.idx = -1;
    if (mode === 'chase') this.snapNext = true;
    if (mode === 'cockpit') {
      this.k.yaw = 0;
      this.k.pitch = 0;
    }
    return true;
  }

  /** Teleport next frame (reset / aircraft swap). */
  snap() {
    this.snapNext = true;
  }

  /** Mouse/touch drag in pixels. */
  look(dx, dy) {
    this.lastInput = this.time;
    const m = this.mode;
    if (m === 'chase') {
      this.c.oYaw = wrapAngle(this.c.oYaw - dx * 0.006);
      this.c.oPitch = clamp(this.c.oPitch + dy * 0.005, -1.1, 1.2);
    } else if (m === 'cockpit') {
      this.k.yaw = clamp(this.k.yaw - dx * 0.004, -2.6, 2.6);
      this.k.pitch = clamp(this.k.pitch - dy * 0.004, -1.2, 1.3);
    } else if (m === 'orbit') {
      this.o.yaw = wrapAngle(this.o.yaw - dx * 0.006);
      this.o.pitch = clamp(this.o.pitch + dy * 0.005, -1.2, 1.5);
    }
  }

  /** Wheel / pinch: positive = zoom out. */
  zoomBy(delta) {
    this.lastInput = this.time;
    const m = this.mode;
    const f = Math.exp(delta * 0.0012);
    const lim = { chase: [0.35, 5], cockpit: [0.4, 1.3], orbit: [0.2, 20], tower: [0.25, 4], flyby: [0.4, 2.5] }[m];
    this.zoom[m] = clamp(this.zoom[m] * f, lim[0], lim[1]);
  }

  resetLook() {
    this.c.oYaw = this.c.oPitch = 0;
    this.k.yaw = this.k.pitch = 0;
    this.zoom[this.mode] = 1;
  }

  /**
   * @param {number} dt real (unpaused) frame time in seconds
   */
  update(dt) {
    const T = this.getTarget?.();
    if (!T) return;
    this.time += dt;
    const cam = this.camera;
    if (isTeleport(this.prevPos, T.position, T.velocity?.length?.() ?? 0, dt)) this.snapNext = true;
    const snap = this.snapNext;
    this.snapNext = false;
    this.prevPos = (this.prevPos || new THREE.Vector3()).copy(T.position);
    let mode = this.mode;
    if (T.state?.crashed && (mode === 'cockpit' || T.hidden)) mode = 'crash';
    switch (mode) {
      case 'cockpit':
        this.cockpit(dt, T, snap);
        break;
      case 'orbit':
        this.orbit(dt, T, snap);
        break;
      case 'tower':
        this.tower(dt, T, snap);
        break;
      case 'flyby':
        this.flyby(dt, T, snap);
        break;
      case 'crash':
        this.crash(dt, T, snap);
        break;
      default:
        this.chase(dt, T, snap);
    }
    // final safety: never below ground/water (cockpit: only if the aircraft itself is buried)
    const clr = mode === 'cockpit' ? 0.2 : mode === 'chase' ? 1.2 : 1.0;
    if (clampAboveGround(cam.position, this.world, clr, mode === 'cockpit' ? 0 : 1.5) && mode !== 'cockpit') {
      cam.lookAt(this.lookTarget);
    }
    const near = NEAR[mode] ?? 0.25;
    if (cam.near !== near || cam.far !== FAR) {
      cam.near = near;
      cam.far = FAR;
      cam.updateProjectionMatrix();
    }
    cam.updateMatrixWorld();
  }

  setFov(fov) {
    const cam = this.camera;
    if (Math.abs(cam.fov - fov) > 1e-3) {
      cam.fov = fov;
      cam.updateProjectionMatrix();
    }
  }

  // ------------------------------------------------------------------ modes
  chase(dt, T, snap) {
    const cam = this.camera;
    const c = this.c;
    const info = T.info;
    const vel = T.velocity || _v2.set(0, 0, 0);
    const speed = vel.length();
    const fwd = _v.set(0, 0, -1).applyQuaternion(T.quaternion);
    // heading: blend nose and horizontal flight path
    let hx = fwd.x;
    let hz = fwd.z;
    const w = speed > 12 ? clamp((speed - 12) / 30, 0, 1) * 0.65 : 0;
    const vh = Math.hypot(vel.x, vel.z);
    if (w > 0 && vh > 1) {
      hx = hx * (1 - w) + (vel.x / vh) * w;
      hz = hz * (1 - w) + (vel.z / vh) * w;
    }
    const yawT = Math.hypot(hx, hz) > 0.05 ? yawBehind(hx, hz) : c.yaw;
    const gamma = speed > 15 ? Math.asin(clamp(vel.y / speed, -1, 1)) : Math.asin(clamp(fwd.y, -1, 1)) * 0.5;
    const base = Math.atan2(info.chase.height, info.chase.distance);
    const pitchT = clamp(base - gamma * 0.6, -0.5, 1.2);
    const distT = info.chase.distance * this.zoom.chase;
    if (snap) {
      c.yaw = yawT;
      c.pitch = pitchT;
      c.dist = distT;
      c.vy.v = c.vp.v = c.vd.v = 0;
      c.oYaw = c.oPitch = 0;
    } else {
      c.yaw = wrapAngle(smoothDampAngle(c.yaw, yawT, c.vy, 0.38, dt));
      c.pitch = smoothDamp(c.pitch, pitchT, c.vp, 0.5, dt);
      c.dist = smoothDamp(c.dist, distT, c.vd, 0.25, dt);
    }
    if (!this.dragging && this.time - this.lastInput > 1.4) {
      c.oYaw = smoothDamp(c.oYaw, 0, c.voy, 0.7, dt);
      c.oPitch = smoothDamp(c.oPitch, 0, c.vop, 0.7, dt);
    }
    sphericalOffset(c.yaw + c.oYaw, clamp(c.pitch + c.oPitch, -1.2, 1.45), c.dist, _o);
    const look = this.lookTarget.copy(T.position);
    look.y += info.radius * 0.07;
    if (speed > 1) look.addScaledVector(vel, Math.min(0.2, 10 / speed));
    cam.position.set(T.position.x + _o.x, T.position.y + _o.y, T.position.z + _o.z);
    this.pullIn(cam.position, look, info.radius);
    clampAboveGround(cam.position, this.world, 1.2);
    cam.up.copy(Y);
    cam.lookAt(look);
    // a touch of bank for dynamism
    _e.setFromQuaternion(T.quaternion, 'YXZ');
    const bank = snap ? _e.z : c.roll + (clamp(_e.z, -1.2, 1.2) - c.roll) * Math.min(1, dt * 3);
    c.roll = bank;
    cam.rotateZ(bank * 0.12 * (1 - Math.abs(c.oYaw) / Math.PI));
    this.setFov(60);
  }

  cockpit(dt, T, snap) {
    const cam = this.camera;
    const k = this.k;
    const s = T.state || {};
    const info = T.info;
    const g = s.gForce ?? 1;
    const tx = clamp(-(s.sideslip ?? 0) * 0.0015, -0.03, 0.03);
    const ty = clamp(-(g - 1) * 0.012, -0.07, 0.03);
    const tz = clamp((s.gForce ?? 1) > 1 ? 0 : 0, -0.02, 0.02);
    if (snap) {
      k.hx = tx;
      k.hy = ty;
      k.hz = tz;
    } else {
      k.hx = smoothDamp(k.hx, tx, k.vx, 0.18, dt);
      k.hy = smoothDamp(k.hy, ty, k.vyy, 0.14, dt);
      k.hz = smoothDamp(k.hz, tz, k.vz, 0.2, dt);
    }
    let vib = 0;
    if (s.onGround && (s.groundSpeed ?? 0) > 1) {
      const a = Math.min(0.006, (s.groundSpeed ?? 0) * 0.00012);
      const t = this.time;
      vib = a * (Math.sin(t * 37.1) * 0.6 + Math.sin(t * 23.3 + 1.3) * 0.4);
    }
    _v.copy(info.cockpitEye);
    _v.x += k.hx;
    _v.y += k.hy + vib;
    _v.z += k.hz;
    cam.position.copy(_v.applyQuaternion(T.quaternion).add(T.position));
    _q.setFromAxisAngle(Y, k.yaw);
    _q2.setFromAxisAngle(X, k.pitch + (info.cockpitPitch || 0));
    cam.quaternion.copy(T.quaternion).multiply(_q).multiply(_q2);
    this.lookTarget.copy(cam.position).add(_v2.set(0, 0, -10).applyQuaternion(cam.quaternion));
    this.setFov(clamp((info.cockpitFov || 72) * this.zoom.cockpit, 25, 100));
  }

  orbit(dt, T, snap) {
    const cam = this.camera;
    const o = this.o;
    const info = T.info;
    if (snap && !o.init) {
      o.dist = info.chase.distance * 1.2;
      o.yaw = this.c.yaw;
      o.pitch = 0.3;
    }
    o.init = true;
    if (!this.dragging && this.time - this.lastInput > 6) o.yaw = wrapAngle(o.yaw + dt * 0.07);
    const d = Math.max(info.radius * 1.1, o.dist * this.zoom.orbit);
    sphericalOffset(o.yaw, o.pitch, d, _o);
    cam.position.set(T.position.x + _o.x, T.position.y + _o.y, T.position.z + _o.z);
    this.lookTarget.copy(T.position);
    clampAboveGround(cam.position, this.world, 1.0);
    cam.up.copy(Y);
    cam.lookAt(this.lookTarget);
    this.setFov(55);
  }

  tower(dt, T, snap) {
    const cam = this.camera;
    const t = this.t;
    const info = T.info;
    const idx = pickSpot(this.spots, T.position.x, T.position.z, t.idx);
    if (idx !== t.idx) {
      t.idx = idx;
      const s = this.spots[idx];
      t.pos.set(s.x, s.alt, s.z);
      snap = true;
    }
    cam.position.copy(t.pos);
    clampAboveGround(cam.position, this.world, 3, 3);
    this.lookTarget.copy(T.position);
    cam.up.copy(Y);
    cam.lookAt(this.lookTarget);
    const d = cam.position.distanceTo(T.position);
    const target = clamp(fovToFrame(info.radius, d, 0.45, 1.5, 55) * this.zoom.tower, 1, 70);
    t.fov = snap ? target : smoothDamp(t.fov, target, t.vf, 0.6, dt);
    this.setFov(t.fov);
  }

  flyby(dt, T, snap) {
    const cam = this.camera;
    const f = this.f;
    const info = T.info;
    const vel = T.velocity || _v2.set(0, 0, 0);
    const speed = vel.length();
    let place = snap || !f.placed;
    if (!place) {
      _v.copy(T.position).sub(f.pos);
      const d = _v.length();
      const away = speed > 3 && _v.dot(vel) > 0;
      if ((away && d > Math.max(f.d0 * 1.1, info.radius * 5 + 40)) || d > 6000) place = true;
    }
    if (place) {
      f.side = -f.side;
      f.n++;
      const p = flybyPoint(T.position, speed > 3 ? vel : _v.set(0, 0, -1).applyQuaternion(T.quaternion), info.radius, f.side, f.n % 2 ? 0.6 : -0.15);
      f.pos.set(p.x, p.y, p.z);
      clampAboveGround(f.pos, this.world, 1.8, 3);
      f.d0 = f.pos.distanceTo(T.position);
      f.placed = true;
      snap = true;
    }
    cam.position.copy(f.pos);
    this.lookTarget.copy(T.position);
    cam.up.copy(Y);
    cam.lookAt(this.lookTarget);
    const d = cam.position.distanceTo(T.position);
    const target = clamp(fovToFrame(info.radius, d, 0.33, 8, 60) * this.zoom.flyby, 4, 75);
    f.fov = snap ? target : smoothDamp(f.fov, target, f.vf, 0.3, dt);
    this.setFov(f.fov);
  }

  /** Slow orbit around the wreck (cockpit view makes no sense after a crash). */
  crash(dt, T, snap) {
    const cam = this.camera;
    const x = this.x;
    const info = T.info;
    if (snap) x.yaw = this.c.yaw;
    x.yaw = wrapAngle(x.yaw + dt * 0.12);
    sphericalOffset(x.yaw, 0.32, info.radius * 3 + 30, _o);
    cam.position.set(T.position.x + _o.x, T.position.y + _o.y, T.position.z + _o.z);
    this.lookTarget.copy(T.position);
    clampAboveGround(cam.position, this.world, 2);
    cam.up.copy(Y);
    cam.lookAt(this.lookTarget);
    this.setFov(55);
  }

  /** Pull the camera towards the target if it would sit inside an obstacle (buildings, bridge). */
  pullIn(pos, target, radius) {
    const w = this.world;
    if (!w?.collide || !w.obstacles?.length) return;
    if (!w.collide(pos.x, pos.y, pos.z, 0.8)) return;
    for (let t = 0.9; t >= 0.1; t -= 0.1) {
      _v.copy(target).lerp(pos, t);
      if (!w.collide(_v.x, _v.y, _v.z, 0.8)) {
        pos.copy(_v);
        return;
      }
    }
    pos.copy(target).add(_v.set(0, radius * 0.6, 0));
  }
}
