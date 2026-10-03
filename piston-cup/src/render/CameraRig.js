// Camera modes: chase, hood, bumper, tv (trackside + blimp cuts), look-back. Operates on plain vehicle state.
import * as THREE from 'three';
import { CAR, BODY } from '../data/dims.js';

const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4();
const damp = (cur, target, lambda, dt) => cur + (target - cur) * (1 - Math.exp(-lambda * dt));

export const CAMERA_MODES = ['chase', 'hood', 'bumper', 'tv'];

export class CameraRig {
  constructor(camera, track) {
    this.camera = camera; this.track = track;
    this.mode = 'chase';
    this.pos = new THREE.Vector3(); this.look = new THREE.Vector3(); this.up = new THREE.Vector3(0, 1, 0);
    this.fov = 62; this.baseFov = 62;
    this.shake = 0; this.shakeT = 0;
    this.lookBack = false;
    this.initialised = false;
    this.fwdSmooth = new THREE.Vector3(0, 0, 1);
    this.roll = 0;
    // tv cams
    this.tvIndex = 0; this.tvTime = 0; this.tvPos = new THREE.Vector3(); this.tvLook = new THREE.Vector3(); this.tvFov = 40;
    this._buildTvCams();
  }

  _buildTvCams() {
    const t = this.track; this.tvCams = [];
    const L = t.length;
    for (let i = 0; i < 14; i++) {
      const s = (i / 14) * L;
      const c = t.sample(s);
      const high = i % 3 === 2;
      const side = i % 2 === 0 ? 1 : -1; // alternate infield / outside
      const off = side > 0 ? t.hw + 14 + (high ? 8 : 0) : -(t.hw + 6 + (high ? 10 : 0));
      const w = t.worldFromTrack(s, off);
      this.tvCams.push({ s, x: w.x, y: (side > 0 ? 1.8 : w.y + 3.5) + (high ? 16 : 0), z: w.z, fov: high ? 30 : 38 });
    }
  }

  setMode(m) { this.mode = m; this.initialised = false; }
  nextMode() { this.setMode(CAMERA_MODES[(CAMERA_MODES.indexOf(this.mode) + 1) % CAMERA_MODES.length]); return this.mode; }
  impact(strength) { this.shake = Math.min(1.5, this.shake + strength); }

  // vehicle: Vehicle (position, quaternion, velocity, speed...), modelPos/modelQuat optional (use getModelTransform)
  update(dt, vehicle, opts = {}) {
    const cam = this.camera;
    const p = vehicle.position, vq = vehicle.quaternion, vel = vehicle.velocity;
    const speed = Math.hypot(vel.x, vel.y, vel.z);
    _q.set(vq.x, vq.y, vq.z, vq.w);
    // body forward / up / left in world
    const bodyFwd = _v.set(0, 0, 1).applyQuaternion(_q).clone();
    const bodyUp = new THREE.Vector3(0, 1, 0).applyQuaternion(_q);
    const bodyLeft = new THREE.Vector3(1, 0, 0).applyQuaternion(_q);
    const flatFwd = new THREE.Vector3(bodyFwd.x, 0, bodyFwd.z).normalize();
    // direction of travel blended with body heading (keeps view sensible in slides)
    let travel = flatFwd.clone();
    if (speed > 8) {
      const vdir = new THREE.Vector3(vel.x, 0, vel.z).normalize();
      travel.lerp(vdir, 0.35).normalize();
    }
    this.fwdSmooth.lerp(travel, 1 - Math.exp(-6 * dt)).normalize();
    this.shakeT += dt;
    this.shake = Math.max(0, this.shake - dt * 2.2);
    const speedN = Math.min(1, speed / 95);
    const rough = (opts.rough || 0);
    const shakeAmp = (0.004 + 0.012 * speedN * speedN + rough * 0.03 + this.shake * 0.06);
    let wantFov, wantPos = this._tmpPos || (this._tmpPos = new THREE.Vector3()), wantLook = this._tmpLook || (this._tmpLook = new THREE.Vector3());

    const mode = this.mode;
    if (mode === 'tv') return this._updateTv(dt, vehicle, speed);

    if (mode === 'chase') {
      const dist = 7.6 + speedN * 1.6, height = 2.35 + speedN * 0.25;
      const back = this.lookBack ? -1 : 1;
      const f = this.fwdSmooth;
      wantPos.set(p.x - f.x * dist * back, p.y + height, p.z - f.z * dist * back);
      wantLook.set(p.x + f.x * (10 + speed * 0.12) * back, p.y + 1.15, p.z + f.z * (10 + speed * 0.12) * back);
      wantFov = this.baseFov + 20 * speedN * speedN;
      if (!this.initialised) { this.pos.copy(wantPos); this.look.copy(wantLook); this.initialised = true; }
      // spring follow (stiffer laterally so the car stays framed, softer along the track)
      this.pos.x = damp(this.pos.x, wantPos.x, 9, dt); this.pos.y = damp(this.pos.y, wantPos.y, 7, dt); this.pos.z = damp(this.pos.z, wantPos.z, 9, dt);
      this.look.x = damp(this.look.x, wantLook.x, 12, dt); this.look.y = damp(this.look.y, wantLook.y, 10, dt); this.look.z = damp(this.look.z, wantLook.z, 12, dt);
    } else {
      // rigid cams attached to the body: hood / bumper
      const off = mode === 'hood' ? _v2.set(0, 1.12, CAR.wheelbase * 0.5 - 0.1) : _v2.set(0, 0.36, CAR.wheelbase * 0.5 + 1.15);
      // car-local offset -> world (relative to the model origin ~ CG; approximate cg->origin offset by vehicle.getModelTransform if present)
      const mp = this._mp || (this._mp = { x: 0, y: 0, z: 0 }), mq = this._mq || (this._mq = { x: 0, y: 0, z: 0, w: 1 });
      if (vehicle.getModelTransform) vehicle.getModelTransform(mp, mq); else { mp.x = p.x; mp.y = p.y - 0.5; mp.z = p.z; Object.assign(mq, vq); }
      _q.set(mq.x, mq.y, mq.z, mq.w);
      const back = this.lookBack ? -1 : 1;
      const o = off.clone(); if (back < 0) o.z = -(CAR.wheelbase * 0.5 + 0.9);
      o.applyQuaternion(_q);
      this.pos.set(mp.x + o.x, mp.y + o.y, mp.z + o.z);
      const ahead = new THREE.Vector3(0, mode === 'hood' ? -0.02 : 0.02, 18 * back).applyQuaternion(_q);
      this.look.set(this.pos.x + ahead.x, this.pos.y + ahead.y, this.pos.z + ahead.z);
      wantFov = (mode === 'hood' ? 70 : 78) + 12 * speedN * speedN;
      this.initialised = true;
    }
    this.fov = damp(this.fov, wantFov, 4, dt);
    // procedural shake (engine vibration + speed + impacts)
    const t = this.shakeT;
    const sx = (Math.sin(t * 31.7) + Math.sin(t * 17.3 + 1.7)) * 0.5 * shakeAmp;
    const sy = (Math.sin(t * 27.1 + 0.4) + Math.sin(t * 13.9 + 2.9)) * 0.5 * shakeAmp;
    cam.position.set(this.pos.x + sx, this.pos.y + sy, this.pos.z);
    cam.up.set(0, 1, 0);
    // slight roll into corners (world-up preserved otherwise)
    const targetRoll = THREE.MathUtils.clamp(-(vehicle.latG || 0) * 0.012, -0.05, 0.05) * (mode === 'chase' ? 1 : 0.5);
    this.roll = damp(this.roll, targetRoll, 4, dt);
    cam.lookAt(this.look);
    cam.rotateZ(this.roll);
    if (Math.abs(cam.fov - this.fov) > 0.01) { cam.fov = this.fov; cam.updateProjectionMatrix(); }
  }

  _updateTv(dt, vehicle, speed) {
    const cam = this.camera, t = this.track;
    const s = vehicle.s;
    // choose camera ahead of the car: the nearest cam with positive distance ahead (and < some range)
    let best = -1, bd = 1e9;
    for (let i = 0; i < this.tvCams.length; i++) {
      const d = t.deltaS(s, this.tvCams[i].s); // + = cam ahead
      if (d > -40 && d < bd) { bd = d; best = i; }
    }
    if (best !== this.tvIndex || !this.initialised) {
      // cut only if the new camera is meaningfully better (ahead & the current one is behind the car)
      const cur = this.tvCams[this.tvIndex];
      const dc = t.deltaS(s, cur.s);
      if (!this.initialised || dc < -60) { this.tvIndex = best; this.initialised = true; const c = this.tvCams[best]; this.tvPos.set(c.x, c.y, c.z); this.tvFov = c.fov; }
    }
    const c = this.tvCams[this.tvIndex];
    this.tvPos.set(c.x, c.y, c.z);
    const target = _v.set(vehicle.position.x + vehicle.velocity.x * 0.12, vehicle.position.y + 0.8, vehicle.position.z + vehicle.velocity.z * 0.12);
    this.look.x = damp(this.look.x, target.x, 14, dt); this.look.y = damp(this.look.y, target.y, 14, dt); this.look.z = damp(this.look.z, target.z, 14, dt);
    if (this.look.lengthSq() === 0) this.look.copy(target);
    const dist = this.tvPos.distanceTo(target);
    const wantFov = THREE.MathUtils.clamp(c.fov * (dist > 120 ? 0.8 : 1) * (dist < 30 ? 1.6 : 1), 14, 60);
    this.fov = damp(this.fov, wantFov, 3, dt);
    cam.position.copy(this.tvPos);
    cam.up.set(0, 1, 0);
    cam.lookAt(this.look);
    if (Math.abs(cam.fov - this.fov) > 0.01) { cam.fov = this.fov; cam.updateProjectionMatrix(); }
  }
}
