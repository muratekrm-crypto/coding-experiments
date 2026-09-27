// Mission results: stars, grade, score, new-record badge and a per-criterion breakdown.
import { h, clear, trapFocus } from './dom.js';
import { t, tl, getLang } from './i18n.js';
import { icon, star } from './art.js';
import { kbd } from './controls.js';
import { fmtTime, toShort, unitLabels } from './units.js';

/**
 * @param {object} ctx
 * @param {{ root:HTMLElement, onRetry():void, onContinue():void, onMissions():void }} deps
 */
export function createResults(ctx, deps) {
  const el = h('div', { class: 'sf-overlay sf-results sf-hidden', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'sf-res-title' });
  deps.root.appendChild(el);
  trapFocus(el);
  let open = false;
  let data = null;

  function row(label, value, part) {
    return h(
      'div',
      { class: 'sf-res-row' },
      h('span', null, label),
      h('b', null, value),
      part != null ? h('div', { class: 'sf-res-bar', title: `${part}/25` }, h('i', { style: { width: `${(part / 25) * 100}%` } })) : h('span'),
    );
  }

  function render() {
    clear(el);
    if (!data) return;
    const { def, success, result, reason } = data;
    const units = ctx.settings.units;
    const lbl = unitLabels(units, getLang());
    const stars = success ? result.stars : 0;
    const rows = [];
    if (success && def.kind === 'rings') {
      rows.push(row(t('res.time'), fmtTime(result.timeS)));
      rows.push(row(t('res.rings'), `${result.rings - result.missed}/${result.rings}`));
      if (result.missed) rows.push(row(t('res.missed'), `${result.missed} · ${t('res.penalty')} +${result.missed * 5} s`));
      rows.push(row(t('res.par'), fmtTime(result.parS)));
    } else if (success && def.kind === 'landing') {
      const p = result.parts;
      const shortUnit = lbl.short.toLowerCase();
      const aim = toShort(Math.abs(result.fromAimM), units);
      rows.push(row(t('res.rate'), `${Math.round(result.sinkFpm)} fpm`, p.rate));
      rows.push(row(t('res.centreline'), `${toShort(Math.abs(result.lateralM), units).toFixed(1)} ${shortUnit}`, p.centreline));
      rows.push(row(t('res.aim'), `${Math.round(aim)} ${shortUnit} ${t(result.fromAimM >= 0 ? 'res.long' : 'res.short')}`, p.aim));
      const dv = Math.round(result.speedKt - result.vrefKt);
      rows.push(row(t('res.speed'), `${Math.round(result.speedKt)} kt (${dv >= 0 ? '+' : '−'}${Math.abs(dv)})`, p.speed));
    }
    const retry = h('button', { type: 'button', class: 'sf-btn primary', dataset: { focusId: 'r-retry' }, on: { click: deps.onRetry } }, icon('restart'), t('mission.retry'), kbd('Enter'));
    el.append(
      h(
        'div',
        { class: 'sf-panel sf-dialog' },
        h('div', { class: 'sf-res-kicker' }, tl(def.name)),
        h('h2', { class: `sf-res-title ${success ? '' : 'fail'}`, id: 'sf-res-title' }, success ? t('mission.complete') : t('mission.failed')),
        h('div', { class: 'sf-res-stars', 'aria-label': `${stars}/3` }, [0, 1, 2].map((i) => star(i < stars))),
        success
          ? h(
              'div',
              null,
              h('div', { class: 'sf-res-score' }, h('span', { class: 'sf-res-grade' }, result.grade), h('span', { class: 'sf-res-points' }, `${result.total} / 100 ${t('res.score').toLowerCase()}`)),
              data.newBest && data.prevBest ? h('div', { class: 'sf-res-badge' }, t('mission.newBest')) : null,
              data.prevBest && !data.newBest
                ? h('div', { class: 'sf-res-prev' }, t('mission.prevBest', { v: `${data.prevBest.grade} · ${data.prevBest.total}` }))
                : null,
            )
          : h('p', { class: 'sf-crash-reason' }, reason ? t(reason.key, reason.params) : ''),
        rows.length ? h('div', { class: 'sf-res-table' }, rows) : h('div', { style: { height: '14px' } }),
        h(
          'div',
          { class: 'sf-actions' },
          retry,
          h('button', { type: 'button', class: 'sf-btn', dataset: { focusId: 'r-cont' }, on: { click: deps.onContinue } }, icon('plane'), t('mission.continue')),
          h('button', { type: 'button', class: 'sf-btn', dataset: { focusId: 'r-list' }, on: { click: deps.onMissions } }, icon('target'), t('mission.toMenu')),
        ),
      ),
    );
    retry.focus({ preventScroll: true });
  }

  return {
    el,
    get open() {
      return open;
    },
    show(d) {
      data = d;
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
