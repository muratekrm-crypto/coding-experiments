// Start menu: brand header, tabs (free flight: aircraft + starting point · missions · settings),
// conditions (time of day with sunrise/sunset marks, Karl the Fog, clouds), first-flight hint and the
// FLY button (Enter). Changing aircraft / spawn goes through ctx.settings.set (main.js respawns, so
// the paused 3D scene behind the menu previews the choice).
import { h, clear, trapFocus } from './dom.js';
import { t, tl, getLang } from './i18n.js';
import { icon, logo, aircraftArt, missionArt, star } from './art.js';
import { kbd, segmented } from './controls.js';
import { conditionsPanel, settingsPanel } from './panels.js';
import { aircraftInfo, aircraftIds, spawnName, spawnDescription, spawnKind } from './catalog.js';
import { toSpeed, unitLabels, fmtTime, fmtClock } from './units.js';
import { KT } from '../core/geo.js';

/** Data attribution (kept in the original English wording; label localized). */
export const CREDITS =
  '© OpenStreetMap contributors, Overture Maps Foundation · ESA WorldCover (CC-BY 4.0) · Contains modified Copernicus Sentinel data 2025 · Elevation: AWS Terrain Tiles (USGS/NOAA)';

/**
 * @param {object} ctx
 * @param {{ root:HTMLElement, catalog:()=>object, spawns:()=>object[], missions:()=>object,
 *   onFly:(o:{missionId:string|null})=>void, onContinue:()=>void, canContinue:()=>boolean, onHelp:()=>void }} deps
 */
export function createStartMenu(ctx, deps) {
  const el = h('div', { class: 'sf-menu sf-hidden', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'sf-menu-title' });
  deps.root.appendChild(el);
  trapFocus(el);
  let tab = 'free';
  let missionId = null;
  let open = false;
  const cond = conditionsPanel(ctx);
  const sets = settingsPanel(ctx);
  let flyBtn = null;
  let flyNote = null;
  let hintList = null;

  function render() {
    const focusId = document.activeElement?.dataset?.focusId;
    clear(el);
    cond.render();
    sets.render();
    const lang = getLang();

    // header
    const langSeg = segmented({
      id: 'menu-lang',
      label: t('set.lang'),
      value: ctx.settings.lang,
      onChange: (v) => ctx.settings.set('lang', v),
      options: [
        { value: 'tr', label: 'TR', title: 'Türkçe' },
        { value: 'en', label: 'EN', title: 'English' },
      ],
    });
    const helpBtn = h('button', { type: 'button', class: 'sf-iconbtn', title: t('help.title'), 'aria-label': t('help.title'), dataset: { focusId: 'menu-help' }, on: { click: () => deps.onHelp() } }, icon('keyboard'));
    const head = h(
      'header',
      { class: 'sf-head' },
      h(
        'div',
        { class: 'sf-brand' },
        h('div', { class: 'sf-mark-logo' }, logo()),
        h('div', null, h('h1', { class: 'sf-title', id: 'sf-menu-title' }, h('span', null, 'SF'), ' FLIGHT SIM'), h('p', { class: 'sf-subtitle' }, t('menu.subtitle'))),
      ),
      h('div', { class: 'sf-head-tools' }, langSeg.el, helpBtn),
    );

    // tabs
    const tabs = [
      ['free', 'plane', t('menu.tab.free')],
      ['missions', 'target', t('menu.tab.missions')],
      ['settings', 'sliders', t('menu.tab.settings')],
    ];
    const tabBar = h('div', { class: 'sf-tabs', role: 'tablist' });
    tabs.forEach(([id, ic, label], i) => {
      const b = h(
        'button',
        {
          type: 'button',
          class: 'sf-tab',
          role: 'tab',
          id: `sf-tab-${id}`,
          'aria-selected': tab === id ? 'true' : 'false',
          'aria-controls': 'sf-tabpanel',
          tabindex: tab === id ? '0' : '-1',
          dataset: { focusId: `tab-${id}` },
          on: {
            click: () => setTab(id),
            keydown: (e) => {
              const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
              if (!d) return;
              e.preventDefault();
              const next = tabs[(i + d + tabs.length) % tabs.length][0];
              setTab(next);
              el.querySelector(`#sf-tab-${next}`)?.focus();
            },
          },
        },
        icon(ic),
        label,
        id === 'missions' && missionId ? h('span', { class: 'sf-badge' }, '1') : null,
      );
      tabBar.appendChild(b);
    });
    const panel = h('div', { class: 'sf-tabpanel', id: 'sf-tabpanel', role: 'tabpanel', 'aria-labelledby': `sf-tab-${tab}` });
    if (tab === 'free') panel.append(aircraftSection(lang), spawnSection(lang));
    else if (tab === 'missions') panel.append(missionSection(lang));
    else panel.append(sets.el);
    const main = h('section', { class: 'sf-panel sf-main' }, tabBar, panel);

    // side column
    const condCard = h('section', { class: 'sf-panel sf-cond' }, h('h2', { class: 'sf-eyebrow' }, t('menu.conditions')), cond.el);
    hintList = h('ul', { class: 'sf-hint-steps' });
    const hint = h('section', { class: 'sf-panel sf-hintcard' }, h('h2', { class: 'sf-hint-title' }, icon('info'), t('menu.firstFlight')), hintList);
    fillHint();
    flyBtn = h('button', { type: 'button', class: 'sf-fly', dataset: { focusId: 'fly' }, on: { click: fly } });
    flyNote = h('div', { class: 'sf-flynote' });
    const summary = h('div', { class: 'sf-summary' });
    fillSummary(summary);
    const cont = deps.canContinue()
      ? h('button', { type: 'button', class: 'sf-btn wide', dataset: { focusId: 'continue', enter: 'self' }, on: { click: () => deps.onContinue() } }, h('span', null, t('menu.continue')), kbd('Esc'))
      : null;
    const flyWrap = h('div', { class: 'sf-flywrap' }, summary, cont, flyBtn);
    paintFly();
    const side = h('aside', { class: 'sf-side' }, condCard, hint, flyWrap);
    const credits = h('footer', { class: 'sf-credits' }, h('span', null, `${t('menu.credits')}:`), ` ${CREDITS}`);
    el.append(h('div', { class: 'sf-menu-inner' }, head, main, side, credits));
    if (focusId) el.querySelector(`[data-focus-id="${focusId}"]`)?.focus({ preventScroll: true });
  }

  function setTab(id) {
    if (tab === id) return;
    tab = id;
    render();
  }

  function paintFly() {
    if (!flyBtn) return;
    flyBtn.textContent = '';
    flyBtn.append(icon('play'), missionId ? t('menu.flyMission') : t('menu.fly'), kbd('Enter'));
    flyNote.textContent = '';
  }

  function fillSummary(box) {
    const acId = ctx.settings.aircraftId;
    const info = aircraftInfo(acId, deps.catalog()?.[acId]);
    const def = missionId ? deps.missions()?.list.find((m) => m.id === missionId) : null;
    const sp = (deps.spawns() ?? []).find((s) => s.id === ctx.settings.spawnId);
    const chip = (ic, text) => h('span', { class: 'sf-chip' }, icon(ic), h('b', null, text));
    box.append(chip('plane', info.short), def ? chip('target', tl(def.name)) : chip(sp ? spawnKind(sp) : 'runway', sp ? spawnName(sp) : '—'));
    if (!def) box.append(chip('clock', fmtClock(ctx.settings.timeOfDay)));
  }

  function fillHint() {
    if (!hintList) return;
    clear(hintList);
    const info = aircraftInfo(ctx.settings.aircraftId, deps.catalog()?.[ctx.settings.aircraftId]);
    const units = ctx.settings.units;
    const vr = Math.round(toSpeed((info.vSpeeds.vr ?? 55) * KT, units));
    const step = (keys, text) => h('li', null, ...keys.map((k) => kbd(k)), h('span', null, text));
    hintList.append(
      step(['R'], t('hint.throttle')),
      step(['S'], t(units === 'metric' ? 'hint.rotateMetric' : 'hint.rotate', { vr })),
      info.retractableGear ? step(['G'], t('hint.gear')) : step(['Z'], t('hint.flaps')),
      step(['I'], t('hint.help')),
    );
  }

  // ---- sections ------------------------------------------------------------------------------
  function aircraftSection(lang) {
    const catalog = deps.catalog() ?? {};
    const ids = aircraftIds(catalog);
    const units = ctx.settings.units;
    const lbl = unitLabels(units, lang);
    const grid = h('div', { class: 'sf-ac-grid', role: 'radiogroup', 'aria-label': t('menu.aircraft') });
    ids.forEach((id, i) => {
      const info = aircraftInfo(id, catalog[id]);
      const sel = ctx.settings.aircraftId === id;
      const spd = (kt) => Math.round(toSpeed(kt * KT, units));
      const span = info.wingspan ? (units === 'metric' ? `${info.wingspan.toFixed(1)} m` : `${Math.round(info.wingspan / 0.3048)} ft`) : null;
      const stats = [
        info.vSpeeds.vr ? ['Vr', `${spd(info.vSpeeds.vr)} ${lbl.speed}`] : null,
        info.vSpeeds.vne ? [info.engine === 'jet' ? 'Vmo' : 'Vne', `${spd(info.vSpeeds.vne)}`] : null,
        span ? [t('menu.stat.span'), span] : null,
        [t('menu.stat.engine'), t('menu.engine.count', { n: info.engineCount, type: t(`menu.engine.${info.engine === 'jet' ? 'jet' : 'piston'}`) })],
      ].filter(Boolean);
      const card = h(
        'button',
        {
          type: 'button',
          class: 'sf-card sf-ac',
          role: 'radio',
          'aria-checked': sel ? 'true' : 'false',
          tabindex: sel ? '0' : '-1',
          dataset: { focusId: `ac-${id}` },
          on: {
            click: () => selectAircraft(id),
            keydown: (e) => radioKeys(e, ids, i, (nid) => selectAircraft(nid), 'ac-'),
          },
        },
        h('span', { class: 'sf-check', 'aria-hidden': 'true' }, icon('check')),
        h('div', { class: 'sf-ac-art' }, aircraftArt(id)),
        h('div', { class: 'sf-ac-name' }, h('span', null, info.name), h('span', { class: `sf-diff ${info.difficulty}` }, t(`menu.difficulty.${info.difficulty}`))),
        h('div', { class: 'sf-ac-desc' }, tl(info.description, lang)),
        h('div', { class: 'sf-ac-stats' }, stats.map(([k, v]) => h('span', { class: 'sf-chip' }, `${k} `, h('b', null, v)))),
      );
      grid.appendChild(card);
    });
    return h('div', { class: 'sf-section' }, h('h3', { class: 'sf-eyebrow' }, t('menu.aircraft')), grid);
  }

  function spawnSection(lang) {
    const spawns = deps.spawns() ?? [];
    const ids = spawns.map((s) => s.id);
    const list = h('div', { class: 'sf-spawns', role: 'radiogroup', 'aria-label': t('menu.spawn') });
    spawns.forEach((sp, i) => {
      const sel = ctx.settings.spawnId === sp.id && !missionId;
      const kind = spawnKind(sp);
      list.appendChild(
        h(
          'button',
          {
            type: 'button',
            class: 'sf-spawn',
            role: 'radio',
            'aria-checked': sel ? 'true' : 'false',
            tabindex: sel || (!ids.includes(ctx.settings.spawnId) && i === 0) ? '0' : '-1',
            dataset: { focusId: `sp-${sp.id}` },
            on: {
              click: () => selectSpawn(sp.id),
              keydown: (e) => radioKeys(e, ids, i, (nid) => selectSpawn(nid), 'sp-'),
            },
          },
          h('span', { class: 'sf-spawn-ico' }, icon(kind)),
          h(
            'span',
            { class: 'sf-spawn-text' },
            h('span', { class: 'sf-spawn-name' }, spawnName(sp, lang)),
            h('span', { class: 'sf-spawn-desc' }, spawnDescription(sp, lang) || t(`menu.kind.${kind}`)),
          ),
        ),
      );
    });
    return h('div', { class: 'sf-section' }, h('h3', { class: 'sf-eyebrow' }, t('menu.spawn')), list);
  }

  function missionSection(lang) {
    const runner = deps.missions();
    const list = runner?.list ?? [];
    const ids = [null, ...list.map((m) => m.id)];
    const grid = h('div', { class: 'sf-missions', role: 'radiogroup', 'aria-label': t('menu.tab.missions') });
    const card = (id, i, art, name, desc, meta) =>
      h(
        'button',
        {
          type: 'button',
          class: 'sf-card sf-mission',
          role: 'radio',
          'aria-checked': missionId === id ? 'true' : 'false',
          tabindex: missionId === id ? '0' : '-1',
          dataset: { focusId: `ms-${id ?? 'free'}` },
          on: {
            click: () => selectMission(id),
            keydown: (e) => radioKeys(e, ids, i, (nid) => selectMission(nid), 'ms-'),
          },
        },
        h('span', { class: 'sf-check', 'aria-hidden': 'true' }, icon('check')),
        h('div', { class: 'sf-mission-art' }, art),
        h('div', { class: 'sf-mission-body' }, h('div', { class: 'sf-mission-name' }, name), h('div', { class: 'sf-mission-desc' }, desc), meta),
      );
    grid.appendChild(card(null, 0, missionArt('free'), t('menu.tab.free'), t('menu.freeFlightCard'), null));
    list.forEach((m, i) => {
      const best = runner.best(m.id);
      const stars = h('span', { class: 'sf-stars', 'aria-hidden': 'true' }, [0, 1, 2].map((k) => star(best ? k < best.stars : false)));
      const meta = h(
        'div',
        { class: 'sf-mission-meta' },
        h('span', { class: `sf-diff ${m.difficulty}` }, t(`menu.difficulty.${m.difficulty}`)),
        stars,
        h('span', { class: 'sf-best' }, best ? `${t('menu.best')}: ${best.grade} · ${m.kind === 'landing' ? `${best.total}` : fmtTime(best.timeS)}` : t('menu.notFlown')),
      );
      grid.appendChild(card(m.id, i + 1, missionArt(m.id), tl(m.name, lang), tl(m.description, lang), meta));
    });
    return h('div', { class: 'sf-section' }, h('p', { class: 'sf-intro' }, t('menu.missionsIntro')), grid);
  }

  function radioKeys(e, ids, i, select, prefix) {
    const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const nid = ids[(i + d + ids.length) % ids.length];
    select(nid);
    el.querySelector(`[data-focus-id="${prefix}${nid ?? 'free'}"]`)?.focus();
  }

  // ---- selection -----------------------------------------------------------------------------
  function selectAircraft(id) {
    if (ctx.settings.aircraftId !== id) ctx.settings.set('aircraftId', id);
    render();
  }

  function selectSpawn(id) {
    missionId = null;
    if (ctx.settings.spawnId !== id) ctx.settings.set('spawnId', id);
    render();
  }

  function selectMission(id) {
    missionId = id;
    render();
  }

  function fly() {
    deps.onFly({ missionId });
  }

  return {
    el,
    get open() {
      return open;
    },
    get tab() {
      return tab;
    },
    show(opts = {}) {
      if (opts.tab) tab = opts.tab;
      if ('missionId' in opts) missionId = opts.missionId;
      open = true;
      render();
      el.classList.remove('sf-hidden');
      el.scrollTop = 0;
    },
    hide() {
      open = false;
      if (el.contains(document.activeElement)) document.activeElement.blur();
      el.classList.add('sf-hidden');
    },
    render() {
      if (open) render();
    },
    fly,
    selectMission,
    setTab,
    /** settings changed elsewhere (N key, pause menu …) */
    sync(key, value) {
      if (!open) return;
      if (key === 'timeOfDay' || key === 'fog' || key === 'clouds') {
        cond.sync(key, value);
        if (key === 'timeOfDay') {
          const box = el.querySelector('.sf-summary');
          if (box) {
            box.textContent = '';
            fillSummary(box);
          }
        }
      }
      else if (key === 'aircraftId' || key === 'spawnId' || key === 'units') render();
      else sets.sync(key, value);
    },
  };
}
