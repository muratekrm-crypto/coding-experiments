// Small DOM / colour / formatting helpers shared by every UI module. No three.js, no dependencies.

const SVGNS = 'http://www.w3.org/2000/svg';

/** h('div', {class:'x', onclick:fn, dataset:{a:1}}, child, 'text', [more]) -> HTMLElement */
export function h(tag, props, ...kids) {
  const e = document.createElement(tag);
  if (props) {
    for (const k in props) {
      const v = props[k];
      if (v == null || v === false) continue;
      if (k === 'class') e.className = v;
      else if (k === 'style') e.style.cssText = v;
      else if (k === 'dataset') Object.assign(e.dataset, v);
      else if (k.length > 2 && k.charCodeAt(0) === 111 && k.charCodeAt(1) === 110) e.addEventListener(k.slice(2), v); // onclick...
      else e.setAttribute(k, v === true ? '' : v);
    }
  }
  append(e, kids);
  return e;
}
function append(e, kids) {
  for (const c of kids) {
    if (c == null || c === false) continue;
    if (Array.isArray(c)) append(e, c);
    else e.append(c.nodeType ? c : document.createTextNode(String(c)));
  }
}
/** SVG element factory. */
export function s(tag, props, ...kids) {
  const e = document.createElementNS(SVGNS, tag);
  if (props) for (const k in props) { const v = props[k]; if (v != null && v !== false) e.setAttribute(k, v); }
  append(e, kids);
  return e;
}
/** Parse static markup (e.g. an inline SVG icon) into an element. */
export function html(markup) {
  const t = document.createElement('template');
  t.innerHTML = markup.trim();
  return t.content.firstElementChild;
}

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;

// ------------------------------------------------------------------ colours
export function hexToRgb(hex) {
  let h_ = String(hex || '#888').replace('#', '');
  if (h_.length === 3) h_ = h_[0] + h_[0] + h_[1] + h_[1] + h_[2] + h_[2];
  const n = parseInt(h_, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export function luminance(hex) {
  const [r, g, b] = hexToRgb(hex).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
/** CSS custom properties for a sponsor-coloured number badge. */
const _bv = new Map();
export function badgeVars(colors) {
  const c = colors || {};
  const key = (c.primary || '') + (c.secondary || '') + (c.accent || '');
  let v = _bv.get(key);
  if (v) return v;
  const p = c.primary || '#444', sec = c.secondary || '#fff';
  const light = luminance(p) > 0.42;
  v = `--c1:${p};--c2:${sec};--c3:${c.accent || sec};--tx:${light ? '#0b0d12' : '#ffffff'};--ts:${light ? 'rgba(255,255,255,.55)' : 'rgba(0,0,0,.6)'}`;
  _bv.set(key, v);
  return v;
}
/** colours object from a single hex (standings rows only carry one colour). */
export function colorsFromHex(hex) { return { primary: hex || '#555', secondary: '#ffffff', accent: '#ffffff' }; }

/** A number badge element: <span class="nb" style="--c1..">95</span>. */
export function numberBadge(racer, cls = '') {
  return h('span', { class: 'nb ' + cls, style: badgeVars(racer.colors) }, String(racer.number));
}
export function setBadge(el, colors, number) {
  el.style.cssText = badgeVars(colors);
  el.textContent = String(number);
}

// ------------------------------------------------------------------ formatting
const pad2 = (n) => (n < 10 ? '0' + n : '' + n);
const pad3 = (n) => (n < 10 ? '00' + n : n < 100 ? '0' + n : '' + n);
/** seconds -> m:ss.mmm  ( '--:--.---' for null/NaN/<=0 ) */
export function fmtLap(t) {
  if (t == null || !(t > 0) || !isFinite(t)) return '-:--.---';
  const ms = Math.round(t * 1000);
  const m = (ms / 60000) | 0, sec = ((ms % 60000) / 1000) | 0;
  return m + ':' + pad2(sec) + '.' + pad3(ms % 1000);
}
/** seconds -> h:mm:ss or m:ss */
export function fmtClock(t) {
  if (!(t >= 0)) t = 0;
  const sec = t | 0, hh = (sec / 3600) | 0, mm = ((sec % 3600) / 60) | 0, ss = sec % 60;
  return hh > 0 ? hh + ':' + pad2(mm) + ':' + pad2(ss) : mm + ':' + pad2(ss);
}
/** gap in seconds -> '+1.234' / '+12.3' / '+1:05.2' */
export function fmtGap(g, sign = '+') {
  if (g == null || !isFinite(g)) return '';
  const a = Math.abs(g);
  if (a < 10) return sign + a.toFixed(3);
  if (a < 60) return sign + a.toFixed(1);
  const m = (a / 60) | 0;
  return sign + m + ':' + pad2(Math.floor(a % 60)) + '.' + Math.floor((a % 1) * 10);
}
export const ordinal = (n) => { const v = n % 100; return n + (['th', 'st', 'nd', 'rd'][(v - 20) % 10] || ['th', 'st', 'nd', 'rd'][v] || 'th'); };

/** Text node wrapper: only touches the DOM when the value changes. */
export class Txt {
  constructor(el, init = '') { this.n = document.createTextNode(init); this.v = init; el.textContent = ''; el.appendChild(this.n); }
  set(v) { if (v !== this.v) { this.v = v; this.n.nodeValue = v; } }
}

// ------------------------------------------------------------------ ratings
export const RATING_KEYS = ['topSpeed', 'acceleration', 'handling', 'braking', 'stability'];
export const RATING_LABELS = { topSpeed: 'Top speed', acceleration: 'Acceleration', handling: 'Handling', braking: 'Braking', stability: 'Stability' };
/** Fallback ratings derived from racer.perf (0..100) until the game supplies spec.rating. */
export function fallbackRating(r) {
  const p = r.perf || {};
  const f = (v, k) => clamp(Math.round(70 + (v - 1) * k), 28, 99);
  const power = p.power || 1, mass = p.mass || 1, grip = p.grip || 1, drag = p.drag || 1, down = p.downforce || 1;
  const brake = p.brake || 1, agil = p.agility || 1, stab = p.stability || 1;
  return {
    topSpeed: f(power / drag, 260),
    acceleration: f(power / mass, 300),
    handling: f(grip * agil * Math.sqrt(down), 190),
    braking: f(brake * Math.sqrt(grip) * (1 / Math.sqrt(mass)), 300),
    stability: f(stab * Math.sqrt(down) * Math.sqrt(mass), 300),
  };
}
export const overall = (rt) => Math.round((rt.topSpeed + rt.acceleration + rt.handling + rt.braking + rt.stability) / 5);

// body archetype -> human description for the car info panel
export const BODY_BASIS = {
  mcqueen: { name: 'Custom hybrid', note: 'NASCAR stock car crossed with Le Mans curves (Corvette C6, Viper, GT40).' },
  superbird: { name: '1970 Plymouth Superbird', note: 'Nose cone and tall rear wing for superspeedway aero.' },
  hicks: { name: '1980s Buick Grand National / Regal', note: 'Boxy 80s coupe with a full-width grille.' },
  stock: { name: 'Piston Cup stock car', note: 'Generic NASCAR-style stock body.' },
  stockCoupe: { name: 'Piston Cup stock coupe', note: 'Lower-roofed generic stock body.' },
};

// Piston Cup points table (fallback if the game does not supply points): 43, 40, 39, 38 ... min 1, +1 fastest lap
export function defaultPoints(pos, fastest) {
  const base = pos === 1 ? 43 : Math.max(1, 42 - pos);
  return base + (fastest ? 1 : 0);
}
