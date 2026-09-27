// Controls help (I): every binding from ctx.input.bindings, grouped, plus the UI / camera / sim keys.
import { h, clear, trapFocus } from './dom.js';
import { t, tl } from './i18n.js';
import { icon } from './art.js';
import { kbd } from './controls.js';
import { keyLabel } from './catalog.js';

const GROUP_ORDER = ['flight', 'engine', 'systems', 'ground', 'camera', 'ui', 'sim', 'gamepad'];
const GROUP_ALIASES = {
  controls: 'flight',
  flight: 'flight',
  'flight controls': 'flight',
  pitch: 'flight',
  roll: 'flight',
  yaw: 'flight',
  engine: 'engine',
  power: 'engine',
  throttle: 'engine',
  systems: 'systems',
  system: 'systems',
  config: 'systems',
  configuration: 'systems',
  gear: 'systems',
  brakes: 'ground',
  ground: 'ground',
  camera: 'camera',
  view: 'camera',
  ui: 'ui',
  interface: 'ui',
  sim: 'sim',
  simulation: 'sim',
};

/**
 * Flight bindings from the CONTRACTS.md key table — shown only when the flight input doesn't
 * publish `bindings` (keeps the help screen useful while the flight model is missing / late).
 */
export const FALLBACK_FLIGHT_BINDINGS = [
  { keys: ['KeyW', 'ArrowUp'], label: { tr: 'Burun aşağı', en: 'Nose down' }, group: 'flight' },
  { keys: ['KeyS', 'ArrowDown'], label: { tr: 'Burun yukarı', en: 'Nose up' }, group: 'flight' },
  { keys: ['KeyA', 'ArrowLeft'], label: { tr: 'Sola yatış', en: 'Roll left' }, group: 'flight' },
  { keys: ['KeyD', 'ArrowRight'], label: { tr: 'Sağa yatış', en: 'Roll right' }, group: 'flight' },
  { keys: ['KeyQ', 'KeyE'], label: { tr: 'Dümen / burun tekerleği', en: 'Rudder / nosewheel steering' }, group: 'flight' },
  { keys: ['PageUp', 'PageDown'], label: { tr: 'Pitch trim', en: 'Pitch trim' }, group: 'flight' },
  { keys: ['KeyR', 'KeyF'], label: { tr: 'Gaz artır / azalt (basılı)', en: 'Throttle up / down (hold)' }, group: 'engine' },
  { keys: ['Shift+KeyR', 'Shift+KeyF'], label: { tr: 'Tam gaz / rölanti', en: 'Full power / idle' }, group: 'engine' },
  { keys: ['BracketRight', 'KeyX'], label: { tr: 'Flap indir', en: 'Flaps down' }, group: 'systems' },
  { keys: ['BracketLeft', 'KeyZ'], label: { tr: 'Flap topla', en: 'Flaps up' }, group: 'systems' },
  { keys: ['KeyG'], label: { tr: 'İniş takımı', en: 'Landing gear' }, group: 'systems' },
  { keys: ['Space'], label: { tr: 'Tekerlek freni (basılı)', en: 'Wheel brakes (hold)' }, group: 'systems' },
  { keys: ['Period'], label: { tr: 'Park freni', en: 'Parking brake' }, group: 'systems' },
  { keys: ['KeyB'], label: { tr: 'Hava freni (jet)', en: 'Speedbrake (jets)' }, group: 'systems' },
  { keys: ['KeyL'], label: { tr: 'Işıklar', en: 'Lights' }, group: 'systems' },
];

/** Bindings owned by the UI, the camera system and main.js (always listed). */
export function extraBindings() {
  return [
    { keys: ['KeyC', 'Shift+KeyC'], labelKey: 'key.camera', group: 'camera', optional: true },
    { keys: ['KeyV'], labelKey: 'key.replay', group: 'camera', optional: true },
    { keys: [], text: () => t('key.mouse'), labelKey: 'key.look', group: 'camera', optional: true },
    { keys: ['KeyH'], labelKey: 'key.hud', group: 'ui' },
    { keys: ['KeyM'], labelKey: 'key.map', group: 'ui' },
    { keys: ['KeyI'], labelKey: 'key.help', group: 'ui' },
    { keys: ['KeyN'], labelKey: 'key.time', group: 'ui' },
    { keys: ['Escape', 'KeyP'], labelKey: 'key.pause', group: 'ui' },
    { keys: ['Backspace'], labelKey: 'key.reset', group: 'sim' },
  ];
}

/**
 * Groups bindings: returns [{id, title, rows:[{label, keys[] | text}]}] in display order.
 * `titles` (optional) = the flight input's own group titles {id: {tr, en}}; `gamepad` = its
 * gamepad bindings [{control, label}].
 */
export function groupBindings(bindings, lang, titles = null, gamepad = null) {
  const groups = new Map();
  const seen = new Set();
  const add = (gid, row) => {
    if (!groups.has(gid)) groups.set(gid, []);
    groups.get(gid).push(row);
  };
  for (const b of bindings ?? []) {
    if (!b) continue;
    const keys = Array.isArray(b.keys) ? b.keys : b.key ? [b.key] : [];
    keys.forEach((k) => seen.add(k));
    const raw = String(b.group ?? 'other').toLowerCase();
    const gid = GROUP_ALIASES[raw] ?? raw;
    add(gid, { label: tl(b.label, lang) || keys.join(', '), keys });
  }
  for (const b of extraBindings()) {
    if (b.optional && b.keys.length && b.keys.every((k) => seen.has(k))) continue;
    add(b.group, { label: t(b.labelKey), keys: b.keys, text: b.text?.() });
  }
  if (Array.isArray(gamepad) && gamepad.length) {
    for (const g of gamepad) if (g?.control) add('gamepad', { label: tl(g.label, lang), keys: [], pad: g.control });
  }
  const order = [...GROUP_ORDER, ...[...groups.keys()].filter((g) => !GROUP_ORDER.includes(g))];
  const title = (g) => {
    if (titles?.[g]) return tl(titles[g], lang);
    if (STRING_GROUPS.includes(g)) return t(`group.${g}`);
    return g.charAt(0).toUpperCase() + g.slice(1);
  };
  return order.filter((g) => groups.has(g)).map((g) => ({ id: g, title: title(g), rows: groups.get(g) }));
}

const STRING_GROUPS = ['flight', 'engine', 'systems', 'ground', 'camera', 'ui', 'sim', 'other', 'gamepad'];

export function createHelp(ctx, deps) {
  const el = h('div', { class: 'sf-overlay sf-hidden', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'sf-help-title' });
  deps.root.appendChild(el);
  trapFocus(el);
  let open = false;

  function render() {
    clear(el);
    const b = ctx.input?.bindings;
    const groups = groupBindings(Array.isArray(b) && b.length ? b : FALLBACK_FLIGHT_BINDINGS, ctx.settings.lang, ctx.input?.groups, ctx.input?.gamepadBindings);
    const grid = h('div', { class: 'sf-help-grid' });
    for (const g of groups) {
      grid.appendChild(
        h(
          'section',
          { class: 'sf-help-group' },
          h('h3', { class: 'sf-eyebrow' }, g.title),
          g.rows.map((r) =>
            h(
              'div',
              { class: 'sf-help-row' },
              h('span', null, r.label),
              h(
                'span',
                { class: 'sf-help-keys' },
                r.text ? h('span', { style: { color: 'var(--text-2)', fontSize: '12px', textAlign: 'right' } }, r.text) : null,
                r.pad ? h('kbd', { class: 'sf-kbd pad' }, r.pad) : null,
                r.keys.flatMap((k, i) => [i ? h('span', { class: 'sf-or' }, '/') : null, kbd(keyLabel(k, t))]),
              ),
            ),
          ),
        ),
      );
    }
    const close = h('button', { type: 'button', class: 'sf-iconbtn', title: t('help.close'), 'aria-label': t('help.close'), dataset: { focusId: 'help-close' }, on: { click: () => deps.onClose() } }, icon('close'));
    el.append(
      h(
        'div',
        { class: 'sf-panel sf-dialog sf-help' },
        h('div', { class: 'sf-dialog-head' }, h('div', null, h('h2', { class: 'sf-dialog-title', id: 'sf-help-title' }, t('help.title')), h('p', { class: 'sf-dialog-sub' }, t('help.subtitle'))), close),
        grid,
        h(
          'div',
          { class: 'sf-help-foot' },
          h('span', null, icon('gamepad'), t('help.gamepad')),
          h('span', null, icon('touch'), t('help.touch')),
        ),
      ),
    );
    close.focus({ preventScroll: true });
  }

  return {
    el,
    get open() {
      return open;
    },
    show() {
      open = true;
      render();
      el.classList.remove('sf-hidden');
    },
    hide() {
      open = false;
      if (el.contains(document.activeElement)) document.activeElement.blur();
      el.classList.add('sf-hidden');
    },
    render() {
      if (open) render();
    },
  };
}
