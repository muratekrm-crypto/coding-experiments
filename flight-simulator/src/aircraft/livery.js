// Liveries painted onto the fuselage's (length × girth) texture. Everything is drawn in metres on the aircraft's
// side, and each side gets its own transform so text and logos read correctly from both sides (nose on the left on
// the port side, on the right on the starboard side), with a matching roughness map (glossy glass, satin paint).
import * as THREE from 'three';
import { MAX_ANISO } from '../core/engine.js';
import { fuselageSection } from './geometry.js';

const W = 2048, H = 1024;
/** girth (perimeter) of the fuselage's constant section */
function girth(F) { const a = F.W / 2, b = F.H / 2; return Math.PI * (3 * (a + b) - Math.sqrt((3 * a + b) * (a + 3 * b))); }

export function paintLivery(spec, res = 1) {
  const F = spec.fuse, L = F.L, P = girth(F), w = Math.round(W * res), h = Math.round(H * res), sx = w / L, sy = h / P;
  const col = document.createElement('canvas'), rgh = document.createElement('canvas'); col.width = rgh.width = w; col.height = rgh.height = h;
  const g = col.getContext('2d'), r = rgh.getContext('2d'), Lv = spec.livery;
  /* side-view helpers. In side coordinates X = metres from the nose, Y = metres (along the skin) above the side centre line. */
  const sides = [['R', (X, Y) => [X * sx, (0.25 - Y / P) * h]], ['L', (X, Y) => [X * sx, (0.75 + Y / P) * h]]];
  const band = (y0, y1, colr, rough = 0.35, x0 = 0, x1 = L) => {        // horizontal band on both sides (y0 < y1)
    for (const [, m] of sides) { const [ax, ay] = m(x0, y1), [bx, by] = m(x1, y0); const top = Math.min(ay, by), ht = Math.abs(by - ay);
      g.fillStyle = colr; g.fillRect(ax, top, bx - ax, ht); r.fillStyle = `rgb(0,${Math.round(rough * 255)},0)`; r.fillRect(ax, top, bx - ax, ht); }
  };
  /** draw in a side's text frame: origin at (X, Y), 1 unit = 1 m, x to the viewer's right, y down; text reads correctly */
  const onSide = (side, X, Y, fn) => {
    for (const ctx of [g, r]) {
      ctx.save();
      if (side === 'L') ctx.setTransform(sx, 0, 0, -sy, X * sx, (0.75 + Y / P) * h);   // port: nose on the viewer's left
      else ctx.setTransform(-sx, 0, 0, sy, X * sx, (0.25 - Y / P) * h);                 // starboard: nose on the viewer's right
      fn(ctx, ctx === r); ctx.restore();
    }
  };
  const both = (X, Y, fn) => { onSide('L', X, Y, fn); onSide('R', X, Y, fn); };
  const rough = v => `rgb(0,${Math.round(v * 255)},0)`;

  // base paint, top and belly (the top is v≈0/1, the belly v≈0.5)
  g.fillStyle = Lv.base; g.fillRect(0, 0, w, h); r.fillStyle = rough(Lv.rough ?? 0.32); r.fillRect(0, 0, w, h);
  if (Lv.top) band(Lv.topLine ?? 0.9, P / 4, Lv.top);
  if (Lv.belly) band(-P / 4, Lv.bellyLine ?? -0.3, Lv.belly, 0.4);
  for (const c of Lv.cheat || []) band(c.y0, c.y1, c.color, 0.3, c.x0 ?? 0, c.x1 ?? L);
  // tapered swoosh along the rear fuselage (sweeps up towards the tail)
  if (Lv.swoosh) both(0, 0, (ctx, isR) => {
    const S = Lv.swoosh; ctx.fillStyle = isR ? rough(0.3) : S.color;
    // drawn in physical coordinates: undo the side transform's mirroring by using X from the nose
    ctx.beginPath();
    const pts = [[S.x0, -S.y0], [S.x1, -S.y1], [L + 0.5, -S.y1 - S.w], [S.x0 + 4, -S.y0 - S.w * 0.2]];
    pts.forEach(([x, y], i) => { const xx = ctx.getTransform().a < 0 ? -x : x; i ? ctx.lineTo(xx, y) : ctx.moveTo(xx, y); });
    ctx.closePath(); ctx.fill();
  });
  // nose / spinner-area trim for light aircraft
  if (Lv.noseColor) band(-P / 4, P / 4, Lv.noseColor, 0.3, 0, Lv.noseTo || 1.2);
  // passenger windows (glossy, dark), with a thin frame
  if (Lv.windows) {
    const Wd = Lv.windows;
    for (let x = Wd.from; x <= Wd.to; x += Wd.pitch) {
      if ((Wd.skip || []).some(([a, b]) => x > a && x < b)) continue;
      both(x, Wd.y, (ctx, isR) => {
        const rw = Wd.w, rh = Wd.h, rr = Math.min(rw, rh) * 0.45;
        ctx.fillStyle = isR ? rough(0.6) : 'rgba(40,44,50,0.55)'; ctx.beginPath(); ctx.roundRect(-rw / 2 - 0.03, -rh / 2 - 0.03, rw + 0.06, rh + 0.06, rr + 0.03); ctx.fill();
        ctx.fillStyle = isR ? rough(0.05) : (Wd.color || '#1a2029'); ctx.beginPath(); ctx.roundRect(-rw / 2, -rh / 2, rw, rh, rr); ctx.fill();
      });
    }
  }
  // upper-deck windows (jumbo)
  if (Lv.upper) for (let x = 9.2; x <= 21.5; x += 0.51) both(x, Math.min(P / 4 - 0.9, 3.0), (ctx, isR) => { ctx.fillStyle = isR ? rough(0.05) : '#1a2029'; ctx.beginPath(); ctx.roundRect(-0.13, -0.19, 0.26, 0.38, 0.1); ctx.fill(); });
  // doors: thin outlines
  for (const d of Lv.doors || []) both(d.x, d.y, (ctx, isR) => {
    ctx.strokeStyle = isR ? rough(0.6) : 'rgba(60,64,70,0.75)'; ctx.lineWidth = 0.03; ctx.beginPath(); ctx.roundRect(-d.w / 2, -d.h / 2, d.w, d.h, 0.15); ctx.stroke();
    if (d.win) { ctx.fillStyle = isR ? rough(0.05) : '#1a2029'; ctx.beginPath(); ctx.roundRect(-0.12, -d.h / 2 + 0.35, 0.24, 0.32, 0.1); ctx.fill(); }
  });
  // cockpit side windows (airliner style), or cabin side glazing for light aircraft
  for (const cw of Lv.cabin || []) both(cw.x, cw.y, (ctx, isR) => {
    ctx.fillStyle = isR ? rough(0.04) : (cw.color || '#141a22');
    ctx.beginPath(); const p = cw.poly; p.forEach(([x, y], i) => { const xx = ctx.getTransform().a < 0 ? -x : x; i ? ctx.lineTo(xx, -y) : ctx.moveTo(xx, -y); }); ctx.closePath(); ctx.fill();
    if (cw.frame) { ctx.strokeStyle = isR ? rough(0.4) : cw.frame; ctx.lineWidth = 0.05; ctx.stroke(); }
  });
  // titles and registration (text read correctly on both sides)
  // text of cap height `size` metres, centred at (X, Y)
  const text = (t, X, Y, size, colr, weight = 800, font = '"Helvetica Neue", Arial, sans-serif', spacing = 0) => both(X, Y, (ctx, isR) => {
    const k = size / 72; ctx.scale(k, k);
    ctx.font = `${weight} 100px ${font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if ('letterSpacing' in ctx) ctx.letterSpacing = spacing + 'px';
    ctx.fillStyle = isR ? rough(0.28) : colr; ctx.fillText(t, 0, 0);
  });
  if (Lv.title) text(Lv.title.text, Lv.title.x, Lv.title.y, Lv.title.h, Lv.title.color, Lv.title.weight || 800, Lv.title.font, Lv.title.spacing || 0);
  if (Lv.reg) text(Lv.reg.text, Lv.reg.x, Lv.reg.y, Lv.reg.h, Lv.reg.color, 600);
  // panel lines (subtle), rivet rows along the fuselage frames
  g.globalAlpha = 0.07; g.strokeStyle = '#000'; g.lineWidth = 1;
  for (let x = 1.5; x < L - 1; x += Lv.frame || 0.53 * 4) { g.beginPath(); g.moveTo(x * sx, 0); g.lineTo(x * sx, h); g.stroke(); }
  g.globalAlpha = 1;
  // soft weathering: exhaust / dirt towards the belly and aft
  const grd = g.createLinearGradient(0, 0.45 * h, 0, 0.55 * h); grd.addColorStop(0, 'rgba(0,0,0,0)'); grd.addColorStop(0.5, 'rgba(30,30,30,0.07)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grd; g.fillRect(0, 0.4 * h, w, 0.2 * h);

  const map = new THREE.CanvasTexture(col); map.colorSpace = THREE.SRGBColorSpace; map.flipY = false; map.anisotropy = MAX_ANISO; map.wrapT = THREE.RepeatWrapping;
  const rmap = new THREE.CanvasTexture(rgh); rmap.flipY = false; rmap.anisotropy = MAX_ANISO; rmap.wrapT = THREE.RepeatWrapping;
  return { map, rmap };
}
/** fin artwork: a canvas mapped by planar projection onto the fin's side (both sides) */
export function paintFin(spec) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512; const g = c.getContext('2d'), Lv = spec.livery, T = Lv.fin || {};
  g.fillStyle = T.color || Lv.base; g.fillRect(0, 0, 512, 512);
  if (T.band) { g.fillStyle = T.band; g.fillRect(0, 512 * (1 - T.bandTo), 512, 512 * (T.bandTo - T.bandFrom)); }
  if (T.logo === 'bird') { g.save(); g.translate(250, 250); g.fillStyle = T.logoColor; g.beginPath(); g.moveTo(-120, 40); g.quadraticCurveTo(-20, -40, 110, -110); g.quadraticCurveTo(40, -10, 60, 70); g.quadraticCurveTo(0, 20, -120, 40); g.fill(); g.beginPath(); g.arc(80, 60, 24, 0, Math.PI * 2); g.fill(); g.restore(); }
  if (T.logo === 'ring') { g.strokeStyle = T.logoColor; g.lineWidth = 34; g.beginPath(); g.arc(256, 250, 110, 0, Math.PI * 2); g.stroke(); g.fillStyle = T.logoColor; g.beginPath(); g.arc(256, 250, 46, 0, Math.PI * 2); g.fill(); }
  if (T.logo === 'stripes') { g.fillStyle = T.logoColor; for (let i = 0; i < 3; i++) { g.save(); g.translate(0, 180 + i * 70); g.rotate(-0.35); g.fillRect(-100, 0, 800, 34); g.restore(); } }
  if (T.logo === 'chevron') { g.fillStyle = T.logoColor; g.beginPath(); g.moveTo(80, 420); g.lineTo(256, 140); g.lineTo(432, 420); g.lineTo(360, 420); g.lineTo(256, 250); g.lineTo(152, 420); g.closePath(); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = MAX_ANISO; return t;
}
export const _unused = [fuselageSection];
