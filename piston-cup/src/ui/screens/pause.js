import { h, html, Txt, ordinal } from '../util.js';
import { ICON } from '../icons.js';

const ITEMS = [
  { id: 'resume', label: 'Resume', icon: 'play' },
  { id: 'restart', label: 'Restart', icon: 'restart' },
  { id: 'settings', label: 'Settings', icon: 'cog' },
  { id: 'controls', label: 'Controls', icon: 'pad' },
  { id: 'quit', label: 'Quit to menu', icon: 'quit' },
];

export function createPause(ui) {
  const btns = {};
  const menu = h('nav', { class: 'm-menu pa-menu', 'aria-label': 'Pause menu' });
  for (const it of ITEMS) {
    const b = h('button', { class: 'mbtn nv', type: 'button', dataset: { id: it.id, snd: it.id === 'resume' ? 'confirm' : 'click' } },
      h('span', { class: 'mi' }, html(ICON[it.icon])), h('span', { class: 'ml' }, it.label), h('span', { class: 'mc' }, html(ICON.chevron)));
    b.addEventListener('click', () => ui._pauseAction(it.id));
    btns[it.id] = b; menu.append(b);
  }
  const st = { lap: h('b'), pos: h('b'), mode: h('b') };
  const lapT = new Txt(st.lap, '-'), posT = new Txt(st.pos, '-'), modeT = new Txt(st.mode, 'Race');
  const root = h('section', { class: 'pc-screen s-pause', 'aria-label': 'Paused' },
    h('div', { class: 'scrim scrim-all pa-scrim' }),
    h('div', { class: 'pa-box' },
      h('div', { class: 'pa-title' }, h('span', { class: 'pa-k' }, 'Race control'), h('h2', null, 'Paused'), h('div', { class: 'stripes' })),
      h('div', { class: 'pa-info' },
        h('div', null, h('span', null, 'Session'), st.mode),
        h('div', null, h('span', null, 'Lap'), st.lap),
        h('div', null, h('span', null, 'Position'), st.pos)),
      menu),
    h('div', { class: 'hints' },
      h('span', { class: 'hg hint-kb' }, h('span', { class: 'key' }, '↑ ↓'), 'Navigate', h('span', { class: 'key' }, 'Enter'), 'Select', h('span', { class: 'key' }, 'Esc'), 'Resume'),
      h('span', { class: 'hg hint-pad' }, h('span', { class: 'pad' }, '✥'), 'Navigate', h('span', { class: 'pad a' }, 'A'), 'Select', h('span', { class: 'pad b' }, 'B'), 'Resume')));
  const scope = { root, focus: () => btns.resume, onBack: () => ui._pauseAction('resume'), onStart: () => ui._pauseAction('resume') };
  function onShow(info) {
    const i = info || {};
    modeT.set(i.mode === 'timetrial' ? 'Time trial' : 'Race');
    lapT.set(i.lap ? (i.laps ? `${i.lap} / ${i.laps}` : String(i.lap)) : '-');
    posT.set(i.mode === 'timetrial' ? '-' : i.position ? `${ordinal(i.position)}${i.total ? ' of ' + i.total : ''}` : '-');
  }
  return { root, scope, onShow };
}
