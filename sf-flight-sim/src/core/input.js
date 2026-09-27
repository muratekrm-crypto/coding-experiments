// Unified input: keyboard (by physical KeyboardEvent.code, layout independent —
// works the same on Turkish-Q and US keyboards), mouse drag/wheel, gamepads.
//
// Per-frame API (engine calls update() at frame start and endFrame() at frame end):
//   input.isDown('KeyW')     held
//   input.pressed('KeyG')    went down this frame (no auto-repeat)
//   input.released('Space')  went up this frame
//   input.shift / input.alt
//   input.mouse.{x, y, dx, dy, wheel, buttons, dragging}
//   input.gamepad -> { connected, id, axes: number[], buttons: number[] (0..1), pressed(i) } | null
//   input.virtual -> { active, pitch, roll, yaw (-1..1), throttle (0..1 absolute | null), brakes } (touch controls)
// input.flightEnabled / cameraEnabled — UI sets these false while menus are open.

const PREVENT = new Set([
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'PageUp', 'PageDown', 'Home', 'End', 'Tab',
]);

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.down = new Set();
    this._pressed = new Set();
    this._released = new Set();
    this.shift = false;
    this.alt = false;
    this.flightEnabled = true;
    this.cameraEnabled = true;
    this.mouse = { x: 0, y: 0, dx: 0, dy: 0, wheel: 0, buttons: 0, dragging: false, inside: false };
    this.gamepad = null;
    this._gpPrev = [];
    this._listeners = [];

    const on = (target, type, fn, opts) => {
      target.addEventListener(type, fn, opts);
      this._listeners.push(() => target.removeEventListener(type, fn, opts));
    };

    on(window, 'keydown', (e) => {
      if (isTypingTarget(e.target)) return;
      this.shift = e.shiftKey; this.alt = e.altKey;
      if (PREVENT.has(e.code)) e.preventDefault();
      if (e.repeat) return;
      if (!this.down.has(e.code)) this._pressed.add(e.code);
      this.down.add(e.code);
    });
    on(window, 'keyup', (e) => {
      this.shift = e.shiftKey; this.alt = e.altKey;
      if (this.down.has(e.code)) this._released.add(e.code);
      this.down.delete(e.code);
    });
    on(window, 'blur', () => { for (const c of this.down) this._released.add(c); this.down.clear(); this.mouse.buttons = 0; this.mouse.dragging = false; });

    on(canvas, 'pointerdown', (e) => {
      canvas.focus({ preventScroll: true });
      this.mouse.buttons = e.buttons;
      this.mouse.dragging = true;
      this.mouse.x = e.clientX; this.mouse.y = e.clientY;
      try { canvas.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    });
    on(canvas, 'pointermove', (e) => {
      if (this.mouse.dragging) { this.mouse.dx += e.clientX - this.mouse.x; this.mouse.dy += e.clientY - this.mouse.y; }
      this.mouse.x = e.clientX; this.mouse.y = e.clientY; this.mouse.inside = true;
    });
    const up = (e) => {
      this.mouse.buttons = e.buttons ?? 0;
      if (!this.mouse.buttons) this.mouse.dragging = false;
      try { canvas.releasePointerCapture(e.pointerId); } catch { /* ignore */ }
    };
    on(canvas, 'pointerup', up);
    on(canvas, 'pointercancel', up);
    on(canvas, 'pointerleave', () => { this.mouse.inside = false; });
    on(canvas, 'wheel', (e) => { e.preventDefault(); this.mouse.wheel += Math.sign(e.deltaY) * Math.min(Math.abs(e.deltaY), 120) / 120; }, { passive: false });
    on(canvas, 'contextmenu', (e) => e.preventDefault());
  }

  /** Inject a one-frame key press (used by on-screen touch buttons). */
  injectPress(code) {
    if (!code) return;
    if (!this.down.has(code)) this._pressed.add(code);
    this.down.add(code);
    (this._pendingRelease ||= new Set()).add(code);
  }

  /** Inject a held key (e.g. touch brake button). */
  injectDown(code, isDown) {
    if (isDown) { if (!this.down.has(code)) this._pressed.add(code); this.down.add(code); }
    else { if (this.down.has(code)) this._released.add(code); this.down.delete(code); }
  }

  isDown(code) { return this.down.has(code); }
  pressed(code) { return this._pressed.has(code); }
  released(code) { return this._released.has(code); }

  /** Called by the engine at the start of every frame. */
  update() {
    const pads = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : [];
    let gp = null;
    for (const p of pads) { if (p && p.connected) { gp = p; break; } }
    if (!gp) { this.gamepad = null; return; }
    const buttons = gp.buttons.map((b) => b.value);
    const prev = this._gpPrev;
    this.gamepad = {
      connected: true,
      id: gp.id,
      mapping: gp.mapping,
      axes: gp.axes.slice(),
      buttons,
      pressed: (i) => (buttons[i] ?? 0) > 0.5 && (prev[i] ?? 0) <= 0.5,
    };
    this._gpPrevNext = buttons;
  }

  /** Called by the engine at the end of every frame. */
  endFrame() {
    this._pressed.clear();
    this._released.clear();
    if (this._pendingRelease?.size) {
      for (const c of this._pendingRelease) { this.down.delete(c); this._released.add(c); }
      this._pendingRelease.clear();
    }
    this.mouse.dx = 0; this.mouse.dy = 0; this.mouse.wheel = 0;
    if (this._gpPrevNext) { this._gpPrev = this._gpPrevNext; this._gpPrevNext = null; }
  }

  dispose() { for (const off of this._listeners) off(); }
}

function isTypingTarget(t) {
  return t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
}
