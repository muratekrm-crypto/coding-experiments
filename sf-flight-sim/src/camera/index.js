// Camera system (#8): chase / cockpit / orbit / tower / flyby + the instant-replay director.
//
// C / Shift+C cycle modes, V toggles the replay (Esc also exits it), mouse drag looks/orbits,
// wheel zooms, double-click recentres. `camera:set {mode}` requests a mode ('replay' starts the
// replay); every change sets ctx.cameraMode and emits `camera:mode {mode}`. The replay pauses the
// live sim (`sim:pause`, resumed on exit only if we paused it) and emits `replay:state {active}`.
//
// The camera never goes below ground/water (ctx.world.groundAt) and the chase/orbit cameras pull
// in front of buildings (ctx.world.collide). It snaps (no swoop across the map) on aircraft
// change, reset, teleports and mode changes.
import * as THREE from 'three';
import { ChaseMode, CockpitMode, OrbitMode, TowerMode, FlybyMode, MODE_ORDER } from './modes.js';
import { ReplayDirector } from './director.js';
import { createReplayState } from '../aircraft/replay.js';

const UP = new THREE.Vector3(0, 1, 0);
const Z = new THREE.Vector3(0, 0, 1);
const FALLBACK_INFO = {
  radius: 8,
  chase: { distance: 22, height: 4.5 },
  cockpitEye: new THREE.Vector3(0, 0.8, -1.5),
  cockpitFov: 70,
  cockpitPitch: -6,
  gearHeight: 1.3,
};

/** Creates the camera rig (exported for tests). */
export function createCameraRig(ctx) {
  const camera = ctx.camera;
  const bus = ctx.bus;
  const modes = {
    chase: new ChaseMode(),
    cockpit: new CockpitMode(),
    orbit: new OrbitMode(),
    tower: new TowerMode(),
    flyby: new FlybyMode(),
  };
  const director = new ReplayDirector();
  const gnd = { height: 0, type: 'ground', friction: 0.8 };
  const rig = {
    ctx,
    target: new THREE.Vector3(),
    quat: new THREE.Quaternion(),
    velocity: new THREE.Vector3(),
    speed: 0,
    onGround: false,
    crashed: false,
    info: FALLBACK_INFO,
    state: null,
    snap: true,
    dragging: false,
    buffer: null,
    scratchState: createReplayState(),
    out: {
      pos: new THREE.Vector3(),
      look: null,
      lookV: new THREE.Vector3(),
      quat: null,
      quatV: new THREE.Quaternion(),
      fov: 60,
      near: 0.2,
      roll: 0,
      clearance: 1,
      avoid: false,
      cut: false,
    },
    groundHeight(x, z) {
      const w = ctx.world;
      if (!w?.groundAt) return 0;
      return w.groundAt(x, z, gnd).height;
    },
  };

  let modeName = 'chase';
  let pendingSnap = true;
  let replay = null; // { prevMode, resume }
  const lastTarget = new THREE.Vector3(NaN, NaN, NaN);
  const m4 = new THREE.Matrix4();
  const qRoll = new THREE.Quaternion();
  const tmp = new THREE.Vector3();

  function emitMode(name) {
    ctx.cameraMode = name;
    bus?.emit('camera:mode', { mode: name });
  }

  function setMode(name) {
    if (name === 'replay') return startReplay();
    if (!modes[name]) return false;
    if (replay) stopReplay({ restore: false });
    modeName = name;
    const m = modes[name];
    m.reset?.();
    m.enter?.(rig, camera);
    pendingSnap = true;
    ctx.aircraftVisual?.setCockpitView?.(name === 'cockpit');
    emitMode(name);
    return true;
  }

  function cycle(step) {
    const i = MODE_ORDER.indexOf(modeName);
    setMode(MODE_ORDER[(i + step + MODE_ORDER.length) % MODE_ORDER.length]);
  }

  function startReplay() {
    const av = ctx.aircraftVisual;
    if (replay || !av?.replay) return false;
    const wasPaused = !!ctx.paused;
    if (!av.replay.start()) {
      bus?.emit('replay:state', { active: false, empty: true });
      return false;
    }
    replay = { prevMode: modeName, resume: !wasPaused };
    rig.buffer = av.replay.buffer;
    director.plan(av.replay.buffer, rig);
    bus?.emit('replay:state', { active: true });
    if (!wasPaused) bus?.emit('sim:pause');
    av.setCockpitView?.(false);
    pendingSnap = true;
    emitMode('replay');
    return true;
  }

  function stopReplay({ restore = true, resume = true } = {}) {
    if (!replay) return;
    const r = replay;
    replay = null;
    ctx.aircraftVisual?.replay?.stop();
    bus?.emit('replay:state', { active: false });
    if (r.resume && resume) bus?.emit('sim:resume');
    pendingSnap = true;
    if (restore) {
      modeName = r.prevMode;
      modes[modeName].reset?.();
      modes[modeName].enter?.(rig, camera);
      ctx.aircraftVisual?.setCockpitView?.(modeName === 'cockpit');
      emitMode(modeName);
    }
  }

  function readTarget() {
    const av = ctx.aircraftVisual;
    const st = av?.state ?? ctx.aircraft?.state;
    if (!st) return false;
    if (av?.holder) {
      rig.target.copy(av.holder.position);
      rig.quat.copy(av.holder.quaternion);
    } else {
      rig.target.copy(st.position);
      rig.quat.copy(st.quaternion);
    }
    if (st.velocity) rig.velocity.copy(st.velocity);
    else rig.velocity.set(0, 0, 0);
    rig.speed = rig.velocity.length();
    rig.onGround = !!st.onGround;
    rig.crashed = !!st.crashed;
    rig.state = st;
    rig.info = av?.info ?? FALLBACK_INFO;
    return true;
  }

  /** Pulls the camera in front of obstacles between the aircraft and the camera. */
  function avoidObstacles(pos) {
    const w = ctx.world;
    if (!w?.collide || !w.obstacles?.length) return;
    if (!w.collide(pos.x, pos.y, pos.z, 0.8)) return;
    const n = 8;
    let free = 0.15;
    for (let k = 1; k <= n; k++) {
      const f = 0.15 + (0.85 * k) / n;
      tmp.lerpVectors(rig.target, pos, f);
      if (w.collide(tmp.x, tmp.y, tmp.z, 0.8)) break;
      free = f;
    }
    pos.lerpVectors(rig.target, pos, free);
  }

  function apply(out) {
    const pos = out.pos;
    if (out.avoid) avoidObstacles(pos);
    if (out.clearance > -Infinity) {
      const g = rig.groundHeight(pos.x, pos.z);
      const min = Math.max(g, 0) + out.clearance;
      // over land below sea level (rare) groundAt already returns the water surface when wet
      if (pos.y < min) pos.y = min;
    }
    camera.position.copy(pos);
    if (out.quat) camera.quaternion.copy(out.quat);
    else {
      m4.lookAt(pos, out.look ?? rig.target, UP);
      camera.quaternion.setFromRotationMatrix(m4);
      if (out.roll) camera.quaternion.multiply(qRoll.setFromAxisAngle(Z, out.roll));
    }
    const fov = out.fov;
    const near = out.near;
    if (Math.abs(camera.fov - fov) > 1e-3 || camera.near !== near || camera.far !== 150000) {
      camera.fov = fov;
      camera.near = near;
      camera.far = 150000;
      camera.updateProjectionMatrix();
    }
    camera.updateMatrixWorld();
  }

  function update(dt) {
    if (!readTarget()) return;
    // teleports / respawns: no swoop across the map
    if (Number.isFinite(lastTarget.x)) {
      const jump = rig.target.distanceTo(lastTarget);
      if (jump > Math.max(250, rig.speed * dt * 4 + 60)) pendingSnap = true;
    }
    rig.snap = pendingSnap;
    pendingSnap = false;
    const out = rig.out;
    out.cut = false;
    const av = ctx.aircraftVisual;
    if (replay && av?.replay?.active) {
      director.update(rig, dt, av.replay.player.t);
    } else {
      if (replay) stopReplay();
      modes[modeName].update(rig, dt);
      if (modeName === 'cockpit') out.clearance = 0.15;
    }
    apply(out);
    lastTarget.copy(rig.target);
    rig.snap = false;
  }

  return {
    rig,
    modes,
    director,
    get mode() {
      return replay ? 'replay' : modeName;
    },
    get replayActive() {
      return !!replay;
    },
    setMode,
    cycle,
    startReplay,
    stopReplay,
    snap() {
      pendingSnap = true;
    },
    update,
    drag(dx, dy) {
      if (replay) return;
      modes[modeName].drag?.(dx, dy);
    },
    wheel(d) {
      if (replay) return;
      modes[modeName].wheel?.(d);
    },
    recenter() {
      if (replay) return;
      modes[modeName].recenter?.();
    },
    nextShot() {
      director.next();
    },
  };
}

function isTextTarget(t) {
  return typeof HTMLElement !== 'undefined' && (t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement || t instanceof HTMLSelectElement || t?.isContentEditable);
}

export async function init(ctx) {
  const bus = ctx.bus;
  const cam = createCameraRig(ctx);
  ctx.cameraRig = cam;

  const params = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams();
  const start = params.get('camera');
  cam.setMode(start && start !== 'replay' && MODE_ORDER.includes(start) ? start : 'chase');

  bus.on('camera:set', (e) => {
    const mode = e?.mode;
    if (!mode) return;
    if (mode === 'replay') cam.startReplay();
    else cam.setMode(mode);
  });
  bus.on('aircraft:changed', () => {
    // a respawn / aircraft swap ends the replay; resume only if the replay was what paused us
    if (cam.replayActive) cam.stopReplay();
    cam.snap();
    ctx.aircraftVisual?.setCockpitView?.(cam.mode === 'cockpit');
  });
  bus.on('sim:reset', () => cam.snap());
  // someone else resumed the sim (UI) while the replay runs: the player wants to fly
  bus.on('sim:resume', () => {
    if (cam.replayActive) cam.stopReplay({ resume: false });
  });

  // ---- input ---------------------------------------------------------------------------
  if (typeof window !== 'undefined') {
    window.addEventListener(
      'keydown',
      (e) => {
        if (isTextTarget(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
        if (e.code === 'Escape' && cam.replayActive) {
          cam.stopReplay();
          e.preventDefault();
          e.stopImmediatePropagation();
          return;
        }
        if (e.repeat) return;
        if (e.code === 'KeyC') {
          if (cam.replayActive) cam.nextShot();
          else cam.cycle(e.shiftKey ? -1 : 1);
        } else if (e.code === 'KeyV') {
          if (cam.replayActive) cam.stopReplay();
          else cam.startReplay();
        }
      },
      true,
    );
    window.addEventListener('blur', () => (cam.rig.dragging = false));
  }
  const canvas = ctx.canvas ?? ctx.renderer?.domElement;
  if (canvas?.addEventListener) {
    const pointers = new Map();
    let pinch = 0;
    canvas.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 2) return;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      canvas.setPointerCapture?.(e.pointerId);
      cam.rig.dragging = true;
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        pinch = Math.hypot(a.x - b.x, a.y - b.y);
      }
    });
    canvas.addEventListener('pointermove', (e) => {
      const p = pointers.get(e.pointerId);
      if (!p) return;
      const dx = e.clientX - p.x;
      const dy = e.clientY - p.y;
      p.x = e.clientX;
      p.y = e.clientY;
      if (pointers.size === 1) cam.drag(dx, dy);
      else if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinch > 0) cam.wheel((pinch - d) * 4);
        pinch = d;
      }
    });
    const up = (e) => {
      pointers.delete(e.pointerId);
      if (!pointers.size) cam.rig.dragging = false;
      pinch = 0;
    };
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        cam.wheel(e.deltaY * (e.deltaMode === 1 ? 30 : 1));
      },
      { passive: false },
    );
    canvas.addEventListener('dblclick', () => cam.recenter());
  }

  return {
    update(dt, ctx) {
      // real frame time: the camera keeps working while paused and during the replay
      cam.update(ctx.time?.dt ?? dt);
    },
  };
}
