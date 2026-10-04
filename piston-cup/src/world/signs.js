// Sponsor / venue signage atlas (one canvas texture shared by wall ads, banners, haulers, tents, pylon).
import * as THREE from 'three';
import { ROSTER } from '../data/roster.js';
import { makeCanvas, canvasTexture } from './util.js';

const FONT = 'Impact, "Arial Black", "Helvetica Neue", Arial, sans-serif';

function lum(hex) { const v = parseInt(hex.slice(1), 16); const r = (v >> 16) & 255, g = (v >> 8) & 255, b = v & 255; return (0.299 * r + 0.587 * g + 0.114 * b) / 255; }
function contrast(bg, cands) { let best = cands[0], bd = -1; for (const c of cands) { const d = Math.abs(lum(c) - lum(bg)); if (d > bd) { bd = d; best = c; } } return best; }

// Unique sponsor list with colours
export function sponsorList() {
  const seen = new Map();
  for (const r of ROSTER) if (!seen.has(r.sponsor)) seen.set(r.sponsor, { name: r.sponsor, colors: r.colors, number: r.number });
  return [...seen.values()];
}

function text(ctx, str, cx, cy, maxW, size, color, { italic = true, weight = 900, stroke = null, strokeW = 0.08, font = FONT, spacing = 0 } = {}) {
  ctx.font = `${italic ? 'italic ' : ''}${weight} ${size}px ${font}`;
  let w = ctx.measureText(str).width + spacing * str.length;
  if (w > maxW) { size *= maxW / w; ctx.font = `${italic ? 'italic ' : ''}${weight} ${size}px ${font}`; }
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (spacing) ctx.letterSpacing = spacing + 'px';
  if (stroke) { ctx.lineJoin = 'round'; ctx.lineWidth = size * strokeW; ctx.strokeStyle = stroke; ctx.strokeText(str, cx, cy); }
  ctx.fillStyle = color; ctx.fillText(str, cx, cy);
  if (spacing) ctx.letterSpacing = '0px';
}

// logo drawn into rect (x,y,w,h) – a few distinct layout styles so the wall doesn't look templated
export function drawSponsor(ctx, sp, x, y, w, h, style = 0) {
  const c = sp.colors;
  const name = sp.name.toUpperCase();
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  switch (style % 4) {
    case 0: { // solid primary, contrasting text, accent bars
      ctx.fillStyle = c.primary; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = c.secondary; ctx.fillRect(x, y + h * 0.84, w, h * 0.16);
      text(ctx, name, x + w / 2, y + h * 0.44, w * 0.86, h * 0.62, contrast(c.primary, [c.secondary, c.accent, '#ffffff', '#111111']));
      break;
    }
    case 1: { // white panel, coloured swoosh + text
      ctx.fillStyle = '#f4f4f2'; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = c.primary;
      ctx.beginPath(); ctx.moveTo(x, y + h); ctx.lineTo(x + w * 0.22, y); ctx.lineTo(x + w * 0.3, y); ctx.lineTo(x + w * 0.08, y + h); ctx.fill();
      ctx.beginPath(); ctx.moveTo(x + w, y); ctx.lineTo(x + w * 0.78, y + h); ctx.lineTo(x + w * 0.7, y + h); ctx.lineTo(x + w * 0.92, y); ctx.fill();
      text(ctx, name, x + w / 2, y + h * 0.5, w * 0.6, h * 0.6, contrast('#f4f4f2', [c.primary, c.trim, '#111111']));
      break;
    }
    case 2: { // dark panel with outlined text
      ctx.fillStyle = c.trim; ctx.fillRect(x, y, w, h);
      const grd = ctx.createLinearGradient(x, y, x, y + h); grd.addColorStop(0, 'rgba(255,255,255,0.12)'); grd.addColorStop(1, 'rgba(0,0,0,0.15)');
      ctx.fillStyle = grd; ctx.fillRect(x, y, w, h);
      text(ctx, name, x + w / 2, y + h * 0.5, w * 0.84, h * 0.66, contrast(c.trim, [c.secondary, c.primary, c.accent, '#ffffff']), { stroke: '#000000', strokeW: 0.06 });
      break;
    }
    default: { // split two-tone
      ctx.fillStyle = c.secondary; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = c.primary; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w * 0.62, y); ctx.lineTo(x + w * 0.5, y + h); ctx.lineTo(x, y + h); ctx.fill();
      text(ctx, name, x + w * 0.31, y + h * 0.5, w * 0.5, h * 0.6, contrast(c.primary, ['#ffffff', c.secondary, c.accent, '#111111']));
      text(ctx, '#' + sp.number, x + w * 0.78, y + h * 0.5, w * 0.3, h * 0.66, contrast(c.secondary, [c.primary, c.trim, '#111111', '#ffffff']));
    }
  }
  ctx.restore();
}

// Venue brands
export const VENUE = {
  pistonCup: { name: 'Piston Cup', colors: { primary: '#0f2a6b', secondary: '#f2b705', accent: '#ffffff', trim: '#0a1a40' }, number: 1 },
  lightyear: { name: 'Lightyear', colors: { primary: '#1b3f94', secondary: '#f6c400', accent: '#ffffff', trim: '#0d214f' }, number: 1 },
  dinoco: { name: 'Dinoco', colors: { primary: '#0a6fc2', secondary: '#ffffff', accent: '#ffb000', trim: '#08294d' }, number: 43 },
};

function drawPistonCup(ctx, x, y, w, h) {
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  const g = ctx.createLinearGradient(x, y, x, y + h); g.addColorStop(0, '#16367f'); g.addColorStop(1, '#0a1a40');
  ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#c8102e'; ctx.fillRect(x, y + h * 0.86, w, h * 0.14);
  ctx.fillStyle = '#f2b705'; ctx.fillRect(x, y + h * 0.8, w, h * 0.06);
  text(ctx, 'PISTON CUP', x + w / 2, y + h * 0.42, w * 0.84, h * 0.6, '#f2b705', { stroke: '#2a1600', strokeW: 0.07 });
  ctx.restore();
}
function drawLightyear(ctx, x, y, w, h) {
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.fillStyle = '#1b3f94'; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#f6c400'; ctx.fillRect(x, y + h * 0.1, w, h * 0.06); ctx.fillRect(x, y + h * 0.84, w, h * 0.06);
  text(ctx, 'LIGHTYEAR', x + w / 2, y + h * 0.5, w * 0.8, h * 0.6, '#f6c400', { italic: true });
  ctx.restore();
}

// Atlas: 2048 x 2048. Rows 0..23 : 4 x 24 wall cells (512 x 64). Below: big banners (1024 x 256).
export function buildSignAtlas() {
  const W = 2048, H = 2048;
  const cv = makeCanvas(W, H), ctx = cv.getContext('2d');
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, W, H);
  const cells = []; // uv rects for wall ads
  const sps = sponsorList();
  const add = (fn) => {
    const i = cells.length, cx = (i % 4) * 512, cy = Math.floor(i / 4) * 64;
    fn(cx, cy, 512, 64);
    cells.push({ u0: cx / W, v0: 1 - (cy + 64) / H, u1: (cx + 512) / W, v1: 1 - cy / H });
  };
  // venue brands get several cells
  for (let k = 0; k < 6; k++) add((x, y, w, h) => drawPistonCup(ctx, x + 1, y + 1, w - 2, h - 2));
  for (let k = 0; k < 4; k++) add((x, y, w, h) => drawLightyear(ctx, x + 1, y + 1, w - 2, h - 2));
  for (let k = 0; k < 3; k++) add((x, y, w, h) => drawSponsor(ctx, VENUE.dinoco, x + 1, y + 1, w - 2, h - 2, k));
  sps.forEach((sp, i) => add((x, y, w, h) => drawSponsor(ctx, sp, x + 1, y + 1, w - 2, h - 2, i)));
  sps.forEach((sp, i) => { if (cells.length < 92) add((x, y, w, h) => drawSponsor(ctx, sp, x + 1, y + 1, w - 2, h - 2, i + 1)); });
  // big banners
  const banners = {};
  const bannerRect = (name, i, fn) => {
    const cx = (i % 2) * 1024, cy = 1536 + Math.floor(i / 2) * 128;
    fn(cx, cy, 1024, 128);
    banners[name] = { u0: cx / W, v0: 1 - (cy + 128) / H, u1: (cx + 1024) / W, v1: 1 - cy / H };
  };
  bannerRect('lais', 0, (x, y, w, h) => {
    ctx.fillStyle = '#0d1f4d'; ctx.fillRect(x, y, w, h); ctx.fillStyle = '#f2b705'; ctx.fillRect(x, y + h - 10, w, 10);
    text(ctx, 'LOS ANGELES INTERNATIONAL SPEEDWAY', x + w / 2, y + h * 0.48, w * 0.94, h * 0.5, '#ffffff', { italic: false });
  });
  bannerRect('pistoncup', 1, (x, y, w, h) => drawPistonCup(ctx, x, y, w, h));
  bannerRect('lightyear', 2, (x, y, w, h) => drawLightyear(ctx, x, y, w, h));
  bannerRect('dinoco', 3, (x, y, w, h) => drawSponsor(ctx, VENUE.dinoco, x, y, w, h, 0));
  bannerRect('rusteze', 4, (x, y, w, h) => drawSponsor(ctx, sps[0], x, y, w, h, 0));
  bannerRect('htb', 5, (x, y, w, h) => drawSponsor(ctx, sps[2], x, y, w, h, 0));
  bannerRect('tiebreaker', 6, (x, y, w, h) => {
    ctx.fillStyle = '#c8102e'; ctx.fillRect(x, y, w, h);
    text(ctx, 'PISTON CUP CHAMPIONSHIP  •  TIE-BREAKER', x + w / 2, y + h * 0.5, w * 0.94, h * 0.5, '#ffffff', { italic: true });
  });
  bannerRect('welcome', 7, (x, y, w, h) => {
    ctx.fillStyle = '#ffffff'; ctx.fillRect(x, y, w, h); ctx.fillStyle = '#0d1f4d'; ctx.fillRect(x, y, w, 12); ctx.fillRect(x, y + h - 12, w, 12);
    text(ctx, 'LAIS', x + w * 0.16, y + h * 0.5, w * 0.25, h * 0.7, '#c8102e', { italic: true });
    text(ctx, 'HOME OF THE PISTON CUP', x + w * 0.62, y + h * 0.5, w * 0.68, h * 0.42, '#0d1f4d', { italic: false });
  });
  const tex = canvasTexture(cv, { srgb: true, aniso: 16 });
  return { texture: tex, cells, banners, canvas: cv };
}

// Number atlas (pit stalls / pylon digits): 10 x 4 grid of 0..39 + glyphs, white on transparent
export function buildNumberAtlas(count = 40) {
  const W = 1024, H = 512, cols = 10, rows = 4;
  const cv = makeCanvas(W, H), ctx = cv.getContext('2d');
  ctx.clearRect(0, 0, W, H);
  const rects = [];
  for (let i = 0; i < count; i++) {
    const cx = (i % cols) * (W / cols), cy = Math.floor(i / cols) * (H / rows);
    text(ctx, String(i + 1), cx + W / cols / 2, cy + H / rows / 2 + 4, W / cols * 0.9, H / rows * 0.82, '#ffffff', { italic: false, weight: 700, font: '"Arial Narrow", Arial, sans-serif' });
    rects.push({ u0: cx / W, v0: 1 - (cy + H / rows) / H, u1: (cx + W / cols) / W, v1: 1 - cy / H });
  }
  return { texture: canvasTexture(cv, { srgb: true, aniso: 8 }), rects };
}
