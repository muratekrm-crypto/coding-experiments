// Settings + conditions panels, bound to ctx.settings. Shared by the start menu and the pause menu.
// Call render() after a language change (rebuilds the DOM); values follow 'settings:changed'.
import { h, clear } from './dom.js';
import { t } from './i18n.js';
import { segmented, toggle, slider } from './controls.js';
import { icon } from './art.js';
import { fmtClock } from './units.js';
import { SUNRISE, SUNSET, todPhaseKey, fogLabelKey, cloudLabelKey } from './catalog.js';

const pct = (h24) => `${((h24 / 24) * 100).toFixed(2)}%`;

/** CSS gradient of the sky colour over 24 h (night → dawn → day → golden hour → sunset → night). */
export const SKY_GRADIENT = `linear-gradient(90deg,
  #0b1233 0%, #141d45 ${pct(SUNRISE - 1)}, #6a4677 ${pct(SUNRISE - 0.3)}, #f2955e ${pct(SUNRISE)},
  #8cc8ff ${pct(SUNRISE + 1.2)}, #79bdff 50%, #78b8f5 ${pct(SUNSET - 1.6)}, #ffc35f ${pct(SUNSET - 0.5)},
  #ff6c43 ${pct(SUNSET)}, #7c3e6c ${pct(SUNSET + 0.6)}, #161e48 ${pct(SUNSET + 1.4)}, #0b1233 100%)`;

/** Time of day, Karl the Fog and clouds sliders. */
export function conditionsPanel(ctx) {
  const el = h('div', { class: 'sf-conditions' });
  let w = {};
  function render() {
    clear(el);
    const s = ctx.settings;
    const marks = h(
      'div',
      { class: 'sf-marks', 'aria-hidden': 'true' },
      h('span', { class: 'sf-mark', style: { left: pct(SUNRISE) }, title: t('cond.sunrise') }, icon('sunrise'), fmtClock(SUNRISE)),
      h('span', { class: 'sf-mark', style: { left: pct(SUNSET) }, title: t('cond.sunset') }, icon('sunset'), fmtClock(SUNSET)),
    );
    w.time = slider({
      id: 'cond-time',
      label: t('cond.time'),
      min: 0,
      max: 24,
      step: 0.25,
      value: s.timeOfDay,
      className: 'sky',
      marks,
      format: (v) => ({ main: fmtClock(v), sub: t(todPhaseKey(v)) }),
      ariaText: (v) => `${fmtClock(v)}, ${t(todPhaseKey(v))}`,
      onInput: (v) => s.set('timeOfDay', v >= 24 ? 23.99 : v),
    });
    w.time.input.style.setProperty('--sky', SKY_GRADIENT);
    w.fog = slider({
      id: 'cond-fog',
      label: t('cond.fog'),
      min: 0,
      max: 1,
      step: 0.01,
      value: s.fog,
      hint: t('cond.fogHint'),
      format: (v) => ({ main: `${Math.round(v * 100)}%`, sub: t(fogLabelKey(v)) }),
      ariaText: (v) => `${Math.round(v * 100)}%, ${t(fogLabelKey(v))}`,
      onInput: (v) => s.set('fog', v),
    });
    w.clouds = slider({
      id: 'cond-clouds',
      label: t('cond.clouds'),
      min: 0,
      max: 1,
      step: 0.01,
      value: s.clouds,
      format: (v) => ({ main: `${Math.round(v * 100)}%`, sub: t(cloudLabelKey(v)) }),
      ariaText: (v) => `${Math.round(v * 100)}%, ${t(cloudLabelKey(v))}`,
      onInput: (v) => s.set('clouds', v),
    });
    el.append(w.time.el, w.fog.el, w.clouds.el);
  }
  function sync(key, value) {
    if (key === 'timeOfDay') w.time?.set(value);
    else if (key === 'fog') w.fog?.set(value);
    else if (key === 'clouds') w.clouds?.set(value);
  }
  render();
  return { el, render, sync };
}

/** Graphics / units / language / assists / sound. */
export function settingsPanel(ctx, { compact = false } = {}) {
  const el = h('div', { class: 'sf-settings-grid' });
  let w = {};
  function render() {
    clear(el);
    const s = ctx.settings;
    w = {};
    const set = (key) => (v) => s.set(key, v);
    w.quality = segmented({
      id: 'set-quality',
      label: t('set.quality'),
      value: s.quality,
      onChange: set('quality'),
      options: ['low', 'medium', 'high'].map((q) => ({ value: q, label: t(`q.${q}`) })),
    });
    w.units = segmented({
      id: 'set-units',
      label: t('set.units'),
      value: s.units,
      onChange: set('units'),
      options: [
        { value: 'imperial', label: t('units.imperial') },
        { value: 'metric', label: t('units.metric') },
      ],
    });
    w.lang = segmented({
      id: 'set-lang',
      label: t('set.lang'),
      value: s.lang,
      onChange: set('lang'),
      options: [
        { value: 'tr', label: 'Türkçe' },
        { value: 'en', label: 'English' },
      ],
    });
    w.showHud = toggle({ id: 'set-hud', title: t('set.hud'), desc: t('set.hudDesc'), checked: s.showHud, onChange: set('showHud') });
    w.flightAssist = toggle({ id: 'set-assist', title: t('set.assist'), desc: t('set.assistDesc'), checked: s.flightAssist, onChange: set('flightAssist') });
    w.invertPitch = toggle({ id: 'set-invert', title: t('set.invert'), desc: t('set.invertDesc'), checked: s.invertPitch, onChange: set('invertPitch') });
    w.traffic = toggle({ id: 'set-traffic', title: t('set.traffic'), desc: t('set.trafficDesc'), checked: s.traffic, onChange: set('traffic') });
    w.callouts = toggle({ id: 'set-callouts', title: t('set.callouts'), desc: t('set.calloutsDesc'), checked: s.callouts, onChange: set('callouts') });
    w.volume = slider({
      id: 'set-volume',
      label: t('set.volume'),
      min: 0,
      max: 1,
      step: 0.01,
      value: s.volume,
      format: (v) => ({ main: `${Math.round(v * 100)}%` }),
      onInput: set('volume'),
    });
    const field = (label, control) =>
      h('div', { class: 'sf-field' }, h('div', { class: 'sf-field-head' }, h('span', { class: 'sf-field-label' }, label)), control.el);
    el.append(
      h(
        'div',
        { class: 'sf-settings-col' },
        h('h3', { class: 'sf-eyebrow' }, t('set.display')),
        field(t('set.quality'), w.quality),
        field(t('set.units'), w.units),
        field(t('set.lang'), w.lang),
        w.showHud.el,
      ),
      h(
        'div',
        { class: 'sf-settings-col' },
        h('h3', { class: 'sf-eyebrow' }, t('set.flying')),
        w.flightAssist.el,
        w.invertPitch.el,
        h('h3', { class: 'sf-eyebrow', style: { marginTop: compact ? '12px' : '18px' } }, t('set.world')),
        w.traffic.el,
        w.callouts.el,
        h('div', { style: { marginTop: '10px' } }, w.volume.el),
      ),
    );
  }
  function sync(key, value) {
    w[key]?.set?.(value);
  }
  render();
  return { el, render, sync };
}
