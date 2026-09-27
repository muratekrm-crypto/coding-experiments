// Touch controls (coarse pointers): virtual stick (pitch/roll via ctx.input.setAxisOverride),
// throttle lever, gear / flaps / brake / speedbrake buttons, camera / map / menu buttons.
// Laid out for phone portrait and landscape (and tablets); multi-touch via pointer capture.
import { h, setClass, clamp } from './dom.js';
import { t } from './i18n.js';
import { icon } from './art.js';

const CAMERA_CYCLE = ['chase', 'cockpit', 'orbit', 'tower', 'flyby'];
// throttle lever travel: keep the label (top) and the value (bottom) readable at any setting
const THR_TOP = 30;
const THR_BOTTOM = 30;

/**
 * @param {object} ctx
 * @param {{ root:HTMLElement, onMap():void, onPause():void, info:()=>object }} deps
 */
export function createTouchControls(ctx, deps) {
  const el = h('div', { class: 'sf-touch sf-hidden' });
  const input = () => ctx.input;
  const override = (axis, v) => input()?.setAxisOverride?.(axis, v);
  const trigger = (action) => input()?.trigger?.(action);

  // ---- stick ----------------------------------------------------------------------------------
  const knob = h('div', { class: 'sf-knob' });
  const stick = h('div', { class: 'sf-stick', role: 'application', 'aria-label': t('touch.stick') }, knob);
  let stickId = null;
  const stickMove = (e) => {
    const r = stick.getBoundingClientRect();
    const R = r.width / 2;
    let dx = (e.clientX - (r.left + R)) / (R * 0.78);
    let dy = (e.clientY - (r.top + R)) / (R * 0.78);
    const m = Math.hypot(dx, dy);
    if (m > 1) {
      dx /= m;
      dy /= m;
    }
    knob.style.transform = `translate(${(dx * R * 0.62).toFixed(1)}px, ${(dy * R * 0.62).toFixed(1)}px)`;
    // gentle expo curve for fine control around the centre
    const expo = (v) => Math.sign(v) * (0.35 * Math.abs(v) + 0.65 * v * v);
    // stick forward (up on screen) = nose down, like a real control column
    const pitch = ctx.settings.invertPitch ? -expo(dy) : expo(dy);
    override('pitch', clamp(pitch, -1, 1));
    override('roll', clamp(expo(dx), -1, 1));
  };
  stick.addEventListener('pointerdown', (e) => {
    if (stickId != null) return;
    stickId = e.pointerId;
    stick.setPointerCapture(e.pointerId);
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
    override('pitch', null);
    override('roll', null);
  };
  stick.addEventListener('pointerup', stickEnd);
  stick.addEventListener('pointercancel', stickEnd);

  // ---- throttle ---------------------------------------------------------------------------------
  const fill = h('div', { class: 'sf-throttle-fill' });
  const handle = h('div', { class: 'sf-throttle-handle' });
  const tLabel = h('div', { class: 'sf-throttle-label' });
  const tVal = h('div', { class: 'sf-throttle-val' });
  const throttle = h('div', { class: 'sf-throttle', role: 'slider', 'aria-valuemin': '0', 'aria-valuemax': '100' }, fill, handle, tLabel, tVal);
  let thrId = null;
  let thrOverride = null;
  const thrMove = (e) => {
    const r = throttle.getBoundingClientRect();
    const v = clamp(1 - (e.clientY - r.top - THR_TOP) / (r.height - THR_TOP - THR_BOTTOM), 0, 1);
    thrOverride = Math.round(v * 50) / 50;
    override('throttle', thrOverride);
  };
  throttle.addEventListener('pointerdown', (e) => {
    thrId = e.pointerId;
    throttle.setPointerCapture(e.pointerId);
    thrMove(e);
    e.preventDefault();
  });
  throttle.addEventListener('pointermove', (e) => {
    if (e.pointerId === thrId) thrMove(e);
  });
  const thrEnd = (e) => {
    if (e.pointerId === thrId) thrId = null;
  };
  throttle.addEventListener('pointerup', thrEnd);
  throttle.addEventListener('pointercancel', thrEnd);

  // ---- buttons -----------------------------------------------------------------------------------
  const buttons = {};
  const button = (id, ic, labelKey, onDown, onUp, cls = '') => {
    const b = h('button', { type: 'button', class: `sf-tbtn ${cls}`, 'aria-label': t(labelKey) }, icon(ic), h('span', null, t(labelKey)));
    b.dataset.label = labelKey;
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      b.setPointerCapture(e.pointerId);
      b.classList.add('pressed');
      onDown?.();
    });
    const up = () => {
      b.classList.remove('pressed');
      onUp?.();
    };
    b.addEventListener('pointerup', up);
    b.addEventListener('pointercancel', up);
    // keyboard / assistive tech activation
    b.addEventListener('click', (e) => {
      if (e.detail === 0) {
        onDown?.();
        onUp?.();
      }
    });
    buttons[id] = b;
    return b;
  };
  const leftCol = h(
    'div',
    { class: 'sf-tbtns' },
    button('gear', 'gear', 'touch.gear', () => trigger('gearToggle')),
    button('flapsDown', 'flapsDown', 'touch.flapsDown', () => trigger('flapsDown')),
    button('flapsUp', 'flapsUp', 'touch.flapsUp', () => trigger('flapsUp')),
    button('brake', 'brake', 'touch.brake', () => override('brake', 1), () => override('brake', null)),
    button('speedbrake', 'speedbrake', 'touch.speedbrake', () => trigger('speedbrake')),
  );
  const topRow = h(
    'div',
    { class: 'sf-tbtns' },
    button('menu', 'pause', 'touch.menu', null, () => deps.onPause(), 'small'),
    button('map', 'map', 'touch.map', null, () => deps.onMap(), 'small'),
    button('camera', 'camera', 'touch.camera', null, () => cycleCamera(), 'small'),
  );
  el.append(throttle, leftCol, stick, topRow);
  deps.root.appendChild(el);

  function cycleCamera() {
    const i = CAMERA_CYCLE.indexOf(ctx.cameraMode);
    ctx.bus.emit('camera:set', { mode: CAMERA_CYCLE[(i + 1) % CAMERA_CYCLE.length] });
  }

  function renderText() {
    tLabel.textContent = t('touch.throttleShort');
    throttle.setAttribute('aria-label', t('touch.throttle'));
    for (const b of Object.values(buttons)) {
      b.setAttribute('aria-label', t(b.dataset.label));
      const span = b.querySelector('span');
      if (span) span.textContent = t(b.dataset.label);
    }
    stick.setAttribute('aria-label', t('touch.stick'));
  }

  /** Positions everything for the viewport; L = HUD layout. */
  function layout(L) {
    const W = window.innerWidth;
    const H = window.innerHeight;
    const portrait = H > W;
    const stickSize = clamp(Math.min(W, H) * 0.4, 132, 176);
    Object.assign(stick.style, { width: `${stickSize}px`, height: `${stickSize}px`, right: 'max(18px, env(safe-area-inset-right))', bottom: 'max(22px, env(safe-area-inset-bottom))' });
    const thrH = clamp(H * (portrait ? 0.24 : 0.46), 150, 230);
    Object.assign(throttle.style, { height: `${thrH}px`, left: 'max(16px, env(safe-area-inset-left))', bottom: 'max(22px, env(safe-area-inset-bottom))' });
    if (portrait) {
      // 2 × 2 (+1) grid between the throttle and the stick
      Object.assign(leftCol.style, { left: '92px', bottom: 'max(22px, env(safe-area-inset-bottom))', gridTemplateColumns: 'repeat(2, 54px)', top: 'auto', right: 'auto' });
    } else {
      Object.assign(leftCol.style, { left: '92px', bottom: 'max(22px, env(safe-area-inset-bottom))', gridTemplateColumns: 'repeat(2, 54px)', top: 'auto', right: 'auto' });
    }
    // small buttons: position decided by the HUD layout (below the strip in portrait, top-right otherwise)
    const b = L?.buttons ?? { top: 10, right: 12 };
    Object.assign(topRow.style, { top: `${b.top}px`, right: `${b.right}px`, left: 'auto', bottom: 'auto', gridAutoFlow: 'column' });
  }

  let shown = false;
  return {
    el,
    get shown() {
      return shown;
    },
    show(on) {
      shown = !!on;
      setClass(el, 'sf-hidden', !shown);
      if (!shown) {
        override('pitch', null);
        override('roll', null);
        override('brake', null);
      }
    },
    layout,
    renderText,
    /** Respawn: hand the throttle back to the spawn state until the lever is touched again. */
    reset() {
      thrOverride = null;
      override('throttle', null);
    },
    update() {
      if (!shown) return;
      const s = ctx.aircraft?.state;
      const info = deps.info();
      const thr = thrOverride ?? s?.throttle ?? ctx.input?.controls?.throttle ?? 0;
      const travel = throttle.clientHeight - THR_TOP - THR_BOTTOM;
      const hy = THR_TOP + (1 - thr) * travel;
      handle.style.top = `${hy.toFixed(1)}px`;
      fill.style.height = `${Math.max(0, throttle.clientHeight - hy).toFixed(1)}px`;
      const txt = `${Math.round(thr * 100)}`;
      if (tVal.textContent !== txt) {
        tVal.textContent = txt;
        throttle.setAttribute('aria-valuenow', txt);
      }
      setClass(buttons.gear, 'on', !!(s?.gearDown ?? true) && info.retractableGear);
      buttons.gear.style.display = info.retractableGear ? '' : 'none';
      buttons.speedbrake.style.display = info.engine === 'jet' ? '' : 'none';
      setClass(buttons.speedbrake, 'on', (s?.speedbrake ?? 0) > 0.05);
      setClass(buttons.brake, 'on', !!s?.parkingBrake);
    },
  };
}
