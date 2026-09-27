// Keyboard + gamepad + touch/UI input for the flight model (owner: flight agent).
// Writes ctx.input.controls (see CONTRACTS.md). Keys use KeyboardEvent.code so every keyboard
// layout (Turkish-Q, AZERTY, …) gets the same physical keys.
import { setDefaultSettings } from './sim.js';

const AXES = ['pitch', 'roll', 'yaw', 'throttle', 'brake'];

/** Help-screen bindings (labels match the UI's translation table). */
export const BINDINGS = Object.freeze([
  { keys: ['KeyW', 'ArrowUp'], label: 'Pitch down', group: 'Flight controls' },
  { keys: ['KeyS', 'ArrowDown'], label: 'Pitch up', group: 'Flight controls' },
  { keys: ['KeyA', 'ArrowLeft'], label: 'Roll left', group: 'Flight controls' },
  { keys: ['KeyD', 'ArrowRight'], label: 'Roll right', group: 'Flight controls' },
  { keys: ['KeyQ'], label: 'Rudder left', group: 'Flight controls' },
  { keys: ['KeyE'], label: 'Rudder right', group: 'Flight controls' },
  { keys: ['PageUp'], label: 'Trim nose down', group: 'Flight controls' },
  { keys: ['PageDown'], label: 'Trim nose up', group: 'Flight controls' },
  { keys: ['KeyR'], label: 'Throttle up', group: 'Engine & systems' },
  { keys: ['KeyF'], label: 'Throttle down', group: 'Engine & systems' },
  { keys: ['Shift+KeyR'], label: 'Full throttle', group: 'Engine & systems' },
  { keys: ['Shift+KeyF'], label: 'Throttle idle', group: 'Engine & systems' },
  { keys: ['BracketRight', 'KeyX'], label: 'Flaps down', group: 'Engine & systems' },
  { keys: ['BracketLeft', 'KeyZ'], label: 'Flaps up', group: 'Engine & systems' },
  { keys: ['KeyG'], label: 'Gear toggle', group: 'Engine & systems' },
  { keys: ['Space'], label: 'Wheel brakes', group: 'Engine & systems' },
  { keys: ['Period'], label: 'Parking brake', group: 'Engine & systems' },
  { keys: ['KeyL'], label: 'Lights', group: 'Engine & systems' },
]);

/** Gamepad layout (standard mapping), for documentation / help screens. */
export const GAMEPAD_BINDINGS = Object.freeze([
  { control: 'Left stick', label: 'Pitch / roll' },
  { control: 'Right stick X · LB/RB', label: 'Rudder' },
  { control: 'Right stick Y · RT', label: 'Throttle (stick up / RT = more)' },
  { control: 'LT', label: 'Wheel brakes' },
  { control: 'D-pad ←/→', label: 'Flaps up / down' },
  { control: 'D-pad ↑/↓', label: 'Trim nose down / up' },
  { control: 'A', label: 'Gear toggle' },
  { control: 'B', label: 'Parking brake' },
  { control: 'X', label: 'Lights' },
  { control: 'Y', label: 'Full throttle / idle toggle' },
]);

const HANDLED = new Set([
  'KeyW', 'KeyS', 'KeyA', 'KeyD', 'KeyQ', 'KeyE', 'KeyR', 'KeyF', 'KeyX', 'KeyZ', 'KeyG', 'KeyL',
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'BracketLeft', 'BracketRight', 'Space', 'Period',
  'PageUp', 'PageDown',
]);
// keys whose browser default (scrolling) must be suppressed
const PREVENT = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'PageUp', 'PageDown']);

// keyboard ramp rates (per second): rise towards full deflection, return to centre
const RAMP = {
  pitch: { rise: 1.4, fall: 3.2 },
  roll: { rise: 2.2, fall: 3.6 },
  yaw: { rise: 1.8, fall: 3.0 },
};
const DEADZONE = 0.12;

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

function rampTo(cur, target, dt, rise, fall) {
  if (target !== 0 && (cur === 0 || Math.sign(cur) === Math.sign(target)) && Math.abs(target) > Math.abs(cur)) {
    const n = cur + Math.sign(target) * rise * dt;
    return Math.abs(n) > Math.abs(target) ? target : n;
  }
  // returning towards centre (or reversing): faster
  const d = target - cur;
  const s = fall * dt;
  return Math.abs(d) <= s ? target : cur + Math.sign(d) * s;
}

function deadzone(v) {
  const a = Math.abs(v);
  if (!(a > DEADZONE)) return 0;
  return (Math.sign(v) * (a - DEADZONE)) / (1 - DEADZONE);
}

function isTypingTarget(t) {
  if (!t) return false;
  const tag = typeof t.tagName === 'string' ? t.tagName.toUpperCase() : '';
  return tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || t.isContentEditable === true;
}

/**
 * @param {object} ctx engine context (uses ctx.settings, ctx.aircraft)
 * @param {{target?: EventTarget, getGamepads?: () => (Gamepad|null)[]}} [opts] for tests / embedding
 */
export function createInput(ctx = {}, opts = {}) {
  const target = opts.target ?? (typeof window !== 'undefined' ? window : null);
  const getGamepads =
    opts.getGamepads ?? (() => (typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : []));
  if (ctx.settings) setDefaultSettings(ctx.settings);

  const controls = {
    pitch: 0,
    roll: 0,
    yaw: 0,
    throttle: 0,
    brake: 0,
    flapsDetent: 0,
    gearDown: true,
    parkingBrake: false,
    lightsOn: true,
    trim: 0,
  };
  const held = new Set();
  const kb = { pitch: 0, roll: 0, yaw: 0 };
  const overrides = { pitch: null, roll: null, yaw: null, throttle: null, brake: null };
  let throttleLever = 0;
  const padPrev = [];

  const config = () => ctx.aircraft?.config ?? null;
  const aircraftState = () => ctx.aircraft?.state ?? null;

  function flapsCount() {
    return config()?.flapDetents?.length ?? 4;
  }

  const actions = {
    gearToggle() {
      const cfg = config();
      if (cfg && cfg.retractableGear === false) return;
      const st = aircraftState();
      controls.gearDown = !(st ? st.gearDown : controls.gearDown);
    },
    flapsDown() {
      controls.flapsDetent = clamp((controls.flapsDetent | 0) + 1, 0, flapsCount() - 1);
    },
    flapsUp() {
      controls.flapsDetent = clamp((controls.flapsDetent | 0) - 1, 0, flapsCount() - 1);
    },
    parkingBrake() {
      controls.parkingBrake = !controls.parkingBrake;
    },
    lights() {
      controls.lightsOn = !controls.lightsOn;
    },
    throttleFull() {
      throttleLever = 1;
    },
    throttleIdle() {
      throttleLever = 0;
    },
    trimNoseUp() {
      controls.trim = clamp(controls.trim + 0.05, -1, 1);
    },
    trimNoseDown() {
      controls.trim = clamp(controls.trim - 0.05, -1, 1);
    },
    trimReset() {
      controls.trim = 0;
    },
  };

  function onKeyDown(e) {
    if (isTypingTarget(e.target)) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const code = e.code;
    if (!HANDLED.has(code)) return;
    if (PREVENT.has(code) && typeof e.preventDefault === 'function') e.preventDefault();
    if (e.repeat) return;
    switch (code) {
      case 'KeyR':
        if (e.shiftKey) {
          actions.throttleFull();
          return;
        }
        break;
      case 'KeyF':
        if (e.shiftKey) {
          actions.throttleIdle();
          return;
        }
        break;
      case 'BracketRight':
      case 'KeyX':
        actions.flapsDown();
        return;
      case 'BracketLeft':
      case 'KeyZ':
        actions.flapsUp();
        return;
      case 'KeyG':
        actions.gearToggle();
        return;
      case 'Period':
        actions.parkingBrake();
        return;
      case 'KeyL':
        actions.lights();
        return;
      default:
        break;
    }
    held.add(code);
  }

  function onKeyUp(e) {
    held.delete(e.code);
  }

  function clearHeld() {
    held.clear();
  }

  function onVisibility() {
    if (typeof document !== 'undefined' && document.hidden) clearHeld();
  }

  if (target?.addEventListener) {
    target.addEventListener('keydown', onKeyDown);
    target.addEventListener('keyup', onKeyUp);
    target.addEventListener('blur', clearHeld);
    if (typeof document !== 'undefined' && target === (typeof window !== 'undefined' ? window : null)) {
      document.addEventListener('visibilitychange', onVisibility);
    }
  }

  const has = (a, b) => held.has(a) || (b !== undefined && held.has(b));

  // ------------------------------------------------------------------ gamepad
  const pad = { pitch: 0, roll: 0, yaw: 0, throttleRate: 0, brake: 0, active: false };
  function pollGamepad(dt) {
    pad.pitch = pad.roll = pad.yaw = pad.throttleRate = pad.brake = 0;
    pad.active = false;
    let list;
    try {
      list = getGamepads();
    } catch {
      return;
    }
    if (!list) return;
    let gp = null;
    for (let i = 0; i < list.length; i++) {
      const g = list[i];
      if (g && g.connected !== false && g.axes && g.axes.length >= 2) {
        gp = g;
        break;
      }
    }
    if (!gp) return;
    pad.active = true;
    const ax = gp.axes;
    const btn = (i) => {
      const b = gp.buttons?.[i];
      if (!b) return 0;
      return typeof b === 'object' ? (b.value ?? (b.pressed ? 1 : 0)) : +b;
    };
    const pressed = (i) => btn(i) > 0.5;
    pad.roll = deadzone(ax[0] ?? 0);
    pad.pitch = deadzone(ax[1] ?? 0); // stick back (positive) = nose up
    pad.yaw = deadzone(ax[2] ?? 0) || (pressed(5) ? 1 : 0) - (pressed(4) ? 1 : 0);
    pad.throttleRate = -deadzone(ax[3] ?? 0) + btn(7);
    pad.brake = btn(6) > 0.05 ? btn(6) : 0;
    // discrete buttons (edge-triggered)
    const edge = (i, fn) => {
      const p = pressed(i);
      if (p && !padPrev[i]) fn();
      padPrev[i] = p;
    };
    edge(0, actions.gearToggle);
    edge(1, actions.parkingBrake);
    edge(2, actions.lights);
    edge(3, () => (throttleLever > 0.5 ? actions.throttleIdle() : actions.throttleFull()));
    edge(14, actions.flapsUp);
    edge(15, actions.flapsDown);
    if (pressed(12)) controls.trim = clamp(controls.trim - trimRate() * dt, -1, 1);
    if (pressed(13)) controls.trim = clamp(controls.trim + trimRate() * dt, -1, 1);
  }

  function trimRate() {
    return config()?.controls?.trimRate ?? 0.2;
  }

  // ------------------------------------------------------------------ update
  function update(dt) {
    dt = Number.isFinite(dt) && dt > 0 ? Math.min(dt, 0.1) : 0;
    const inv = ctx.settings?.invertPitch ? -1 : 1;

    // keyboard axes (Up/W = nose down, Down/S = nose up)
    const tp = ((has('KeyS', 'ArrowDown') ? 1 : 0) - (has('KeyW', 'ArrowUp') ? 1 : 0)) * inv;
    const tr = (has('KeyD', 'ArrowRight') ? 1 : 0) - (has('KeyA', 'ArrowLeft') ? 1 : 0);
    const ty = (has('KeyE') ? 1 : 0) - (has('KeyQ') ? 1 : 0);
    kb.pitch = rampTo(kb.pitch, tp, dt, RAMP.pitch.rise, RAMP.pitch.fall);
    kb.roll = rampTo(kb.roll, tr, dt, RAMP.roll.rise, RAMP.roll.fall);
    kb.yaw = rampTo(kb.yaw, ty, dt, RAMP.yaw.rise, RAMP.yaw.fall);

    pollGamepad(dt);

    // throttle lever: R/F held (and gamepad) move it at the aircraft's max throttle rate
    const rate = config()?.maxThrottleRate ?? 0.5;
    let dThr = 0;
    if (held.has('KeyR')) dThr += 1;
    if (held.has('KeyF')) dThr -= 1;
    dThr += pad.throttleRate;
    throttleLever = clamp(throttleLever + dThr * rate * dt, 0, 1);

    // trim (PageUp = nose down, PageDown = nose up, like the pitch keys)
    const dTrim = ((held.has('PageDown') ? 1 : 0) - (held.has('PageUp') ? 1 : 0)) * inv;
    if (dTrim) controls.trim = clamp(controls.trim + dTrim * trimRate() * dt, -1, 1);

    const pick = (k, p) => (Math.abs(p) > Math.abs(k) ? p : k);
    controls.pitch = overrides.pitch ?? clamp(pick(kb.pitch, pad.pitch * inv), -1, 1);
    controls.roll = overrides.roll ?? clamp(pick(kb.roll, pad.roll), -1, 1);
    controls.yaw = overrides.yaw ?? clamp(pick(kb.yaw, pad.yaw), -1, 1);
    if (overrides.throttle !== null) throttleLever = overrides.throttle;
    controls.throttle = throttleLever;
    const kbBrake = held.has('Space') ? 1 : 0;
    controls.brake = overrides.brake ?? Math.max(kbBrake, pad.brake);
  }

  return {
    controls,
    bindings: BINDINGS,
    gamepadBindings: GAMEPAD_BINDINGS,
    update,
    /** Syncs levers/switches to a freshly spawned aircraft state; centres the stick. */
    reset(state) {
      kb.pitch = kb.roll = kb.yaw = 0;
      controls.pitch = controls.roll = controls.yaw = 0;
      controls.brake = 0;
      if (state) {
        throttleLever = clamp(state.throttle ?? 0, 0, 1);
        controls.throttle = throttleLever;
        controls.flapsDetent = state.flapsDetent ?? 0;
        controls.gearDown = state.gearDown ?? true;
        controls.parkingBrake = !!state.parkingBrake;
        controls.lightsOn = state.lightsOn ?? controls.lightsOn;
        controls.trim = state.trim ?? 0;
      }
    },
    /** Touch / on-screen controls: drive an axis (-1..1; throttle & brake 0..1) or hand it back (null). */
    setAxisOverride(axis, value) {
      if (!AXES.includes(axis)) return;
      if (value === null || value === undefined || !Number.isFinite(+value)) {
        overrides[axis] = null;
        return;
      }
      const lo = axis === 'throttle' || axis === 'brake' ? 0 : -1;
      overrides[axis] = clamp(+value, lo, 1);
      if (axis === 'throttle') throttleLever = overrides.throttle;
    },
    /** Discrete actions from UI buttons: gearToggle | flapsDown | flapsUp | parkingBrake | lights
     *  (also throttleFull | throttleIdle | trimNoseUp | trimNoseDown | trimReset). */
    trigger(action) {
      actions[action]?.();
    },
    /** Currently held key codes (debug). */
    held,
    dispose() {
      if (target?.removeEventListener) {
        target.removeEventListener('keydown', onKeyDown);
        target.removeEventListener('keyup', onKeyUp);
        target.removeEventListener('blur', clearHeld);
      }
      if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVisibility);
      held.clear();
    },
  };
}
