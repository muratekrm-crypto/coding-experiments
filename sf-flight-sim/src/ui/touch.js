// Touch controls for phones/tablets (portrait + landscape): virtual stick (pitch/roll via
// ctx.input.setAxisOverride), throttle slider, gear / flaps / brake / camera buttons, pause + map.
import { h } from './dom.js';
import { ICON } from './icons.js';
import { touchControlsLayout } from './hud-layout.js';

const CAMERA_CYCLE = ['chase', 'cockpit', 'orbit', 'flyby', 'tower'];
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/** Stick deflection -> control value: small dead zone + mild expo for fine control around centre. */
export function stickCurve(v, dead = 0.06, expo = 0.35) {
  const a = Math.abs(v);
  if (a < dead) return 0;
  const n = (a - dead) / (1 - dead);
  return Math.sign(v) * (n * (1 - expo) + n * n * n * expo);
}

export function createTouch(ui) {
  const { ctx, t } = ui;
  const input = () => ctx.input;
  const override = (axis, v) => {
    try {
      input()?.setAxisOverride?.(axis, v);
    } catch {
      /* input not ready */
    }
  };
  const trigger = (a) => {
    try {
      input()?.trigger?.(a);
    } catch {
      /* ignore */
    }
  };

  // --- stick ----------------------------------------------------------------------------------
  const knob = h('div', { class: 'sfui-knob' });
  const stick = h('div', { class: 'tc sfui-stick', role: 'slider', 'aria-label': t('touch.stick') }, knob);
  let stickId = null;
  const R = 50;
  function stickMove(e) {
    const r = stick.getBoundingClientRect();
    let dx = e.clientX - (r.left + r.width / 2);
    let dy = e.clientY - (r.top + r.height / 2);
    const d = Math.hypot(dx, dy);
    if (d > R) {
      dx *= R / d;
      dy *= R / d;
    }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    const x = stickCurve(dx / R);
    let y = stickCurve(dy / R); // stick pulled down (towards you) = nose up = +pitch
    if (ui.settings.invertPitch) y = -y;
    override('roll', x);
    override('pitch', y);
  }
  stick.addEventListener('pointerdown', (e) => {
    stickId = e.pointerId;
    stick.setPointerCapture?.(e.pointerId);
    stickMove(e);
    e.preventDefault();
  });
  stick.addEventListener('pointermove', (e) => {
    if (e.pointerId === stickId) stickMove(e);
  });
  const stickEnd = (e) => {
    if (e.pointerId !== stickId) return;
    stickId = null;
    knob.style.transform = '';
    override('roll', null);
    override('pitch', null);
  };
  stick.addEventListener('pointerup', stickEnd);
  stick.addEventListener('pointercancel', stickEnd);

  // --- throttle -------------------------------------------------------------------------------
  const fill = h('div', { class: 'fill' });
  const hdl = h('div', { class: 'hdl' });
  const pct = h('div', { class: 'pct' }, '0%');
  const thr = h('div', { class: 'tc sfui-thr', role: 'slider', 'aria-label': t('touch.throttle'), 'aria-valuemin': '0', 'aria-valuemax': '100' }, fill, hdl, pct);
  let thrId = null;
  let thrValue = null; // null = follow the aircraft (keyboard / spawn)
  let painted = -1; // last painted value in 0.1 % steps: the DOM is only touched when it changes
  function thrMove(e) {
    const r = thr.getBoundingClientRect();
    const v = clamp(1 - (e.clientY - r.top - 12) / (r.height - 24), 0, 1);
    thrValue = v < 0.03 ? 0 : v > 0.97 ? 1 : v;
    override('throttle', thrValue);
    paintThrottle(thrValue);
  }
  function paintThrottle(v) {
    const k = Math.round(v * 1000);
    if (k === painted) return;
    painted = k;
    const H = 168 - 24;
    hdl.style.top = `${12 + (1 - v) * H}px`;
    fill.style.height = `${Math.max(0, v * (168 - 12))}px`;
    pct.textContent = `${Math.round(v * 100)}%`;
    thr.setAttribute('aria-valuenow', String(Math.round(v * 100)));
  }
  thr.addEventListener('pointerdown', (e) => {
    thrId = e.pointerId;
    thr.setPointerCapture?.(e.pointerId);
    thrMove(e);
    e.preventDefault();
  });
  thr.addEventListener('pointermove', (e) => {
    if (e.pointerId === thrId) thrMove(e);
  });
  const thrEnd = (e) => {
    if (e.pointerId === thrId) thrId = null;
  };
  thr.addEventListener('pointerup', thrEnd);
  thr.addEventListener('pointercancel', thrEnd);

  // --- buttons ---------------------------------------------------------------------------------
  const tbtn = (icon, cls = '') => h('button', { type: 'button', class: `tc sfui-tbtn ${cls}`, html: icon });
  const bGear = tbtn(ICON.gear);
  const bFU = tbtn(ICON.flapsUp);
  const bFD = tbtn(ICON.flapsDown);
  const bBrake = tbtn(ICON.brake, 'wide');
  const bCam = tbtn(ICON.camera);
  const bPause = tbtn(ICON.pause, 'small');
  const bMap = tbtn(ICON.map, 'small');
  // [button, label key, short label key | null] — (re)applied on language changes
  const LABELS = [
    [bGear, 'touch.gear', 'touch.gearShort'],
    [bFU, 'touch.flapsUp', 'touch.flapsUpShort'],
    [bFD, 'touch.flapsDown', 'touch.flapsDownShort'],
    [bBrake, 'touch.brake', 'touch.brakeShort'],
    [bCam, 'touch.camera', 'touch.cameraShort'],
    [bPause, 'touch.pause', null],
    [bMap, 'touch.map', null],
  ];
  function refreshText() {
    for (const [b, key, short] of LABELS) {
      const label = ui.t(key);
      b.setAttribute('aria-label', label);
      b.title = label;
      if (short) {
        let span = b.querySelector('span');
        if (!span) b.append((span = h('span')));
        span.textContent = ui.t(short);
      }
    }
    stick.setAttribute('aria-label', ui.t('touch.stick'));
    thr.setAttribute('aria-label', ui.t('touch.throttle'));
  }
  refreshText();
  bGear.addEventListener('click', () => trigger('gearToggle'));
  bFU.addEventListener('click', () => trigger('flapsUp'));
  bFD.addEventListener('click', () => trigger('flapsDown'));
  bCam.addEventListener('click', () => {
    const cur = ctx.cameraMode ?? 'chase';
    const next = CAMERA_CYCLE[(CAMERA_CYCLE.indexOf(cur) + 1) % CAMERA_CYCLE.length];
    ctx.bus.emit('camera:set', { mode: next });
  });
  bBrake.addEventListener('pointerdown', (e) => {
    bBrake.setPointerCapture?.(e.pointerId);
    bBrake.classList.add('on');
    override('brake', 1);
  });
  const brakeEnd = () => {
    bBrake.classList.remove('on');
    override('brake', null);
  };
  bBrake.addEventListener('pointerup', brakeEnd);
  bBrake.addEventListener('pointercancel', brakeEnd);
  bPause.addEventListener('click', () => ui.pause());
  bMap.addEventListener('click', () => ui.toggleMap());

  let gearShown = null;
  let gearOn = null;
  const root = h('div', { class: 'sfui-touch' }, stick, thr, bFU, bFD, bGear, bCam, bBrake, bPause, bMap);

  function place(el, x, y) {
    el.style.left = `${Math.round(x)}px`;
    el.style.top = `${Math.round(y)}px`;
  }

  return {
    el: root,
    /**
     * Lays the controls out for the viewport (portrait / landscape): the flight controls from
     * touchControlsLayout(), the pause + map buttons where the HUD layout reserved room for them.
     */
    layout(W, H, L, safe = { l: 0, r: 0, b: 0, t: 0 }) {
      const btns = [bFU, bFD];
      if (ctx.aircraft?.config?.retractableGear) btns.push(bGear);
      btns.push(bCam);
      const c = touchControlsLayout(W, H, safe, btns.length);
      place(stick, c.stick.x, c.stick.y);
      place(thr, c.throttle.x, c.throttle.y);
      btns.forEach((b, i) => place(b, c.buttons[i].x, c.buttons[i].y));
      place(bBrake, c.brake.x, c.brake.y);
      bBrake.style.width = `${c.brake.w}px`;
      const B = L?.buttons;
      if (B) {
        place(bPause, B.pause.x, B.pause.y);
        place(bMap, B.map.x, B.map.y);
      } else {
        place(bPause, W - 14 - safe.r - 44, 14 + safe.t);
        place(bMap, W - 14 - safe.r - 96, 14 + safe.t);
      }
    },
    refreshText,
    update() {
      const s = ctx.aircraft?.state;
      if (thrValue == null) paintThrottle(s?.throttle ?? 0);
      const retract = !!ctx.aircraft?.config?.retractableGear;
      if (retract !== gearShown) {
        gearShown = retract;
        bGear.style.display = retract ? '' : 'none';
        ui.relayout?.(true);
      }
      const down = retract && (s?.gearPosition ?? 1) > 0.5;
      if (down !== gearOn) {
        gearOn = down;
        bGear.classList.toggle('on', down);
      }
    },
    /** New aircraft / spawn: hand the throttle back to the aircraft state until touched again. */
    reset() {
      thrValue = null;
      override('throttle', null);
      override('roll', null);
      override('pitch', null);
      override('brake', null);
      knob.style.transform = '';
    },
    setVisible(v) {
      root.style.display = v ? '' : 'none';
    },
  };
}
