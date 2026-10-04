import { h, html, Txt } from '../util.js';
import { emblem } from '../icons.js';

export const TIPS = [
  'Tuck in behind another car: the draft cuts drag, saves fuel and gives you the run you need to slingshot past.',
  'Brake in a straight line before the turn. On the banking, stay on the throttle and let the track hold you.',
  'Pit road speed limit is 55 mph. Press B to request a stop and get on the limiter before the entry line.',
  'Spun out or stuck against the wall? Press R to recover to the track.',
  'Press C to cycle cameras: chase, hood, bumper and TV.',
  'Watch the tyre blocks: blue is cold, green is the sweet spot, red is cooking. Wear drops faster in long runs.',
  'Turn assists off one at a time. Stability control is the last one you will want to lose.',
  'In Full damage mode, a hard hit to the front will push your car off line and cost top speed.',
  'The tie-breaker preset recreates the film race: just The King, Chick Hicks and McQueen.',
];

export function createLoading(ui) {
  const fill = h('i', { class: 'ld-fill' });
  const car = h('span', { class: 'ld-car' }, html('<svg viewBox="0 0 64 26" aria-hidden="true"><path d="M2 20v-6l6-2 8-8c1-1 2-1.500 3.500-1.500h18c2 0 3.500.8 5 2.200L50 12l9 2c2 .5 3 2 3 4v2h-5a6 6 0 0 0-12 0H22a6 6 0 0 0-12 0z" fill="currentColor"/><circle cx="16" cy="21" r="4.200" fill="#080b13" stroke="currentColor" stroke-width="2"/><circle cx="51" cy="21" r="4.200" fill="#080b13" stroke="currentColor" stroke-width="2"/></svg>'));
  const bar = h('div', { class: 'ld-bar', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100 }, h('span', { class: 'ld-track' }, fill), car);
  const pct = h('span', { class: 'ld-pct' }), status = h('span', { class: 'ld-st' }), tip = h('div', { class: 'ld-tip' });
  const pctT = new Txt(pct, '0%'), stT = new Txt(status, 'Loading'), tipT = new Txt(tip, TIPS[0]);
  const root = h('section', { class: 'pc-screen s-loading', 'aria-label': 'Loading' },
    h('div', { class: 'ld-bg' }, h('i'), h('i'), h('i')),
    h('div', { class: 'ld-box' },
      h('div', { class: 'ld-emb' }, html(emblem())),
      h('div', { class: 'ld-t1' }, 'PISTON CUP'),
      h('div', { class: 'ld-t2' }, 'Los Angeles International Speedway'),
      h('div', { class: 'ld-row' }, status, pct), bar,
      h('div', { class: 'ld-tipbox' }, h('span', { class: 'ld-tk' }, 'Pit board'), tip)),
    h('div', { class: 'ld-disc' }, 'Unofficial fan project · not affiliated with Pixar or Disney'));
  let timer = 0, ti = (Math.random() * TIPS.length) | 0;
  const rot = () => { ti = (ti + 1) % TIPS.length; tipT.set(TIPS[ti]); };
  function set(p, text) {
    p = Math.max(0, Math.min(1, p || 0));
    const v = Math.round(p * 100);
    fill.style.width = v + '%'; car.style.left = v + '%';
    bar.setAttribute('aria-valuenow', v);
    pctT.set(v + '%');
    if (text != null) stT.set(text);
  }
  function onShow() { tipT.set(TIPS[ti]); if (!timer) timer = setInterval(rot, 4200); }
  function onHide() { clearInterval(timer); timer = 0; }
  return { root, scope: null, set, onShow, onHide };
}
