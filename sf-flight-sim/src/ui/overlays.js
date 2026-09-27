// Toast notifications, crash screen and the FPS counter.
import { h, svg } from './dom.js';
import { ICON } from './catalog.js';
import { speedValue, speedUnit, vsValue, vsUnit, groupInt } from './units.js';

export function createToasts(layer) {
  const box = h('div.sfui-toasts', { 'aria-live': 'polite' });
  layer.appendChild(box);
  const byKey = new Map();
  return {
    /**
     * @param parts   array of strings / nodes (strings are text) or a string
     * @param opts    { color, key (replaces an existing toast with the same key), ms }
     */
    show(parts, { color = '#3ce37a', key = null, ms = 2600 } = {}) {
      if (key && byKey.has(key)) {
        const old = byKey.get(key);
        clearTimeout(old._timer);
        old.remove();
        byKey.delete(key);
      }
      const el = h('div.sfui-toast', { style: { '--c': color } }, h('i'), ...(Array.isArray(parts) ? parts : [parts]));
      box.appendChild(el);
      while (box.children.length > 4) box.firstChild.remove();
      if (key) byKey.set(key, el);
      el._timer = setTimeout(() => {
        el.classList.add('out');
        setTimeout(() => {
          el.remove();
          if (key && byKey.get(key) === el) byKey.delete(key);
        }, 380);
      }, ms);
      return el;
    },
    clear() {
      box.replaceChildren();
      byKey.clear();
    },
    setTop(px) {
      box.style.top = `${Math.round(px)}px`;
    },
  };
}

/** Exact crash reasons emitted by the flight model (src/flight/sim.js) -> i18n keys. */
const REASONS = {
  'ditched in the pacific': 'reason_pacific',
  'ditched in the bay': 'reason_bay',
  'crashed into terrain': 'reason_terrain',
  'crashed into the runway': 'reason_runway',
  'landing gear collapsed': 'reason_gear_collapse',
  'wingtip struck the ground': 'reason_wingtip',
  'hard landing': 'reason_hard_landing',
  'tail strike': 'reason_tailstrike',
  'gear-up landing': 'reason_gear_up',
};

/** Map a crash reason from the flight model to a localized sentence (heuristics for unknown ones). */
export function crashReasonText(reason, t) {
  if (!reason) return t('reason_generic');
  const r = String(reason).trim();
  const exact = REASONS[r.toLowerCase()];
  if (exact) return t(exact);
  const m = /^(?:collided with|collision with|hit|crashed into|struck)\s+(.+)$/i.exec(r);
  if (m && /^(an?\s+)?building$/i.test(m[1])) return t('reason_building');
  if (m && !/^(terrain|the ground|ground|the runway)$/i.test(m[1])) {
    const name = m[1].replace(/^(an?|the)\s+obstacle$/i, '?');
    return name === '?' ? t('reason_generic') : t('reason_obstacle', { name: name.charAt(0).toUpperCase() + name.slice(1) });
  }
  if (/pacific|ocean/i.test(r)) return t('reason_pacific');
  if (/water|bay|ditch/i.test(r)) return t('reason_bay');
  if (/over-?stress|g-?load|structur|overload/i.test(r)) return t('reason_overstress');
  if (/gear.?up|belly/i.test(r)) return t('reason_gear_up');
  if (/hard|sink/i.test(r)) return t('reason_hard_landing');
  if (/terrain|mountain|hill|ground/i.test(r)) return t('reason_terrain');
  return t('reason_obstacle', { name: r });
}

export function createCrashScreen(ctx, { layer, t, onRetry, onMenu }) {
  let el = null;
  return {
    get open() {
      return !!el;
    },
    show(reason, state) {
      this.hide();
      const units = ctx.settings.units;
      const spd = speedValue(state?.airspeed ?? state?.velocity?.length?.() ?? 0, units);
      const vs = vsValue(state?.verticalSpeed ?? 0, units);
      el = h(
        'div.sfui-crash',
        { role: 'alertdialog', 'aria-label': t('crashed') },
        h(
          'div.sfui-panel',
          h('div.sfui-crash-ico', svg(ICON.warning)),
          h('h2', t('crashed')),
          h('p.sfui-crash-reason', crashReasonText(reason, t)),
          h('p.sfui-crash-sub', t('crash_sub')),
          h(
            'div.sfui-crash-stats',
            h('div.sfui-stat', h('small', t('impact_speed')), h('b', `${Math.round(spd)} ${speedUnit(units)}`)),
            h('div.sfui-stat', h('small', t('impact_vs')), h('b', `${units === 'metric' ? vs.toFixed(1) : groupInt(vs, ctx.settings.lang)} ${vsUnit(units)}`)),
          ),
          h(
            'div.sfui-crash-actions',
            h('button.sfui-btn.primary', { type: 'button', onclick: () => onRetry() }, svg(ICON.reset), t('try_again'), h('kbd.sfui-kbd', '⌫')),
            h('button.sfui-btn', { type: 'button', onclick: () => onMenu() }, svg(ICON.home), t('main_menu')),
          ),
        ),
      );
      layer.appendChild(el);
      setTimeout(() => el?.querySelector('.primary')?.focus({ preventScroll: true }), 60);
    },
    hide() {
      el?.remove();
      el = null;
    },
  };
}

export function createFps(layer, t) {
  const el = h('div.sfui-fps.sfui-mono');
  layer.appendChild(el);
  let acc = 0;
  return {
    el,
    update(dt, fps) {
      acc += dt || 0.016;
      if (acc < 0.5) return;
      acc = 0;
      el.replaceChildren(h('b', String(Math.round(fps || 0))), ` ${t('fps')}`);
    },
  };
}
