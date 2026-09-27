// Camera rig: cockpit / chase / orbit / flyby / free ("drone") / cinematic (menu background).
// Contract: see ARCHITECTURE.md §9/§10. engine.cameraRig = { mode, setMode, cycle, setFree }.
import * as THREE from 'three';
import { ORDER } from '../core/engine.js';
import { updateCockpit, updateChase, updateOrbit, updateFlyby, updateFree, updateCinematic } from './modes.js';

const MODE_LIST = ['cockpit', 'chase', 'orbit', 'flyby', 'free'];
const DIGIT_MODE = { Digit1: 'cockpit', Digit2: 'chase', Digit3: 'orbit', Digit4: 'flyby', Digit5: 'free' };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

class CameraRig {
  constructor(engine) {
    this.engine = engine;
    this.camera = engine.camera;
    this.name = 'camera';
    this.order = ORDER.CAMERA;
    this.mode = 'chase';
    this._instant = true;
    this._savedFlightEnabled = true;

    this.scratch = { v1: new THREE.Vector3(), v2: new THREE.Vector3(), v3: new THREE.Vector3(), q1: new THREE.Quaternion(), euler: new THREE.Euler() };
    this.chasePos = new THREE.Vector3(60, 40, 60);
    this.cockpit = { yaw: 0, pitch: 0 };
    this.chase = { yaw: 0, pitch: 0.14, dist: 22, minDist: 6, maxDist: 160 };
    this.orbit = { yaw: 0.4, pitch: 0.3, dist: 40 };
    this.flyby = { point: new THREE.Vector3(), side: 1, ready: false };
    this.free = { pos: new THREE.Vector3(0, 500, 0), yaw: 0, pitch: -0.2 };
    this.cinematic = { t: Math.random() * 60, ready: false };

    this._bumpT = 0; this._bumpDur = 0.32; this._bumpMag = 0;

    this._onDblClick = () => this._recenter();
    engine.canvas.addEventListener('dblclick', this._onDblClick);
    this._offSpawn = engine.events.on('spawn', () => this._onSpawn());
    this._offTouchdown = engine.events.on('touchdown', (info) => this._onTouchdown(info));
  }

  /** A brief, mode-agnostic camera jolt on main-gear contact (harder landing = bigger jolt). */
  _onTouchdown(info) {
    const vsAbs = Math.abs(info?.vs || 0);
    this._bumpMag = clamp(vsAbs * 0.045, 0, 1.1);
    this._bumpT = this._bumpDur;
  }

  _onSpawn() {
    this._instant = true;
    const def = this.engine.aircraft?.player?.def;
    if (def) {
      const len = def.geometry.length || 10;
      this.chase.dist = clamp(len * 2.1 + 9, 14, 90);
      this.orbit.dist = clamp(len * 3.2 + 14, 18, 160);
    }
    this.chase.yaw = 0; this.chase.pitch = 0.14;
    this.flyby.ready = false;
  }

  _recenter() {
    const S = this.scratch;
    if (this.mode === 'cockpit') { this.cockpit.yaw = 0; this.cockpit.pitch = 0; } else if (this.mode === 'chase') {
      this.chase.yaw = 0; this.chase.pitch = 0.14;
    } else if (this.mode === 'orbit') {
      this.orbit.yaw = 0; this.orbit.pitch = 0.25;
    } else if (this.mode === 'free') {
      const p = this.engine.aircraft?.player;
      if (p) { S.v1.set(0, 45, 70); this.free.pos.copy(p.pose.position).add(S.v1); this.engine.camera.position.copy(this.free.pos); this.engine.camera.lookAt(p.pose.position); this.scratch.euler.setFromQuaternion(this.engine.camera.quaternion, 'YXZ'); this.free.yaw = this.scratch.euler.y; this.free.pitch = this.scratch.euler.x; }
    }
  }

  /** mode: 'cockpit'|'chase'|'orbit'|'flyby'|'free'|'cinematic'. */
  setMode(mode, { instant = false } = {}) {
    if (mode !== 'cinematic' && !MODE_LIST.includes(mode)) mode = 'chase';
    const leavingFree = this.mode === 'free' && mode !== 'free';
    const enteringFree = mode === 'free' && this.mode !== 'free';
    if (enteringFree) { this._savedFlightEnabled = this.engine.input.flightEnabled; this.engine.input.flightEnabled = false; }
    if (leavingFree) { this.engine.input.flightEnabled = this._savedFlightEnabled; }
    this.mode = mode;
    if (instant) this._instant = true;
    // Cockpit surfaces sit ~0.3-0.8 m from the eye: a 5 cm near plane avoids clipping the
    // door frames/glareshield (log depth keeps precision to the horizon).
    this.engine.camera.near = mode === 'cockpit' ? 0.05 : 1.0;
    this.engine.camera.fov = 60;
    this.engine.camera.updateProjectionMatrix();
    this.engine.events.emit('camera-mode', { mode });
  }

  cycle() {
    const i = MODE_LIST.indexOf(this.mode);
    this.setMode(MODE_LIST[(i + 1 + MODE_LIST.length) % MODE_LIST.length]);
  }

  /** Place the camera directly (tests / harness `&camera=free&pos=...&look=...`). */
  setFree(position, lookAt) {
    this.setMode('free', { instant: true });
    this.free.pos.copy(position);
    this.engine.camera.position.copy(position);
    if (lookAt) this.engine.camera.lookAt(lookAt);
    this.scratch.euler.setFromQuaternion(this.engine.camera.quaternion, 'YXZ');
    this.free.yaw = this.scratch.euler.y; this.free.pitch = this.scratch.euler.x;
    this._instant = true;
  }

  _handleKeys() {
    const input = this.engine.input;
    if (!input.cameraEnabled) return;
    if (input.pressed('KeyC')) { this.cycle(); return; }
    for (const code in DIGIT_MODE) if (input.pressed(code)) { this.setMode(DIGIT_MODE[code]); return; }
    const gp = input.gamepad;
    if (gp) { if (gp.pressed(8)) this.cycle(); if (gp.pressed(11)) this._recenter(); }
  }

  update(dt) {
    this._handleKeys();
    switch (this.mode) {
      case 'cockpit': updateCockpit(this, dt); break;
      case 'chase': updateChase(this, dt); break;
      case 'orbit': updateOrbit(this, dt); break;
      case 'flyby': updateFlyby(this, dt); break;
      case 'free': updateFree(this, dt); break;
      case 'cinematic': updateCinematic(this, dt); break;
      default: updateChase(this, dt);
    }
    if (this._bumpT > 0) {
      const k = this._bumpT / this._bumpDur;
      const s = Math.sin(k * Math.PI) * this._bumpMag;
      this.camera.position.y -= s * 0.55;
      this.camera.position.x += Math.sin(this.engine.time.t * 53) * s * 0.12;
      this._bumpT = Math.max(0, this._bumpT - dt);
    }
    this._instant = false;
  }

  dispose() {
    this.engine.canvas.removeEventListener('dblclick', this._onDblClick);
    this._offSpawn();
    this._offTouchdown();
  }
}

export async function create(engine, { onProgress } = {}) {
  onProgress?.(1);
  return new CameraRig(engine);
}
