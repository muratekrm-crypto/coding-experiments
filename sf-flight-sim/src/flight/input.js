// Flight input (owner: flight agent): keyboard (KeyboardEvent.code — layout independent, works on
// Turkish-Q), gamepads (standard mapping) and touch overrides → the `controls` object the flight
// model reads every frame. See CONTRACTS.md "Flight model" and "Key bindings".
//
// - Stick axes (pitch / roll / yaw) ramp smoothly toward the key target and spring back to centre
//   faster than they deflect, so a tap gives a small, precise input and holding gives full throw.
// - Throttle is a lever: R / F move it while held, Shift+R / Shift+F snap it to full / idle.
// - Discrete actions (gear, flaps, brakes, lights, speedbrake) are queued by key handlers and
//   applied in update(), so nothing changes while the sim is paused (main.js skips update()).
// - Keys typed into form fields are ignored; held keys are released when the window loses focus.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/**
 * Key → action map (KeyboardEvent.code; 'Shift+KeyR' = with Shift held).
 * @type {ReadonlyArray<{action:string, keys:string[]}>}
 */
export const KEYMAP = Object.freeze([
  { action: 'pitchDown', keys: ['KeyW', 'ArrowUp'] },
  { action: 'pitchUp', keys: ['KeyS', 'ArrowDown'] },
  { action: 'rollLeft', keys: ['KeyA', 'ArrowLeft'] },
  { action: 'rollRight', keys: ['KeyD', 'ArrowRight'] },
  { action: 'yawLeft', keys: ['KeyQ'] },
  { action: 'yawRight', keys: ['KeyE'] },
  { action: 'trimDown', keys: ['PageUp'] },
  { action: 'trimUp', keys: ['PageDown'] },
  { action: 'throttleUp', keys: ['KeyR'] },
  { action: 'throttleDown', keys: ['KeyF'] },
  { action: 'throttleFull', keys: ['Shift+KeyR'] },
  { action: 'throttleIdle', keys: ['Shift+KeyF'] },
  { action: 'flapsDown', keys: ['BracketRight', 'KeyX'] },
  { action: 'flapsUp', keys: ['BracketLeft', 'KeyZ'] },
  { action: 'gearToggle', keys: ['KeyG'] },
  { action: 'brake', keys: ['Space'] },
  { action: 'parkingBrake', keys: ['Period'] },
  { action: 'speedbrake', keys: ['KeyB'] },
  { action: 'lights', keys: ['KeyL'] },
]);

/**
 * Key bindings for the help screen (CONTRACTS.md): one row per control, keys in the order of the
 * label ("Nose down / up" → W ↑ then S ↓).
 * @type {ReadonlyArray<{keys:string[], label:{tr:string,en:string}, group:string, actions:string[]}>}
 */
export const BINDINGS = Object.freeze([
  { keys: ['KeyW', 'ArrowUp', 'KeyS', 'ArrowDown'], label: { tr: 'Burun aşağı / yukarı', en: 'Nose down / up' }, group: 'flight', actions: ['pitchDown', 'pitchUp'] },
  { keys: ['KeyA', 'ArrowLeft', 'KeyD', 'ArrowRight'], label: { tr: 'Sola / sağa yatış', en: 'Roll left / right' }, group: 'flight', actions: ['rollLeft', 'rollRight'] },
  { keys: ['KeyQ', 'KeyE'], label: { tr: 'Dümen ve burun tekerleği sol / sağ', en: 'Rudder & nosewheel left / right' }, group: 'flight', actions: ['yawLeft', 'yawRight'] },
  { keys: ['PageUp', 'PageDown'], label: { tr: 'Trim: burun aşağı / yukarı', en: 'Pitch trim nose down / up' }, group: 'flight', actions: ['trimDown', 'trimUp'] },
  { keys: ['KeyR', 'KeyF'], label: { tr: 'Gaz artır / azalt (basılı tut)', en: 'Throttle up / down (hold)' }, group: 'engine', actions: ['throttleUp', 'throttleDown'] },
  { keys: ['Shift+KeyR', 'Shift+KeyF'], label: { tr: 'Tam gaz / rölanti', en: 'Full throttle / idle' }, group: 'engine', actions: ['throttleFull', 'throttleIdle'] },
  { keys: ['BracketRight', 'KeyX', 'BracketLeft', 'KeyZ'], label: { tr: 'Flap bir kademe aşağı / yukarı', en: 'Flaps down / up one notch' }, group: 'systems', actions: ['flapsDown', 'flapsUp'] },
  { keys: ['KeyG'], label: { tr: 'İniş takımı aç / topla', en: 'Landing gear down / up' }, group: 'systems', actions: ['gearToggle'] },
  { keys: ['Space'], label: { tr: 'Tekerlek frenleri (basılı tut)', en: 'Wheel brakes (hold)' }, group: 'systems', actions: ['brake'] },
  { keys: ['Period'], label: { tr: 'Park freni', en: 'Parking brake' }, group: 'systems', actions: ['parkingBrake'] },
  { keys: ['KeyB'], label: { tr: 'Hava freni (jetler)', en: 'Speedbrake (jets)' }, group: 'systems', actions: ['speedbrake'] },
  { keys: ['KeyL'], label: { tr: 'Işıklar', en: 'Lights' }, group: 'systems', actions: ['lights'] },
]);

/** Gamepad mapping (standard layout) for the help screen. */
export const GAMEPAD_BINDINGS = Object.freeze([
  { control: 'Left stick', label: { tr: 'Yunuslama / yatış', en: 'Pitch / roll' } },
  { control: 'Right stick X, LB / RB', label: { tr: 'Dümen / burun tekerleği', en: 'Rudder / nosewheel' } },
  { control: 'RT / LT', label: { tr: 'Gaz artır / azalt', en: 'Throttle up / down' } },
  { control: 'A', label: { tr: 'Frenler (basılı tut)', en: 'Brakes (hold)' } },
  { control: 'B', label: { tr: 'Hava freni', en: 'Speedbrake' } },
  { control: 'X', label: { tr: 'Park freni', en: 'Parking brake' } },
  { control: 'Y', label: { tr: 'İniş takımı', en: 'Landing gear' } },
  { control: 'D-pad ↑ / ↓', label: { tr: 'Flap yukarı / aşağı', en: 'Flaps up / down' } },
  { control: 'D-pad ← / →', label: { tr: 'Trim burun aşağı / yukarı', en: 'Trim nose down / up' } },
  { control: 'Back / Select', label: { tr: 'Işıklar', en: 'Lights' } },
]);

// key code → held-axis action (pressed without Shift for the throttle keys)
const HOLD_ACTIONS = new Set(['pitchDown', 'pitchUp', 'rollLeft', 'rollRight', 'yawLeft', 'yawRight', 'trimUp', 'trimDown', 'throttleUp', 'throttleDown', 'brake']);
const DISCRETE = new Set(['throttleFull', 'throttleIdle', 'flapsDown', 'flapsUp', 'gearToggle', 'parkingBrake', 'speedbrake', 'lights']);

// ramp rates (per second): deflect, return to centre
const AXIS_RATE = { pitch: [2.2, 8], roll: [3, 8], yaw: [2.5, 5] };
const THROTTLE_RATE = 0.45; // lever travel per second while R / F is held
const BRAKE_RATE = [4, 8];
const DEADZONE = 0.12;
// edge-triggered gamepad buttons (standard mapping) → discrete actions
const PAD_EDGES = [
  [1, 'speedbrake'],
  [2, 'parkingBrake'],
  [3, 'gearToggle'],
  [12, 'flapsUp'],
  [13, 'flapsDown'],
  [8, 'lights'],
];

function padButton(gp, i) {
  const b = gp.buttons?.[i];
  if (!b) return 0;
  if (typeof b === 'number') return b;
  return b.pressed ? Math.max(b.value || 1, 0.5) : b.value || 0;
}

function isFormField(t) {
  if (!t || typeof t !== 'object') return false;
  const tag = t.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || t.isContentEditable === true;
}

/** A visible control (button, radio, switch, slider, tab, link) inside an open dialog / modal panel. */
function isDialogControl(t) {
  if (!t || typeof t !== 'object' || typeof t.closest !== 'function') return false;
  if (!t.closest('dialog[open], [role="dialog"], [role="alertdialog"], [aria-modal="true"]')) return false;
  // a control left focused in a hidden panel does not count (Space must still brake)
  if (typeof t.getClientRects === 'function' && t.getClientRects().length === 0) return false;
  const tag = t.tagName;
  if (tag === 'BUTTON' || tag === 'A') return true;
  const role = typeof t.getAttribute === 'function' ? t.getAttribute('role') : null;
  return role === 'button' || role === 'radio' || role === 'switch' || role === 'slider' || role === 'tab' || role === 'menuitem' || role === 'option';
}

function deadzone(v) {
  if (!Number.isFinite(v)) return 0;
  const a = Math.abs(v);
  if (a < DEADZONE) return 0;
  return Math.sign(v) * Math.min(1, (a - DEADZONE) / (1 - DEADZONE));
}

function ramp(v, target, up, down, dt) {
  // deflecting uses the (slower) deflect rate; centring or reversing uses the faster return rate
  const returning = target === 0 || Math.abs(target) < Math.abs(v) || (v !== 0 && Math.sign(target) !== Math.sign(v));
  const rate = returning ? down : up;
  const d = target - v;
  const step = rate * dt;
  return Math.abs(d) <= step ? target : v + Math.sign(d) * step;
}

/**
 * Creates the flight input for the player aircraft.
 * @param {object} ctx engine context (uses ctx.settings, ctx.aircraft, ctx.paused); may be a bare
 *   object in tests. Pass `{ target: null }` style contexts to skip DOM listeners.
 * @param {{target?: EventTarget|null}} [opts] where to listen for keys (default window)
 * @returns {{controls:object, bindings:Array, gamepadBindings:Array, update(dt:number):void,
 *   reset(state?:object):void, setAxisOverride(axis:string, value:number|null):void,
 *   trigger(action:string):void, dispose():void, keyDown(code:string, shift?:boolean):void,
 *   keyUp(code:string):void, clear():void, gamepadConnected:boolean}}
 */
export function createInput(ctx = {}, { target } = {}) {
  /** Read by the flight model every frame (CONTRACTS.md). */
  const controls = {
    pitch: 0,
    roll: 0,
    yaw: 0,
    throttle: 0,
    brake: 0,
    flapsDetent: 0,
    gearDown: true,
    parkingBrake: false,
    speedbrake: 0,
    lightsOn: true,
    trim: 0,
  };

  // code → action (plain) and code → action (with Shift)
  const plain = new Map();
  const shifted = new Map();
  for (const b of KEYMAP) {
    for (const k of b.keys) {
      if (k.startsWith('Shift+')) shifted.set(k.slice(6), b.action);
      else plain.set(k, b.action);
    }
  }
  const held = new Set(); // held actions
  const heldByCode = new Map(); // code → action it started (so key-up releases the right one)
  const queue = [];
  const overrides = { pitch: null, roll: null, yaw: null, throttle: null, brake: null };
  // raw stick positions (keyboard ramps), kept separately from the published controls so touch
  // overrides and gamepads can take over and hand back without jumps
  const kb = { pitch: 0, roll: 0, yaw: 0, brake: 0 };
  const pad = { connected: false, buttons: [], pitch: 0, roll: 0, yaw: 0, throttleRate: 0, brake: 0, trim: 0, active: false };

  const settings = () => ctx.settings ?? {};
  const aircraft = () => ctx.aircraft ?? null;

  function keyDown(code, shift = false, repeat = false) {
    const sAction = shift ? shifted.get(code) : undefined;
    const action = sAction ?? plain.get(code);
    if (!action) return false;
    if (HOLD_ACTIONS.has(action)) {
      held.add(action);
      heldByCode.set(code, action);
    } else if (DISCRETE.has(action) && !repeat && !ctx.paused) {
      queue.push(action);
    }
    return true;
  }

  function keyUp(code) {
    const action = heldByCode.get(code);
    if (action) {
      heldByCode.delete(code);
      // another key may still hold the same action (W and ArrowUp)
      let still = false;
      for (const a of heldByCode.values()) if (a === action) still = true;
      if (!still) held.delete(action);
    }
  }

  function clear() {
    held.clear();
    heldByCode.clear();
  }

  // ---- DOM listeners ------------------------------------------------------------------
  const listenTarget = target === undefined ? (typeof window !== 'undefined' ? window : null) : target;
  const onKeyDown = (e) => {
    if (isFormField(e.target)) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return; // browser shortcuts
    // menus open (paused) or focus in a dialog control: the keys belong to the UI — Space
    // activates the focused button, arrows/PageUp/PageDown scroll and move between options
    if (ctx.paused || isDialogControl(e.target)) return;
    if (keyDown(e.code, e.shiftKey, e.repeat)) {
      // flying: keep arrows / space / page keys from scrolling the page or pressing focused buttons
      if (e.code.startsWith('Arrow') || e.code === 'Space' || e.code.startsWith('Page')) e.preventDefault?.();
    }
  };
  const onKeyUp = (e) => keyUp(e.code);
  const onBlur = () => clear();
  const onVisibility = () => {
    if (typeof document !== 'undefined' && document.hidden) clear();
  };
  if (listenTarget?.addEventListener) {
    listenTarget.addEventListener('keydown', onKeyDown);
    listenTarget.addEventListener('keyup', onKeyUp);
    listenTarget.addEventListener('blur', onBlur);
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', onVisibility);
  }

  // ---- discrete actions -----------------------------------------------------------------
  function maxFlapIndex() {
    const d = aircraft()?.config?.flapDetents;
    return Array.isArray(d) && d.length ? d.length - 1 : 3;
  }

  function apply(action) {
    const a = aircraft();
    const cfg = a?.config;
    switch (action) {
      case 'throttleFull':
        controls.throttle = 1;
        if (overrides.throttle !== null) overrides.throttle = 1;
        break;
      case 'throttleIdle':
        controls.throttle = 0;
        if (overrides.throttle !== null) overrides.throttle = 0;
        break;
      case 'flapsDown':
        controls.flapsDetent = clamp(Math.round(controls.flapsDetent) + 1, 0, maxFlapIndex());
        break;
      case 'flapsUp':
        controls.flapsDetent = clamp(Math.round(controls.flapsDetent) - 1, 0, maxFlapIndex());
        break;
      case 'gearToggle':
        if (cfg && cfg.retractableGear === false) {
          controls.gearDown = true;
          break;
        }
        // toggle relative to the ACTUAL gear (a refused retraction on the ground does not linger)
        controls.gearDown = !(a?.state?.gearDown ?? controls.gearDown);
        break;
      case 'parkingBrake':
        controls.parkingBrake = !controls.parkingBrake;
        break;
      case 'speedbrake':
        if (cfg && cfg.speedbrake === false) {
          controls.speedbrake = 0;
          break;
        }
        controls.speedbrake = controls.speedbrake > 0.5 ? 0 : 1;
        break;
      case 'lights':
        controls.lightsOn = !controls.lightsOn;
        break;
      default:
        break;
    }
  }

  /** Discrete action for touch UI / scripting (same as pressing the key). */
  function trigger(action) {
    if (!DISCRETE.has(action)) return;
    queue.push(action);
  }

  /** Touch UI: drive an axis directly (−1..1; throttle/brake 0..1); null hands it back. */
  function setAxisOverride(axis, value) {
    if (!(axis in overrides)) return;
    if (value === null || value === undefined || !Number.isFinite(value)) {
      if (axis !== 'throttle' && axis !== 'brake') kb[axis] = 0;
      overrides[axis] = null;
      return;
    }
    overrides[axis] = axis === 'throttle' || axis === 'brake' ? clamp(value, 0, 1) : clamp(value, -1, 1);
  }

  // ---- gamepad ---------------------------------------------------------------------------
  function pollGamepad(dt) {
    pad.active = false;
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') return;
    let gp = null;
    let pads;
    try {
      pads = navigator.getGamepads();
    } catch {
      return;
    }
    for (let i = 0; pads && i < pads.length; i++) {
      if (pads[i] && pads[i].connected && pads[i].axes?.length >= 2) {
        gp = pads[i];
        break;
      }
    }
    pad.connected = !!gp;
    if (!gp) return;
    const ax = gp.axes;
    const btn = (i) => padButton(gp, i);
    pad.roll = deadzone(ax[0]);
    pad.pitch = deadzone(ax[1]); // stick pulled back (+Y) = nose up
    let yaw = ax.length > 2 ? deadzone(ax[2]) : 0;
    yaw += btn(5) > 0.5 ? 1 : 0;
    yaw -= btn(4) > 0.5 ? 1 : 0;
    pad.yaw = clamp(yaw, -1, 1);
    const rt = btn(7);
    const lt = btn(6);
    pad.throttleRate = (rt > 0.05 ? rt : 0) - (lt > 0.05 ? lt : 0);
    pad.brake = btn(0) > 0.5 ? 1 : 0;
    pad.trim = (btn(15) > 0.5 ? 1 : 0) - (btn(14) > 0.5 ? 1 : 0);
    for (const [i, action] of PAD_EDGES) {
      const down = btn(i) > 0.5;
      if (down && !pad.buttons[i]) apply(action);
      pad.buttons[i] = down;
    }
    pad.active = pad.roll !== 0 || pad.pitch !== 0 || pad.yaw !== 0;
    if (pad.throttleRate !== 0) controls.throttle = clamp(controls.throttle + pad.throttleRate * 0.6 * dt, 0, 1);
  }

  // ---- per frame -------------------------------------------------------------------------
  /** Advances ramps, polls the gamepad and applies queued actions. Call once per frame. */
  function update(dt) {
    if (!(dt > 0)) dt = 0;
    if (dt > 0.1) dt = 0.1;
    const st = aircraft()?.state;
    // the actual gear position is the truth (see gearToggle)
    if (st && typeof st.gearDown === 'boolean') controls.gearDown = st.gearDown;
    while (queue.length) apply(queue.shift());

    const inv = settings().invertPitch ? -1 : 1;
    const h = held;
    // per-aircraft keyboard authority in the air (the Hornet's 220°/s roll is too much for an
    // on/off key; on the runway the rotation keeps its full rate)
    const kbScale = aircraft()?.config?.keyboard;
    const kPitch = Number.isFinite(kbScale?.pitch) && !st?.onGround ? kbScale.pitch : 1;
    const kRoll = Number.isFinite(kbScale?.roll) ? kbScale.roll : 1;
    const tPitch = ((h.has('pitchUp') ? 1 : 0) - (h.has('pitchDown') ? 1 : 0)) * inv * kPitch;
    const tRoll = ((h.has('rollRight') ? 1 : 0) - (h.has('rollLeft') ? 1 : 0)) * kRoll;
    const tYaw = (h.has('yawRight') ? 1 : 0) - (h.has('yawLeft') ? 1 : 0);
    kb.pitch = ramp(kb.pitch, tPitch, AXIS_RATE.pitch[0], AXIS_RATE.pitch[1], dt);
    kb.roll = ramp(kb.roll, tRoll, AXIS_RATE.roll[0], AXIS_RATE.roll[1], dt);
    kb.yaw = ramp(kb.yaw, tYaw, AXIS_RATE.yaw[0], AXIS_RATE.yaw[1], dt);
    kb.brake = ramp(kb.brake, h.has('brake') ? 1 : 0, BRAKE_RATE[0], BRAKE_RATE[1], dt);

    if (h.has('throttleUp')) controls.throttle = clamp(controls.throttle + THROTTLE_RATE * dt, 0, 1);
    if (h.has('throttleDown')) controls.throttle = clamp(controls.throttle - THROTTLE_RATE * dt, 0, 1);

    pollGamepad(dt);

    const pick = (axis, kbv, padv) => {
      if (overrides[axis] !== null) return overrides[axis];
      return Math.abs(padv) > Math.abs(kbv) ? padv : kbv;
    };
    controls.pitch = clamp(pick('pitch', kb.pitch, pad.pitch * inv), -1, 1);
    controls.roll = clamp(pick('roll', kb.roll, pad.roll), -1, 1);
    controls.yaw = clamp(pick('yaw', kb.yaw, pad.yaw), -1, 1);
    controls.brake = clamp(pick('brake', kb.brake, pad.brake), 0, 1);
    if (overrides.throttle !== null) controls.throttle = overrides.throttle;
    controls.trim = clamp((h.has('trimUp') ? 1 : 0) - (h.has('trimDown') ? 1 : 0) + pad.trim, -1, 1);
  }

  /** Re-syncs the levers with a (new) aircraft state: throttle, flaps, gear, brakes, lights. */
  function reset(state) {
    clear();
    queue.length = 0;
    kb.pitch = kb.roll = kb.yaw = kb.brake = 0;
    controls.pitch = 0;
    controls.roll = 0;
    controls.yaw = 0;
    controls.brake = 0;
    controls.trim = 0;
    controls.speedbrake = 0;
    if (state) {
      controls.throttle = Number.isFinite(state.throttle) ? state.throttle : 0;
      controls.flapsDetent = Number.isFinite(state.flapsDetent) ? state.flapsDetent : 0;
      controls.gearDown = state.gearDown !== false;
      controls.parkingBrake = !!state.parkingBrake;
      controls.lightsOn = state.lightsOn !== false;
    }
    if (overrides.throttle !== null) overrides.throttle = controls.throttle;
  }

  function dispose() {
    if (listenTarget?.removeEventListener) {
      listenTarget.removeEventListener('keydown', onKeyDown);
      listenTarget.removeEventListener('keyup', onKeyUp);
      listenTarget.removeEventListener('blur', onBlur);
      if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVisibility);
    }
  }

  return {
    controls,
    bindings: BINDINGS,
    gamepadBindings: GAMEPAD_BINDINGS,
    update,
    reset,
    setAxisOverride,
    trigger,
    dispose,
    clear,
    keyDown,
    keyUp,
    get gamepadConnected() {
      return pad.connected;
    },
  };
}
