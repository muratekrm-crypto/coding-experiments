// Crash screen: localized reason, impact numbers, retry (Backspace) / replay (V) / main menu.
// While the instant replay runs the dialog steps aside and a small banner is shown instead.
import { h, clear, trapFocus } from './dom.js';
import { t, tl, translateCrashReason, getLang } from './i18n.js';
import { icon } from './art.js';
import { kbd } from './controls.js';
import { fmtSpeed, fmtVs, fmtTime, unitLabels } from './units.js';

/**
 * @param {object} ctx
 * @param {{ root:HTMLElement, onRetry():void, onReplay():void, onMenu():void, localizeName:(n:string)=>string }} deps
 */
export function createCrashScreen(ctx, deps) {
  const el = h('div', { class: 'sf-overlay sf-crash sf-hidden', role: 'alertdialog', 'aria-modal': 'true', 'aria-labelledby': 'sf-crash-title', 'aria-describedby': 'sf-crash-reason' });
  const banner = h('div', { class: 'sf-replay-banner sf-hidden' });
  deps.root.append(el, banner);
  trapFocus(el);
  let open = false;
  let data = null;
  let replaying = false;

  function render() {
    clear(el);
    if (!data) return;
    const units = ctx.settings.units;
    const lbl = unitLabels(units, getLang());
    const s = data.state ?? {};
    const reason = translateCrashReason(data.reason, deps.localizeName);
    const stat = (k, v, u) => h('div', { class: 'sf-stat' }, h('div', { class: 'sf-stat-k' }, k), h('div', { class: 'sf-stat-v' }, v, u ? h('small', null, u) : null));
    const retry = h('button', { type: 'button', class: 'sf-btn primary', dataset: { focusId: 'c-retry' }, on: { click: deps.onRetry } }, icon('restart'), t('crash.retry'), kbd('⌫'));
    el.append(
      h(
        'div',
        { class: 'sf-panel sf-dialog' },
        h('div', { class: 'sf-crash-icon' }, icon('crash')),
        h('h2', { class: 'sf-crash-title', id: 'sf-crash-title' }, t('crash.title')),
        h('p', { class: 'sf-crash-reason', id: 'sf-crash-reason' }, reason),
        data.mission ? h('div', { class: 'sf-crash-mission' }, `${t('crash.missionFailed')} · ${tl(data.mission.name)}`) : null,
        h(
          'div',
          { class: 'sf-stats' },
          stat(t('crash.impactSpeed'), fmtSpeed(data.impactSpeed ?? 0, units), lbl.speed),
          stat(t('crash.impactVs'), fmtVs(data.impactVs ?? 0, units), lbl.vs),
          stat(t('crash.flightTime'), fmtTime(s.time ?? data.flightTime ?? 0, false)),
        ),
        h(
          'div',
          { class: 'sf-actions' },
          retry,
          h('button', { type: 'button', class: 'sf-btn', dataset: { focusId: 'c-replay' }, on: { click: deps.onReplay } }, icon('camera'), t('crash.replay'), kbd('V')),
          h('button', { type: 'button', class: 'sf-btn', dataset: { focusId: 'c-menu' }, on: { click: deps.onMenu } }, icon('home'), t('crash.menu')),
        ),
      ),
    );
    banner.textContent = '';
    banner.append(h('i'), t('crash.replaying'));
    if (!replaying) retry.focus({ preventScroll: true });
  }

  function paint() {
    el.classList.toggle('sf-hidden', !open || replaying);
    banner.classList.toggle('sf-hidden', !open || !replaying);
  }

  return {
    el,
    get open() {
      return open;
    },
    get replaying() {
      return replaying;
    },
    /** @param {{reason:string, state:object, impactSpeed:number, impactVs:number, mission?:object}} d */
    show(d) {
      data = d;
      open = true;
      replaying = false;
      render();
      paint();
    },
    hide() {
      open = false;
      replaying = false;
      if (el.contains(document.activeElement)) document.activeElement.blur();
      paint();
    },
    setReplay(active) {
      replaying = !!active;
      paint();
      if (open && !replaying) el.querySelector('[data-focus-id="c-retry"]')?.focus({ preventScroll: true });
    },
    render() {
      if (open) render();
    },
  };
}
