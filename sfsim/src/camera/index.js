// Camera rig (agent H) -> engine.cameraRig, ORDER.CAMERA.
// Modes: cockpit | chase | orbit | flyby | tower | free. API: setMode(mode, {instant}), mode, setFree(pos, look),
// cycle(±1), setShowcase(on) (slow orbit behind the main menu). Emits 'view' {mode, instant}.
// Keys: Digit1..6, KeyV / Shift+KeyV, mouse drag / Shift+Arrows look, wheel zoom; gamepad right stick look,
// D-pad views (left/right cycle, up cockpit, down chase), Back = next view.
import * as THREE from 'three';
import { ORDER } from '../core/engine.js';
import { lonLatToLocal } from '../core/geo.js';

export const MODES = ['cockpit', 'chase', 'orbit', 'flyby', 'tower', 'free'];
const DEG = Math.PI / 180;
const UP = new THREE.Vector3(0, 1, 0);
const TYPE_RADIUS = { c172p: 6.5, a320: 19, f16: 8 };
const TOWER_LL = { lat: 37.61714, lon: -122.38328 };
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const wrapPi = (a) => { a = (a + Math.PI) % (2 * Math.PI); if (a < 0) a += 2 * Math.PI; return a - Math.PI; };
const damp = (cur, target, rate, dt) => cur + (target - cur) * (1 - Math.exp(-rate * dt));

const XYZ = ['x', 'y', 'z'], WXYZ = ['wx', 'wy', 'wz'], DIGITS = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6'];
/** Critically damped spring (implicit, stable for any dt): moves o[k] (velocity vo[vk]) toward target. */
function spring(o, k, vo, vk, target, omega, dt) {
  const x = o[k], v = vo[vk], f = 1 + 2 * dt * omega, hoo = dt * omega * omega, hhoo = dt * hoo, det = 1 / (f + hhoo);
  o[k] = (f * x + dt * v + hhoo * target) * det;
  vo[vk] = (v + hoo * (target - x)) * det;
}

class CameraRig {
  constructor(engine) {
    this.name = 'camera'; this.order = ORDER.CAMERA;
    this.engine = engine; this.cam = engine.camera;
    this.mode = 'chase'; this.showcase = false; this._savedMode = null;
    this.target = new THREE.Vector3(); this.targetQ = new THREE.Quaternion(); this.vel = new THREE.Vector3(); this.acc = new THREE.Vector3(); this._velPrev = new THREE.Vector3();
    this.fwd = new THREE.Vector3(0, 0, -1); this.hasTarget = false; this.radius = 8;
    this.centerLocal = new THREE.Vector3(); this._measured = null; this._prevTarget = new THREE.Vector3(); this._havePrev = false;
    this.fovExt = 50; this.fovCockpit = 62;
    this.ck = { yaw: 0, pitch: -5 * DEG, fov: this.fovCockpit, head: new THREE.Vector3(), headV: new THREE.Vector3(), t: 0 };
    this.ch = { yaw: 0, yawV: 0, elev: 0.14, elevV: 0, dist: 20, distV: 0, distT: null, uYaw: 0, uPitch: 0, lag: new THREE.Vector3(), lagV: Object.assign(new THREE.Vector3(), { wx: 0, wy: 0, wz: 0 }), init: false };
    this.ob = { yaw: 2.4, pitch: 0.16, dist: null, init: false };
    this.fb = { pos: new THREE.Vector3(), valid: false, t: 0, side: 1, fov: 45 };
    this.tw = { pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: 30, zoom: 1, init: false };
    this.fr = { pos: new THREE.Vector3(0, 400, 0), yaw: 0, pitch: -0.1, speed: 60 };
    this.blend = null; this.fov = this.fovExt; this._look = { dx: 0, dy: 0, wheel: 0, kx: 0, ky: 0, gx: 0, gy: 0 };
    this._g = { normal: new THREE.Vector3() };
    this._v = new THREE.Vector3(); this._v2 = new THREE.Vector3(); this._v3 = new THREE.Vector3(); this._q = new THREE.Quaternion(); this._q2 = new THREE.Quaternion();
    this._e = new THREE.Euler(0, 0, 0, 'YXZ'); this._m = new THREE.Matrix4(); this._pos = new THREE.Vector3(); this._quat = new THREE.Quaternion();
    this._off = [
      engine.events.on('aircraftLoaded', () => { this._measured = null; this.ch.init = false; this._applyModelView(); }),
      engine.events.on('spawn', () => { this.ch.init = false; this.fb.valid = false; this.tw.init = false; this.ck.yaw = 0; this.ck.pitch = -5 * DEG; this._havePrev = false; }),
      engine.events.on('reset', () => { this.ch.init = false; this.fb.valid = false; this._havePrev = false; }),
    ];
  }

  // ------------------------------------------------------------------ public API
  setMode(mode, { instant = false } = {}) {
    if (!MODES.includes(mode)) mode = 'chase';
    if (this.showcase) { this._savedMode = mode; return; }
    const prev = this.mode;
    if (prev === mode && !instant) { this._recenter(); return; }
    this.mode = mode;
    const ext = (m) => m !== 'cockpit';
    this.blend = !instant && ext(prev) && ext(mode) && prev !== mode
      ? { t: 0, dur: 0.55, pos: this.cam.position.clone(), q: this.cam.quaternion.clone(), fov: this.cam.fov } : null;
    this._enter(mode, instant);
    this._applyModelView();
    this.engine.events.emit('view', { mode, instant: !!instant });
  }
  cycle(dir = 1) { const i = MODES.indexOf(this.mode); this.setMode(MODES[(i + (dir < 0 ? -1 : 1) + MODES.length) % MODES.length]); }
  setFree(pos, look) {
    const P = (v) => (v?.isVector3 ? v.clone() : Array.isArray(v) ? new THREE.Vector3(v[0], v[1], v[2]) : v && typeof v === 'object' ? new THREE.Vector3(v.x, v.y, v.z) : null);
    const p = P(pos), l = P(look);
    if (this.showcase) this.setShowcase(false);
    if (p) this.fr.pos.copy(p); else this.fr.pos.copy(this.cam.position);
    if (l) {
      const d = this._v.copy(l).sub(this.fr.pos);
      if (d.lengthSq() > 1e-6) { d.normalize(); this.fr.yaw = Math.atan2(-d.x, -d.z); this.fr.pitch = Math.asin(clamp(d.y, -1, 1)); }
    }
    this.blend = null;
    const was = this.mode; this.mode = 'free';
    this._applyModelView();
    this._freeApply();
    if (was !== 'free') this.engine.events.emit('view', { mode: 'free', instant: true });
  }
  /** Main-menu backdrop: slow cinematic orbit; restores the requested mode when switched off. */
  setShowcase(on) {
    if (on === this.showcase) return;
    if (on) {
      this._savedMode = this.mode; this.showcase = true; this.mode = 'orbit'; this.blend = null;
      this._updateTarget(0);
      const hd = Math.atan2(this.fwd.x, -this.fwd.z);
      this.ob.yaw = hd + 2.35; this.ob.pitch = 0.12; this.ob.dist = this.hasTarget ? this.radius * 3.1 : 1800; this.ob.init = true;
      this._applyModelView();
    } else {
      this.showcase = false;
      const m = this._savedMode || 'chase'; this._savedMode = null;
      this.mode = m; this._enter(m, true); this._applyModelView();
    }
  }

  // ------------------------------------------------------------------ internals
  _enter(mode, instant) {
    if (mode === 'chase') { this.ch.init = false; if (instant) { this.ch.uYaw = 0; this.ch.uPitch = 0; } }
    else if (mode === 'orbit') {
      if (!this.ob.init || instant) { const hd = Math.atan2(this.fwd.x, -this.fwd.z); this.ob.yaw = hd + 2.5; this.ob.pitch = 0.18; this.ob.dist = null; this.ob.init = true; }
    } else if (mode === 'flyby') this.fb.valid = false;
    else if (mode === 'tower') { this.tw.init = false; this.tw.zoom = 1; }
    else if (mode === 'free') {
      this.fr.pos.copy(this.cam.position);
      this._e.setFromQuaternion(this.cam.quaternion, 'YXZ'); this.fr.yaw = this._e.y; this.fr.pitch = this._e.x;
    } else if (mode === 'cockpit') { this.ck.head.set(0, 0, 0); this.ck.headV.set(0, 0, 0); }
  }
  _recenter() {
    if (this.mode === 'cockpit') { this.ck.yaw = 0; this.ck.pitch = -5 * DEG; this.ck.fov = this.fovCockpit; }
    else if (this.mode === 'chase') { this.ch.uYaw = 0; this.ch.uPitch = 0; this.ch.distT = null; }
    else if (this.mode === 'flyby') this.fb.valid = false;
    else if (this.mode === 'tower') this.tw.zoom = 1;
    else if (this.mode === 'orbit') this.ob.dist = null;
  }
  _applyModelView() {
    const m = this.engine.aircraft?.player?.model;
    try { m?.setView?.(this.mode === 'cockpit' && !this.showcase ? 'cockpit' : 'external'); } catch (e) { console.warn('[camera] setView', e); }
  }
  _ground(x, z, refY) {
    try { return this.engine.world.getGround(x, z, refY, this._g).height || 0; } catch { return 0; }
  }
  _measure(pl) {
    const obj = pl.model?.object3d;
    const typeR = TYPE_RADIUS[pl.id] || TYPE_RADIUS[pl.type?.id] || 8;
    const metaR = pl.model?.meta?.boundingRadius ?? pl.model?.meta?.radius;
    this.radius = Number.isFinite(metaR) && metaR > 1 ? Math.min(metaR, typeR * 1.3) : typeR;   // framing radius
    this.centerLocal.set(0, 0, 0);
    if (obj) {
      try {
        const sp = obj.position.clone(), sq = obj.quaternion.clone(), ss = obj.scale.clone(), parent = obj.parent;
        obj.position.set(0, 0, 0); obj.quaternion.identity(); obj.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(obj);
        obj.position.copy(sp); obj.quaternion.copy(sq); obj.scale.copy(ss); obj.updateMatrixWorld(true);
        if (!box.isEmpty() && parent) {
          const c = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3());
          const r = size.length() / 2;
          if (r > 1 && r < 200) {
            if (!(Number.isFinite(metaR) && metaR > 1)) this.radius = clamp(r * 0.8, typeR * 0.6, typeR * 1.3);
            if (c.length() < this.radius * 1.5) this.centerLocal.copy(c).multiplyScalar(0.8);
          }
        }
      } catch (e) { console.warn('[camera] measure', e); }
    }
    this._measured = pl.model || pl;
  }
  _updateTarget(dt) {
    const pl = this.engine.aircraft?.player;
    const pose = pl?.pose;
    if (pose?.position && pose.quaternion) {
      if (this._measured !== (pl.model || pl)) this._measure(pl);
      this.targetQ.copy(pose.quaternion);
      this.target.copy(this.centerLocal).applyQuaternion(this.targetQ).add(pose.position);
      if (pl.velocity?.isVector3) this.vel.copy(pl.velocity);
      else if (this._havePrev && dt > 0) this.vel.copy(this.target).sub(this._prevTarget).divideScalar(dt);
      else this.vel.set(0, 0, 0);
      if (this.engine.time.paused) this.vel.set(0, 0, 0);
      if (dt > 0 && this._havePrev && !this.engine.time.paused) {
        const k = 1 - Math.exp(-dt * 3);
        this.acc.x += ((this.vel.x - this._velPrev.x) / dt - this.acc.x) * k; this.acc.y += ((this.vel.y - this._velPrev.y) / dt - this.acc.y) * k; this.acc.z += ((this.vel.z - this._velPrev.z) / dt - this.acc.z) * k;
        if (this.acc.lengthSq() > 400) this.acc.setLength(20);
      } else if (this.engine.time.paused) this.acc.multiplyScalar(0.9);
      this._velPrev.copy(this.vel);
      this.hasTarget = true;
    } else {
      const sp = this.engine.currentFlight?.spawn;
      if (sp?.position) {
        this.target.copy(sp.position); this.target.y = Math.max(this.target.y, this._ground(this.target.x, this.target.z) + 2);
        const hd = (sp.heading || 0) * DEG; this.targetQ.setFromAxisAngle(UP, -hd);
      } else {
        const p = lonLatToLocal(-122.3790, 37.6135); this.target.set(p.x, this._ground(p.x, p.z) + 30, p.z); this.targetQ.identity();
      }
      this.vel.set(0, 0, 0); this.acc.set(0, 0, 0); this.hasTarget = false; this.radius = 10;
    }
    this._prevTarget.copy(this.target); this._havePrev = true;
    this.fwd.set(0, 0, -1).applyQuaternion(this.targetQ);
  }

  // ------------------------------------------------------------------ per-frame
  update(dt) {
    dt = Math.min(Math.max(dt, 0), 0.1);
    const e = this.engine, inp = e.input, en = !!inp?.cameraEnabled && !this.showcase;
    this._updateTarget(dt);
    const L = this._look; L.dx = L.dy = L.wheel = L.kx = L.ky = L.gx = L.gy = 0;
    if (en) {
      const sens = 0.0042 * (e.settings.get('mouseSensitivity') || 1);
      if (inp.mouse.dragging) { L.dx = inp.mouse.dx * sens; L.dy = inp.mouse.dy * sens; }
      L.wheel = inp.mouse.wheel || 0;
      if (inp.shift) { L.kx = (inp.isDown('ArrowRight') ? 1 : 0) - (inp.isDown('ArrowLeft') ? 1 : 0); L.ky = (inp.isDown('ArrowUp') ? 1 : 0) - (inp.isDown('ArrowDown') ? 1 : 0); }
      const gp = inp.gamepad;
      if (gp) {
        const dz = (v) => (Math.abs(v) < 0.15 ? 0 : (v - Math.sign(v) * 0.15) / 0.85);
        L.gx = dz(gp.axes[2] ?? 0); L.gy = dz(gp.axes[3] ?? 0);
        if (gp.pressed(14)) this.cycle(-1); else if (gp.pressed(15) || gp.pressed(8)) this.cycle(1);
        else if (gp.pressed(12)) this.setMode('cockpit'); else if (gp.pressed(13)) this.setMode('chase');
      }
      for (let i = 0; i < 6; i++) if (inp.pressed(DIGITS[i]) && !inp.alt) { this.setMode(MODES[i]); break; }
      if (inp.pressed('KeyV')) this.cycle(inp.shift ? -1 : 1);
    }
    let mode = this.mode;
    if (!this.hasTarget && (mode === 'cockpit' || mode === 'chase' || mode === 'flyby')) mode = 'orbit';
    this._pos.copy(this.cam.position); this._quat.copy(this.cam.quaternion);
    let fov = this.fovExt, near = 0.3;
    if (mode === 'cockpit') { fov = this._cockpit(dt, L); near = 0.05; }
    else if (mode === 'chase') { fov = this._chase(dt, L); near = clamp(this.ch.dist * 0.012, 0.12, 1); }
    else if (mode === 'orbit') { fov = this._orbit(dt, L); near = clamp(this.ob.dist * 0.01, 0.12, 2); }
    else if (mode === 'flyby') { fov = this._flyby(dt); near = 0.3; }
    else if (mode === 'tower') { fov = this._tower(dt, L); near = 0.5; }
    else { fov = this._free(dt, L); near = 0.2; }
    // portrait screens: keep a sensible horizontal field of view
    const aspect = this.cam.aspect || 1.7, minH = mode === 'cockpit' ? 72 : 58;
    const minV = 2 * Math.atan(Math.tan((minH * DEG) / 2) / aspect) / DEG;
    if (aspect < 1.2 && mode !== 'tower') fov = Math.max(fov, Math.min(minV, mode === 'cockpit' ? 90 : 80));
    if (this.blend) {
      const b = this.blend; b.t += dt / b.dur;
      const s = b.t >= 1 ? 1 : b.t * b.t * (3 - 2 * b.t);
      this._pos.lerpVectors(b.pos, this._pos, s); this._quat.slerpQuaternions(b.q, this._quat, s); fov = b.fov + (fov - b.fov) * s;
      if (b.t >= 1) this.blend = null;
    }
    this.cam.position.copy(this._pos); this.cam.quaternion.copy(this._quat);
    if (Math.abs(this.cam.fov - fov) > 1e-3 || Math.abs(this.cam.near - near) > 1e-4) { this.cam.fov = fov; this.cam.near = near; this.cam.updateProjectionMatrix(); }
    this.fov = fov;
  }

  _lookAt(pos, at, out) { this._m.lookAt(pos, at, UP); return out.setFromRotationMatrix(this._m); }

  _cockpit(dt, L) {
    const c = this.ck, pl = this.engine.aircraft.player, s = pl.state || {};
    c.yaw = clamp(c.yaw - L.dx - (L.kx + L.gx) * 1.6 * dt, -165 * DEG, 165 * DEG);
    c.pitch = clamp(c.pitch - L.dy + (L.ky - L.gy) * 1.2 * dt, -75 * DEG, 80 * DEG);
    if (L.wheel) c.fov = clamp(c.fov + L.wheel * 4, 30, 90);
    const eye = pl.eye || pl.model?.eye || pl.model?.meta?.eye;
    const ex = eye ? (eye.x ?? eye[0] ?? 0) : 0, ey = eye ? (eye.y ?? eye[1] ?? 1) : this.radius * 0.15, ez = eye ? (eye.z ?? eye[2] ?? 0) : -this.radius * 0.3;
    // head motion: g-load sag, turbulence, ground-roll vibration (all subtle)
    c.t += dt;
    const g = Number.isFinite(s.gLoad) ? s.gLoad : 1, paused = this.engine.time.paused;
    const tgtY = paused ? 0 : clamp(-(g - 1) * 0.011, -0.06, 0.035);
    const lat = paused ? 0 : clamp((this.engine.aircraft.player.angularVelocity?.y ?? 0) * -0.01, -0.02, 0.02);
    spring(c.head, 'y', c.headV, 'y', tgtY, 9, dt);
    spring(c.head, 'x', c.headV, 'x', lat, 7, dt);
    const ias = Number.isFinite(s.ias) ? s.ias : 0, turb = (this.engine.env?.weather?.turbulence ?? 0.15) * clamp(ias / 45, 0, 1.3) * (s.onGround ? 0 : 1) * (paused ? 0 : 1);
    const T = c.t, nA = turb * 0.28 * DEG;
    const nYaw = nA * (Math.sin(T * 1.7) * 0.6 + Math.sin(T * 3.1 + 1.3) * 0.4), nPitch = nA * (Math.sin(T * 2.3 + 0.7) * 0.6 + Math.sin(T * 4.9) * 0.4), nRoll = nA * 0.8 * Math.sin(T * 1.3 + 2.1);
    const gs = Number.isFinite(s.gs) ? s.gs : ias, vib = s.onGround && !paused ? clamp(gs / 28, 0, 1) : 0;
    const vy = vib * 0.0035 * (Math.sin(T * 81.7) * 0.6 + Math.sin(T * 113.1 + 0.5) * 0.4), vp = vib * 0.05 * DEG * Math.sin(T * 67.3);
    this._v.set(ex + c.head.x, ey + c.head.y + vy, ez).applyQuaternion(this.targetQ).add(pl.pose.position);
    this._pos.copy(this._v);
    this._e.set(c.pitch + nPitch + vp, c.yaw + nYaw, nRoll, 'YXZ');
    this._quat.copy(this.targetQ).multiply(this._q.setFromEuler(this._e));
    return c.fov;
  }

  _chase(dt, L) {
    const c = this.ch, R = this.radius;
    const hd = Math.atan2(this.fwd.x, -this.fwd.z), th = Math.asin(clamp(this.fwd.y, -1, 1));
    if (c.distT === null) c.distT = R * 1.9 + 3;
    c.uYaw = wrapPi(c.uYaw - L.dx * 1.2 - (L.kx + L.gx) * 1.5 * dt);
    c.uPitch = clamp(c.uPitch + L.dy * 1.2 + (L.ky - L.gy) * 1.1 * dt, -0.5, 1.25);
    if (L.wheel) c.distT = clamp(c.distT * Math.pow(1.12, L.wheel), R * 1.2, R * 14);
    const yawT = hd + c.uYaw, elevT = 0.13 + c.uPitch - th * 0.55;
    if (!c.init) { c.yaw = yawT; c.yawV = 0; c.elev = elevT; c.elevV = 0; c.dist = c.distT; c.distV = 0; c.lagV.set(0, 0, 0); c.lagV.wx = c.lagV.wy = c.lagV.wz = 0; c.init = true; }
    const n = Math.max(1, Math.ceil(dt / 0.02)), h = dt / n;
    for (let i = 0; i < n; i++) {
      const yt = c.yaw + wrapPi(yawT - c.yaw);
      spring(c, 'yaw', c, 'yawV', yt, 3.4, h);
      spring(c, 'elev', c, 'elevV', elevT, 4.2, h);
      spring(c, 'dist', c, 'distV', c.distT, 5, h);
    }
    c.yaw = wrapPi(c.yaw);
    // small positional lag: the camera falls back under acceleration and swings out in turns
    for (let i = 0; i < 3; i++) spring(c.lagV, XYZ[i], c.lagV, WXYZ[i], -this.acc[XYZ[i]] * 0.3, 4, dt);
    if (c.lagV.lengthSq() > (R * 0.35) ** 2) c.lagV.setLength(R * 0.35);
    c.lag.copy(this.target).add(c.lagV);
    const ce = Math.cos(c.elev);
    const dir = this._v.set(Math.sin(c.yaw) * ce, -Math.sin(c.elev), -Math.cos(c.yaw) * ce);
    this._pos.copy(c.lag).addScaledVector(dir, -c.dist);
    const gy = this._ground(this._pos.x, this._pos.z, this._pos.y) + Math.max(1.2, R * 0.12);
    if (this._pos.y < gy) this._pos.y = gy;
    const look = this._v2.copy(c.lag).addScaledVector(this.fwd, R * 0.22).addScaledVector(UP, R * 0.08);
    this._lookAt(this._pos, look, this._quat);
    return this.fovExt;
  }

  _orbit(dt, L) {
    const o = this.ob, R = this.radius;
    if (o.dist === null) o.dist = this.hasTarget ? R * 3 : 900;
    if (this.showcase) o.yaw += dt * 0.06;
    o.yaw = wrapPi(o.yaw - L.dx * 1.3 - (L.kx + L.gx) * 1.4 * dt);
    o.pitch = clamp(o.pitch + L.dy * 1.3 + (L.ky - L.gy) * 1.0 * dt, -0.35, 1.45);
    if (L.wheel) o.dist = clamp(o.dist * Math.pow(1.12, L.wheel), R * 1.3, this.hasTarget ? R * 40 : 20000);
    const cp = Math.cos(o.pitch);
    this._pos.set(this.target.x + Math.sin(o.yaw) * cp * o.dist, this.target.y + Math.sin(o.pitch) * o.dist, this.target.z + Math.cos(o.yaw) * cp * o.dist);
    const gy = this._ground(this._pos.x, this._pos.z, this._pos.y) + Math.max(1.2, R * 0.12);
    if (this._pos.y < gy) this._pos.y = gy;
    if (this.showcase) {
      // frame the aircraft right of centre (the menu panel covers the left side)
      const side = this.cam.aspect > 1.2 ? 0.2 : 0;
      this._v.set(Math.cos(o.yaw), 0, -Math.sin(o.yaw));             // camera right vector (horizontal)
      this._v2.copy(this.target).addScaledVector(this._v, -side * o.dist);
      this._lookAt(this._pos, this._v2, this._quat);
      return 40;
    }
    this._lookAt(this._pos, this.target, this._quat);
    return this.fovExt;
  }

  _flyby(dt) {
    const f = this.fb, R = this.radius, spd = this.vel.length();
    const dir = spd > 3 ? this._v.copy(this.vel).divideScalar(spd) : this._v.copy(this.fwd);
    const rel = this._v2.copy(this.target).sub(f.pos), dist = rel.length();
    f.t += dt;
    const passed = f.valid && rel.dot(dir) > R * 1.5 && dist > Math.max(R * 7, 70);
    if (!f.valid || passed || f.t > 30 || dist > 6000) {
      const D = clamp(spd * 6, R * 9, 1400);
      const right = this._v3.crossVectors(dir, UP); if (right.lengthSq() < 1e-4) right.set(1, 0, 0); right.normalize();
      f.side = -f.side;
      const lat = f.side * clamp(R * 2.2 + spd * 0.22, 14, 140), vert = (Math.random() * 0.9 - 0.25) * R * 1.4;
      f.pos.copy(this.target).addScaledVector(dir, D).addScaledVector(right, lat).addScaledVector(UP, vert);
      const onGround = this.engine.aircraft?.player?.state?.onGround;
      const gy = this._ground(f.pos.x, f.pos.z, f.pos.y + 50);
      if (onGround) f.pos.y = gy + 1.7; else f.pos.y = Math.max(f.pos.y, gy + 2);
      f.t = 0; f.valid = true; f.fov = -1;
    }
    this._pos.copy(f.pos);
    this._lookAt(this._pos, this.target, this._quat);
    const d = Math.max(1, this._pos.distanceTo(this.target));
    const want = clamp((2 * Math.atan((R * 3.2) / d)) / DEG, 16, 55);
    f.fov = f.fov < 0 ? want : damp(f.fov, want, 2.5, dt);
    return f.fov;
  }

  _towerPos() {
    const tw = this.engine.data?.airport?.tower;
    let x, z, y;
    if (tw && Number.isFinite(tw.x) && Number.isFinite(tw.z)) { x = tw.x; z = tw.z; y = tw.y; }
    else { const p = lonLatToLocal(TOWER_LL.lon, TOWER_LL.lat); x = p.x; z = p.z; }
    const g = this._ground(x, z);
    if (!Number.isFinite(y) || y < g + 30) y = g + 61;     // ~200 ft AGL cab
    this.tw.pos.set(x, y, z);
  }
  _tower(dt, L) {
    const w = this.tw, R = this.radius;
    if (!w.init) { this._towerPos(); w.look.copy(this.target); w.init = true; w.fov = -1; }
    if (L.wheel) w.zoom = clamp(w.zoom * Math.pow(1.15, L.wheel), 0.2, 6);
    if (L.ky) w.zoom = clamp(w.zoom * Math.pow(1.6, -L.ky * dt), 0.2, 6);
    for (const k of XYZ) w.look[k] = damp(w.look[k], this.target[k], 6, dt);
    if (w.look.distanceToSquared(this.target) > 1e6) w.look.copy(this.target);
    this._pos.copy(w.pos);
    this._lookAt(this._pos, w.look, this._quat);
    const d = Math.max(1, w.pos.distanceTo(this.target));
    const want = clamp(((2 * Math.atan((R * 5) / d)) / DEG) * w.zoom, 0.6, 65);
    w.fov = w.fov < 0 ? want : damp(w.fov, want, 3, dt);
    return w.fov;
  }

  _free(dt, L) {
    const f = this.fr, inp = this.engine.input;
    f.yaw = wrapPi(f.yaw - L.dx - L.gx * 1.6 * dt);
    f.pitch = clamp(f.pitch - L.dy - L.gy * 1.2 * dt, -1.5, 1.5);
    if (L.wheel) f.speed = clamp(f.speed * Math.pow(1.25, -L.wheel), 1, 900);
    this._e.set(f.pitch, f.yaw, 0, 'YXZ'); this._quat.setFromEuler(this._e);
    if (inp?.cameraEnabled && inp.shift) {
      const fw = (inp.isDown('ArrowUp') ? 1 : 0) - (inp.isDown('ArrowDown') ? 1 : 0), rt = (inp.isDown('ArrowRight') ? 1 : 0) - (inp.isDown('ArrowLeft') ? 1 : 0);
      if (fw || rt) {
        this._v.set(rt, 0, -fw).normalize().applyQuaternion(this._quat);
        f.pos.addScaledVector(this._v, f.speed * dt);
      }
    }
    this._freeClamp();
    this._pos.copy(f.pos);
    return this.fovExt;
  }
  _freeClamp() { const gy = this._ground(this.fr.pos.x, this.fr.pos.z, this.fr.pos.y) + 1.5; if (this.fr.pos.y < gy) this.fr.pos.y = gy; }
  _freeApply() {
    this._e.set(this.fr.pitch, this.fr.yaw, 0, 'YXZ');
    this.cam.quaternion.setFromEuler(this._e); this.cam.position.copy(this.fr.pos);
    this.cam.updateMatrixWorld();
  }
  dispose() { for (const f of this._off) f(); }
}

export async function create(engine, { onProgress } = {}) {
  let rig = null;
  try { rig = new CameraRig(engine); } catch (err) { console.error('[camera] init failed', err); return null; }
  onProgress?.(1);
  return rig;
}
