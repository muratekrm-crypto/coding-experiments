// Controls help: full sheet (Flight / Camera / Simulator / Gamepad / Touch) and the quick-reference overlay (H).
// Flight keys come from agent P's keymap when the aircraft system exposes one (engine.aircraft.keymap), else
// from the ARCHITECTURE §7 table below.
import { h, icon, keyCaps } from './dom.js';
import { t, loc } from './i18n.js';

export const FLIGHT_KEYS = [
  ['k.pitch', ['ArrowUp', 'ArrowDown']], ['k.roll', ['ArrowLeft', 'ArrowRight']], ['k.rudder', ['KeyZ', 'KeyX']],
  ['k.throttle', ['PageUp', 'PageDown', 'Equal', 'Minus']], ['k.throttleFull', ['Shift+PageUp', 'Shift+PageDown']],
  ['k.flaps', ['BracketLeft', 'BracketRight']], ['k.gear', ['KeyG']], ['k.brakes', ['KeyB', 'Period']], ['k.pbrake', ['Shift+KeyB']],
  ['k.speedbrake', ['Slash']], ['k.trim', ['Home', 'End']], ['k.engine', ['KeyE']], ['k.lights', ['KeyL']], ['k.ap', ['KeyA']], ['k.reset', ['Shift+KeyR']],
];
export const CAMERA_KEYS = [
  ['k.views', ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6']], ['k.cycle', ['KeyV', 'Shift+KeyV']],
  ['k.look', ['Drag', 'Shift+ArrowLeft', 'Shift+ArrowRight']], ['k.zoom', ['Wheel']], ['k.drone', ['Shift+ArrowUp', 'Shift+ArrowDown']],
];
export const SIM_KEYS = [
  ['k.pause', ['Escape', 'KeyP']], ['k.hud', ['Tab']], ['k.help', ['KeyH']], ['k.mute', ['KeyM']], ['k.time', ['Shift+KeyO', 'KeyO']], ['k.fps', ['Backquote']],
];
const P_ALIASES = { pitch: 'k.pitch', roll: 'k.roll', rudder: 'k.rudder', yaw: 'k.rudder', throttle: 'k.throttle', throttleFull: 'k.throttleFull', throttleUp: 'k.throttle',
  flaps: 'k.flaps', gear: 'k.gear', brakes: 'k.brakes', parkingBrake: 'k.pbrake', speedbrake: 'k.speedbrake', spoilers: 'k.speedbrake', trim: 'k.trim',
  engine: 'k.engine', lights: 'k.lights', autopilot: 'k.ap', reset: 'k.reset' };

/** Normalize P's keymap ([{action|id, label, keys}] or {action: keys}) into [[labelKeyOrText, keys[]], ...]. */
export function flightKeys(engine) {
  const km = engine.aircraft?.keymap;
  try {
    const rows = [];
    if (Array.isArray(km)) {
      for (const r of km) {
        if (!r) continue;
        const keys = [].concat(r.keys || r.codes || r.key || []).filter(Boolean).map(String);
        if (!keys.length) continue;
        const id = r.action || r.id || r.name || '';
        rows.push([r.labels ? loc(r.labels) : P_ALIASES[id] || r.labelKey || r.label || r.desc || id, keys, P_ALIASES[id]]);
      }
    } else if (km && typeof km === 'object') {
      for (const [id, keys] of Object.entries(km)) rows.push([P_ALIASES[id] || id, [].concat(keys).map(String)]);
    }
    if (rows.length >= 4) return rows;
  } catch (e) { console.warn('[ui] keymap', e); }
  return FLIGHT_KEYS;
}

function keyRows(list, max = 99) {
  return list.map(([label, keys]) => h('div.hx-key-row',
    h('div.hx-key-label', { text: label.startsWith('k.') ? t(label) : label }),
    h('div.hx-key-caps', ...keys.slice(0, max).map((k, i) => h('span.hx-key-combo', i ? h('span.hx-key-or', { text: '/' }) : null, keyCaps(k))))));
}

export function buildControlsSheet(ui) {
  const e = ui.engine;
  const section = (titleKey, ic, rows) => h('section.hx-key-sec', h('div.hx-key-sec-title', icon(ic), h('span', { i18n: titleKey })), ...rows);
  const textRows = (keys) => keys.map((k) => h('div.hx-key-row.hx-key-text', h('div.hx-key-label', { i18n: k })));
  const build = () => [
    section('help.flight', 'plane', keyRows(flightKeys(e))),
    section('help.camera', 'camera', [...keyRows(CAMERA_KEYS), ...textRows(['k.recenter'])]),
    section('help.sim', 'sliders', keyRows(SIM_KEYS)),
    section('help.gamepad', 'gamepad', textRows(['gp.sticks', 'gp.throttle', 'gp.buttons', 'gp.views'])),
    section('help.touch', 'touch', textRows(['tc.stick', 'tc.throttle', 'tc.buttons'])),
  ];
  const body = h('div.hx-sheet-body.hx-keys', build());
  const el = h('div.hx-sheet-inner', h('div.hx-sheet-head', h('div.hx-sheet-title', { i18n: 'help.title' })), body);
  return { el, relocalize: () => body.replaceChildren(...build()), focusFirst: () => body.focus?.() };
}

/** Compact overlay for the H key. */
export function buildQuickHelp(ui) {
  const e = ui.engine;
  const fk = flightKeys(e);
  const pick = (ids) => fk.filter(([l, , alias]) => ids.includes(alias || l));
  const col = (titleKey, rows) => h('div.hx-qh-col', h('div.hx-qh-title', { i18n: titleKey }), keyRows(rows, 2));
  const el = h('div.hx-quickhelp.hx-glass',
    h('div.hx-qh-head', h('div.hx-qh-heading', { i18n: 'help.quick' }), h('div.hx-qh-hint', { i18n: 'help.close' })),
    h('div.hx-qh-cols',
      col('help.flight', pick(['k.pitch', 'k.roll', 'k.rudder', 'k.throttle', 'k.flaps', 'k.gear', 'k.brakes', 'k.pbrake', 'k.engine']).length >= 5
        ? pick(['k.pitch', 'k.roll', 'k.rudder', 'k.throttle', 'k.flaps', 'k.gear', 'k.brakes', 'k.pbrake', 'k.engine']) : fk.slice(0, 9)),
      col('help.camera', CAMERA_KEYS),
      col('help.sim', SIM_KEYS)));
  return el;
}
