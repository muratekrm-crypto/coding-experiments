// Camera system (#8): drives ctx.camera from the shown aircraft pose (ctx.aircraftVisual) with the
// CameraDirector. Keys: C / Shift+C next / previous camera, V instant replay. Mouse: drag = look /
// orbit, wheel = zoom, double-click = recentre. Requests: bus 'camera:set' {mode} (mode 'replay'
// starts the instant replay). Announces: ctx.cameraMode + bus 'camera:mode' {mode}.
import * as THREE from 'three';
import { CameraDirector, CAMERA_MODES } from './director.js';

export { CAMERA_MODES };

/**
 * @param {object} ctx engine context
 * @returns {Promise<{update(dt:number, ctx:object):void, director:CameraDirector, setMode(mode:string):void}>}
 */
export async function init(ctx) {
  const director = new CameraDirector({
    camera: ctx.camera,
    world: ctx.world,
    getAirports: () => ctx.airports,
    getReplay: () => ctx.aircraftVisual?.replay ?? null,
    getEnv: () => ctx.env,
  });
  // debug / test handle (tower anchor, replay shot, …): read it, don't drive it
  ctx.cameraDirector = director;
  const params = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams();
  let mode = CAMERA_MODES.includes(params.get('camera')) ? params.get('camera') : CAMERA_MODES.includes(ctx.cameraMode) ? ctx.cameraMode : 'chase';
  let beforeReplay = mode;
  const target = {
    position: new THREE.Vector3(),
    quaternion: new THREE.Quaternion(),
    velocity: new THREE.Vector3(),
    info: null,
    vs: null,
  };

  function announce(m) {
    ctx.cameraMode = m;
    ctx.bus.emit('camera:mode', { mode: m });
  }

  /**
   * The mode actually shown for the chosen one: a destroyed airframe has no cockpit left to sit
   * in, so the cockpit view watches the wreck from outside until the reset brings it back.
   */
  const shownMode = (m = mode) => (m === 'cockpit' && ctx.aircraftVisual?.hidden ? 'chase' : m);

  /** Points the director at the shown mode and announces it (no-op when nothing changed). */
  function show(m) {
    if (director.mode === m && ctx.cameraMode === m) return;
    director.setMode(m);
    announce(m);
  }

  function setMode(m) {
    if (m === 'replay') {
      const rp = ctx.aircraftVisual?.replay;
      if (rp && !rp.active) rp.start(); // replay:state handler switches the camera
      return;
    }
    if (!CAMERA_MODES.includes(m)) return;
    const rp = ctx.aircraftVisual?.replay;
    if (rp?.active) {
      beforeReplay = m;
      rp.stop();
      return;
    }
    if (m === mode && ctx.cameraMode === shownMode(m)) return;
    mode = m;
    show(shownMode());
  }

  function cycle(step) {
    if (mode === 'replay') return;
    const i = CAMERA_MODES.indexOf(mode);
    setMode(CAMERA_MODES[(i + step + CAMERA_MODES.length) % CAMERA_MODES.length]);
  }

  const offs = [];
  offs.push(ctx.bus.on('camera:set', (e) => setMode(e?.mode)));
  offs.push(
    ctx.bus.on('replay:state', (e) => {
      if (e?.active) {
        if (mode !== 'replay') beforeReplay = mode;
        mode = 'replay';
        director.setMode('replay');
        announce('replay');
      } else if (mode === 'replay') {
        // (the aircraft system's handler ran first: hidden is the live state again)
        mode = beforeReplay === 'replay' ? 'chase' : beforeReplay;
        show(shownMode());
      }
    }),
  );
  offs.push(ctx.bus.on('aircraft:changed', () => director.requestSnap()));
  offs.push(ctx.bus.on('sim:reset', () => director.requestSnap()));

  // ---- input -------------------------------------------------------------------------------
  const isField = (t) => t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
  const onKey = (e) => {
    if (e.repeat || isField(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'KeyC') {
      if (ctx.paused) return; // menus open / replay: keep the camera
      cycle(e.shiftKey ? -1 : 1);
    } else if (e.code === 'KeyV' && !e.shiftKey) {
      const rp = ctx.aircraftVisual?.replay;
      if (!rp) return;
      if (rp.active) rp.stop();
      else if (!ctx.paused) rp.start();
    }
  };
  let drag = null;
  const canvas = ctx.canvas ?? ctx.renderer?.domElement;
  const onDown = (e) => {
    if (e.button !== 0 && e.button !== 2) return;
    drag = { x: e.clientX, y: e.clientY, id: e.pointerId };
    director.dragging = true;
  };
  const onMove = (e) => {
    if (!drag || (drag.id !== undefined && e.pointerId !== drag.id)) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    drag.x = e.clientX;
    drag.y = e.clientY;
    if (dx || dy) director.look(dx, dy);
  };
  const onUp = (e) => {
    if (drag && (drag.id === undefined || e.pointerId === drag.id)) {
      drag = null;
      director.dragging = false;
    }
  };
  const onWheel = (e) => {
    e.preventDefault();
    const d = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY;
    director.zoomBy(Math.exp(Math.max(-0.5, Math.min(0.5, d * 0.0012))));
  };
  const onDbl = () => director.recenter();
  const onCtx = (e) => e.preventDefault();
  const onBlur = () => {
    drag = null;
    director.dragging = false;
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    window.addEventListener('blur', onBlur);
  }
  if (canvas?.addEventListener) {
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('wheel', onWheel, { passive: false });
    canvas.addEventListener('dblclick', onDbl);
    canvas.addEventListener('contextmenu', onCtx);
  }

  director.setMode(mode);
  announce(mode);

  return {
    director,
    setMode,
    update(dt, c = ctx) {
      const av = c.aircraftVisual;
      const holder = av?.holder;
      if (holder) {
        target.position.copy(holder.position);
        target.quaternion.copy(holder.quaternion);
        target.velocity.copy(av.velocity ?? target.velocity.set(0, 0, 0));
        target.info = av.info;
        target.vs = av.vs ?? c.aircraft?.state ?? null;
      } else if (c.aircraft?.state) {
        const s = c.aircraft.state;
        target.position.copy(s.position);
        target.quaternion.copy(s.quaternion);
        target.velocity.copy(s.velocity ?? target.velocity.set(0, 0, 0));
        target.info = null;
        target.vs = s;
      } else {
        return;
      }
      // crash in the cockpit view: watch the wreck from outside (see shownMode)
      if (mode !== 'replay') show(shownMode());
      // cameras run on REAL time: they keep moving in replays and pause menus
      director.update(c.time?.dt ?? dt, target);
      // the cockpit interior is shown for the cockpit view and the replay's cockpit shots (not
      // once the replayed airframe is destroyed: such a shot watches from outside)
      const interior = director.mode === 'cockpit' || (director.mode === 'replay' && director.shotView === 'cockpit');
      if (av?.setInterior && av.interior !== interior) av.setInterior(interior);
    },
    dispose() {
      offs.forEach((off) => off());
      if (typeof window !== 'undefined') {
        window.removeEventListener('keydown', onKey);
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onUp);
        window.removeEventListener('blur', onBlur);
      }
      canvas?.removeEventListener?.('pointerdown', onDown);
      canvas?.removeEventListener?.('wheel', onWheel);
      canvas?.removeEventListener?.('dblclick', onDbl);
      canvas?.removeEventListener?.('contextmenu', onCtx);
    },
  };
}
