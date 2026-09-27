// Start menu, pause menu (resume / reset / settings / controls help / main menu).
import { h, svg, keyLabel } from './dom.js';
import { ICON, aircraftCard, spawnText } from './catalog.js';
import { formatClock, knotsTo, speedUnit } from './units.js';
import { translateLabel } from './i18n.js';

/** Flight bindings from CONTRACTS.md, used when the flight input doesn't expose `bindings`. */
const DEFAULT_BINDINGS = [
  { keys: ['KeyW', 'ArrowUp'], label: 'Pitch down', group: 'Flight controls' },
  { keys: ['KeyS', 'ArrowDown'], label: 'Pitch up', group: 'Flight controls' },
  { keys: ['KeyA', 'ArrowLeft'], label: 'Roll left', group: 'Flight controls' },
  { keys: ['KeyD', 'ArrowRight'], label: 'Roll right', group: 'Flight controls' },
  { keys: ['KeyQ', 'KeyE'], label: 'Rudder', group: 'Flight controls' },
  { keys: ['PageUp', 'PageDown'], label: 'Pitch trim', group: 'Flight controls' },
  { keys: ['KeyR', 'KeyF'], label: 'Throttle', group: 'Engine & systems' },
  { keys: ['Shift+KeyR'], label: 'Full throttle', group: 'Engine & systems' },
  { keys: ['Shift+KeyF'], label: 'Throttle idle', group: 'Engine & systems' },
  { keys: ['BracketRight', 'KeyX'], label: 'Flaps down', group: 'Engine & systems' },
  { keys: ['BracketLeft', 'KeyZ'], label: 'Flaps up', group: 'Engine & systems' },
  { keys: ['KeyG'], label: 'Gear toggle', group: 'Engine & systems' },
  { keys: ['Space'], label: 'Wheel brakes', group: 'Engine & systems' },
  { keys: ['Period'], label: 'Parking brake', group: 'Engine & systems' },
  { keys: ['KeyL'], label: 'Lights', group: 'Engine & systems' },
];

export function createMenus(ctx, { layer, t, getCatalog, getSpawns, prefs, onFly, onResume, onReset, onMainMenu }) {
  const S = ctx.settings;
  let startEl = null;
  let pauseEl = null;
  let pauseView = 'main';
  const liveControls = new Map(); // settings key -> {update()} for controls currently in the DOM

  // ------------------------------------------------------------------ controls
  function rangeControl({ key, icon, label, hint, min, max, step, format, cls = '', get, set }) {
    const value = h('span.sfui-field-value');
    const input = h('input.sfui-range', { type: 'range', min, max, step, class: cls, 'aria-label': label });
    let pending = null;
    const sync = () => {
      const v = get();
      if (document.activeElement !== input) input.value = v;
      value.textContent = format(v);
      input.style.setProperty('--p', `${((v - min) / (max - min)) * 100}%`);
    };
    input.addEventListener('input', () => {
      const v = Number(input.value);
      value.textContent = format(v);
      input.style.setProperty('--p', `${((v - min) / (max - min)) * 100}%`);
      if (pending === null) {
        pending = requestAnimationFrame(() => {
          pending = null;
          set(Number(input.value));
        });
      }
    });
    input.addEventListener('change', () => set(Number(input.value)));
    input.addEventListener('keydown', (e) => e.stopPropagation());
    sync();
    liveControls.set(key, { update: sync });
    return h(
      'label.sfui-field',
      h('div.sfui-field-row', h('span.sfui-field-label', svg(icon), label, hint ? h('small', hint) : null), value),
      input,
    );
  }

  function segControl({ key, label, options, get, set }) {
    const seg = h('div.sfui-seg', { role: 'radiogroup', 'aria-label': label });
    const buttons = options.map(([v, text]) =>
      h('button', { type: 'button', role: 'radio', onclick: () => set(v) }, text),
    );
    buttons.forEach((b) => seg.appendChild(b));
    const sync = () => {
      const cur = get();
      options.forEach(([v], i) => {
        buttons[i].classList.toggle('on', v === cur);
        buttons[i].setAttribute('aria-checked', v === cur ? 'true' : 'false');
      });
    };
    sync();
    liveControls.set(key, { update: sync });
    return label ? h('div.sfui-field-inline', h('span.sfui-field-label', label), seg) : seg;
  }

  function switchControl({ key, label, hint, get, set }) {
    const sw = h('button.sfui-switch', { type: 'button', role: 'switch', 'aria-label': label, onclick: () => set(!get()) });
    const sync = () => {
      sw.classList.toggle('on', !!get());
      sw.setAttribute('aria-checked', get() ? 'true' : 'false');
    };
    sync();
    liveControls.set(key, { update: sync });
    return h('div.sfui-field-inline', h('span.sfui-field-label', label, hint ? h('small', hint) : null), sw);
  }

  const pct = (v) => `${Math.round(v * 100)}%`;
  const setting = (key) => ({ get: () => S[key], set: (v) => S.set(key, v) });

  function conditionControls() {
    return [
      rangeControl({
        key: 'timeOfDay', icon: ICON.sun, label: t('time_of_day'), min: 0, max: 24, step: 0.25, cls: 'sfui-time',
        format: (v) => `${formatClock(v)}`, ...setting('timeOfDay'),
      }),
      rangeControl({ key: 'fog', icon: ICON.fog, label: t('fog'), hint: t('fog_hint'), min: 0, max: 1, step: 0.01, format: pct, ...setting('fog') }),
      rangeControl({ key: 'clouds', icon: ICON.cloud, label: t('clouds'), min: 0, max: 1, step: 0.01, format: pct, ...setting('clouds') }),
    ];
  }

  function settingsControls({ full }) {
    const list = [
      segControl({ key: 'quality', label: t('quality'), options: [['low', t('q_low')], ['medium', t('q_medium')], ['high', t('q_high')]], ...setting('quality') }),
      segControl({ key: 'units', label: t('units'), options: [['imperial', 'KT · FT'], ['metric', 'KM/H · M']], ...setting('units') }),
      switchControl({
        key: 'flightAssist', label: t('flight_assist'), hint: t('flight_assist_hint'),
        get: () => S.flightAssist !== false, set: (v) => S.set('flightAssist', v),
      }),
    ];
    if (full) {
      list.push(
        segControl({ key: 'lang', label: t('language'), options: [['tr', 'Türkçe'], ['en', 'English']], ...setting('lang') }),
        rangeControl({ key: 'volume', icon: ICON.volume, label: t('volume'), min: 0, max: 1, step: 0.01, format: pct, ...setting('volume') }),
        switchControl({ key: 'showHud', label: t('show_hud'), ...setting('showHud') }),
        switchControl({ key: 'invertPitch', label: t('invert_pitch'), ...setting('invertPitch') }),
        switchControl({ key: 'callouts', label: t('callouts'), get: () => prefs.get('callouts'), set: (v) => prefs.set('callouts', v) }),
      );
    }
    return list;
  }

  // ------------------------------------------------------------------ start menu
  function buildStart() {
    liveControls.clear();
    const catalog = getCatalog();
    const ids = Object.keys(catalog);
    const units = S.units;
    const cards = ids.map((id) => {
      const c = aircraftCard(id, catalog[id], t);
      const u = speedUnit(units);
      const chip = (k, v) => (v != null ? h('span.sfui-chip', h('i', k), `${Math.round(knotsTo(v, units))}`) : null);
      return h(
        'button.sfui-card',
        { type: 'button', dataset: { id }, 'aria-pressed': 'false', onclick: () => S.set('aircraftId', id) },
        h('div.sfui-card-art', svg(c.svg), h('span.sfui-card-check')),
        h(
          'div.sfui-card-body',
          h('div.sfui-card-title', c.name),
          h('div.sfui-card-tag', c.tag),
          h('div.sfui-card-desc', c.desc),
          h('div.sfui-card-stats', chip('VR', c.vSpeeds.vr), chip('VREF', c.vSpeeds.vref), h('span.sfui-chip-unit', u)),
        ),
      );
    });
    const spawnRows = getSpawns().map((sp) => {
      const txt = spawnText(sp, t);
      return h(
        'button.sfui-spawn',
        { type: 'button', dataset: { id: sp.id }, onclick: () => S.set('spawnId', sp.id) },
        h('span.sfui-spawn-ico', svg(sp.onGround ? ICON.runway : ICON.plane)),
        h('span.sfui-spawn-txt', h('b', txt.name), h('small', txt.sub)),
      );
    });
    const syncSelection = () => {
      const aid = catalog[S.aircraftId] ? S.aircraftId : ids[0];
      cards.forEach((c) => {
        c.classList.toggle('on', c.dataset.id === aid);
        c.setAttribute('aria-pressed', c.dataset.id === aid ? 'true' : 'false');
      });
      spawnRows.forEach((r) => r.classList.toggle('on', r.dataset.id === S.spawnId));
    };
    liveControls.set('aircraftId', { update: syncSelection });
    liveControls.set('spawnId', { update: syncSelection });

    const flyBtn = h('button.sfui-btn.primary.sfui-fly', { type: 'button', onclick: () => onFly() }, t('fly'), svg(ICON.play));
    const el = h(
      'div.sfui-start',
      { role: 'dialog', 'aria-label': 'SF Flight Sim' },
      h(
        'div.sfui-start-panel',
        h(
          'header.sfui-start-head',
          h(
            'div.sfui-brand',
            h('div.sfui-logo', svg(ICON.bridge)),
            h('div', h('h1.sfui-title', h('span', 'SF'), ' FLIGHT SIM'), h('p.sfui-subtitle', t('subtitle'))),
          ),
          segControl({ key: 'lang', label: null, options: [['tr', 'TR'], ['en', 'EN']], ...setting('lang') }),
        ),
        h(
          'div.sfui-start-grid',
          h(
            'section.sfui-panel',
            h('h2.sfui-h', t('sec_aircraft')),
            h('div.sfui-cards', cards),
            h('h2.sfui-h', t('sec_spawn')),
            h('div.sfui-spawns', spawnRows),
          ),
          h(
            'section',
            h('div.sfui-panel', h('h2.sfui-h', t('sec_conditions')), conditionControls()),
            h(
              'div.sfui-panel',
              h('h2.sfui-h', t('sec_settings')),
              h('div.sfui-settings-grid', settingsControls({ full: false })),
              flyBtn,
              h('div.sfui-fly-hint', h('span', t('tagline')), h('span', h('kbd.sfui-kbd', 'Enter'), ' ', t('fly_hint'))),
              h('div.sfui-quick', t('quick_keys')),
            ),
          ),
        ),
      ),
    );
    syncSelection();
    el._fly = flyBtn;
    return el;
  }

  // ------------------------------------------------------------------ pause menu
  function menuButton(icon, label, kbd, onclick, primary = false) {
    return h(
      `button.sfui-btn.sfui-menu-btn${primary ? '.primary' : ''}`,
      { type: 'button', onclick },
      svg(icon),
      h('span', label),
      kbd ? h('kbd.sfui-kbd', kbd) : null,
    );
  }

  function modalHead(title, icon, onBack) {
    return h(
      'div.sfui-modal-head',
      onBack
        ? h('button.sfui-iconbtn', { type: 'button', 'aria-label': t('back'), onclick: onBack }, svg(ICON.back))
        : h('div.sfui-badge', svg(icon)),
      h('h2', title),
      onBack ? null : h('button.sfui-iconbtn', { type: 'button', 'aria-label': t('resume'), onclick: () => onResume() }, svg(ICON.close)),
    );
  }

  function helpView() {
    const raw = ctx.input?.bindings?.length ? ctx.input.bindings : DEFAULT_BINDINGS;
    const lang = S.lang;
    const groups = new Map();
    for (const b of raw) {
      const g = translateLabel(b.group ?? 'Flight controls', lang);
      if (!groups.has(g)) groups.set(g, []);
      groups.get(g).push({ keys: b.keys ?? [], label: translateLabel(b.label ?? '', lang) });
    }
    const flat = raw.flatMap((b) => b.keys ?? []);
    const view = [
      { keys: ['KeyH'], label: t('b_toggle_hud') },
      { keys: ['KeyM'], label: t('b_map') },
      { keys: ['Escape', 'KeyP'], label: t('b_pause') },
      { keys: ['KeyN'], label: t('b_time') },
      !flat.includes('KeyC') ? { keys: ['KeyC'], label: t('b_camera') } : null,
      { keys: ['Mouse'], label: t('b_look') },
      { keys: ['Backspace'], label: t('b_reset') },
    ].filter(Boolean);
    groups.set(t('grp_view'), [...(groups.get(t('grp_view')) ?? []), ...view]);
    const pad = ctx.input?.gamepadBindings;
    if (Array.isArray(pad) && pad.length) {
      groups.set(t('grp_gamepad'), pad.map((b) => ({ keys: String(b.control ?? '').split(/\s*·\s*/), label: translateLabel(b.label ?? '', lang), raw: true })));
    }
    return [...groups.entries()].map(([g, rows]) =>
      h(
        'div.sfui-help-group',
        h('h3.sfui-h', g),
        rows.map((r) =>
          h('div.sfui-help-row', h('span', r.label), h('span.sfui-help-keys', r.keys.map((k) => h('kbd.sfui-kbd', r.raw ? k : k === 'Mouse' ? t('mouse') : keyLabel(k))))),
        ),
      ),
    );
  }

  function buildPause() {
    liveControls.clear();
    const go = (v) => {
      pauseView = v;
      renderPause();
    };
    let panel;
    if (pauseView === 'settings') {
      panel = h(
        'div.sfui-panel',
        modalHead(t('settings'), ICON.gear, () => go('main')),
        h('h3.sfui-h', t('sec_conditions')),
        conditionControls(),
        h('h3.sfui-h', t('sec_settings')),
        settingsControls({ full: true }),
      );
    } else if (pauseView === 'help') {
      panel = h('div.sfui-panel.wide', modalHead(t('controls'), ICON.keys, () => go('main')), helpView());
    } else {
      const cat = getCatalog();
      const acId = ctx.aircraft?.id ?? S.aircraftId;
      const acName = ctx.aircraft?.config?.name ?? aircraftCard(acId, cat[acId], t).name;
      const sp = getSpawns().find((s) => s.id === S.spawnId);
      panel = h(
        'div.sfui-panel',
        modalHead(t('paused'), ICON.pause),
        h(
          'div.sfui-menu-list',
          menuButton(ICON.play, t('resume'), 'Esc', () => onResume(), true),
          menuButton(ICON.reset, t('reset'), '⌫', () => onReset()),
          menuButton(ICON.gear, t('settings'), null, () => go('settings')),
          menuButton(ICON.keys, t('controls'), null, () => go('help')),
          menuButton(ICON.home, t('main_menu'), null, () => onMainMenu()),
        ),
        h('div.sfui-menu-sub', `${acName}${sp ? ` · ${spawnText(sp, t).name}` : ''}`),
      );
    }
    return h('div.sfui-modal', { role: 'dialog', 'aria-label': t('paused'), onclick: (e) => e.target === e.currentTarget && onResume() }, panel);
  }

  function renderPause() {
    const next = buildPause();
    if (pauseEl) pauseEl.replaceWith(next);
    else layer.appendChild(next);
    pauseEl = next;
  }

  // ------------------------------------------------------------------ api
  const api = {
    get startOpen() {
      return !!startEl;
    },
    get pauseOpen() {
      return !!pauseEl;
    },
    get pauseView() {
      return pauseView;
    },
    showStart() {
      api.hidePause();
      const next = buildStart();
      if (startEl) startEl.replaceWith(next);
      else layer.appendChild(next);
      startEl = next;
      setTimeout(() => startEl?._fly?.focus({ preventScroll: true }), 50);
    },
    hideStart() {
      startEl?.remove();
      startEl = null;
    },
    showPause(view = 'main') {
      api.hideStart();
      pauseView = view;
      renderPause();
    },
    hidePause() {
      pauseEl?.remove();
      pauseEl = null;
      pauseView = 'main';
    },
    /** back out of a pause sub-view; returns true if it did */
    back() {
      if (pauseEl && pauseView !== 'main') {
        pauseView = 'main';
        renderPause();
        return true;
      }
      return false;
    },
    /** Rebuild whatever is open (language / units / catalog changed). */
    rerender() {
      if (startEl) {
        const scroll = startEl.scrollTop;
        api.showStart();
        startEl.scrollTop = scroll;
      }
      if (pauseEl) renderPause();
    },
    /** A single setting changed: refresh the matching control if it is on screen. */
    sync(key) {
      liveControls.get(key)?.update();
    },
  };
  return api;
}
