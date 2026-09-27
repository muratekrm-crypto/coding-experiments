// Controls help (I): every binding from ctx.input.bindings, grouped, plus the UI / camera / sim keys.
import { h, clear, trapFocus } from './dom.js';
import { t, tl } from './i18n.js';
import { icon } from './art.js';
import { kbd } from './controls.js';
import { keyLabel } from './catalog.js';

const GROUP_ORDER = ['flight', 'engine', 'systems', 'camera', 'ui', 'sim'];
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
  brakes: 'systems',
  camera: 'camera',
  view: 'camera',
  ui: 'ui',
  interface: 'ui',
  sim: 'sim',
  simulation: 'sim',
};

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

/** Groups bindings: returns [{id, title, rows:[{label, keys[] | text}]}] in display order. */
export function groupBindings(bindings, lang) {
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
  const order = [...GROUP_ORDER, ...[...groups.keys()].filter((g) => !GROUP_ORDER.includes(g))];
  return order
    .filter((g) => groups.has(g))
    .map((g) => ({ id: g, title: STRING_GROUPS.includes(g) ? t(`group.${g}`) : g.charAt(0).toUpperCase() + g.slice(1), rows: groups.get(g) }));
}

const STRING_GROUPS = ['flight', 'engine', 'systems', 'camera', 'ui', 'sim', 'other'];

export function createHelp(ctx, deps) {
  const el = h('div', { class: 'sf-overlay sf-hidden', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'sf-help-title' });
  deps.root.appendChild(el);
  trapFocus(el);
  let open = false;

  function render() {
    clear(el);
    const groups = groupBindings(ctx.input?.bindings, ctx.settings.lang);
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
      el.classList.add('sf-hidden');
    },
    render() {
      if (open) render();
    },
  };
}
