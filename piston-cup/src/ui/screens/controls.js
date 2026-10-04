import { h, html, s as svg } from '../util.js';
import { ICON } from '../icons.js';

// cat: drive (red) | gear (yellow) | view (blue) | sys (grey)
export const BINDINGS = [
  { cat: 'drive', action: 'Throttle', keys: ['W', '↑'], pad: 'RT' },
  { cat: 'drive', action: 'Brake / reverse', keys: ['S', '↓'], pad: 'LT' },
  { cat: 'drive', action: 'Steer left / right', keys: ['A', 'D', '←', '→'], pad: 'Left stick' },
  { cat: 'drive', action: 'Handbrake', keys: ['Space'], pad: 'D-pad ↓' },
  { cat: 'gear', action: 'Gear up', keys: ['Shift', 'E'], pad: 'A / RB' },
  { cat: 'gear', action: 'Gear down', keys: ['Ctrl', 'Q'], pad: 'B / LB' },
  { cat: 'view', action: 'Camera', keys: ['C'], pad: 'Y' },
  { cat: 'view', action: 'Look back', keys: ['X'], pad: 'D-pad ↑' },
  { cat: 'sys', action: 'Recover to track', keys: ['R'], pad: 'X' },
  { cat: 'sys', action: 'Pit request', keys: ['B'], pad: 'View' },
  { cat: 'sys', action: 'Horn', keys: ['H'], pad: 'L-stick click' },
  { cat: 'sys', action: 'Flash headlights', keys: ['L'], pad: '' },
  { cat: 'sys', action: 'Pause', keys: ['P', 'Esc'], pad: 'Start' },
  { cat: 'sys', action: 'Mute', keys: ['M'], pad: '' },
  { cat: 'sys', action: 'Fullscreen', keys: ['F'], pad: '' },
  { cat: 'view', action: 'Toggle HUD', keys: ['V'], pad: '' },
];

// keyboard diagram: [label, x(units), y(units), w(units), cat|null, caption]
const KB = [
  ['Esc', 0, 0, 1.3, 'sys', 'PAUSE'],
  ['Tab', 0, 1, 1.5, null], ['Q', 1.5, 1, 1, 'gear', 'DOWN'], ['W', 2.5, 1, 1, 'drive', 'GAS'], ['E', 3.5, 1, 1, 'gear', 'UP'], ['R', 4.5, 1, 1, 'sys', 'RESET'],
  ['T', 5.5, 1, 1], ['Y', 6.5, 1, 1], ['U', 7.5, 1, 1], ['I', 8.5, 1, 1], ['O', 9.5, 1, 1], ['P', 10.5, 1, 1, 'sys', 'PAUSE'],
  ['Caps', 0, 2, 1.75, null], ['A', 1.75, 2, 1, 'drive', 'LEFT'], ['S', 2.75, 2, 1, 'drive', 'BRAKE'], ['D', 3.75, 2, 1, 'drive', 'RIGHT'], ['F', 4.75, 2, 1, 'sys', 'FULL'],
  ['G', 5.75, 2, 1], ['H', 6.75, 2, 1, 'sys', 'HORN'], ['J', 7.75, 2, 1], ['K', 8.75, 2, 1], ['L', 9.75, 2, 1, 'sys', 'FLASH'],
  ['Shift', 0, 3, 2.25, 'gear', 'UP'], ['Z', 2.25, 3, 1], ['X', 3.25, 3, 1, 'view', 'BACK'], ['C', 4.25, 3, 1, 'view', 'CAM'], ['V', 5.25, 3, 1, 'view', 'HUD'],
  ['B', 6.25, 3, 1, 'sys', 'PIT'], ['N', 7.25, 3, 1], ['M', 8.25, 3, 1, 'sys', 'MUTE'],
  ['Ctrl', 0, 4, 1.5, 'gear', 'DOWN'], ['Space', 3, 4, 6, 'drive', 'HANDBRAKE'],
  ['←', 12, 4, 1, 'drive', 'LEFT'], ['↑', 13, 3, 1, 'drive', 'GAS'], ['↓', 13, 4, 1, 'drive', 'BRAKE'], ['→', 14, 4, 1, 'drive', 'RIGHT'],
];

function keyboard() {
  const U = 2.2, G = 0.2;
  const box = h('div', { class: 'kbd', 'aria-hidden': 'true', style: `width:${15.2 * U}em;height:${5 * U}em` });
  for (const [label, x, y, w, cat, cap] of KB) {
    box.append(h('span', { class: 'kk' + (cat ? ' on k-' + cat : ''), style: `left:${x * U}em;top:${y * U}em;width:${w * U - G}em;height:${U - G}em` },
      h('b', null, label), cap ? h('i', null, cap) : null));
  }
  return box;
}

const C = { drive: '#e3112d', gear: '#ffc20e', view: '#4d9bff', sys: '#aab4c8' };

function gamepad() {
  // local controller coordinates inside <g transform="translate(130,0)">
  const out = svg('svg', { viewBox: '0 0 700 330', class: 'gpad', 'aria-hidden': 'true' });
  const defs = svg('defs', null,
    svg('linearGradient', { id: 'gpb', x1: 0, y1: 0, x2: 0, y2: 1 }, svg('stop', { offset: 0, 'stop-color': '#2a3550' }), svg('stop', { offset: 1, 'stop-color': '#0f1626' })));
  out.append(defs);
  const g = svg('g', { transform: 'translate(112,10)' });
  // triggers + bumpers
  g.append(svg('rect', { x: 70, y: 30, width: 62, height: 30, rx: 9, fill: C.drive, opacity: 0.9 }), svg('rect', { x: 288, y: 30, width: 62, height: 30, rx: 9, fill: C.drive, opacity: 0.9 }));
  g.append(svg('rect', { x: 66, y: 62, width: 82, height: 14, rx: 7, fill: C.gear }), svg('rect', { x: 272, y: 62, width: 82, height: 14, rx: 7, fill: C.gear }));
  g.append(svg('text', { x: 101, y: 51, 'text-anchor': 'middle', class: 'gt dk' }, 'LT'), svg('text', { x: 319, y: 51, 'text-anchor': 'middle', class: 'gt dk' }, 'RT'));
  g.append(svg('text', { x: 107, y: 73.5, 'text-anchor': 'middle', class: 'gt sm dk' }, 'LB'), svg('text', { x: 313, y: 73.5, 'text-anchor': 'middle', class: 'gt sm dk' }, 'RB'));
  // body
  g.append(svg('path', { d: 'M148 74C118 74 92 80 78 106C58 142 40 214 38 244C36 268 56 282 78 272C98 262 112 236 128 222L292 222C308 236 322 262 342 272C364 282 384 268 382 244C380 214 362 142 342 106C328 80 302 74 272 74Z', fill: 'url(#gpb)', stroke: 'rgba(255,255,255,.35)', 'stroke-width': 2 }));
  g.append(svg('path', { d: 'M150 78C124 80 100 86 88 108', fill: 'none', stroke: 'rgba(255,255,255,.18)', 'stroke-width': 2 }));
  // left stick
  g.append(svg('circle', { cx: 118, cy: 122, r: 25, fill: '#0a0f1b', stroke: C.drive, 'stroke-width': 3 }), svg('circle', { cx: 118, cy: 122, r: 15, fill: '#27324d', stroke: 'rgba(255,255,255,.4)', 'stroke-width': 1.5 }));
  g.append(svg('path', { d: 'M118 96v-9M118 148v9M92 122h-9M144 122h9', stroke: C.drive, 'stroke-width': 3, 'stroke-linecap': 'round' }));
  // d-pad
  g.append(svg('path', { d: 'M152 168h16v14h14v16h-14v14h-16v-14h-14v-16h14z', fill: '#0a0f1b', stroke: 'rgba(255,255,255,.4)', 'stroke-width': 1.5 }));
  g.append(svg('path', { d: 'M160 172l4 7h-8zM160 208l4-7h-8z', fill: C.view }), svg('path', { d: 'M160 172l4 7h-8z', fill: C.view }));
  g.append(svg('path', { d: 'M160 208l4-7h-8z', fill: C.drive }));
  // right stick
  g.append(svg('circle', { cx: 262, cy: 190, r: 22, fill: '#0a0f1b', stroke: 'rgba(255,255,255,.4)', 'stroke-width': 2 }), svg('circle', { cx: 262, cy: 190, r: 13, fill: '#27324d', stroke: 'rgba(255,255,255,.25)' }));
  // face buttons
  const fb = (x, y, col, t) => { g.append(svg('circle', { cx: x, cy: y, r: 13, fill: col, stroke: 'rgba(0,0,0,.4)', 'stroke-width': 1.5 }), svg('text', { x, y: y + 5, 'text-anchor': 'middle', class: 'gt dk' }, t)); };
  fb(306, 96, '#ffd23f', 'Y'); fb(332, 122, '#ff5a5a', 'B'); fb(306, 148, '#43d17a', 'A'); fb(280, 122, '#4aa3ff', 'X');
  // view / start
  g.append(svg('rect', { x: 187, y: 118, width: 18, height: 11, rx: 5, fill: '#cfd6e6' }), svg('rect', { x: 217, y: 118, width: 18, height: 11, rx: 5, fill: '#cfd6e6' }));

  // callouts: [from(x,y) -> side, label y, text, colour, align]
  const L = 4, R = 416;
  const lab = (px, py, side, ly, text, col, elbow) => {
    const x2 = side === 'L' ? L + 2 : R - 2;
    const pts = elbow ? `${px},${py} ${px},${ly} ${x2},${ly}` : `${px},${py} ${px + (side === 'L' ? -1 : 1) * 0},${ly} ${x2},${ly}`;
    g.append(svg('polyline', { points: pts, fill: 'none', stroke: col, 'stroke-width': 1.6, opacity: 0.9 }));
    g.append(svg('circle', { cx: px, cy: py, r: 3, fill: col }));
    g.append(svg('text', { x: side === 'L' ? L - 6 : R + 6, y: ly + 4.5, 'text-anchor': side === 'L' ? 'end' : 'start', class: 'gl' }, text));
  };
  lab(101, 45, 'L', 45, 'Brake', C.drive);
  lab(107, 69, 'L', 69, 'Gear down', C.gear);
  lab(118, 122, 'L', 122, 'Steer', C.drive);
  lab(138, 190, 'L', 190, 'Look back ▲', C.view);
  lab(160, 208, 'L', 214, 'Handbrake ▼', C.drive, true);
  lab(319, 45, 'R', 45, 'Throttle', C.drive);
  lab(313, 69, 'R', 69, 'Gear up', C.gear);
  lab(306, 96, 'R', 96, 'Camera  (Y)', '#ffd23f');
  lab(332, 122, 'R', 122, 'Gear down  (B)', '#ff5a5a');
  lab(306, 148, 'R', 148, 'Gear up  (A)', '#43d17a');
  lab(280, 122, 'R', 175, 'Recover  (X)', '#4aa3ff', true);
  lab(196, 123, 'R', 12, 'Pit request  (View)', C.sys, true);
  lab(226, 123, 'R', 28, 'Pause  (Start)', C.sys, true);
  out.append(g);
  return out;
}

export function createControls(ui) {
  const kbList = h('div', { class: 'cl-grid' });
  for (const b of BINDINGS) {
    kbList.append(h('div', { class: 'bd k-' + b.cat },
      h('span', { class: 'cl-k' }, ...b.keys.map((k, i) => [i ? h('span', { class: 'or' }, '/') : null, h('span', { class: 'key' }, k)])),
      h('span', { class: 'cl-a' }, b.action)));
  }
  const padList = h('div', { class: 'cl-grid pl' });
  for (const b of BINDINGS) {
    if (!b.pad) continue;
    padList.append(h('div', { class: 'bd k-' + b.cat }, h('span', { class: 'cl-k' }, h('span', { class: 'key pk' }, b.pad)), h('span', { class: 'cl-a' }, b.action)));
  }
  const legend = h('div', { class: 'cl-leg' },
    ...[['drive', 'Driving'], ['gear', 'Gears'], ['view', 'View'], ['sys', 'Systems']].map(([c, t]) => h('span', { class: 'lgd k-' + c }, h('i'), t)));
  const root = h('section', { class: 'pc-screen s-controls', 'aria-label': 'Controls' },
    h('div', { class: 'scrim scrim-all' }),
    h('header', { class: 'page-h' }, h('div', null, h('div', { class: 'kick' }, 'Driver aids'), h('h2', null, 'Controls')), h('div', { class: 'stripes' })),
    h('div', { class: 'ct-kb panel' },
      h('div', { class: 'ph' }, 'Keyboard', h('span', { class: 'sub' }, legend)),
      h('div', { class: 'ct-body' }, keyboard(), kbList)),
    h('div', { class: 'ct-gp panel' },
      h('div', { class: 'ph' }, 'Gamepad', h('span', { class: 'sub' }, 'Auto-detected')),
      h('div', { class: 'ct-body' }, gamepad(), padList,
        h('div', { class: 'ct-note' }, 'Analogue triggers for throttle and brake. Plug in a pad or press any button and it takes over from the keyboard.'))),
    h('div', { class: 'ct-foot' }, h('button', { class: 'btn nv', type: 'button', onclick: () => ui._back() }, html(ICON.back), 'Back')),
    h('div', { class: 'hints' },
      h('span', { class: 'hg hint-kb' }, h('span', { class: 'key' }, 'Esc'), 'Back', h('span', { class: 'key' }, 'Enter'), 'Confirm'),
      h('span', { class: 'hg hint-pad' }, h('span', { class: 'pad b' }, 'B'), 'Back')));
  const scope = { root, onBack: () => ui._back(), focus: () => root.querySelector('.ct-foot .btn') };
  return { root, scope };
}
