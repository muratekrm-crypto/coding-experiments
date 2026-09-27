// Camera system (CONTRACTS.md system #7). Owns ctx.camera.
//   C (KeyboardEvent.code 'KeyC') cycles chase -> cockpit -> orbit -> tower -> flyby (Shift+C back).
//   Mouse/touch drag = look / orbit, wheel / pinch = zoom, double-click = recentre.
// Sets ctx.cameraMode and emits 'camera:mode' {mode}. Snaps (no fly-across) on aircraft
// swap / reset / teleport. Never goes below ground or water.
//
// UI helpers:  import { setMode, cycleMode, getMode, CAMERA_MODES } from './camera/index.js'
// or emit 'camera:set' {mode} on the bus.
import * as THREE from 'three';
import { CameraRig, CAMERA_MODES, TOWER_SPOTS } from './rig.js';
import { getAircraftVisual } from '../aircraft/index.js';

export { CAMERA_MODES };

let sys = null;

/** Switch camera mode ('chase'|'cockpit'|'orbit'|'tower'|'flyby'). */
export function setMode(mode) {
  sys?.setMode(mode);
}
/** Cycle to the next (dir = 1) or previous (dir = -1) mode. */
export function cycleMode(dir = 1) {
  sys?.cycle(dir);
}
export function getMode() {
  return sys?.rig.mode ?? 'chase';
}
/** Access to the rig (zoom/look) for custom UI controls. */
export function getRig() {
  return sys?.rig ?? null;
}

export async function init(ctx) {
  sys = new CameraSystem(ctx);
  return { update: () => sys.update(), dispose: () => sys.dispose() };
}

const DEFAULT_INFO = { cockpitEye: new THREE.Vector3(0, 0.6, -1.5), cockpitFov: 72, chase: { distance: 18, height: 4 }, radius: 7 };

class CameraSystem {
  constructor(ctx) {
    this.ctx = ctx;
    const target = {
      position: new THREE.Vector3(),
      quaternion: new THREE.Quaternion(),
      velocity: new THREE.Vector3(),
      state: null,
      info: DEFAULT_INFO,
      hidden: false,
    };
    this.target = target;
    this.rig = new CameraRig({
      camera: ctx.camera,
      world: ctx.world,
      spots: towerSpots(ctx),
      getTarget: () => {
        const a = ctx.aircraft;
        if (!a?.state) return null;
        const s = a.state;
        target.position.copy(s.position);
        target.quaternion.copy(s.quaternion);
        if (s.velocity) target.velocity.copy(s.velocity);
        else target.velocity.set(0, 0, 0);
        target.state = s;
        const vis = getAircraftVisual();
        target.info = vis?.info ?? fallbackInfo(a.config);
        target.hidden = !!vis?.hidden;
        return target;
      },
    });
    const initial = CAMERA_MODES.includes(ctx.cameraMode) ? ctx.cameraMode : 'chase';
    this.rig.mode = initial;
    ctx.cameraMode = initial;
    this.bindInput();
    const bus = ctx.bus;
    this.offs = [
      bus.on('aircraft:changed', () => this.rig.snap()),
      bus.on('sim:reset', () => this.rig.snap()),
      bus.on('camera:set', (p) => this.setMode(p?.mode ?? p)),
    ];
    this.last = performance.now();
    // tell everyone (aircraft visuals hide the cockpit interior unless in cockpit view)
    queueMicrotask(() => bus.emit('camera:mode', { mode: this.rig.mode }));
  }

  setMode(mode) {
    if (this.rig.setMode(mode)) {
      this.ctx.cameraMode = this.rig.mode;
      this.ctx.bus.emit('camera:mode', { mode: this.rig.mode });
    }
  }

  cycle(dir = 1) {
    const i = CAMERA_MODES.indexOf(this.rig.mode);
    const n = CAMERA_MODES.length;
    this.setMode(CAMERA_MODES[(i + dir + n) % n]);
  }

  update() {
    // real frame time so the camera keeps working (orbit/look) while the sim is paused
    const dt = Math.min(0.1, this.ctx.time?.dt || 1 / 60);
    this.rig.update(dt);
  }

  bindInput() {
    const el = this.ctx.renderer.domElement;
    const rig = this.rig;
    const pointers = new Map();
    let pinch = 0;
    const isTyping = (e) => {
      const t = e.target;
      return t instanceof HTMLInputElement || t instanceof HTMLSelectElement || t instanceof HTMLTextAreaElement || t?.isContentEditable;
    };
    this.onKey = (e) => {
      if (e.code !== 'KeyC' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || isTyping(e)) return;
      this.cycle(e.shiftKey ? -1 : 1);
    };
    this.onDown = (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 2) return;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      rig.dragging = true;
      el.setPointerCapture?.(e.pointerId);
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        pinch = Math.hypot(a.x - b.x, a.y - b.y);
      }
    };
    this.onMove = (e) => {
      const p = pointers.get(e.pointerId);
      if (!p) return;
      const dx = e.clientX - p.x;
      const dy = e.clientY - p.y;
      p.x = e.clientX;
      p.y = e.clientY;
      if (pointers.size === 1) rig.look(dx, dy);
      else if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinch > 0) rig.zoomBy((pinch - d) * 4);
        pinch = d;
      }
    };
    this.onUp = (e) => {
      pointers.delete(e.pointerId);
      if (pointers.size < 2) pinch = 0;
      rig.dragging = pointers.size > 0;
    };
    this.onWheel = (e) => {
      e.preventDefault();
      const d = e.deltaMode === 1 ? e.deltaY * 30 : e.deltaY;
      rig.zoomBy(d);
    };
    this.onDbl = () => rig.resetLook();
    this.onCtx = (e) => e.preventDefault();
    window.addEventListener('keydown', this.onKey);
    el.addEventListener('pointerdown', this.onDown);
    el.addEventListener('pointermove', this.onMove);
    el.addEventListener('pointerup', this.onUp);
    el.addEventListener('pointercancel', this.onUp);
    el.addEventListener('wheel', this.onWheel, { passive: false });
    el.addEventListener('dblclick', this.onDbl);
    el.addEventListener('contextmenu', this.onCtx);
    this.el = el;
  }

  dispose() {
    for (const off of this.offs) off();
    window.removeEventListener('keydown', this.onKey);
    const el = this.el;
    el.removeEventListener('pointerdown', this.onDown);
    el.removeEventListener('pointermove', this.onMove);
    el.removeEventListener('pointerup', this.onUp);
    el.removeEventListener('pointercancel', this.onUp);
    el.removeEventListener('wheel', this.onWheel);
    el.removeEventListener('dblclick', this.onDbl);
    el.removeEventListener('contextmenu', this.onCtx);
    if (sys === this) sys = null;
  }
}

/** Tower viewpoints: the real SFO ATCT cab from the airport system when available. */
function towerSpots(ctx) {
  const cab = ctx.airports?.towerCab;
  if (!cab || !Number.isFinite(cab.x + cab.y + cab.z)) return TOWER_SPOTS;
  return TOWER_SPOTS.map((s) => (s.name === 'SFO Tower' ? { ...s, x: cab.x, z: cab.z, alt: cab.y } : s));
}

function fallbackInfo(config) {
  const span = config?.wingspan ?? 11;
  const length = config?.length ?? 8;
  const r = Math.max(span, length) * 0.55;
  return {
    cockpitEye: new THREE.Vector3(0, 0.5, -length * 0.3),
    cockpitFov: 72,
    chase: { distance: Math.max(span, length) * 1.6, height: Math.max(span, length) * 0.35 },
    radius: r,
  };
}
