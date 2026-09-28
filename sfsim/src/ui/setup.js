// Flight setup panel (main menu + pause "New flight"): tabs Aircraft / Departure / Conditions and a summary bar
// with the FLY button. Time and weather preview live in the 3D scene behind the glass.
import { AIRCRAFT } from '../aircraft/types.js';
import { SPAWN_LIST, resolveSpawn } from '../core/spawns.js';
import { WEATHER_PRESETS } from '../core/env.js';
import { MAG_VAR, FT } from '../core/geo.js';
import { h, icon } from './dom.js';
import { t, loc, fmtInt, fmtTime } from './i18n.js';

export const AC_INFO = {
  c172p: { thumb: 'src/ui/img/c172p.jpg', specs: [['spec.engine', 'Lycoming O-320 · 160 hp'], ['spec.cruise', '122 kt'], ['spec.seats', '4']] },
  a320: { thumb: 'src/ui/img/a320.jpg', specs: [['spec.engines', '2 × CFM56-5B'], ['spec.cruise', 'Mach 0.78'], ['spec.seats', '150–180']] },
  f16: { thumb: 'src/ui/img/f16.jpg', specs: [['spec.engine', 'F110-GE-129 · A/B'], ['spec.top', 'Mach 2'], ['spec.crew', '1']] },
};
export const TIME_PRESETS = [['tp.sunrise', 7.0, 'sunrise'], ['tp.morning', 9.5, 'sun'], ['tp.noon', 13.0, 'sun'], ['tp.golden', 18.25, 'sunset'], ['tp.sunset', 18.9, 'sunset'], ['tp.night', 21.5, 'moon']];
export const WX_ICON = { clear: 'sun', fewClouds: 'cloudSun', scattered: 'clouds', overcast: 'cloud', karlFog: 'fog' };
const CAT_KEY = { piston: 'cat.piston', jet: 'cat.jet', fighter: 'cat.fighter' };

export function timeName(hours) {
  let best = null, bd = 0.75;
  for (const [k, v] of TIME_PRESETS) { const d = Math.abs(v - hours); if (d <= bd) { bd = d; best = k; } }
  return best ? t(best) : '';
}
export function aircraftName(id) { return AIRCRAFT.find((a) => a.id === id)?.name || id || '—'; }
export function spawnShort(id) { const s = SPAWN_LIST.find((x) => x.id === id); return s ? loc(s.label).split(' — ')[0] : id; }

function setThumb(el, id) {
  const info = AC_INFO[id];
  el.replaceChildren();
  el.style.backgroundImage = info?.thumb ? `url("${info.thumb}")` : '';
  if (!info?.thumb) el.appendChild(icon('plane'));
  return el;
}
function thumb(id, cls = 'hx-thumb') { return setThumb(h(`div.${cls}`), id); }

/**
 * opts: { initial: {aircraft, spawn, time, weather, camera}, mode: 'main'|'pause', onFly(sel), onChange?(sel) }
 * returns { el, panel, summary, sel, setTab(name), relocalize(), focusFirst() }
 */
export function buildFlightSetup(ui, opts) {
  const engine = ui.engine;
  const sel = { aircraft: 'c172p', spawn: 'sfo-01r', time: 17.25, weather: 'fewClouds', camera: 'chase', ...opts.initial };
  if (!AIRCRAFT.some((a) => a.id === sel.aircraft)) sel.aircraft = AIRCRAFT[0]?.id;
  if (!SPAWN_LIST.some((s) => s.id === sel.spawn)) sel.spawn = SPAWN_LIST[0]?.id;
  if (!WEATHER_PRESETS[sel.weather]) sel.weather = 'fewClouds';
  let tab = 'aircraft';
  const tabs = {}, sections = {};

  // ---- Aircraft --------------------------------------------------------------------------------------
  const acCards = AIRCRAFT.map((a) => {
    const info = AC_INFO[a.id];
    const specs = h('div.hx-specs', ...(info?.specs || []).map(([k, v]) => h('div.hx-spec', h('span.hx-spec-k', { i18n: k }), h('span.hx-spec-v', { text: v }))));
    const card = h('button.hx-card.hx-ac-card', { type: 'button', dataset: { id: a.id }, on: { click: () => { sel.aircraft = a.id; refresh(); } } },
      thumb(a.id),
      h('div.hx-card-body',
        h('div.hx-card-kicker', { i18n: CAT_KEY[a.category] || 'cat.other' }),
        h('div.hx-card-title', { text: a.name }),
        specs),
      h('div.hx-check', icon('check')));
    return card;
  });
  sections.aircraft = h('div.hx-list.hx-ac-list', acCards);

  // ---- Departure -------------------------------------------------------------------------------------
  const spawnMeta = (id) => {
    try {
      const s = resolveSpawn(engine, id);
      const hdg = Math.round(((s.heading - MAG_VAR) % 360 + 360) % 360) || 360;
      return { ground: !!s.onGround, text: s.onGround ? `${t('spawn.ground')} · ${t('spawn.hdg')} ${String(hdg).padStart(3, '0')}°`
        : `${t('spawn.air')} · ${fmtInt((s.altitude ?? s.position.y) / FT)} ft · ${Math.round((s.speed || 0) / 0.514444)} kt · ${t('spawn.hdg')} ${String(hdg).padStart(3, '0')}°` };
    } catch { return { ground: id.startsWith('sfo-') && !id.endsWith('final'), text: '' }; }
  };
  const spRows = SPAWN_LIST.map((s) => {
    const meta = spawnMeta(s.id);
    const title = h('div.hx-row-title'), sub = h('div.hx-row-sub', { text: meta.text });
    const row = h('button.hx-row.hx-spawn', { type: 'button', dataset: { id: s.id }, on: { click: () => { sel.spawn = s.id; refresh(); } } },
      h('div.hx-row-icon', icon(meta.ground ? 'runway' : 'takeoff')), h('div.hx-row-text', title, sub), h('div.hx-check', icon('check')));
    row._loc = () => { title.textContent = loc(s.label); sub.textContent = spawnMeta(s.id).text; };
    return row;
  });
  sections.location = h('div.hx-list.hx-spawn-list', spRows);

  // ---- Conditions ------------------------------------------------------------------------------------
  const timeBig = h('div.hx-time-big'), timeName_ = h('div.hx-time-name'), dateEl = h('div.hx-time-date', { i18n: 'date.long' });
  const slider = h('input.hx-range.hx-day-range', { type: 'range', min: '0', max: '24', step: '0.25', value: String(sel.time), 'aria-label': 'time' });
  let previewPending = false;
  const preview = () => {
    if (previewPending) return; previewPending = true;
    requestAnimationFrame(() => { previewPending = false; try { engine.sky?.setTimeOfDay?.(sel.time); } catch (e) { console.warn('[ui] time preview', e); } });
  };
  slider.addEventListener('input', () => { sel.time = Number(slider.value) % 24; refresh(); preview(); });
  const presetChips = TIME_PRESETS.map(([k, v, ic]) => h('button.hx-chip', { type: 'button', dataset: { v: String(v) }, on: { click: () => { sel.time = v; slider.value = String(v); refresh(); preview(); } } },
    icon(ic), h('span', { i18n: k }), h('span.hx-chip-dim', { text: fmtTime(v) })));
  const wxCards = Object.entries(WEATHER_PRESETS).map(([id, w]) => {
    const name = h('div.hx-wx-name'), desc = h('div.hx-wx-desc'), det = h('div.hx-wx-det');
    const card = h('button.hx-card.hx-wx', { type: 'button', dataset: { id }, on: { click: () => {
      sel.weather = id; refresh();
      try { engine.clouds?.setWeather?.(id); } catch (e) { console.warn('[ui] weather preview', e); }
    } } }, h('div.hx-wx-icon', icon(WX_ICON[id] || 'cloud')), h('div.hx-wx-text', name, desc, det), h('div.hx-check', icon('check')));
    card._loc = () => {
      name.textContent = loc(w.label); desc.textContent = t('wx.' + id);
      det.textContent = `${t('wx.wind')} ${String(w.windDir).padStart(3, '0')}° / ${Math.round(w.windSpeed / 0.514444)} kt · ${t('wx.vis')} ${Math.round(w.visibility / 1000)} km`
        + (w.cloudCover > 0.05 ? ` · ${t('wx.base')} ${fmtInt(Math.round(w.cloudBase / FT / 100) * 100)} ft` : '');
    };
    return card;
  });
  const flowSeg = segmented([0, 1, 10, 60].map((v) => ({ value: v, i18n: `flow.${v}` })), () => engine.settings.get('timeFlow') ?? 1, (v) => engine.settings.set('timeFlow', v));
  const qSeg = segmented(['low', 'medium', 'high', 'ultra'].map((v) => ({ value: v, i18n: `q.${v}` })), () => engine.settings.get('quality'), (v) => engine.settings.set('quality', v));
  sections.conditions = h('div.hx-cond',
    h('div.hx-field',
      h('div.hx-field-label', { i18n: 'cond.time' }),
      h('div.hx-time-row', h('div', timeBig, timeName_), dateEl),
      slider,
      h('div.hx-chips', presetChips)),
    h('div.hx-field', h('div.hx-field-label', { i18n: 'cond.weather' }), h('div.hx-wx-grid', wxCards)),
    h('div.hx-field.hx-field-inline', h('div.hx-field-label', { i18n: 'cond.flow' }), flowSeg.el),
    h('div.hx-field.hx-field-inline', h('div.hx-field-label', { i18n: 'cond.quality' }), qSeg.el));

  // ---- Panel + tabs ----------------------------------------------------------------------------------
  const body = h('div.hx-panel-body');
  const tabBar = h('div.hx-tabs', { role: 'tablist' }, ...['aircraft', 'location', 'conditions'].map((k) => {
    tabs[k] = h('button.hx-tab', { type: 'button', role: 'tab', dataset: { tab: k }, i18n: `tab.${k}`, on: { click: () => setTab(k) } });
    return tabs[k];
  }));
  const panel = h('div.hx-panel.hx-setup-panel', h('div.hx-panel-head', h('div.hx-eyebrow', { i18n: 'menu.freeFlight' }), tabBar), body);

  // ---- Summary bar -----------------------------------------------------------------------------------
  const sumAcThumb = h('div.hx-sum-thumb'), sumAc = h('div.hx-sum-val'), sumSp = h('div.hx-sum-val'), sumTime = h('div.hx-sum-val'), sumWx = h('div.hx-sum-val');
  const sumItem = (k, iconName, val, tabName, extra) => h('button.hx-sum-item', { type: 'button', on: { click: () => setTab(tabName) } },
    extra || h('div.hx-sum-icon', icon(iconName)), h('div.hx-sum-text', h('div.hx-sum-key', { i18n: k }), val));
  const flyBtn = h('button.hx-fly', { type: 'button', on: { click: () => opts.onFly?.({ ...sel }) } },
    h('span', { i18n: opts.mode === 'pause' ? 'menu.apply' : 'menu.fly' }), icon('play'));
  const summary = h('div.hx-summary',
    h('div.hx-sum-items',
      sumItem('sum.aircraft', 'plane', sumAc, 'aircraft', sumAcThumb),
      sumItem('sum.departure', 'pin', sumSp, 'location'),
      sumItem('sum.time', 'clock', sumTime, 'conditions'),
      sumItem('sum.weather', 'cloud', sumWx, 'conditions')),
    flyBtn);
  const el = h('div.hx-setup', panel, summary);

  function setTab(k) {
    tab = k;
    for (const [n, b] of Object.entries(tabs)) { b.classList.toggle('on', n === k); b.setAttribute('aria-selected', String(n === k)); }
    body.replaceChildren(sections[k]);
    body.scrollTop = 0;
  }
  function refresh() {
    for (const c of acCards) c.classList.toggle('on', c.dataset.id === sel.aircraft);
    for (const r of spRows) r.classList.toggle('on', r.dataset.id === sel.spawn);
    for (const c of wxCards) c.classList.toggle('on', c.dataset.id === sel.weather);
    for (const c of presetChips) c.classList.toggle('on', Math.abs(Number(c.dataset.v) - sel.time) < 0.01);
    timeBig.textContent = fmtTime(sel.time);
    timeName_.textContent = timeName(sel.time);
    slider.style.setProperty('--p', `${(sel.time / 24) * 100}%`);
    const ac = AIRCRAFT.find((a) => a.id === sel.aircraft);
    sumAc.textContent = ac?.name || sel.aircraft;
    setThumb(sumAcThumb, sel.aircraft);
    sumSp.textContent = spawnShort(sel.spawn);
    sumTime.textContent = fmtTime(sel.time);
    sumWx.textContent = loc(WEATHER_PRESETS[sel.weather]?.label) || sel.weather;
    flowSeg.refresh(); qSeg.refresh();
    opts.onChange?.({ ...sel });
  }
  const relocalize = () => { for (const r of spRows) r._loc(); for (const c of wxCards) c._loc(); refresh(); };
  const offSettings = engine.events.on('settings', ({ key }) => { if (key === 'quality' || key === 'timeFlow') { flowSeg.refresh(); qSeg.refresh(); } });
  relocalize();
  setTab(tab);
  return {
    el, panel, summary, sel, setTab, relocalize, flyBtn,
    focusFirst: () => (tabs[tab] || flyBtn).focus({ preventScroll: true }),
    destroy: () => offSettings(),
  };
}

/** Segmented control. items [{value, i18n|text}], get() -> current value, set(v). */
export function segmented(items, get, set, cls = '') {
  const btns = items.map((it) => h('button.hx-seg-btn', { type: 'button', i18n: it.i18n, text: it.i18n ? undefined : it.text,
    on: { click: () => { set(it.value); refresh(); } } }));
  const el = h(`div.hx-seg${cls ? '.' + cls : ''}`, { role: 'radiogroup' }, btns);
  function refresh() { const v = get(); btns.forEach((b, i) => { const on = items[i].value === v; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); }); }
  refresh();
  return { el, refresh };
}
