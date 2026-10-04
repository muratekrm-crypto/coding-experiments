import { h, html, numberBadge, Txt } from '../util.js';
import { ICON, emblem } from '../icons.js';

const ITEMS_FN = (ui) => [
  { id: 'race', label: 'Race', icon: 'flag', hint: 'Quick race: your car, the full field, rolling green flag.' },
  { id: 'timetrial', label: 'Time Trial', icon: 'stopwatch', hint: 'Solo hot laps against the clock. Chase your best.' },
  { id: 'car', label: 'Choose Car', icon: 'car', hint: `Pick from all ${ui.roster.length} Piston Cup racers.` },
  { id: 'settings', label: 'Settings', icon: 'cog', hint: 'Race rules, assists, graphics and audio.' },
  { id: 'controls', label: 'Controls', icon: 'pad', hint: 'Keyboard and gamepad layouts.' },
  { id: 'about', label: 'About', icon: 'info', hint: 'What this is, and what it is not.' },
];

const TICKER_FN = (ui) => {
  const tr = ui.track, def = (tr && tr.def) || {};
  const mi = tr ? (tr.length / 1609.344).toFixed(1) : '2.0';
  return [
    'PISTON CUP SERIES', 'LOS ANGELES INTERNATIONAL SPEEDWAY', `${mi} MILE D-SHAPED OVAL`, `${def.bankTurns ?? 14}° BANKED TURNS`, `${ui.roster.length} RACERS ON THE GRID`,
    'THE TIE-BREAKER', 'PIT ROAD SPEED LIMIT 55 MPH', 'LIGHTYEAR TYRES', 'GREEN FLAG · GREEN FLAG · GREEN FLAG',
  ];
};

export function createMain(ui) {
  const ITEMS = ITEMS_FN(ui), TICKER = TICKER_FN(ui);
  const buttons = {};
  const menu = h('nav', { class: 'm-menu', 'aria-label': 'Main menu' });
  for (const it of ITEMS) {
    const b = h('button', { class: 'mbtn nv', type: 'button', dataset: { id: it.id, hint: it.hint, snd: 'confirm' } },
      h('span', { class: 'mi' }, html(ICON[it.icon])), h('span', { class: 'ml' }, it.label), h('span', { class: 'mc' }, html(ICON.chevron)));
    b.addEventListener('click', () => ui._mainAction(it.id));
    buttons[it.id] = b;
    menu.append(b);
  }
  const hint = h('div', { class: 'm-hint' });
  const hintTxt = new Txt(hint, ITEMS[0].hint);

  const garage = h('button', { class: 'garage nv', type: 'button', dataset: { snd: 'confirm' } },
    h('span', { class: 'g-badge' }),
    h('span', { class: 'g-txt' },
      h('span', { class: 'g-k' }, 'Your racer'),
      h('span', { class: 'g-n' }),
      h('span', { class: 'g-s' })),
    h('span', { class: 'g-chg' }, 'Change', html(ICON.chevron)));
  garage.addEventListener('click', () => ui._mainAction('car'));

  const ticker = h('div', { class: 'ticker', 'aria-hidden': 'true' },
    h('span', { class: 'tk-tag' }, 'PISTON CUP'),
    h('div', { class: 'tk-win' }, h('div', { class: 'tk-run' },
      ...[0, 1].map(() => h('span', { class: 'tk-seg' }, ...TICKER.map((t) => h('span', { class: 'tk-it' }, t)))))));

  const root = h('section', { class: 'pc-screen s-main', 'aria-label': 'Main menu' },
    h('div', { class: 'scrim scrim-l' }),
    ticker,
    h('header', { class: 'm-brand' },
      h('div', { class: 'm-kick' }, h('span', { class: 'm-emb' }, html(emblem())), h('span', null, 'Fan-made racing tribute')),
      h('h1', { class: 'm-title' },
        h('span', { class: 'm-t1' }, 'PISTON CUP'),
        h('span', { class: 'm-dash' }, ' – '),
        h('span', { class: 'm-t2' }, 'LOS ANGELES'),
        h('span', { class: 'm-t3' }, ' INTERNATIONAL SPEEDWAY')),
      h('div', { class: 'm-sub' }, `The tie-breaker · ${ui.setupCtx.lapMi} mile D-shaped oval`)),
    h('div', { class: 'm-col' }, menu, hint), garage,
    h('div', { class: 'hints' },
      h('span', { class: 'hg hint-kb' }, h('span', { class: 'key' }, '↑ ↓'), 'Navigate', h('span', { class: 'key' }, 'Enter'), 'Select'),
      h('span', { class: 'hg hint-pad' }, h('span', { class: 'pad' }, '✥'), 'Navigate', h('span', { class: 'pad a' }, 'A'), 'Select'),
      h('span', { class: 'sp' }),
      h('span', { class: 'hg disc' }, 'Unofficial fan project · not affiliated with Pixar or Disney')));

  const scope = {
    root,
    focus: () => buttons.race,
    onFocus: (el) => { const t = el.dataset.hint; if (t) hintTxt.set(t); else if (el === garage) hintTxt.set('Change the car you race with.'); },
  };

  function setCar(racer) {
    const b = garage.querySelector('.g-badge'); b.textContent = '';
    b.append(numberBadge(racer, 'lg'));
    garage.querySelector('.g-n').textContent = racer.driver.replace(/"/g, '');
    garage.querySelector('.g-s').textContent = racer.sponsor;
  }
  return { root, scope, setCar };
}
