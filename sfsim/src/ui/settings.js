// Settings sheet: General / Graphics / Sound / Flight. Every control writes engine.settings (other modules react
// to the 'settings' event) and re-syncs when settings change elsewhere (keys, presets).
import { QUALITY_PRESETS } from '../core/settings.js';
import { h } from './dom.js';
import { t, applyI18n } from './i18n.js';
import { segmented } from './setup.js';

const PRESET_KEYS = Object.keys(QUALITY_PRESETS.high);
export function currentPreset(settings) {
  const q = settings.get('quality');
  const p = QUALITY_PRESETS[q];
  if (!p) return 'custom';
  for (const k of PRESET_KEYS) if (settings.get(k) !== p[k]) return 'custom';
  return q;
}

export function buildSettings(ui, { initialTab = 'general' } = {}) {
  const S = ui.engine.settings, controls = [];
  const get = (k, d) => S.get(k) ?? d;
  const set = (k, v) => { S.set(k, v); };
  const track = (c) => { controls.push(c); return c.el; };

  const row = (labelKey, control, hint) => h('div.hx-set-row', h('div.hx-set-label', h('div', { i18n: labelKey }), hint ? h('div.hx-set-hint', { i18n: hint }) : null), control);
  const seg = (key, items, d) => track(segmented(items, () => get(key, d), (v) => set(key, v)));
  const toggle = (key, d = false, onSet) => {
    const b = h('button.hx-toggle', { type: 'button', role: 'switch', on: { click: () => { const v = !get(key, d); set(key, v); onSet?.(v); refresh(); } } }, h('span.hx-toggle-knob'));
    const refresh = () => { const v = !!get(key, d); b.classList.toggle('on', v); b.setAttribute('aria-checked', String(v)); };
    refresh();
    return track({ el: b, refresh });
  };
  const slider = (key, { min, max, step, d, fmt }) => {
    const input = h('input.hx-range', { type: 'range', min: String(min), max: String(max), step: String(step), 'aria-label': key });
    const val = h('span.hx-range-val');
    const refresh = () => { const v = Number(get(key, d)); input.value = String(v); val.textContent = fmt(v); input.style.setProperty('--p', `${((v - min) / (max - min)) * 100}%`); };
    input.addEventListener('input', () => { const v = Number(input.value); set(key, v); refresh(); });
    refresh();
    return track({ el: h('div.hx-range-wrap', input, val), refresh });
  };
  const pct = (v) => `${Math.round(v * 100)}%`;
  const qItems = (vals) => vals.map((v) => ({ value: v, i18n: `q.${v}` }));

  // General
  const langSeg = track(segmented([{ value: 'en', text: 'English' }, { value: 'tr', text: 'Türkçe' }], () => get('language', 'en'), (v) => set('language', v)));
  const general = h('div.hx-set-group',
    row('set.language', langSeg),
    row('set.showHud', toggle('showHud', true)),
    row('set.hudTapes', toggle('hudTapes', false)),
    row('set.fps', toggle('showFps', false)));

  // Graphics
  const presetSeg = segmented(qItems(['low', 'medium', 'high', 'ultra']), () => currentPreset(S), (v) => set('quality', v));
  const customTag = h('span.hx-tag', { i18n: 'q.custom' });
  const presetCtl = h('div.hx-preset', presetSeg.el, customTag);
  controls.push({ el: presetCtl, refresh: () => { presetSeg.refresh(); customTag.classList.toggle('on', currentPreset(S) === 'custom'); } });
  const aaSeg = segmented([{ value: 'off', i18n: 'q.off' }, { value: 'taa', text: 'TAA' }, { value: 'msaa', text: 'MSAA 4×' }],
    () => (get('msaa', 0) > 0 ? 'msaa' : get('taa', false) ? 'taa' : 'off'),
    (v) => { S.set('msaa', v === 'msaa' ? 4 : 0); S.set('taa', v === 'taa'); });
  controls.push(aaSeg);
  const graphics = h('div.hx-set-group',
    row('set.preset', presetCtl, 'set.presetNote'),
    h('div.hx-set-sub', { i18n: 'set.advanced' }),
    row('set.renderScale', slider('renderScale', { min: 0.5, max: 1, step: 0.05, d: 1, fmt: pct })),
    row('set.adaptive', toggle('adaptiveResolution', true)),
    row('set.shadows', seg('shadows', qItems(['off', 'low', 'high', 'ultra']), 'high')),
    row('set.clouds', seg('clouds', qItems(['low', 'medium', 'high', 'ultra']), 'high')),
    row('set.water', seg('water', qItems(['low', 'high', 'ultra']), 'high')),
    row('set.ao', seg('ao', qItems(['off', 'low', 'high']), 'high')),
    row('set.aa', aaSeg.el),
    row('set.postfx', seg('postfx', qItems(['low', 'high']), 'high')),
    row('set.terrain', slider('terrainDetail', { min: 0, max: 3, step: 1, d: 2, fmt: (v) => t(['q.low', 'q.medium', 'q.high', 'q.ultra'][v] || 'q.high') })),
    row('set.city', slider('cityRadius', { min: 1500, max: 6000, step: 500, d: 4000, fmt: (v) => `${(v / 1000).toFixed(1)} km` })),
    row('set.trees', slider('treeDensity', { min: 0, max: 1, step: 0.05, d: 0.85, fmt: pct })),
    row('set.traffic', slider('traffic', { min: 0, max: 1, step: 0.05, d: 0.85, fmt: pct })));

  // Sound
  const sound = h('div.hx-set-group',
    row('set.volume', slider('volume', { min: 0, max: 1, step: 0.05, d: 0.8, fmt: pct })),
    row('set.mute', toggle('muted', false)));

  // Flight
  const flight = h('div.hx-set-group',
    row('set.invert', toggle('invertPitch', false)),
    row('set.mouse', slider('mouseSensitivity', { min: 0.2, max: 3, step: 0.1, d: 1, fmt: (v) => `${v.toFixed(1)}×` })),
    row('set.assistRudder', toggle('assistRudder', ui.assistDefaults.rudder)),
    row('set.assistTrim', toggle('assistTrim', ui.assistDefaults.trim)),
    row('set.assistBrakes', toggle('assistBrakes', ui.assistDefaults.brakes)));

  const groups = { general, graphics, sound, flight };
  const tabs = {};
  const body = h('div.hx-sheet-body');
  const tabBar = h('div.hx-tabs', { role: 'tablist' }, ...Object.keys(groups).map((k) => (tabs[k] = h('button.hx-tab', { type: 'button', role: 'tab', i18n: `set.${k}`, on: { click: () => setTab(k) } }))));
  function setTab(k) {
    for (const [n, b] of Object.entries(tabs)) { b.classList.toggle('on', n === k); b.setAttribute('aria-selected', String(n === k)); }
    body.replaceChildren(groups[k]); body.scrollTop = 0;
  }
  const el = h('div.hx-sheet-inner', h('div.hx-sheet-head', h('div.hx-sheet-title', { i18n: 'set.title' }), tabBar), body);
  const refreshAll = () => { for (const c of controls) c.refresh(); };
  const off = ui.engine.events.on('settings', () => refreshAll());
  setTab(groups[initialTab] ? initialTab : 'general');
  return { el, setTab, relocalize: () => { for (const g of Object.values(groups)) applyI18n(g); refreshAll(); }, destroy: off, focusFirst: () => tabs.general.focus({ preventScroll: true }) };
}
