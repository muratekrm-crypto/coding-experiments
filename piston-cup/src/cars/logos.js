// Vector race numbers + simplified sponsor marks (all fictional; cameo sponsors get plain text only).
// All drawing functions work in the caller's current transform; sizes are in caller units.
import { rng, shade, mix, contrast, luma } from './util.js';

export const FONT = '"Arial Black", "Helvetica Neue", Arial, "Liberation Sans", "DejaVu Sans", sans-serif';
export const FONT_C = '"Arial Narrow", "Liberation Sans Narrow", "Helvetica Neue", Arial, "Liberation Sans", sans-serif';

// ------------------------------------------------------------------ race-number glyph skeletons (cell 0.62 x 1.0)
const GW = 0.62;
const DIG = {
  0: [[[0, 0.5], [0, 0], [GW, 0], [GW, 1], [0, 1], [0, 0.5]]],
  1: [[[0.12, 0.2], [0.36, 0], [0.36, 1]], [[0.1, 1], [0.6, 1]]],
  2: [[[0, 0.12], [0, 0], [GW, 0], [GW, 0.45], [0, 0.62], [0, 1], [GW, 1]]],
  3: [[[0, 0], [GW, 0], [GW, 1], [0, 1]], [[0.16, 0.48], [GW, 0.48]]],
  4: [[[0.44, 1], [0.44, 0], [0, 0.66], [GW + 0.02, 0.66]]],
  5: [[[GW, 0], [0, 0], [0, 0.44], [GW, 0.44], [GW, 1], [0, 1], [0, 0.88]]],
  6: [[[GW, 0.1], [GW, 0], [0, 0], [0, 1], [GW, 1], [GW, 0.48], [0, 0.48]]],
  7: [[[0, 0.12], [0, 0], [GW, 0], [GW, 0.18], [0.24, 1]]],
  8: [[[0, 0.47], [0, 0], [GW, 0], [GW, 1], [0, 1], [0, 0.47], [GW, 0.47]]],
  9: [[[GW, 0.52], [0, 0.52], [0, 0], [GW, 0], [GW, 1], [0, 1], [0, 0.9]]],
};
const ADV = { 1: 0.66 };
function glyphPath(g, d, x0, w, h, stroke, radius) {
  const inset = stroke / 2;
  const sx = (w - stroke) / GW, sy = h - stroke;
  g.beginPath();
  for (const pl of DIG[d]) {
    const P = pl.map(([x, y]) => [x0 + inset + x * sx, inset + y * sy]);
    g.moveTo(P[0][0], P[0][1]);
    for (let i = 1; i < P.length; i++) {
      if (i < P.length - 1) {
        const ax = P[i][0] - P[i - 1][0], ay = P[i][1] - P[i - 1][1], bx = P[i + 1][0] - P[i][0], by = P[i + 1][1] - P[i][1];
        const cos = (ax * bx + ay * by) / (Math.hypot(ax, ay) * Math.hypot(bx, by) || 1);
        if (cos > -0.2 && cos < 0.35) g.arcTo(P[i][0], P[i][1], P[i + 1][0], P[i + 1][1], radius);
        else g.lineTo(P[i][0], P[i][1]);
      } else g.lineTo(P[i][0], P[i][1]);
    }
  }
}
// Draw a number centred at (0,0) with height h. style: {fill, outline, outline2, shadow, skew, weight, wide}
export function drawNumber(g, num, h, style = {}) {
  const s = String(num);
  const weight = style.weight ?? 0.2;            // stroke as fraction of height
  const stroke = h * weight;
  const w = h * (style.wide ?? 0.6);
  const gap = h * 0.08;
  const advs = [...s].map((c) => w * (ADV[c] ?? 1));
  const total = advs.reduce((a, b) => a + b, 0) + gap * (s.length - 1);
  g.save();
  g.transform(1, 0, -(style.skew ?? 0.18), 1, 0, 0);
  g.translate(-total / 2 + h * (style.skew ?? 0.18) * 0.5 * 0, -h / 2);
  g.lineCap = 'square'; g.lineJoin = 'miter'; g.miterLimit = 3;
  const radius = stroke * (style.round ?? 0.9);
  const layer = (lw, col, dx = 0, dy = 0) => {
    let x = 0;
    g.strokeStyle = col;
    g.lineWidth = lw;
    for (let i = 0; i < s.length; i++) { const aw = advs[i]; glyphPath(g, s[i], x + dx + (aw - w) / 2, w, h, stroke, radius); g.translate(0, dy); g.stroke(); g.translate(0, -dy); x += aw + gap; }
  };
  const o1 = stroke * (style.o1 ?? 0.55), o2 = stroke * (style.o2 ?? 0.5);
  if (style.shadow) layer(stroke + 2 * (o1 + (style.outline2 ? o2 : 0)), style.shadow, h * 0.05, h * 0.05);
  if (style.outline2) layer(stroke + 2 * (o1 + o2), style.outline2);
  if (style.outline) layer(stroke + 2 * o1, style.outline);
  layer(stroke, style.fill || '#fff');
  if (style.highlight) { g.globalAlpha = 0.35; layer(stroke * 0.3, style.highlight, -stroke * 0.12, -stroke * 0.12); g.globalAlpha = 1; }
  g.restore();
  return total;
}

// ------------------------------------------------------------------ text helper: fit text into a box
export function fitText(g, text, cx, cy, maxW, h, { font = FONT, weight = '900', italic = true, fill = '#fff', stroke = null, strokeW = 0, shadow = null, align = 'center', squeeze = 1 } = {}) {
  g.save();
  g.font = `${italic ? 'italic ' : ''}${weight} 100px ${font}`;
  const m = g.measureText(text);
  const tw = m.width || 1;
  const sy = h / 72; // ~cap height of a 100px font
  let sx = sy * squeeze;
  if (tw * sx > maxW) sx = maxW / tw;
  g.translate(cx, cy); g.scale(sx, sy);
  g.textAlign = align; g.textBaseline = 'middle';
  g.lineJoin = 'round';
  if (shadow) { g.fillStyle = shadow; g.fillText(text, 4, 5); }
  if (stroke && strokeW) { g.strokeStyle = stroke; g.lineWidth = strokeW / sy; g.strokeText(text, 0, 0); }
  g.fillStyle = fill; g.fillText(text, 0, 0);
  g.restore();
  return Math.min(maxW, tw * sx);
}

export function roundRect(g, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}

// ------------------------------------------------------------------ icons (unit box centred at 0, radius 1)
const ICONS = {
  bolt(g) { g.beginPath(); g.moveTo(0.25, -1); g.lineTo(-0.55, 0.12); g.lineTo(-0.02, 0.12); g.lineTo(-0.3, 1); g.lineTo(0.6, -0.22); g.lineTo(0.05, -0.22); g.closePath(); g.fill(); },
  drop(g) { g.beginPath(); g.moveTo(0, -1); g.bezierCurveTo(0.35, -0.45, 0.75, 0, 0.75, 0.35); g.arc(0, 0.35, 0.75, 0, Math.PI); g.bezierCurveTo(-0.75, 0, -0.35, -0.45, 0, -1); g.fill(); },
  flame(g) { g.beginPath(); g.moveTo(0, 1); g.bezierCurveTo(-0.8, 0.9, -0.8, 0.1, -0.35, -0.3); g.bezierCurveTo(-0.3, 0.05, -0.1, 0.1, -0.05, 0.0); g.bezierCurveTo(-0.2, -0.5, 0.1, -0.8, 0.2, -1); g.bezierCurveTo(0.25, -0.6, 0.85, -0.2, 0.7, 0.4); g.bezierCurveTo(0.65, 0.8, 0.35, 1, 0, 1); g.fill(); },
  gear(g) {
    g.beginPath(); const n = 10;
    for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * Math.PI * 2, r = i % 2 ? 0.78 : 1; const a2 = a + Math.PI / (n * 2); g.lineTo(Math.cos(a) * r, Math.sin(a) * r); g.lineTo(Math.cos(a2) * r, Math.sin(a2) * r); }
    g.closePath(); g.moveTo(0.38, 0); g.arc(0, 0, 0.38, 0, Math.PI * 2, true); g.fill('evenodd');
  },
  star(g) { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 0.42 : 1; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill(); },
  leaf(g) { g.beginPath(); g.moveTo(-0.8, 0.8); g.bezierCurveTo(-0.9, -0.3, 0.1, -1, 0.9, -0.9); g.bezierCurveTo(0.9, 0.0, 0.2, 0.9, -0.8, 0.8); g.fill(); },
  shield(g) { g.beginPath(); g.moveTo(0, -1); g.lineTo(0.85, -0.7); g.bezierCurveTo(0.85, 0.2, 0.5, 0.7, 0, 1); g.bezierCurveTo(-0.5, 0.7, -0.85, 0.2, -0.85, -0.7); g.closePath(); g.fill(); },
  wave(g) { g.beginPath(); g.moveTo(-1, 0.2); for (let i = 0; i <= 20; i++) { const x = -1 + i / 10; g.lineTo(x, -0.1 + Math.sin(i * 0.9) * 0.25); } g.lineTo(1, 0.9); g.lineTo(-1, 0.9); g.closePath(); g.fill(); },
  bubbles(g) { for (const [x, y, r] of [[-0.35, 0.3, 0.5], [0.4, -0.05, 0.38], [0.05, -0.62, 0.3], [0.62, 0.62, 0.22]]) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); } },
  sparkle(g) { g.beginPath(); for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, r = i % 2 ? 0.22 : 1; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill(); },
  tree(g) { g.beginPath(); g.moveTo(0, -1); g.lineTo(0.45, -0.35); g.lineTo(0.25, -0.35); g.lineTo(0.65, 0.3); g.lineTo(0.12, 0.3); g.lineTo(0.12, 1); g.lineTo(-0.12, 1); g.lineTo(-0.12, 0.3); g.lineTo(-0.65, 0.3); g.lineTo(-0.25, -0.35); g.lineTo(-0.45, -0.35); g.closePath(); g.fill(); },
  cross(g) { g.beginPath(); g.rect(-0.3, -0.9, 0.6, 1.8); g.rect(-0.9, -0.3, 1.8, 0.6); g.fill('nonzero'); },
  eye(g) { g.beginPath(); g.moveTo(-1, 0); g.quadraticCurveTo(0, -0.95, 1, 0); g.quadraticCurveTo(0, 0.95, -1, 0); g.fill(); g.save(); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(0, 0, 0.32, 0, 7); g.fill(); g.restore(); },
  tyre(g) { g.beginPath(); g.arc(0, 0, 1, 0, 7); g.arc(0, 0, 0.5, 0, 7, true); g.fill('evenodd'); for (let i = 0; i < 8; i++) { g.save(); g.rotate((i * Math.PI) / 4); g.fillRect(-0.06, 0.55, 0.12, 0.4); g.restore(); } },
  octagon(g) { g.beginPath(); for (let i = 0; i < 8; i++) { const a = Math.PI / 8 + (i * Math.PI) / 4; g.lineTo(Math.cos(a), Math.sin(a)); } g.closePath(); g.fill(); },
  arrow(g) { g.beginPath(); g.moveTo(-1, -0.35); g.lineTo(0.2, -0.35); g.lineTo(0.2, -0.8); g.lineTo(1, 0); g.lineTo(0.2, 0.8); g.lineTo(0.2, 0.35); g.lineTo(-1, 0.35); g.closePath(); g.fill(); },
  sun(g) { g.beginPath(); g.arc(0, 0, 0.5, 0, 7); g.fill(); for (let i = 0; i < 12; i++) { g.save(); g.rotate((i * Math.PI) / 6); g.beginPath(); g.moveTo(-0.08, 0.6); g.lineTo(0.08, 0.6); g.lineTo(0, 1); g.fill(); g.restore(); } },
  piston(g) { g.fillRect(-0.55, -0.95, 1.1, 0.75); g.fillRect(-0.15, -0.25, 0.3, 0.9); g.beginPath(); g.arc(0, 0.72, 0.28, 0, 7); g.fill(); },
  berry(g) { for (const [x, y] of [[-0.3, 0.1], [0.3, 0.1], [0, 0.55], [0, -0.3]]) { g.beginPath(); g.arc(x, y, 0.36, 0, 7); g.fill(); } g.fillRect(-0.05, -1, 0.1, 0.5); },
  swirl(g) { g.beginPath(); g.arc(0, 0, 1, 0, 7); g.fill(); g.save(); g.globalCompositeOperation = 'destination-out'; g.lineWidth = 0.22; g.beginPath(); for (let t = 0; t < 12; t += 0.1) { const r = t / 13; g.lineTo(Math.cos(t) * r, Math.sin(t) * r); } g.stroke(); g.restore(); },
  hook(g) { g.lineWidth = 0.28; g.lineCap = 'round'; g.beginPath(); g.moveTo(0.2, -1); g.lineTo(0.2, 0.25); g.arc(-0.2, 0.25, 0.4, 0, Math.PI); g.stroke(); },
  ring(g) { g.beginPath(); g.arc(0, 0, 1, 0, 7); g.arc(0, 0, 0.62, 0, 7, true); g.fill('evenodd'); },
  wheat(g) { g.fillRect(-0.05, -0.2, 0.1, 1.2); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * 0.22, -0.8 + i * 0.32, 0.2, 0.11, s * 0.6, 0, 7); g.fill(); } },
  hair(g) { g.beginPath(); g.moveTo(-1, 0.6); g.bezierCurveTo(-0.9, -0.6, 0.2, -1, 1, -0.4); g.bezierCurveTo(0.4, -0.5, -0.2, -0.2, -0.3, 0.6); g.closePath(); g.fill(); },
};

const ICON_FOR = [
  [/volt|bolt/i, 'bolt'], [/leak|drop|spring/i, 'drop'], [/nitro|fuel|octane|gas/i, 'flame'], [/piston|torq/i, 'piston'], [/rpm|clutch|gear/i, 'gear'],
  [/mint/i, 'leaf'], [/cola|n2o/i, 'bubbles'], [/wax|shine/i, 'sparkle'], [/trunk fresh/i, 'tree'], [/drug|aid/i, 'cross'], [/view|zeen/i, 'eye'],
  [/retread/i, 'tyre'], [/stop|stall/i, 'octagon'], [/rev|go/i, 'arrow'], [/idle/i, 'sun'], [/berry|juice/i, 'berry'], [/tach|candy/i, 'swirl'],
  [/tow/i, 'hook'], [/gask/i, 'ring'], [/fiber/i, 'wheat'], [/toupee|vinyl/i, 'hair'], [/save|coat|bank/i, 'shield'], [/wheel/i, 'tyre'], [/vito/i, 'star'],
];
export function iconFor(name) { for (const [re, k] of ICON_FOR) if (re.test(name)) return k; return 'star'; }
export function drawIcon(g, name, x, y, r, color) { g.save(); g.translate(x, y); g.scale(r, r); g.fillStyle = color; g.strokeStyle = color; (ICONS[name] || ICONS.star)(g); g.restore(); }

// ------------------------------------------------------------------ special marks
export function dinoSilhouette(g, x, y, s, color) {
  // apatosaurus facing right, unit ~ 2.2 wide x 1 tall, origin at the belly centre
  g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = color;
  g.beginPath();
  g.moveTo(-1.25, 0.05);                                             // tail tip
  g.bezierCurveTo(-0.9, -0.05, -0.65, -0.2, -0.45, -0.3);           // tail top
  g.bezierCurveTo(-0.2, -0.48, 0.25, -0.45, 0.42, -0.3);            // back
  g.bezierCurveTo(0.58, -0.45, 0.7, -0.75, 0.82, -0.95);            // neck front-top
  g.bezierCurveTo(0.86, -1.04, 0.98, -1.06, 1.06, -1.0);            // head top
  g.lineTo(1.12, -0.95); g.lineTo(1.02, -0.9);                       // snout
  g.bezierCurveTo(0.92, -0.86, 0.88, -0.8, 0.84, -0.7);              // jaw/throat
  g.bezierCurveTo(0.74, -0.45, 0.66, -0.22, 0.56, -0.08);            // neck front
  g.lineTo(0.58, 0.3); g.lineTo(0.44, 0.3); g.lineTo(0.4, 0.02);     // front leg
  g.lineTo(-0.1, 0.03); g.lineTo(-0.16, 0.3); g.lineTo(-0.3, 0.3); g.lineTo(-0.3, -0.02); // back leg
  g.bezierCurveTo(-0.6, -0.02, -0.95, 0.04, -1.25, 0.05);
  g.closePath(); g.fill();
  g.restore();
}

// Draw a sponsor logo centred at (0,0) in a box (w x h). kind: 'hood' (big), 'quarter', 'small'
export function drawLogo(g, racer, spec, w, h, kind = 'hood') {
  const c = racer.colors;
  const id = racer.id;
  const name = spec.logoText || racer.sponsor;
  const L = spec.logo || {};
  const r = rng(id + ':logo');
  if (L.type === 'rusteze') return rustEze(g, w, h, kind);
  if (L.type === 'dinoco') return dinoco(g, w, h, kind, L);
  if (L.type === 'htb') return htb(g, w, h, kind);
  if (L.type === 'plain') { fitText(g, name, 0, 0, w, h * 0.55, { fill: L.color || contrast(spec.bgAt || c.primary), italic: false, weight: '700', font: '"Helvetica Neue", Arial, "Liberation Sans", sans-serif' }); return; }
  const fg = L.color || spec.logoColor || contrast(spec.bgAt || c.primary, '#111111', '#ffffff');
  const badge = L.badge !== undefined ? L.badge : ['none', 'oval', 'rect', 'banner', 'none'][Math.floor(r() * 5)];
  const badgeCol = L.badgeColor || (fg === '#ffffff' ? shade(c.primary, -0.35) : '#ffffff');
  const icon = L.icon || iconFor(racer.sponsor);
  const words = name.toUpperCase();
  g.save();
  if (badge === 'oval' && kind !== 'small') {
    g.fillStyle = badgeCol; g.beginPath(); g.ellipse(0, 0, w / 2, h / 2, 0, 0, 7); g.fill();
    g.strokeStyle = fg; g.lineWidth = h * 0.05; g.beginPath(); g.ellipse(0, 0, w / 2 - h * 0.06, h / 2 - h * 0.06, 0, 0, 7); g.stroke();
    const textCol = fg === '#ffffff' ? '#ffffff' : (L.textColor || c.accent || '#111');
    drawIcon(g, icon, -w * 0.3, 0, h * 0.28, L.iconColor || c.secondary === badgeCol ? fg : (L.iconColor || c.secondary));
    fitText(g, words, w * 0.08, 0, w * 0.62, h * 0.34, { fill: fg === '#ffffff' ? '#fff' : textCol });
  } else if (badge === 'rect' && kind !== 'small') {
    roundRect(g, -w / 2, -h / 2, w, h, h * 0.18); g.fillStyle = badgeCol; g.fill();
    g.lineWidth = h * 0.06; g.strokeStyle = fg; roundRect(g, -w / 2 + h * 0.07, -h / 2 + h * 0.07, w - h * 0.14, h - h * 0.14, h * 0.12); g.stroke();
    drawIcon(g, icon, -w / 2 + h * 0.45, 0, h * 0.27, L.iconColor || (fg === '#ffffff' ? c.secondary : c.primary));
    fitText(g, words, h * 0.35, 0, w - h * 1.1, h * 0.42, { fill: fg === '#ffffff' ? '#fff' : (L.textColor || '#111') });
  } else if (badge === 'banner' && kind !== 'small') {
    g.fillStyle = badgeCol; g.beginPath(); g.moveTo(-w / 2, -h * 0.3); g.lineTo(w / 2, -h * 0.42); g.lineTo(w / 2 - h * 0.15, h * 0.3); g.lineTo(-w / 2 + h * 0.15, h * 0.42); g.closePath(); g.fill();
    fitText(g, words, 0, 0, w * 0.86, h * 0.42, { fill: fg === '#ffffff' ? '#fff' : (L.textColor || '#111'), stroke: shade(badgeCol, -0.5), strokeW: h * 0.02 });
    drawIcon(g, icon, w * 0.45, -h * 0.42, h * 0.2, L.iconColor || c.secondary);
  } else {
    // wordmark with icon, outlined for contrast
    const outline = luma(fg) > 0.5 ? 'rgba(0,0,0,0.55)' : 'rgba(255,255,255,0.6)';
    if (kind !== 'small') drawIcon(g, icon, -w / 2 + h * 0.32, 0, h * 0.3, L.iconColor || (fg === '#ffffff' ? c.secondary : c.accent));
    const tx = kind !== 'small' ? h * 0.32 : 0;
    fitText(g, words, tx, 0, kind !== 'small' ? w - h * 0.8 : w, h * 0.5, { fill: fg, stroke: outline, strokeW: h * 0.04 });
  }
  g.restore();
}

function rustEze(g, w, h, kind) {
  // cream bumper-shaped badge, deep red outline, italic "Rust-eze" + "MEDICATED BUMPER OINTMENT"
  g.save();
  const bw = w, bh = h;
  roundRect(g, -bw / 2, -bh / 2, bw, bh, bh * 0.5);
  g.fillStyle = '#7a1414'; g.fill();
  roundRect(g, -bw / 2 + bh * 0.07, -bh / 2 + bh * 0.07, bw - bh * 0.14, bh - bh * 0.14, bh * 0.43);
  const grd = g.createLinearGradient(0, -bh / 2, 0, bh / 2); grd.addColorStop(0, '#fff2c8'); grd.addColorStop(1, '#f2c75c');
  g.fillStyle = grd; g.fill();
  fitText(g, 'Rust-eze', 0, kind === 'small' ? 0 : -bh * 0.08, bw * 0.84, bh * (kind === 'small' ? 0.6 : 0.5), { fill: '#b3161b', stroke: '#5a0b0b', strokeW: bh * 0.035, italic: true, weight: '900', squeeze: 1.05 });
  if (kind !== 'small') fitText(g, 'MEDICATED BUMPER OINTMENT', 0, bh * 0.3, bw * 0.7, bh * 0.13, { fill: '#5a0b0b', italic: false, weight: '700' });
  g.restore();
}
function dinoco(g, w, h, kind, L) {
  g.save();
  const fg = L.color || '#ffffff';
  if (kind === 'hood') {
    dinoSilhouette(g, -w * 0.02, h * 0.02, h * 0.42, fg);
    fitText(g, 'DINOCO', 0, h * 0.36, w * 0.8, h * 0.24, { fill: fg, italic: false, weight: '900', stroke: L.outline || '#0b3f78', strokeW: h * 0.03 });
  } else {
    dinoSilhouette(g, -w * 0.3, h * 0.12, h * 0.4, fg);
    fitText(g, 'DINOCO', w * 0.14, h * 0.05, w * 0.62, h * 0.45, { fill: fg, italic: false, weight: '900', stroke: L.outline || '#0b3f78', strokeW: h * 0.04 });
  }
  g.restore();
}
function htb(g, w, h, kind) {
  g.save();
  roundRect(g, -w / 2, -h / 2, w, h, h * 0.16); g.fillStyle = '#ffffff'; g.fill();
  g.lineWidth = h * 0.07; g.strokeStyle = '#f2c500'; roundRect(g, -w / 2 + h * 0.06, -h / 2 + h * 0.06, w - h * 0.12, h - h * 0.12, h * 0.12); g.stroke();
  g.font = `900 100px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  const sc = (h * (kind === 'small' ? 0.8 : 0.62)) / 72;
  g.save(); g.translate(0, kind === 'small' ? h * 0.28 : h * 0.12); g.scale(sc, sc);
  g.fillStyle = '#0d3b1a'; g.fillText('ht', -34, 0); g.fillStyle = '#1f7a33'; g.fillText('B', 52, 0);
  g.restore();
  if (kind !== 'small') fitText(g, 'HOSTILE TAKEOVER BANK', 0, h * 0.34, w * 0.8, h * 0.12, { fill: '#0d3b1a', italic: false, weight: '700' });
  g.restore();
}

// Small contingency decal (fictional brands from the film's world)
export const CONTINGENCY = ['Lightyear', 'Piston Cup', 'Dinoco', 'Gasprin', 'Leak Less', 'Octane Gain', 'Tow Cap', 'No Stall', 'Shifty Drug', 'Bumper Save', 'Spare Mint', 'Re-Volting', 'Sputter Stop', 'Clutch Aid', 'Faux Wheel Drive', 'Vitoline', 'Mood Springs', 'Trunk Fresh', 'RPM', 'Retread', 'Gask-Its', 'N2O Cola', 'View Zeen', 'Rev-N-Go'];
export function drawContingency(g, name, w, h, seed) {
  const r = rng(seed + name);
  const pal = [['#ffffff', '#111111'], ['#111111', '#f5c400'], ['#d6211f', '#ffffff'], ['#1c4fa0', '#ffffff'], ['#f5c400', '#111111'], ['#ffffff', '#d6211f'], ['#2a8a3a', '#ffffff']];
  let [bg, fg] = pal[Math.floor(r() * pal.length)];
  if (name === 'Lightyear') { bg = '#111111'; fg = '#f5c400'; }
  if (name === 'Piston Cup') { bg = '#ffffff'; fg = '#1a1a1a'; }
  g.save();
  roundRect(g, -w / 2, -h / 2, w, h, h * 0.12); g.fillStyle = bg; g.fill();
  if (name === 'Lightyear') { drawIcon(g, 'bolt', -w / 2 + h * 0.4, 0, h * 0.32, fg); fitText(g, 'LIGHTYEAR', h * 0.3, 0, w - h * 0.9, h * 0.5, { fill: fg }); }
  else if (name === 'Piston Cup') { drawIcon(g, 'piston', -w / 2 + h * 0.38, 0, h * 0.3, '#c9a227'); fitText(g, 'PISTON CUP', h * 0.28, 0, w - h * 0.85, h * 0.46, { fill: fg }); }
  else fitText(g, name.toUpperCase(), 0, 0, w * 0.88, h * 0.5, { fill: fg, italic: r() < 0.6 });
  g.restore();
}
