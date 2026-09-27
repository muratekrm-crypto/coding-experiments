// On-screen controls for touch devices: virtual joystick (pitch/roll), throttle slider and
// buttons (gear, flaps ±, brake, camera, pause, map). Drives ctx.input via setAxisOverride /
// trigger; falls back to synthetic key events when the input API lacks them.
import { h, svg } from './dom.js';
import { ICON } from './catalog.js';
import { clamp } from './units.js';

function sendKey(code, type = 'tap') {
  const key = code.startsWith('Key') ? code.slice(3).toLowerCase() : code;
  const fire = (t) => document.body.dispatchEvent(new KeyboardEvent(t, { code, key, bubbles: true, cancelable: true }));
  if (type === 'tap' || type === 'down') fire('keydown');
  if (type === 'tap') setTimeout(() => fire('keyup'), 60);
  if (type === 'up') fire('keyup');
}

export function createTouchControls(ctx, { layer, t, onPause, onMap }) {
  const input = () => ctx.input;
  const axis = (name, v) => {
    if (input()?.setAxisOverride) input().setAxisOverride(name, v);
    else if (input()?.controls && v !== null) input().controls[name] = v; // best effort
  };
  const trigger = (action, fallbackCode) => {
    if (input()?.trigger) input().trigger(action);
    else sendKey(fallbackCode);
  };

  // joystick
  const knob = h('div.sfui-joy-knob');
  const joy = h('div.sfui-joy', { 'aria-label': 'stick' }, knob);
  let joyId = null;
  const joyMove = (e) => {
    const r = joy.getBoundingClientRect();
    const R = r.width / 2 - 20;
    let dx = e.clientX - (r.left + r.width / 2);
    let dy = e.clientY - (r.top + r.height / 2);
    const len = Math.hypot(dx, dy);
    if (len > R) {
      dx *= R / len;
      dy *= R / len;
    }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    // expo curve for finer control near centre
    const ex = (v) => Math.sign(v) * Math.pow(Math.abs(v), 1.6);
    const inv = ctx.settings.invertPitch ? -1 : 1;
    axis('roll', clamp(ex(dx / R), -1, 1));
    axis('pitch', clamp(ex(dy / R) * inv, -1, 1)); // pull back (down) = nose up
  };
  joy.addEventListener('pointerdown', (e) => {
    joyId = e.pointerId;
    joy.setPointerCapture(e.pointerId);
    joyMove(e);
  });
  joy.addEventListener('pointermove', (e) => e.pointerId === joyId && joyMove(e));
  const joyEnd = (e) => {
    if (e.pointerId !== joyId) return;
    joyId = null;
    knob.style.transform = '';
    axis('roll', null);
    axis('pitch', null);
  };
  joy.addEventListener('pointerup', joyEnd);
  joy.addEventListener('pointercancel', joyEnd);

  // throttle
  const fill = h('div.sfui-thr-fill');
  const handle = h('div.sfui-thr-handle', '0');
  const thr = h('div.sfui-thr', h('div.sfui-thr-label', 'THR'), fill, handle);
  let thrActive = null;
  let thrValue = 0;
  const showThr = (v) => {
    const pct = Math.round(v * 100);
    fill.style.height = `${pct}%`;
    handle.style.bottom = `calc(${clamp(v, 0.07, 0.93) * 100}%)`;
    handle.textContent = String(pct);
  };
  const thrMove = (e) => {
    const r = thr.getBoundingClientRect();
    thrValue = clamp(1 - (e.clientY - r.top - 14) / (r.height - 28), 0, 1);
    axis('throttle', thrValue);
    showThr(thrValue);
  };
  thr.addEventListener('pointerdown', (e) => {
    thrActive = e.pointerId;
    thr.setPointerCapture(e.pointerId);
    thrMove(e);
  });
  thr.addEventListener('pointermove', (e) => e.pointerId === thrActive && thrMove(e));
  const thrEnd = (e) => {
    if (e.pointerId !== thrActive) return;
    thrActive = null;
    // the flight input keeps the lever where we left it; hand the axis back so keys/gamepad work too
    if (input()?.setAxisOverride) input().setAxisOverride('throttle', null);
  };
  thr.addEventListener('pointerup', thrEnd);
  thr.addEventListener('pointercancel', thrEnd);

  // buttons
  const btn = (label, onDown, onUp) => {
    const b = h('button.sfui-tbtn', { type: 'button' }, typeof label === 'string' && label.startsWith('<svg') ? svg(label) : label);
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      b.setPointerCapture?.(e.pointerId);
      b.classList.add('on');
      onDown?.();
    });
    const up = () => {
      b.classList.remove('on');
      onUp?.();
    };
    b.addEventListener('pointerup', up);
    b.addEventListener('pointercancel', up);
    return b;
  };
  const gearBtn = btn('GEAR', () => trigger('gearToggle', 'KeyG'));
  const flapUp = btn('FLAP−', () => trigger('flapsUp', 'BracketLeft'));
  const flapDn = btn('FLAP+', () => trigger('flapsDown', 'BracketRight'));
  const brake = btn('BRK', () => axis('brake', 1), () => axis('brake', null));
  const cam = btn(ICON.camera, () => sendKey('KeyC'));
  const park = btn('PARK', () => trigger('parkingBrake', 'Period'));
  const btns = h('div.sfui-tbtns', gearBtn, cam, flapUp, flapDn, brake, park);

  const pauseBtn = btn(ICON.pause, () => onPause());
  const mapBtn = btn(ICON.map, () => onMap());
  const top = h('div.sfui-ttop', pauseBtn, mapBtn);

  const root = h('div.sfui-touch.sfui-hidden', joy, thr, btns, top);
  layer.appendChild(root);

  let visible = false;
  let acc = 0;
  return {
    get visible() {
      return visible;
    },
    setVisible(v) {
      visible = v;
      root.classList.toggle('sfui-hidden', !v);
      if (!v && joyId !== null) {
        joyId = null;
        knob.style.transform = '';
        axis('roll', null);
        axis('pitch', null);
      }
    },
    /** position the pause/map buttons: {top, left} or {bottom, center: true} */
    layout(pos = {}) {
      Object.assign(top.style, { top: '', left: '', bottom: '', transform: '' });
      if (pos.center) {
        top.style.left = '50%';
        top.style.transform = 'translateX(-50%)';
      } else top.style.left = `${Math.round(pos.left ?? 12)}px`;
      if (pos.bottom != null) {
        top.style.top = 'auto';
        top.style.bottom = `${Math.round(pos.bottom)}px`;
      } else top.style.top = `${Math.round(pos.top ?? 12)}px`;
    },
    update(dt) {
      if (!visible) return;
      acc += dt;
      if (acc < 0.1) return;
      acc = 0;
      const s = ctx.aircraft?.state;
      if (!s) return;
      if (thrActive === null) showThr(s.throttle ?? thrValue);
      const pos = s.gearPosition ?? (s.gearDown ? 1 : 0);
      gearBtn.classList.toggle('gear-down', pos >= 0.99);
      gearBtn.classList.toggle('gear-transit', pos > 0.01 && pos < 0.99);
      park.classList.toggle('on', !!s.parkingBrake);
    },
    reset() {
      thrValue = 0;
      axis('throttle', null);
    },
  };
}
