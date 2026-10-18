// Start menu: Flight (aircraft cards, spawn list, time/fog/clouds, first-flight hint, FLY),
// Missions (Görevler) and Settings tabs, language toggle and the data credits footer.
import { h } from './dom.js';
import { segmented, toggle, range, richText, throttle } from './widgets.js';
import { LOGO, AIRCRAFT_SIL, MISSION_ICONS, ICON, STAR } from './icons.js';
import { CREDITS } from './i18n.js';
import { fmtClock, sunTimes, ktToSpeed, speedUnit } from './format.js';

const TABS = [
  { id: 'flight', key: 'tab.flight', icon: ICON.plane },
  { id: 'missions', key: 'tab.missions', icon: ICON.flag },
  { id: 'settings', key: 'tab.settings', icon: ICON.sliders },
];

export const fogKey = (f) => (f < 0.12 ? 'fog.0' : f < 0.48 ? 'fog.1' : f < 0.75 ? 'fog.2' : 'fog.3');
export const cloudKey = (c) => (c < 0.1 ? 'clouds.0' : c < 0.3 ? 'clouds.1' : c < 0.55 ? 'clouds.2' : c < 0.8 ? 'clouds.3' : 'clouds.4');

/** Name of the time of day around San Francisco's late-September sun. */
export function todKey(hour, sun = sunTimes()) {
  const t = ((hour % 24) + 24) % 24;
  if (t < sun.sunrise - 0.6 || t >= sun.sunset + 0.75) return 'tod.night';
  if (t < sun.sunrise + 0.5) return 'tod.dawn';
  if (t < 11) return 'tod.morning';
  if (t < 14) return 'tod.noon';
  if (t < sun.sunset - 1.2) return 'tod.afternoon';
  if (t < sun.sunset) return 'tod.golden';
  return 'tod.dusk';
}

/** Icon for a spawn entry. */
function spawnIcon(s) {
  if (s.onGround && (s.gate || /(^|-)gate$/.test(s.id ?? ''))) return ICON.gate;
  if (s.onGround) return ICON.runway;
  if (s.speedKind === 'approach' || /final/.test(s.id ?? '')) return ICON.glide;
  return ICON.plane;
}

/**
 * Settings panel (used by the menu's Settings tab and the pause screen).
 * @returns {HTMLElement}
 */
export function buildSettings(ui) {
  const { t, settings } = ui;
  const set = (key, value) => settings.set(key, value);
  // rows holding a segmented control ('seg') may put it under the label when the two don't fit
  // side by side (styles.js); toggles and the volume slider always stay beside their label
  const row = (label, desc, control, wide = false) => {
    const seg = control.classList.contains('sfui-seg');
    return h(
      'div',
      { class: `sfui-set${wide ? ' wide' : ''}${seg ? ' seg' : ''}${seg && desc ? ' has-dsc' : ''}` },
      h('div', { class: 'txt' }, h('div', { class: 'lbl' }, label), desc ? h('div', { class: 'dsc' }, desc) : null),
      control,
    );
  };
  const vol = range({
    min: 0,
    max: 1,
    step: 0.05,
    value: settings.volume ?? 0.7,
    ariaLabel: t('set.volume'),
    valueText: (v) => `${Math.round(v * 100)}%`,
    onInput: throttle((v) => set('volume', v), 80),
    onCommit: (v) => set('volume', v),
  });
  return h(
    'div',
    { class: 'sfui-settings' },
    row(t('set.quality'), t('set.qualityDesc'), segmented(['low', 'medium', 'high'].map((q) => ({ value: q, label: t(`q.${q}`) })), settings.quality, (v) => set('quality', v), t('set.quality'))),
    row(
      t('set.units'),
      null,
      segmented(
        [
          { value: 'imperial', label: t('units.imperial'), short: t('units.imperialShort') },
          { value: 'metric', label: t('units.metric'), short: t('units.metricShort') },
        ],
        settings.units,
        (v) => set('units', v),
        t('set.units'),
      ),
    ),
    row(t('menu.language'), null, segmented([{ value: 'tr', label: 'Türkçe' }, { value: 'en', label: 'English' }], settings.lang, (v) => set('lang', v), t('menu.language'))),
    row(t('set.assist'), t('set.assistDesc'), toggle(settings.flightAssist, (v) => set('flightAssist', v), t('set.assist'))),
    row(t('set.traffic'), t('set.trafficDesc'), toggle(settings.traffic, (v) => set('traffic', v), t('set.traffic'))),
    row(t('set.callouts'), t('set.calloutsDesc'), toggle(settings.callouts, (v) => set('callouts', v), t('set.callouts'))),
    row(t('set.invert'), t('set.invertDesc'), toggle(settings.invertPitch, (v) => set('invertPitch', v), t('set.invert'))),
    row(t('set.hud'), t('set.hudDesc'), toggle(settings.showHud, (v) => set('showHud', v), t('set.hud'))),
    row(t('set.volume'), null, vol, true),
  );
}

export function createMenu(ui) {
  const { t, loc, settings } = ui;
  let tab = 'flight';
  let el = null;
  const pending = { aircraftId: settings.aircraftId, spawnId: settings.spawnId };

  const aircraftList = () => ui.aircraftList();
  const spawnList = () => ui.spawnList();
  const configOf = (id) => aircraftList().find((a) => a.id === id) ?? aircraftList()[0];

  function header() {
    return h(
      'div',
      { class: 'sfui-menu-head' },
      h('div', { class: 'sfui-logo', html: LOGO }),
      h('div', { class: 'sfui-brand' }, h('h1', { id: 'sfui-menu-title' }, h('span', null, 'SF'), ' FLIGHT SIM'), h('p', null, t('menu.subtitle'))),
      h('div', { class: 'grow' }),
      segmented([{ value: 'tr', label: 'TR' }, { value: 'en', label: 'EN' }], settings.lang, (v) => settings.set('lang', v), t('menu.language')),
    );
  }

  function tabs() {
    const btns = TABS.map((tb, i) => {
      const b = h('button', { type: 'button', class: 'sfui-tab', role: 'tab', id: `sfui-tab-${tb.id}`, 'aria-selected': String(tab === tb.id), 'aria-controls': 'sfui-menu-body', tabindex: tab === tb.id ? '0' : '-1', html: tb.icon });
      b.append(t(tb.key));
      b.addEventListener('click', () => setTab(tb.id));
      b.addEventListener('keydown', (e) => {
        const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (!d) return;
        e.preventDefault();
        const nt = TABS[(i + d + TABS.length) % TABS.length].id;
        setTab(nt);
        el?.querySelector(`#sfui-tab-${nt}`)?.focus();
      });
      return b;
    });
    return h('div', { class: 'sfui-tabs', role: 'tablist', 'aria-label': t('menu.dialog') }, btns);
  }

  /**
   * Radiogroup keyboard model (WAI-ARIA): only the checked item is in the Tab order; arrow keys move
   * the selection to the previous / next item and keep the focus on it.
   */
  function radioKeys(btn, ids, index, pick) {
    btn.tabIndex = btn.getAttribute('aria-checked') === 'true' ? 0 : -1;
    btn.addEventListener('keydown', (e) => {
      const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
      if (!d) return;
      e.preventDefault();
      e.stopPropagation();
      const id = ids[(index + d + ids.length) % ids.length];
      pick(id);
      el?.querySelector(`[data-id="${CSS.escape(id)}"]`)?.focus();
    });
  }

  // ---------------------------------------------------------------- flight tab
  function aircraftCards() {
    const units = settings.units;
    const list = aircraftList();
    const ids = list.map((a) => a.id);
    const pickAircraft = (id) => {
      pending.aircraftId = id;
      render();
    };
    const cards = list.map((a, i) => {
      const vr = a.vSpeeds?.vr;
      const kind = t(`ac.engine.${a.engine === 'jet' ? 'jet' : 'piston'}`);
      const card = h(
        'button',
        { type: 'button', class: 'sfui-ac', role: 'radio', 'aria-checked': String(pending.aircraftId === a.id), 'data-id': a.id },
        h('span', { class: 'check', html: ICON.check }),
        h('span', { class: 'sil', html: AIRCRAFT_SIL[a.id] ?? AIRCRAFT_SIL.c172 }),
        h('span', { class: 'nm' }, a.name ?? a.id),
        h(
          'span',
          { class: 'tags' },
          h('span', { class: 'sfui-chip io' }, (a.engineCount ?? 1) > 1 ? t('ac.engines', { n: a.engineCount, kind }) : kind.charAt(0).toLocaleUpperCase(ui.lang()) + kind.slice(1)),
          vr ? h('span', { class: 'sfui-chip' }, `Vr ${Math.round(ktToSpeed(vr, units))} ${speedUnit(units)}`) : null,
          a.wingspan ? h('span', { class: 'sfui-chip span', title: t('ac.span') }, `↔ ${Math.round(a.wingspan)} m`) : null,
        ),
        h('span', { class: 'desc' }, loc(a.description) || ''),
      );
      card.addEventListener('click', () => pickAircraft(a.id));
      radioKeys(card, ids, i, pickAircraft);
      return card;
    });
    return h('div', { class: 'sfui-aircraft', role: 'radiogroup', 'aria-label': t('menu.aircraft') }, cards);
  }

  function spawnPicker() {
    const list = spawnList();
    const sel = list.find((s) => s.id === pending.spawnId) ?? list[0];
    const ids = list.map((s) => s.id);
    const pickSpawn = (id) => {
      pending.spawnId = id;
      render();
    };
    const items = list.map((s, i) => {
      const b = h(
        'button',
        { type: 'button', class: 'sfui-spawn', role: 'radio', 'aria-checked': String(sel?.id === s.id), title: loc(s.description), 'data-id': s.id },
        h('span', { class: 'ico', html: spawnIcon(s) }),
        h('span', { class: 'nm' }, loc(s.name) || s.id),
        h('span', { class: `sfui-chip ${s.onGround ? 'gnd' : 'air'}` }, t(s.onGround ? 'menu.onGround' : 'menu.inAir')),
      );
      b.addEventListener('click', () => pickSpawn(s.id));
      radioKeys(b, ids, i, pickSpawn);
      b.addEventListener('dblclick', () => {
        pending.spawnId = s.id;
        ui.fly({ ...pending });
      });
      return b;
    });
    return h(
      'div',
      null,
      h('div', { class: 'sfui-spawns', role: 'radiogroup', 'aria-label': t('menu.spawn') }, items),
      h('div', { class: 'sfui-spawn-desc', 'aria-live': 'polite' }, sel ? loc(sel.description) : ''),
    );
  }

  function conditions() {
    const sun = sunTimes();
    const todVal = h('span', { class: 'val' });
    const fogVal = h('span', { class: 'val' });
    const cloudVal = h('span', { class: 'val' });
    const showTod = (v) => todVal.replaceChildren(h('span', { class: 'num' }, fmtClock(v)), t(todKey(v, sun)));
    const showFog = (v) => (fogVal.textContent = t(fogKey(v)));
    const showCloud = (v) => (cloudVal.textContent = t(cloudKey(v)));
    showTod(settings.timeOfDay);
    showFog(settings.fog);
    showCloud(settings.clouds);
    const live = (key, ms = 120) => throttle((v) => settings.set(key, v), ms);
    const tod = range({
      min: 0,
      max: 24,
      step: 0.25,
      value: settings.timeOfDay,
      cls: 'tod',
      ariaLabel: t('menu.time'),
      valueText: (v) => `${fmtClock(v)} ${t(todKey(v, sun))}`,
      onInput: ((f) => (v) => {
        showTod(v);
        f(v);
      })(live('timeOfDay', 150)),
      onCommit: (v) => settings.set('timeOfDay', v),
    });
    const pct = (hr) => `${(hr / 24) * 100}%`;
    const marks = h(
      'div',
      { class: 'marks' },
      h('div', { class: 'mark', style: { left: pct(sun.sunrise) }, title: t('menu.sunrise') }, h('span', null, `☀↑ ${fmtClock(sun.sunrise)}`)),
      h('div', { class: 'mark set', style: { left: pct(sun.sunset) }, title: t('menu.sunset') }, h('span', null, `☀↓ ${fmtClock(sun.sunset)}`)),
    );
    const fog = range({
      min: 0,
      max: 1,
      step: 0.05,
      value: settings.fog,
      ariaLabel: t('menu.fog'),
      valueText: (v) => t(fogKey(v)),
      onInput: ((f) => (v) => {
        showFog(v);
        f(v);
      })(live('fog', 200)),
      onCommit: (v) => settings.set('fog', v),
    });
    const clouds = range({
      min: 0,
      max: 1,
      step: 0.05,
      value: settings.clouds,
      ariaLabel: t('menu.clouds'),
      valueText: (v) => t(cloudKey(v)),
      onInput: ((f) => (v) => {
        showCloud(v);
        f(v);
      })(live('clouds', 200)),
      onCommit: (v) => settings.set('clouds', v),
    });
    return h(
      'div',
      { class: 'sfui-panel' },
      h('label', { class: 'sfui-slider' }, h('div', { class: 'row' }, h('span', { class: 'lbl' }, t('menu.time')), todVal), h('div', { class: 'sfui-range-wrap tall' }, tod, marks), h('div', { style: 'height:14px' })),
      h('label', { class: 'sfui-slider' }, h('div', { class: 'row' }, h('span', { class: 'lbl' }, t('menu.fog')), fogVal), h('div', { class: 'sfui-range-wrap' }, fog)),
      h('label', { class: 'sfui-slider' }, h('div', { class: 'row' }, h('span', { class: 'lbl' }, t('menu.clouds')), cloudVal), h('div', { class: 'sfui-range-wrap' }, clouds)),
    );
  }

  function hintCard() {
    const spawn = spawnList().find((s) => s.id === pending.spawnId);
    const cfg = configOf(pending.aircraftId);
    const units = settings.units;
    const vars = { vr: Math.round(ktToSpeed(cfg?.vSpeeds?.vr ?? 55, units)), unit: speedUnit(units) };
    let keys;
    if (ui.touch) keys = ['hint.touch1', 'hint.touch2', spawn?.onGround === false ? 'hint.a3touch' : 'hint.touch3'];
    else if (spawn && !spawn.onGround) keys = ['hint.a1', 'hint.a2', 'hint.a3'];
    else keys = ['hint.g1', 'hint.g2', cfg?.retractableGear ? 'hint.g3gear' : 'hint.g3'];
    return h(
      'div',
      { class: 'sfui-hintcard' },
      h('div', { class: 't', html: ICON.bulb }, t('hint.title')),
      h(
        'ol',
        null,
        keys.map((k) => h('li', null, richText(t(k, vars)))),
      ),
    );
  }

  function flightTab() {
    const fly = h('button', { type: 'button', class: 'sfui-btn primary sfui-fly', html: ICON.play });
    fly.append(t('menu.fly'));
    if (!ui.touch) fly.append(h('kbd', null, 'Enter'));
    fly.addEventListener('click', () => ui.fly({ ...pending }));
    return h(
      'div',
      { class: 'sfui-flight' },
      h(
        'div',
        { class: 'sfui-col' },
        h('section', null, h('h3', { class: 'sfui-sec-title' }, t('menu.aircraft')), aircraftCards()),
        h('section', null, h('h3', { class: 'sfui-sec-title' }, t('menu.spawn')), spawnPicker()),
      ),
      h(
        'div',
        { class: 'sfui-col' },
        h('section', null, h('h3', { class: 'sfui-sec-title' }, t('menu.conditions')), conditions()),
        hintCard(),
        h('div', { class: 'sfui-flyhost' }, fly),
      ),
    );
  }

  // ---------------------------------------------------------------- missions tab
  function missionsTab() {
    const acSel = segmented(
      aircraftList().map((a) => ({ value: a.id, label: a.shortName ?? a.name ?? a.id })),
      pending.aircraftId,
      (v) => {
        pending.aircraftId = v;
        render();
      },
      t('menu.aircraft'),
    );
    const cards = ui.missionList().map((m) => {
      const best = ui.bestScore(m.id, pending.aircraftId);
      const start = h('button', { type: 'button', class: 'sfui-btn primary', html: ICON.play });
      start.append(t('missions.start'));
      start.addEventListener('click', () => ui.startMission(m.id, { aircraftId: pending.aircraftId }));
      const meta = m.id.startsWith('landing') ? t('missions.landing') : t('missions.rings', { n: m.ringCount ?? '–' });
      return h(
        'article',
        { class: 'sfui-mcard' },
        h('div', { class: 'mi', html: MISSION_ICONS[m.icon] ?? MISSION_ICONS.bridge }),
        h('h3', null, loc(m.name)),
        h('p', null, loc(m.desc)),
        h(
          'div',
          { class: 'foot' },
          h('span', { class: 'sfui-chip io' }, meta),
          h(
            'span',
            { class: 'best' },
            best ? [h('span', { class: 'sfui-stars', html: [0, 1, 2].map((i) => STAR(i < best.stars)).join('') }), h('b', null, String(best.score)), t('missions.best')] : t('missions.none'),
          ),
          start,
        ),
      );
    });
    return h('div', null, h('div', { class: 'sfui-missions-top' }, h('span', null, t('missions.intro')), h('div', { class: 'acsel' }, acSel)), h('div', { class: 'sfui-mlist' }, cards));
  }

  // ---------------------------------------------------------------- frame
  function setTab(id) {
    tab = id;
    render();
  }

  function render() {
    if (!el) return;
    const active = document.activeElement;
    const focusKey = active && el.contains(active) ? active.id || active.getAttribute('data-id') : null;
    const body = h('div', { class: 'sfui-menu-body', id: 'sfui-menu-body', role: 'tabpanel', 'aria-labelledby': `sfui-tab-${tab}` }, tab === 'flight' ? flightTab() : tab === 'missions' ? missionsTab() : buildSettings(ui));
    const prevBody = el.querySelector('.sfui-menu-body');
    const scroll = prevBody?.scrollTop ?? 0;
    // short desktop windows: FLY lives in the footer row, which is always visible (CSS picks one)
    let footFly = null;
    if (tab === 'flight') {
      footFly = h('button', { type: 'button', class: 'sfui-btn primary sfui-fly sfui-fly-foot', html: ICON.play });
      footFly.append(t('menu.fly'));
      if (!ui.touch) footFly.append(h('kbd', null, 'Enter'));
      footFly.addEventListener('click', () => ui.fly({ ...pending }));
    }
    const card = h(
      'div',
      { class: 'sfui-card sfui-menu', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'sfui-menu-title' },
      header(),
      tabs(),
      body,
      h('footer', { class: 'sfui-menu-foot' }, h('span', { class: 'credits' }, CREDITS), h('span', { class: 'ver' }, 'SF Flight Sim v3'), footFly),
    );
    if (el.firstChild) card.style.animation = 'none';
    // phones: a fixed FLY bar outside the card (the card's backdrop-filter traps fixed children)
    let bar = null;
    if (tab === 'flight') {
      const fly = h('button', { type: 'button', class: 'sfui-btn primary sfui-fly', html: ICON.play });
      fly.append(t('menu.fly'));
      fly.addEventListener('click', () => ui.fly({ ...pending }));
      bar = h('div', { class: 'sfui-flybar' }, fly);
      card.classList.add('has-flybar');
    }
    el.replaceChildren(card, ...(bar ? [bar] : []));
    const nb = el.querySelector('.sfui-menu-body');
    if (nb && scroll) nb.scrollTop = scroll;
    if (focusKey) el.querySelector(`#${CSS.escape(focusKey)}, [data-id="${CSS.escape(focusKey)}"]`)?.focus();
  }

  return {
    get isOpen() {
      return !!el;
    },
    get el() {
      return el;
    },
    get tab() {
      return tab;
    },
    pending,
    open({ tab: initial, keepPending = false } = {}) {
      if (!keepPending) {
        pending.aircraftId = settings.aircraftId;
        pending.spawnId = settings.spawnId;
      }
      if (initial) tab = initial;
      if (!el) {
        el = h('div', { class: 'sfui-overlay menu' });
        ui.layers.overlay.append(el);
      }
      render();
      // keyboards: focus the visible FLY button so Enter / Space starts immediately (touch devices
      // don't get the focus ring around it)
      if (!ui.touch) requestAnimationFrame(() => [...(el?.querySelectorAll('.sfui-fly') ?? [])].find((b) => b.offsetParent !== null)?.focus({ preventScroll: true }));
    },
    close() {
      el?.remove();
      el = null;
    },
    setTab,
    render,
  };
}
