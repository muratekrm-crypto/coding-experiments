// Pause menu (Escape / P): resume, restart, controls, main menu, abandon mission; conditions and
// settings inline so nothing requires leaving the flight.
import { h, clear, trapFocus } from './dom.js';
import { t, tl } from './i18n.js';
import { icon } from './art.js';
import { kbd } from './controls.js';
import { conditionsPanel, settingsPanel } from './panels.js';

/**
 * @param {object} ctx
 * @param {{ root:HTMLElement, onResume():void, onRestart():void, onHelp():void, onMenu():void,
 *   onAbort():void, mission:()=>object|null }} deps
 */
export function createPauseMenu(ctx, deps) {
  const el = h('div', { class: 'sf-overlay sf-hidden', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'sf-pause-title' });
  deps.root.appendChild(el);
  trapFocus(el);
  const cond = conditionsPanel(ctx);
  const sets = settingsPanel(ctx, { compact: true });
  let open = false;

  function render() {
    const focusId = document.activeElement?.dataset?.focusId;
    clear(el);
    cond.render();
    sets.render();
    const act = (id, ic, label, key, fn, primary = false) =>
      h('button', { type: 'button', class: `sf-btn ${primary ? 'primary' : ''}`, dataset: { focusId: id }, on: { click: fn } }, h('span', { style: { display: 'flex', gap: '10px', alignItems: 'center' } }, icon(ic), label), key ? kbd(key) : null);
    const m = deps.mission();
    const actions = h(
      'div',
      { class: 'sf-pause-actions' },
      act('p-resume', 'play', t('pause.resume'), 'Esc', deps.onResume, true),
      act('p-restart', 'restart', t('pause.restart'), '⌫', deps.onRestart),
      act('p-help', 'keyboard', t('pause.help'), 'I', deps.onHelp),
      act('p-menu', 'home', t('pause.menu'), null, deps.onMenu),
      m ? h('div', { class: 'sf-pause-mission' }, t('pause.activeMission'), h('b', null, tl(m.def.name))) : null,
      m ? act('p-abort', 'close', t('pause.abort'), null, deps.onAbort) : null,
    );
    const body = h(
      'div',
      { class: 'sf-pause-body' },
      h('h3', { class: 'sf-eyebrow' }, t('menu.conditions')),
      cond.el,
      h('div', { style: { height: '18px' } }),
      sets.el,
    );
    el.append(
      h(
        'div',
        { class: 'sf-panel sf-dialog sf-pause' },
        h('div', null, h('h2', { class: 'sf-dialog-title', id: 'sf-pause-title', style: { marginBottom: '16px' } }, t('pause.title')), actions),
        body,
      ),
    );
    const target = focusId && el.querySelector(`[data-focus-id="${focusId}"]`);
    (target || el.querySelector('[data-focus-id="p-resume"]'))?.focus({ preventScroll: true });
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
      if (el.contains(document.activeElement)) document.activeElement.blur();
      el.classList.add('sf-hidden');
    },
    render() {
      if (open) render();
    },
    sync(key, value) {
      if (!open) return;
      if (key === 'timeOfDay' || key === 'fog' || key === 'clouds') cond.sync(key, value);
      else sets.sync(key, value);
    },
  };
}
