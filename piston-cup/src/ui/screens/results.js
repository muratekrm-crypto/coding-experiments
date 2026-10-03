import { h, html, numberBadge, fmtLap, fmtGap, ordinal, defaultPoints, Txt } from '../util.js';
import { ICON } from '../icons.js';

const nm = (n) => String(n || '').replace(/["“”]/g, '"');
function fmtTotal(t) {
  if (!(t > 0)) return '--';
  const ms = Math.round(t * 1000), hh = (ms / 3600000) | 0, mm = ((ms % 3600000) / 60000) | 0, ss = ((ms % 60000) / 1000) | 0, mmm = ms % 1000;
  const p = (n, w = 2) => String(n).padStart(w, '0');
  return (hh ? hh + ':' + p(mm) : mm) + ':' + p(ss) + '.' + p(mmm, 3);
}

export function createResults(ui) {
  const podium = h('div', { class: 'rs-podium' });
  const banner = h('div', { class: 'rs-banner' });
  const head = { kick: h('div', { class: 'kick' }), title: h('h2') };
  const tbody = h('div', { class: 'rs-body scroll', role: 'rowgroup' });
  const table = h('div', { class: 'rs-table panel', role: 'table', 'aria-label': 'Final classification' },
    h('div', { class: 'rs-hd', role: 'row' }, h('span', null, 'Pos'), h('span', null, 'No.'), h('span', null, 'Driver'), h('span', { class: 'r' }, 'Best lap'), h('span', { class: 'r' }, 'Time / gap'), h('span', { class: 'r' }, 'Pts')),
    tbody);
  const again = h('button', { class: 'btn primary nv', type: 'button', dataset: { snd: 'confirm' }, onclick: () => ui._resultsAction('race-again') }, html(ICON.restart), 'Race again');
  const chg = h('button', { class: 'btn nv', type: 'button', dataset: { snd: 'confirm' }, onclick: () => ui._resultsAction('change-car') }, html(ICON.car), 'Change car');
  const menu = h('button', { class: 'btn nv', type: 'button', onclick: () => ui._resultsAction('main-menu') }, 'Main menu');
  const root = h('section', { class: 'pc-screen s-results', 'aria-label': 'Results' },
    h('div', { class: 'scrim scrim-all' }),
    h('header', { class: 'page-h' }, h('div', null, head.kick, head.title), h('div', { class: 'stripes' })),
    banner, podium, table,
    h('div', { class: 'rs-foot' }, again, chg, menu));
  const scope = { root, focus: () => again, onBack: () => ui._resultsAction('main-menu') };

  function show(res) {
    const tt = res.mode === 'timetrial';
    const rows = (res.rows || []).slice().sort((a, b) => a.position - b.position).map((r) => {
      const rc = ui.byId[r.id] || {};
      return { ...r, number: r.number ?? rc.number ?? '', name: r.name || rc.driver || r.id, sponsor: r.sponsor || rc.sponsor || '', colors: rc.colors || { primary: r.color || '#555', secondary: '#fff', accent: '#fff' },
        isPlayer: r.isPlayer ?? (r.id === res.playerId) };
    });
    // fastest lap
    let fl = null; for (const r of rows) if (r.bestLap > 0 && (!fl || r.bestLap < fl.bestLap)) fl = r;
    if (fl && res.fastestId) fl = rows.find((r) => r.id === res.fastestId) || fl;
    const me = rows.find((r) => r.isPlayer);
    head.kick.textContent = (res.trackName || ui.trackName) + (res.laps ? ` · ${res.laps} laps` : '');
    head.title.textContent = tt ? 'Time trial results' : 'Race results';

    // banner (player result)
    banner.textContent = '';
    banner.className = 'rs-banner';
    if (me) {
      const p = me.position;
      banner.classList.add(p === 1 ? 'gold' : p === 2 ? 'silver' : p === 3 ? 'bronze' : 'std');
      const pts = me.points ?? defaultPoints(p, fl === me);
      banner.append(
        h('div', { class: 'rb-k' }, tt ? 'Your session' : p === 1 ? 'Victory lane' : p <= 3 ? 'Podium finish' : 'You finished'),
        h('div', { class: 'rb-p' }, tt ? fmtLap(me.bestLap) : ordinal(p).toUpperCase()),
        h('div', { class: 'rb-s' }, tt ? 'Best lap' : `of ${rows.length} · best lap ${fmtLap(me.bestLap)}${fl === me ? ' · fastest lap' : ''} · ${pts} pts`));
    }

    // podium
    podium.textContent = '';
    podium.hidden = tt || rows.length < 2;
    if (!podium.hidden) {
      const order = [rows[1], rows[0], rows[2]].filter(Boolean);
      for (const r of order) {
        podium.append(h('div', { class: 'pd p' + r.position + (r.isPlayer ? ' me' : '') },
          h('div', { class: 'pd-c' }, numberBadge({ number: r.number, colors: r.colors }, 'lg'), h('div', { class: 'pd-n' }, nm(r.name)), h('div', { class: 'pd-s' }, r.sponsor)),
          h('div', { class: 'pd-b' }, h('span', null, r.position))));
      }
    }

    // table
    tbody.textContent = '';
    let playerRow = null;
    for (const r of rows) {
      const pts = r.points ?? (tt ? '' : defaultPoints(r.position, fl === r));
      let gap = '';
      if (r.dnf) gap = 'DNF';
      else if (r.position === 1) gap = r.totalTime > 0 ? fmtTotal(r.totalTime) : 'Winner';
      else if (r.lapsDown > 0) gap = `+${r.lapsDown} lap${r.lapsDown > 1 ? 's' : ''}`;
      else if (r.gap != null) gap = fmtGap(r.gap);
      const row = h('div', { class: 'rs-row nv' + (r.isPlayer ? ' me' : '') + (r.dnf ? ' dnf' : '') + (r.position <= 3 ? ' pod p' + r.position : ''), role: 'row', tabindex: '-1' },
        h('span', { class: 'rr-p' }, r.position),
        h('span', { class: 'rr-n' }, numberBadge({ number: r.number, colors: r.colors }, 'sm')),
        h('span', { class: 'rr-d' }, h('b', null, nm(r.name)), h('i', null, r.sponsor)),
        h('span', { class: 'r tnum' + (r === fl ? ' fl' : '') }, r.bestLap > 0 ? fmtLap(r.bestLap) : '-', r === fl ? h('em', null, 'FL') : null),
        h('span', { class: 'r tnum' }, gap),
        h('span', { class: 'r tnum rr-pt' }, pts === '' ? '' : '+' + pts));
      if (r.isPlayer) playerRow = row;
      tbody.append(row);
    }
    return playerRow;
  }
  function onShow(res) {
    const pr = show(res);
    requestAnimationFrame(() => { if (pr) ui.nav.ensureVisible(pr); });
  }
  return { root, scope, onShow };
}
