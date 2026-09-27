// Flight input: keyboard (KeyboardEvent.code, layout independent), standard-mapping gamepads and
// touch overrides → the `controls` object the flight model reads every frame.
//
// Keyboard axes are shaped: holding a key ramps the axis smoothly to full deflection, releasing it
// auto-centres (faster), reversing snaps through the centre. Throttle is a lever (R/F ramp it,
// Shift+R/F jump to full/idle). Gamepad: left stick pitch/roll with deadzone + expo, right stick X or
// LB/RB rudder, RT/LT throttle up/down (LT at idle = wheel brakes), A brakes, B gear, X speedbrake,
// Y parking brake, D-pad flaps, Back lights, right stick Y trim.
// Touch UIs call setAxisOverride(axis, value|null) and trigger(action).

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

const B = (keys, en, tr, group) => Object.freeze({ keys, label: Object.freeze({ tr, en }), group });

/** Keyboard bindings for the help screen. */
export const BINDINGS = Object.freeze([
  B(['KeyW', 'ArrowUp'], 'Nose down', 'Burun aşağı', 'flight'),
  B(['KeyS', 'ArrowDown'], 'Nose up', 'Burun yukarı', 'flight'),
  B(['KeyA', 'ArrowLeft'], 'Roll left', 'Sola yatış', 'flight'),
  B(['KeyD', 'ArrowRight'], 'Roll right', 'Sağa yatış', 'flight'),
  B(['KeyQ'], 'Rudder / nosewheel left', 'Dümen / burun tekeri sola', 'flight'),
  B(['KeyE'], 'Rudder / nosewheel right', 'Dümen / burun tekeri sağa', 'flight'),
  B(['KeyR'], 'Throttle up (hold)', 'Gazı artır (basılı tut)', 'engine'),
  B(['KeyF'], 'Throttle down (hold)', 'Gazı azalt (basılı tut)', 'engine'),
  B(['Shift+KeyR'], 'Full throttle (afterburner on the Hornet)', 'Tam gaz (Hornet’te art yakıcı)', 'engine'),
  B(['Shift+KeyF'], 'Throttle idle', 'Gaz rölantide', 'engine'),
  B(['BracketRight', 'KeyX'], 'Flaps down one notch', 'Flapları bir kademe indir', 'systems'),
  B(['BracketLeft', 'KeyZ'], 'Flaps up one notch', 'Flapları bir kademe topla', 'systems'),
  B(['KeyG'], 'Landing gear up / down', 'İniş takımını topla / indir', 'systems'),
  B(['KeyB'], 'Speedbrake (jets)', 'Hava freni (jetler)', 'systems'),
  B(['PageUp'], 'Pitch trim nose down', 'Yunuslama trimi: burun aşağı', 'systems'),
  B(['PageDown'], 'Pitch trim nose up', 'Yunuslama trimi: burun yukarı', 'systems'),
  B(['KeyL'], 'Lights on / off', 'Işıkları aç / kapat', 'systems'),
  B(['Space'], 'Wheel brakes (hold)', 'Tekerlek frenleri (basılı tut)', 'ground'),
  B(['Period'], 'Parking brake', 'Park freni', 'ground'),
]);

/** Titles of the binding groups. */
export const BINDING_GROUPS = Object.freeze({
  flight: Object.freeze({ tr: 'Uçuş kumandaları', en: 'Flight controls' }),
  engine: Object.freeze({ tr: 'Motor', en: 'Engine' }),
  systems: Object.freeze({ tr: 'Sistemler', en: 'Systems' }),
  ground: Object.freeze({ tr: 'Yerde', en: 'On the ground' }),
});

/** Gamepad (standard mapping) bindings for the help screen. */
export const GAMEPAD_BINDINGS = Object.freeze([
  { control: 'LS', label: { tr: 'Yunuslama / yatış', en: 'Pitch / roll' } },
  { control: 'RS ↔ · LB / RB', label: { tr: 'Dümen / burun tekeri', en: 'Rudder / nosewheel' } },
  { control: 'RS ↕', label: { tr: 'Yunuslama trimi', en: 'Pitch trim' } },
  { control: 'RT / LT', label: { tr: 'Gaz artır / azalt (rölantide LT = fren)', en: 'Throttle up / down (LT at idle = brakes)' } },
  { control: 'A', label: { tr: 'Tekerlek frenleri', en: 'Wheel brakes' } },
  { control: 'B', label: { tr: 'İniş takımı', en: 'Landing gear' } },
  { control: 'X', label: { tr: 'Hava freni', en: 'Speedbrake' } },
  { control: 'Y', label: { tr: 'Park freni', en: 'Parking brake' } },
  { control: 'D-pad ↑ / ↓', label: { tr: 'Flap topla / indir', en: 'Flaps up / down' } },
  { control: 'Back', label: { tr: 'Işıklar', en: 'Lights' } },
]);

const PREVENT = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'PageUp', 'PageDown']);

function isTyping(t) {
  if (!t) return false;
  const tag = t.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || t.isContentEditable === true;
}

/** Moves an axis toward its target: `rate` while pushing, `back` when centring or reversing. */
function ramp(v, target, dt, rate, back) {
  if (target === 0) {
    const s = back * dt;
    return v > s ? v - s : v < -s ? v + s : 0;
  }
  const r = v === 0 || Math.sign(v) === Math.sign(target) ? rate : back + rate;
  const d = target - v;
  const s = r * dt;
  return d > s ? v + s : d < -s ? v - s : target;
}

const deadzone = (v, d) => (Math.abs(v) < d ? 0 : (Math.sign(v) * (Math.abs(v) - d)) / (1 - d));
const expo = (v) => v * (0.35 + 0.65 * v * v);

/**
 * @param {object} ctx engine context (reads ctx.settings.invertPitch, ctx.aircraft.{config,state})
 */
export function createInput(ctx) {
  const controls = {
    pitch: 0, roll: 0, yaw: 0, throttle: 0, brake: 0,
    flapsDetent: 0, gearDown: true, parkingBrake: false, speedbrake: 0, lightsOn: true, trim: 0,
  };
  const held = new Set();
  const overrides = { pitch: null, roll: null, yaw: null, throttle: null, brake: null };
  const kb = { pitch: 0, roll: 0, yaw: 0, brake: 0 };
  const pad = { pitch: 0, roll: 0, yaw: 0, up: 0, down: 0, brake: 0, trim: 0, active: false };
  const prevButtons = new Uint8Array(20);
  let shift = false;
  let pendingGear = false;

  const detents = () => ctx?.aircraft?.config?.flapDetents?.length ?? 4;

  function trigger(action) {
    const st = ctx?.aircraft?.state;
    switch (action) {
      case 'gearToggle':
        controls.gearDown = !(st ? st.gearDown : controls.gearDown);
        pendingGear = true;
        break;
      case 'flapsDown':
        controls.flapsDetent = clamp(Math.round(controls.flapsDetent) + 1, 0, detents() - 1);
        break;
      case 'flapsUp':
        controls.flapsDetent = clamp(Math.round(controls.flapsDetent) - 1, 0, detents() - 1);
        break;
      case 'parkingBrake':
        controls.parkingBrake = !controls.parkingBrake;
        break;
      case 'lights':
        controls.lightsOn = !controls.lightsOn;
        break;
      case 'speedbrake':
        controls.speedbrake = controls.speedbrake > 0.5 ? 0 : 1;
        break;
      case 'throttleFull':
        controls.throttle = 1;
        break;
      case 'throttleIdle':
        controls.throttle = 0;
        break;
      default:
        break;
    }
  }

  function key(code, down, opts = {}) {
    shift = !!opts.shiftKey;
    if (!down) {
      held.delete(code);
      return;
    }
    const first = !held.has(code) && !opts.repeat;
    held.add(code);
    if (!first) return;
    switch (code) {
      case 'KeyG': trigger('gearToggle'); break;
      case 'BracketRight': case 'KeyX': trigger('flapsDown'); break;
      case 'BracketLeft': case 'KeyZ': trigger('flapsUp'); break;
      case 'Period': trigger('parkingBrake'); break;
      case 'KeyB': trigger('speedbrake'); break;
      case 'KeyL': trigger('lights'); break;
      case 'KeyR': if (shift) trigger('throttleFull'); break;
      case 'KeyF': if (shift) trigger('throttleIdle'); break;
      default: break;
    }
  }

  const onKeyDown = (e) => {
    if (isTyping(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
    if (PREVENT.has(e.code)) e.preventDefault?.();
    key(e.code, true, e);
  };
  const onKeyUp = (e) => key(e.code, false, e);
  const onBlur = () => held.clear();
  if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
  }

  const isHeld = (a, b) => held.has(a) || (b !== undefined && held.has(b));

  function pollGamepad() {
    pad.active = false;
    const pads = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : null;
    if (!pads) return;
    let gp = null;
    for (const p of pads) {
      if (p && p.connected && p.axes.length >= 2) {
        gp = p;
        break;
      }
    }
    if (!gp) return;
    pad.active = true;
    const ax = gp.axes;
    const btn = (i) => (gp.buttons[i] ? gp.buttons[i].value ?? (gp.buttons[i].pressed ? 1 : 0) : 0);
    pad.roll = expo(deadzone(ax[0] ?? 0, 0.12));
    pad.pitch = expo(deadzone(ax[1] ?? 0, 0.12));
    pad.yaw = clamp(deadzone(ax[2] ?? 0, 0.15) + btn(5) - btn(4), -1, 1);
    pad.trim = deadzone(ax[3] ?? 0, 0.5);
    pad.up = deadzone(btn(7), 0.05);
    pad.down = deadzone(btn(6), 0.05);
    pad.brake = btn(0) > 0.5 ? 1 : controls.throttle <= 0.001 ? pad.down : 0;
    const edges = [
      [1, 'gearToggle'], [2, 'speedbrake'], [3, 'parkingBrake'], [8, 'lights'], [12, 'flapsUp'], [13, 'flapsDown'],
    ];
    for (const [i, action] of edges) {
      const on = gp.buttons[i]?.pressed ? 1 : 0;
      if (on && !prevButtons[i]) trigger(action);
      prevButtons[i] = on;
    }
  }

  /** Reads devices and writes `controls` (call once per unpaused frame, before the sim). */
  function update(dt) {
    const d = clamp(dt || 0, 0, 0.1);
    pollGamepad();
    const inv = ctx?.settings?.invertPitch ? -1 : 1;
    const pT = ((isHeld('ArrowDown', 'KeyS') ? 1 : 0) - (isHeld('ArrowUp', 'KeyW') ? 1 : 0)) * inv;
    const rT = (isHeld('ArrowRight', 'KeyD') ? 1 : 0) - (isHeld('ArrowLeft', 'KeyA') ? 1 : 0);
    const yT = (isHeld('KeyE') ? 1 : 0) - (isHeld('KeyQ') ? 1 : 0);
    kb.pitch = ramp(kb.pitch, pT, d, 2.5, 5);
    kb.roll = ramp(kb.roll, rT, d, 3, 6);
    kb.yaw = ramp(kb.yaw, yT, d, 2.5, 5);
    kb.brake = ramp(kb.brake, isHeld('Space') ? 1 : 0, d, 5, 8);

    const padPitch = pad.active ? pad.pitch * inv : 0;
    controls.pitch = overrides.pitch ?? clamp(kb.pitch + padPitch, -1, 1);
    controls.roll = overrides.roll ?? clamp(kb.roll + (pad.active ? pad.roll : 0), -1, 1);
    controls.yaw = overrides.yaw ?? clamp(kb.yaw + (pad.active ? pad.yaw : 0), -1, 1);
    controls.brake = overrides.brake ?? Math.max(kb.brake, pad.active ? pad.brake : 0);

    if (overrides.throttle != null) controls.throttle = clamp(overrides.throttle, 0, 1);
    else {
      let rate = 0;
      if (!shift && held.has('KeyR')) rate += 0.5;
      if (!shift && held.has('KeyF')) rate -= 0.5;
      if (pad.active) rate += 0.6 * (pad.up - (controls.throttle > 0.001 ? pad.down : 0));
      controls.throttle = clamp(controls.throttle + rate * d, 0, 1);
    }
    const trimKeys = (isHeld('PageDown') ? 1 : 0) - (isHeld('PageUp') ? 1 : 0);
    controls.trim = clamp(trimKeys + (pad.active ? pad.trim : 0), -1, 1);

    const st = ctx?.aircraft?.state;
    if (pendingGear) pendingGear = false;
    else if (st) controls.gearDown = st.gearDown; // the sim may refuse (weight-on-wheels interlock)
    controls.flapsDetent = clamp(Math.round(controls.flapsDetent), 0, detents() - 1);
    return controls;
  }

  /** Syncs the discrete controls to a freshly reset aircraft state and centres the axes. */
  function reset(state) {
    kb.pitch = kb.roll = kb.yaw = kb.brake = 0;
    controls.pitch = controls.roll = controls.yaw = controls.brake = controls.trim = 0;
    overrides.throttle = null;
    pendingGear = false;
    if (!state) return;
    controls.throttle = state.throttle ?? 0;
    controls.flapsDetent = state.flapsDetent ?? 0;
    controls.gearDown = state.gearDown ?? true;
    controls.parkingBrake = !!state.parkingBrake;
    controls.speedbrake = state.speedbrake ?? 0;
    controls.lightsOn = state.lightsOn ?? true;
  }

  /** Touch UI: force an axis to a value (−1..1; throttle/brake 0..1), or null to release it. */
  function setAxisOverride(axis, value) {
    if (!(axis in overrides)) return;
    overrides[axis] = value == null || !Number.isFinite(value) ? null : value;
  }

  function dispose() {
    if (typeof window !== 'undefined' && window.removeEventListener) {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    }
  }

  return {
    controls,
    bindings: BINDINGS,
    groups: BINDING_GROUPS,
    gamepadBindings: GAMEPAD_BINDINGS,
    update,
    reset,
    setAxisOverride,
    trigger,
    dispose,
    /** true while a gamepad is being read */
    get gamepadActive() {
      return pad.active;
    },
    /** For tests: simulate a key (KeyboardEvent.code). */
    _key: key,
  };
}
