import { h, html, numberBadge, clamp } from '../util.js';
import { ICON } from '../icons.js';
import { SCHEMA, toOptions } from '../settings.js';

const DIFF = { rookie: 'Rookie', pro: 'Pro', champion: 'Champion', legend: 'Legend' };

/** Race setup + settings screen (same tabbed component; `mode` = 'race' | 'timetrial' | 'settings'). */
export function createSetup(ui) {
  const ctx = ui.setupCtx; // { mode, maxOpp, lapMi, lapKm }
  const S = () => ui.settings;
  let tabIdx = 0;
  const tabEls = [], panes = [], ctrls = []; // ctrls: {row, el, refresh}

  // ---------------------------------------------------------------- row controls
  function makeRow(row) {
    const el = h('div', { class: 'row nv', dataset: { key: row.key }, role: 'group', 'aria-label': row.label });
    const label = h('span', { class: 'r-l' }, row.label);
    const lock = h('span', { class: 'r-lock', title: 'Set by the race preset' }, '🔒');
    const ctl = h('span', { class: 'r-c' });
    el.append(label, ctl);
    const set = (v) => ui._set(row.key, v);
    let refresh;

    if (row.type === 'choice') {
      const seg = h('span', { class: 'seg' });
      const btns = row.opts.map((o) => {
        const b = h('button', { class: 'sg', type: 'button', tabindex: '-1' }, o.label);
        b.addEventListener('click', (e) => { e.stopPropagation(); set(o.v); ui.nav.focus(el, { silent: true, scroll: false }); ui._sound('click'); });
        seg.append(b); return b;
      });
      ctl.append(seg);
      refresh = () => { const cur = S()[row.key]; btns.forEach((b, i) => { b.classList.toggle('on', row.opts[i].v === cur); b.setAttribute('aria-pressed', row.opts[i].v === cur); }); };
      el._adjust = (d) => { const i = row.opts.findIndex((o) => o.v === S()[row.key]); const j = clamp(i + d, 0, row.opts.length - 1); if (j !== i) set(row.opts[j].v); return true; };
      el._activate = () => { const i = row.opts.findIndex((o) => o.v === S()[row.key]); set(row.opts[(i + 1) % row.opts.length].v); ui._sound('click'); };
    } else if (row.type === 'toggle') {
      const tg = h('button', { class: 'tg', type: 'button', tabindex: '-1', role: 'switch' }, h('span', { class: 'tg-l' }, 'ON'), h('span', { class: 'tg-k' }));
      tg.addEventListener('click', (e) => { e.stopPropagation(); set(!S()[row.key]); ui.nav.focus(el, { silent: true, scroll: false }); ui._sound('click'); });
      ctl.append(tg);
      const tl = tg.firstChild;
      refresh = () => { const v = !!S()[row.key]; tg.classList.toggle('on', v); tg.setAttribute('aria-checked', v); tl.textContent = v ? 'ON' : 'OFF'; };
      el._adjust = (d) => { const v = d > 0; if (v !== !!S()[row.key]) set(v); return true; };
      el._activate = () => { set(!S()[row.key]); ui._sound('click'); };
    } else { // slider
      const fill = h('i', { class: 'slf' }), knob = h('b', { class: 'slk' });
      const track = h('span', { class: 'slt' }, fill, knob);
      const val = h('span', { class: 'slv' });
      ctl.append(track, val);
      const range = () => ({ min: row.min, max: typeof row.max === 'function' ? row.max(ctx) : row.max });
      refresh = () => {
        const { min, max } = range(); const v = clamp(S()[row.key], min, max);
        const f = max > min ? (v - min) / (max - min) : 0;
        fill.style.width = (f * 100).toFixed(1) + '%'; knob.style.left = (f * 100).toFixed(1) + '%';
        val.textContent = row.fmt ? row.fmt(v) : String(v);
      };
      const quant = (v) => { const { min, max } = range(); v = Math.round((v - min) / row.step) * row.step + min; return clamp(+v.toFixed(4), min, max); };
      el._adjust = (d) => { const nv = quant(S()[row.key] + d * row.step); if (nv !== S()[row.key]) set(nv); return true; };
      const fromX = (x) => { const r = track.getBoundingClientRect(); const { min, max } = range(); return quant(min + clamp((x - r.left) / r.width, 0, 1) * (max - min)); };
      track.addEventListener('pointerdown', (e) => {
        e.preventDefault(); track.setPointerCapture(e.pointerId);
        ui.nav.focus(el, { silent: true, scroll: false });
        const upd = (ev) => { const nv = fromX(ev.clientX); if (nv !== S()[row.key]) set(nv); };
        upd(e);
        const mv = (ev) => upd(ev);
        const up = () => { track.removeEventListener('pointermove', mv); track.removeEventListener('pointerup', up); track.removeEventListener('pointercancel', up); };
        track.addEventListener('pointermove', mv); track.addEventListener('pointerup', up); track.addEventListener('pointercancel', up);
      });
      el._activate = () => {};
    }
    el.addEventListener('wheel', (e) => { if (el._adjust && row.type !== 'choice') { e.preventDefault(); el._adjust(e.deltaY < 0 ? 1 : -1); } }, { passive: false });
    ctrls.push({ row, el, refresh, lock });
    if (row.locked) label.append(lock);
    return el;
  }

  // ---------------------------------------------------------------- tabs
  const tabBar = h('div', { class: 'tabs', role: 'tablist' }, h('span', { class: 'tab-sh hint-pad' }, h('span', { class: 'pad sh' }, 'LB')));
  const paneBox = h('div', { class: 'su-rows' });
  SCHEMA.forEach((tab, i) => {
    const t = h('button', { class: 'tab nv', type: 'button', role: 'tab', dataset: { tab: tab.id, snd: 'click' } }, tab.label);
    t.addEventListener('click', () => selectTab(i, true));
    tabEls.push(t); tabBar.append(t);
    const pane = h('div', { class: 'pane', role: 'tabpanel' }, ...tab.rows.map(makeRow));
    panes.push(pane); paneBox.append(pane);
  });
  tabBar.append(h('span', { class: 'tab-sh hint-pad' }, h('span', { class: 'pad sh' }, 'RB')), h('span', { class: 'tab-sh hint-kb' }, h('span', { class: 'key' }, 'Q'), h('span', { class: 'key' }, 'E')));

  function applyTab() {
    tabEls.forEach((t, k) => { t.classList.toggle('on', k === tabIdx); t.setAttribute('aria-selected', k === tabIdx); });
    panes.forEach((p, k) => { p.hidden = k !== tabIdx; });
  }
  function selectTab(i, fromClick) {
    tabIdx = (i + SCHEMA.length) % SCHEMA.length;
    applyTab();
    refresh();
    if (!fromClick) { const first = firstRow(); if (first) ui.nav.focus(first); } else ui.nav.focus(tabEls[tabIdx], { silent: true });
  }
  const firstRow = () => { const l = ui.nav.list(scope); return l.find((e) => e.classList.contains('row')); };

  // ---------------------------------------------------------------- side summary
  const side = {
    badge: h('div', { class: 'sd-b' }), name: h('div', { class: 'sd-n' }), spons: h('div', { class: 'sd-s' }),
    kv: h('div', { class: 'sd-kv' }), tip: h('div', { class: 'sd-tip' }),
  };
  const change = h('button', { class: 'btn sm nv sd-chg', type: 'button', dataset: { snd: 'confirm' }, onclick: () => ui._mainAction('car') }, 'Change car');
  const sidePanel = h('aside', { class: 'su-side panel', 'aria-label': 'Summary' },
    h('div', { class: 'ph' }, 'Your entry'),
    h('div', { class: 'sd-car' }, side.badge, h('div', { class: 'sd-t' }, side.name, side.spons), change),
    h('div', { class: 'ph sub-ph' }, h('span', { class: 'sd-hd' }, 'Race summary')),
    side.kv,
    h('div', { class: 'sd-track' }, h('span', { class: 'tr-k' }, 'Circuit'), h('span', { class: 'tr-v' }, ui.trackName), h('span', { class: 'tr-s' }, `${ctx.lapMi} mi · ${ctx.lapKm} km · D-shaped oval`)),
    side.tip);

  function kv(k, v) { return h('div', { class: 'kv' }, h('span', { class: 'k' }, k), h('span', { class: 'v' }, v)); }
  function refreshSide() {
    const s = S(), r = ui.byId[ui.selectedId];
    side.badge.textContent = ''; side.badge.append(numberBadge(r, 'lg'));
    side.name.textContent = r.driver.replace(/["“”]/g, '"'); side.spons.textContent = r.sponsor;
    const o = toOptions(s, ui._optCtx());
    const tt = ctx.mode === 'timetrial', st = ctx.mode === 'settings';
    const dist = s.laps * parseFloat(ctx.lapMi);
    const mins = Math.max(1, Math.round((s.laps * ui.lapSeconds) / 60));
    side.kv.textContent = '';
    side.kv.append(
      kv('Mode', tt ? 'Time trial' : 'Race'),
      kv('Field', tt ? 'Solo' : o.preset === 'tiebreaker' ? `Tie-breaker · ${o.opponents + 1} cars` : `${o.opponents + 1} cars`),
      kv('Distance', `${s.laps} laps · ${dist.toFixed(0)} mi`),
      kv('Est. time', mins >= 60 ? `~${(mins / 60).toFixed(1)} h` : `~${mins} min`),
      ...(tt ? [] : [kv('Difficulty', DIFF[s.difficulty]), kv('Start', s.start === 'grid' ? 'Standing grid' : 'Rolling')]),
      kv('Pit stops', s.pitStops ? 'On' : 'Off'),
      kv('Tyres & fuel', s.tyreFuel[0].toUpperCase() + s.tyreFuel.slice(1)));
    if (st) side.kv.classList.add('is-settings'); else side.kv.classList.remove('is-settings');
  }
  function showTip(el) {
    const c = ctrls.find((x) => x.el === el);
    let t = '';
    if (c && c.row.info) t = typeof c.row.info === 'function' ? c.row.info(S(), ctx) : c.row.info;
    side.tip.textContent = '';
    if (t) side.tip.append(h('span', { class: 'tp-k' }, c.row.label), h('span', { class: 'tp-t' }, t));
  }

  // ---------------------------------------------------------------- footer + header
  const title = h('h2', null, 'Race setup'), kick = h('div', { class: 'kick' }, 'Race weekend');
  const startBtn = h('button', { class: 'btn primary nv su-go', type: 'button', dataset: { snd: 'confirm' }, onclick: () => ui._startRace() }, html(ICON.flag), h('span', null, 'Start race'));
  const startTxt = startBtn.lastChild;
  const backBtn = h('button', { class: 'btn nv', type: 'button', onclick: () => ui._back() }, html(ICON.back), 'Back');
  const resetBtn = h('button', { class: 'btn nv sm', type: 'button', onclick: () => ui._resetSettings() }, 'Reset');
  const foot = h('div', { class: 'su-foot' }, backBtn, resetBtn, h('span', { class: 'sp' }), startBtn);

  const root = h('section', { class: 'pc-screen s-setup', 'aria-label': 'Race setup' },
    h('div', { class: 'scrim scrim-all' }),
    h('header', { class: 'page-h' }, h('div', null, kick, title), h('div', { class: 'stripes' })),
    h('div', { class: 'su-main panel' }, tabBar, paneBox, foot),
    sidePanel,
    h('div', { class: 'hints' },
      h('span', { class: 'hg hint-kb' }, h('span', { class: 'key' }, '↑ ↓'), 'Select option', h('span', { class: 'key' }, '← →'), 'Change', h('span', { class: 'key' }, 'Q'), h('span', { class: 'key' }, 'E'), 'Tabs', h('span', { class: 'key' }, 'Enter'), 'Confirm', h('span', { class: 'key' }, 'Esc'), 'Back'),
      h('span', { class: 'hg hint-pad' }, h('span', { class: 'pad' }, '✥'), 'Select / change', h('span', { class: 'pad sh' }, 'LB'), h('span', { class: 'pad sh' }, 'RB'), 'Tabs', h('span', { class: 'pad a' }, 'A'), 'Confirm', h('span', { class: 'pad b' }, 'B'), 'Back')));

  const scope = {
    root,
    focus: () => (ctx.mode === 'settings' ? firstRow() : startBtn),
    onBack: () => ui._back(),
    onTab: (d) => selectTab(tabIdx + d),
    onFocus: (el) => { if (el.classList.contains('row')) showTip(el); else side.tip.textContent = ''; },
  };

  function refresh() {
    const s = S();
    for (const c of ctrls) {
      const vis = !c.row.when || c.row.when(s, ctx);
      c.el.hidden = !vis;
      c.refresh();
      if (c.row.locked) c.el.classList.toggle('locked', !!c.row.locked(s, ctx));
    }
    refreshSide();
    if (ui.nav.focused && ui.nav.focused.classList.contains('row')) showTip(ui.nav.focused);
  }

  function onShow(mode) {
    ctx.mode = mode;
    const st = mode === 'settings', tt = mode === 'timetrial';
    title.textContent = st ? 'Settings' : tt ? 'Time trial setup' : 'Race setup';
    kick.textContent = st ? 'Options' : tt ? 'Solo session' : 'Race weekend';
    startBtn.hidden = st; resetBtn.hidden = false;
    startTxt.textContent = tt ? 'Start session' : 'Start race';
    backBtn.lastChild.textContent = st ? 'Done' : 'Back';
    sidePanel.classList.toggle('is-settings', st);
    root.dataset.mode = mode;
    tabIdx = Math.min(tabIdx, SCHEMA.length - 1);
    applyTab();
    refresh();
  }
  applyTab();
  return { root, scope, refresh, onShow, selectTab };
}
