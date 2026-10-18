// Modal screens: pause, controls help, crash and mission results. Each screen is a function that
// builds a fresh overlay (re-built on language changes) and returns { el, onKey? }.
import { h } from './dom.js';
import { ICON, STAR } from './icons.js';
import { buildSettings } from './menu.js';
import { fmtTimer, fmtSpeed, fmtVs, fmtDist, toSpeed, speedUnit, isMetric } from './format.js';
import { localizeCrashReason } from './crash-reasons.js';
import { FPM } from '../core/geo.js';

const btn = (label, onClick, { primary = false, icon = null, kbd = null, cls = '' } = {}) => {
  const b = h('button', { type: 'button', class: `sfui-btn${primary ? ' primary' : ''}${cls ? ` ${cls}` : ''}`, html: icon ?? undefined });
  b.append(label);
  if (kbd) b.append(h('kbd', null, kbd));
  b.addEventListener('click', onClick);
  return b;
};

// ------------------------------------------------------------------------------------- pause
export function pauseScreen(ui, { showSettings = false } = {}) {
  const { t, loc } = ui;
  const mission = ui.mission?.active ? ui.mission : null;
  const card = h('div', { class: `sfui-card sfui-pause${showSettings ? ' wide' : ''}`, role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'sfui-pause-title' });
  const head = h(
    'div',
    { class: 'head' },
    h('div', { class: 'pi', html: ICON.pause }),
    h('div', null, h('h2', { id: 'sfui-pause-title' }, t('pause.title')), mission ? h('div', { class: 'sub' }, t('pause.mission', { name: loc(mission.def?.name) })) : h('div', { class: 'sub' }, ui.aircraftName())),
  );
  if (showSettings) {
    card.append(head, h('div', { class: 'settings-host' }, buildSettings(ui)), h('div', { class: 'split' }), btn(t('pause.back'), () => ui.showPause({ showSettings: false }), { primary: true, kbd: 'Esc' }));
  } else {
    card.append(
      head,
      btn(t('pause.resume'), () => ui.resume(), { primary: true, icon: ICON.play, kbd: ui.touch ? null : 'Esc' }),
      mission
        ? [btn(t('pause.restartMission'), () => ui.restartMission(), { icon: ICON.restart }), btn(t('pause.abortMission'), () => ui.abortMission(), { icon: ICON.close })]
        : btn(t('pause.restart'), () => ui.restart(), { icon: ICON.restart, kbd: ui.touch ? null : '⌫' }),
      h('div', { class: 'split' }),
      btn(t('pause.settings'), () => ui.showPause({ showSettings: true }), { icon: ICON.sliders }),
      btn(t('pause.controls'), () => ui.showHelp(), { icon: ICON.keyboard, kbd: ui.touch ? null : 'I' }),
      btn(t('pause.mainMenu'), () => ui.openMainMenu(), { icon: ICON.home }),
    );
  }
  const el = h('div', { class: 'sfui-overlay dim center' }, card);
  return {
    el,
    focus: () => card.querySelector('.sfui-btn.primary')?.focus({ preventScroll: true }),
    onKey(e) {
      if (e.code === 'Escape' || e.code === 'KeyP') {
        e.preventDefault();
        if (showSettings) ui.showPause({ showSettings: false });
        else ui.resume();
        return true;
      }
      return false;
    },
  };
}

// ------------------------------------------------------------------------------------- help
const KEY_LABELS = {
  ArrowUp: '↑',
  ArrowDown: '↓',
  ArrowLeft: '←',
  ArrowRight: '→',
  BracketRight: ']',
  BracketLeft: '[',
  Period: '.',
  Comma: ',',
  Space: 'Space',
  Escape: 'Esc',
  Backspace: '⌫',
  PageUp: 'PgUp',
  PageDown: 'PgDn',
  Enter: 'Enter',
  Equal: '+',
  Minus: '−',
  NumpadAdd: 'Num +',
  NumpadSubtract: 'Num −',
  Slash: '/',
};

/** 'Shift+KeyR' -> 'Shift + R' ; 'KeyW' -> 'W' ; 'Digit1' -> '1' */
export function keyLabel(code, lang = 'en') {
  return String(code)
    .split('+')
    .map((c) => {
      if (/^Key[A-Z]$/.test(c)) return c.slice(3);
      if (/^Digit\d$/.test(c)) return c.slice(5);
      if (c === 'Space') return lang === 'tr' ? 'Boşluk' : 'Space';
      return KEY_LABELS[c] ?? c;
    })
    .join(' + ');
}

/** UI / camera / main.js bindings the flight input doesn't list (shown in the help screen). */
export const EXTRA_BINDINGS = [
  { keys: ['KeyC', 'Shift+KeyC'], key: 'key.camera', group: 'camera' },
  { keys: ['KeyV'], key: 'key.replay', group: 'camera' },
  { keys: ['Mouse'], key: 'key.look', group: 'camera' },
  { keys: ['KeyH'], key: 'key.hud', group: 'ui' },
  { keys: ['KeyM', 'Shift+KeyM'], key: 'key.map', group: 'ui' },
  { keys: ['Equal', 'Minus'], key: 'key.mapZoom', group: 'ui' },
  { keys: ['KeyI'], key: 'key.help', group: 'ui' },
  { keys: ['KeyN'], key: 'key.time', group: 'ui' },
  { keys: ['Escape', 'KeyP'], key: 'key.pause', group: 'ui' },
  { keys: ['Backspace'], key: 'key.reset', group: 'ui' },
];

/** Contract bindings used when the flight input isn't available (sandbox / early boot). */
export const FALLBACK_FLIGHT_BINDINGS = [
  { keys: ['KeyW', 'KeyS', 'ArrowUp', 'ArrowDown'], key: 'key.pitch', group: 'flight' },
  { keys: ['KeyA', 'KeyD', 'ArrowLeft', 'ArrowRight'], key: 'key.roll', group: 'flight' },
  { keys: ['KeyQ', 'KeyE'], key: 'key.yaw', group: 'flight' },
  { keys: ['PageUp', 'PageDown'], key: 'key.trim', group: 'flight' },
  { keys: ['KeyR', 'KeyF'], key: 'key.throttle', group: 'engine' },
  { keys: ['Shift+KeyR', 'Shift+KeyF'], key: 'key.throttleFull', group: 'engine' },
  { keys: ['BracketRight', 'KeyX', 'BracketLeft', 'KeyZ'], key: 'key.flaps', group: 'engine' },
  { keys: ['KeyG'], key: 'key.gear', group: 'engine' },
  { keys: ['Space'], key: 'key.brakes', group: 'engine' },
  { keys: ['Period'], key: 'key.parking', group: 'engine' },
  { keys: ['KeyB'], key: 'key.speedbrake', group: 'engine' },
  { keys: ['KeyL'], key: 'key.lights', group: 'engine' },
];

const GROUP_KEYS = {
  flight: 'help.group.flight',
  controls: 'help.group.flight',
  control: 'help.group.flight',
  axes: 'help.group.flight',
  engine: 'help.group.engine',
  systems: 'help.group.engine',
  system: 'help.group.engine',
  aircraft: 'help.group.engine',
  camera: 'help.group.camera',
  view: 'help.group.camera',
  ui: 'help.group.ui',
  interface: 'help.group.ui',
  other: 'help.group.other',
  misc: 'help.group.other',
};

/** Groups flight-input bindings + UI extras for the help screen. Pure (unit-tested). */
export function helpGroups(flightBindings, t, loc, lang, gamepad = null) {
  const src = Array.isArray(flightBindings) && flightBindings.length ? flightBindings : FALLBACK_FLIGHT_BINDINGS;
  const seen = new Set();
  const groups = new Map();
  const add = (groupId, keys, label) => {
    const gk = GROUP_KEYS[String(groupId ?? 'other').toLowerCase()];
    const title = gk ? t(gk) : String(groupId ?? '').replace(/^\w/, (c) => c.toUpperCase()) || t('help.group.other');
    if (!groups.has(title)) groups.set(title, []);
    groups.get(title).push({ keys: keys.map((k) => (k === 'Mouse' ? { text: t('key.mouse') } : keyLabel(k, lang))), label });
  };
  for (const b of src) {
    if (!b?.keys?.length) continue;
    b.keys.forEach((k) => seen.add(k));
    const label = b.label ? loc(b.label) : b.key ? t(b.key) : '';
    add(b.group, b.keys, label);
  }
  for (const b of EXTRA_BINDINGS) {
    if (b.keys.some((k) => seen.has(k))) continue;
    add(b.group, b.keys, t(b.key));
  }
  if (Array.isArray(gamepad) && gamepad.length) {
    groups.set(
      t('help.group.gamepad'),
      gamepad.filter((g) => g?.control).map((g) => ({ keys: [{ text: g.control }], label: loc(g.label) })),
    );
  }
  return [...groups.entries()].map(([title, rows]) => ({ title, rows }));
}

export function helpScreen(ui) {
  const { t, loc } = ui;
  const groups = helpGroups(ui.ctx.input?.bindings, t, loc, ui.lang(), ui.ctx.input?.gamepadBindings);
  const close = btn(t('help.close'), () => ui.closeHelp(), { icon: ICON.close, kbd: ui.touch ? null : 'Esc' });
  const card = h(
    'div',
    { class: 'sfui-card sfui-help', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'sfui-help-title' },
    h('div', { class: 'head' }, h('div', { class: 'sfui-logo', html: ICON.keyboard, style: 'color:#fff' }), h('h2', { id: 'sfui-help-title' }, t('help.title')), h('div', { class: 'grow' }), close),
    h(
      'div',
      { class: 'body' },
      groups.map((g) =>
        h(
          'section',
          { class: 'grp' },
          h('h4', null, g.title),
          g.rows.map((r) =>
            h('div', { class: 'row' }, h('span', { class: 'lbl' }, r.label), h('span', { class: 'keys' }, r.keys.map((k) => (typeof k === 'string' ? h('kbd', null, k) : h('span', { class: 'mouse' }, k.text))))),
          ),
        ),
      ),
    ),
    ui.touch ? h('div', { class: 'touchnote' }, t('help.touch')) : null,
  );
  const el = h('div', { class: 'sfui-overlay dim center' }, card);
  el.addEventListener('click', (e) => {
    if (e.target === el) ui.closeHelp();
  });
  return {
    el,
    focus: () => close.focus({ preventScroll: true }),
    onKey(e) {
      if (e.code === 'Escape' || e.code === 'KeyI' || e.code === 'KeyP') {
        e.preventDefault();
        ui.closeHelp();
        return true;
      }
      return false;
    },
  };
}

// ------------------------------------------------------------------------------------- crash
/** '−400 fpm' -> ['−400', <span class="u">fpm</span>]: a smaller unit that never wraps under the number. */
function statValue(str) {
  const s = String(str);
  const i = s.lastIndexOf(' ');
  return i > 0 ? [s.slice(0, i), ' ', h('span', { class: 'u' }, s.slice(i + 1))] : s;
}

export function crashScreen(ui, { reason, state, flightTime }) {
  const { t } = ui;
  const units = ui.settings.units;
  const r = localizeCrashReason(reason, t, ui.lang(), ui.ctx.landmarks?.list);
  const speed = state?.impactSpeed ?? state?.groundSpeed ?? 0;
  const vs = state?.impactVs ?? state?.verticalSpeed ?? 0;
  const mission = ui.mission?.active || ui.mission?.lastFailed;
  const retry = btn(mission ? t('crash.retryMission') : t('crash.retry'), () => ui.retryAfterCrash(), { primary: true, icon: ICON.restart, kbd: ui.touch ? null : 'Enter' });
  const card = h(
    'div',
    { class: 'sfui-card sfui-crash', role: 'alertdialog', 'aria-modal': 'true', 'aria-labelledby': 'sfui-crash-title', 'aria-describedby': 'sfui-crash-reason' },
    h('div', { class: 'ci', html: ICON.crash }),
    h('h2', { id: 'sfui-crash-title' }, t('crash.title')),
    h('div', { class: 'reason', id: 'sfui-crash-reason' }, r.text),
    h(
      'div',
      { class: 'sfui-stats' },
      h('div', { class: 'sfui-stat' }, h('div', { class: 'k' }, t('crash.flightTime')), h('div', { class: 'v' }, fmtTimer(flightTime ?? 0, false))),
      h('div', { class: 'sfui-stat' }, h('div', { class: 'k' }, t('crash.speed')), h('div', { class: 'v' }, statValue(fmtSpeed(speed, units)))),
      h('div', { class: 'sfui-stat' }, h('div', { class: 'k' }, t('crash.vs')), h('div', { class: 'v' }, statValue(fmtVs(vs, units)))),
    ),
    h('div', { class: 'sfui-actions' }, retry, btn(t('crash.menu'), () => ui.openMainMenu(), { icon: ICON.home })),
    ui.touch ? null : h('div', { class: 'sfui-keyhint' }, t('crash.hint')),
  );
  const el = h('div', { class: 'sfui-overlay crash center' }, card);
  return {
    el,
    kind: r.kind,
    focus: () => retry.focus({ preventScroll: true }),
    onKey(e) {
      if (e.code === 'Enter' || e.code === 'NumpadEnter') {
        e.preventDefault();
        ui.retryAfterCrash();
        return true;
      }
      if (e.code === 'Escape') {
        e.preventDefault();
        ui.openMainMenu();
        return true;
      }
      return false; // Backspace falls through to main.js (sim:reset) -> handled as a retry
    },
  };
}

// ------------------------------------------------------------------------------------- results
export function resultsScreen(ui, res) {
  const { t, loc } = ui;
  const units = ui.settings.units;
  const ok = res.success;
  const stars = h('div', { class: 'sfui-bigstars', html: [0, 1, 2].map((i) => STAR(i < (res.stars ?? 0))).join('') });
  const rows = [];
  const bar = (frac) => h('div', { class: 'bar' }, h('i', { style: { width: `${Math.round(Math.max(0, Math.min(1, frac)) * 100)}%` } }));
  if (res.kind === 'landing' && res.metrics) {
    const m = res.metrics;
    const p = res.parts ?? {};
    const vsUnitTxt = isMetric(units) ? `${(m.fpm * FPM).toFixed(2)} m/s` : `${Math.round(m.fpm)} fpm`;
    const spd = Math.round(toSpeed(m.iasKt * 0.514444, units) - toSpeed(m.vrefKt * 0.514444, units));
    rows.push(
      [t('results.rate'), vsUnitTxt, p.rate],
      [t('results.centre'), isMetric(units) ? `${Math.abs(m.centrelineM).toFixed(1)} m` : `${Math.round(Math.abs(m.centrelineM) / 0.3048)} ft`, p.centre],
      [t('results.aim'), `${m.aimErrorM >= 0 ? '+' : '−'}${isMetric(units) ? `${Math.round(Math.abs(m.aimErrorM))} m` : `${Math.round(Math.abs(m.aimErrorM) / 0.3048)} ft`}`, p.aim],
      [t('results.speed'), `${spd >= 0 ? '+' : '−'}${Math.abs(spd)} ${speedUnit(units)}`, p.speed],
    );
  } else if (res.kind === 'rings') {
    rows.push([t('results.rings'), `${res.hit}/${res.total}`, null], [t('results.time'), fmtTimer(res.time), null], [t('results.par'), fmtTimer(res.par, false), null]);
  }
  const breakdown = rows.length
    ? h(
        'div',
        { class: 'sfui-break' },
        rows.map(([k, v, p]) => h('div', { class: 'r' }, h('span', { class: 'k' }, k), h('span', { class: 'v' }, v), h('span', { class: 'p' }, p != null ? `${p}` : ''), p != null ? bar(p / 250) : null)),
      )
    : null;
  const retry = btn(t('results.retry'), () => ui.restartMission(res.id), { primary: !ok || !res.nextId, icon: ICON.restart });
  const next = res.nextId ? btn(t('results.next'), () => ui.startMission(res.nextId), { primary: ok, icon: ICON.next }) : null;
  const card = h(
    'div',
    { class: `sfui-card sfui-results${ok ? '' : ' fail'}`, role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'sfui-res-title' },
    // head (title, stars, score) + body (breakdown, actions): stacked, side by side on short
    // landscape screens (phones) so every action stays on screen without scrolling
    h(
      'div',
      { class: 'rs-head' },
      h('div', { class: 'mname' }, loc(res.name)),
      h('h2', { id: 'sfui-res-title' }, ok ? t('results.complete') : t('results.failed')),
      res.failReason ? h('div', { class: 'sub' }, t(res.failReason)) : null,
      stars,
      h('div', { class: 'sfui-score' }, String(res.score ?? 0), h('small', null, t('results.score'))),
      res.newBest ? h('div', { class: 'sfui-newbest' }, t('results.newBest')) : res.best ? h('div', { class: 'sub' }, `${t('results.best')}: ${res.best.score}`) : null,
    ),
    h(
      'div',
      { class: 'rs-body' },
      breakdown,
      h('div', { class: 'sfui-actions' }, next, retry),
      h('div', { class: 'sfui-actions', style: 'margin-top:8px' }, btn(t('results.freeFlight'), () => ui.keepFlying(), { cls: 'ghost' }), btn(t('results.menu'), () => ui.openMainMenu(), { cls: 'ghost', icon: ICON.home })),
    ),
  );
  const el = h('div', { class: 'sfui-overlay dim center' }, card);
  return {
    el,
    focus: () => (next ?? retry).focus({ preventScroll: true }),
    onKey(e) {
      if (e.code === 'Escape') {
        e.preventDefault();
        ui.openMainMenu();
        return true;
      }
      return false;
    },
  };
}

export { fmtDist };
