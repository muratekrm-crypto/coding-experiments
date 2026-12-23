/** Rubber stamps: letters and frames cut from rubber, a pad that is never quite even, a hand in a hurry. */
import { rng, type Box, type C2D, type Kit } from '../render/kit.ts';
import { faceFont } from './fonts.ts';
import { impress, rgb } from './ink.ts';
import type { FaceId, StampStyle } from './types.ts';

export const STAMP_INKS = { violet: '#4b3a86', petrol: '#17555c', black: '#232228', green: '#1e5a41', blue: '#27479a' };
export interface StampSpec { style: StampStyle; lines: string[]; size: number; ink?: string; wear?: number }

/** Size of a stamp and how it is drawn, middle at 0, 0. */
export function stampShape(q: StampSpec, width: (face: FaceId, px: number, t: string) => number): { w: number; h: number; paint: (c: C2D) => void } {
  const S = q.size, [a = '', b = '', d = ''] = q.lines;
  const say = (c: C2D, t: string, x: number, y: number, face: FaceId, px: number, track = 0) => { c.font = faceFont(face, px); c.textAlign = 'left'; c.textBaseline = 'alphabetic'; const ch = [...t], ws = ch.map(l => width(face, px, l) + track), w = ws.reduce((p, n) => p + n, -track); let at = x - w / 2; if (!track) { c.fillText(t, x - width(face, px, t) / 2, y); return; } ch.forEach((l, i) => { c.fillText(l, at, y); at += ws[i]!; }); };
  const wide = (face: FaceId, px: number, t: string, track = 0) => (track ? [...t].reduce((p, l) => p + width(face, px, l) + track, -track) : width(face, px, t));
  if (q.style === 'bar') { const px = S * 1.25, tr = S * .06, w = wide('sign', px, a, tr) + S * .9, h = S * 1.62; return { w, h, paint: c => { c.lineJoin = 'miter'; c.lineWidth = S * .13; c.strokeRect(-w / 2 + S * .07, -h / 2 + S * .07, w - S * .14, h - S * .14); c.lineWidth = S * .035; c.strokeRect(-w / 2 + S * .2, -h / 2 + S * .2, w - S * .4, h - S * .4); say(c, a, 0, px * .365, 'sign', px, tr); } }; }
  if (q.style === 'box' || q.style === 'plain') {
    const px = q.lines.map((_, i) => (i === (q.lines.length > 2 ? 1 : 0) ? S : S * .62)), tr = q.lines.map((_, i) => px[i]! * .07), face = (i: number): FaceId => (px[i] === S ? 'formBold' : 'ticketBold'), ws = q.lines.map((t, i) => wide(face(i), px[i]!, t, tr[i]!)), w = Math.max(...ws) + (q.style === 'box' ? S * .9 : 4), hh = px.map(p => p * 1.22), h = hh.reduce((p, n) => p + n, 0) + (q.style === 'box' ? S * .55 : 0);
    return { w, h, paint: c => { if (q.style === 'box') { c.lineWidth = S * .07; c.beginPath(); c.roundRect(-w / 2 + 2, -h / 2 + 2, w - 4, h - 4, S * .18); c.stroke(); } let y = -hh.reduce((p, n) => p + n, 0) / 2; q.lines.forEach((t, i) => { say(c, t, 0, y + hh[i]! * .5 + px[i]! * .345, face(i), px[i]!, tr[i]!); y += hh[i]!; }); } };
  }
  if (q.style === 'date') { const w = Math.max(wide('sign', S * 1.15, b, S * .06), wide('ticketBold', S * .42, a, S * .05), wide('ticketBold', S * .42, d, S * .05)) + S * .5, h = S * 2.5; return { w, h, paint: c => { c.fillRect(-w / 2, -S * .68, w, S * .05); c.fillRect(-w / 2, S * .62, w, S * .05); say(c, a, 0, -S * .84, 'ticketBold', S * .42, S * .05); say(c, b, 0, S * .4, 'sign', S * 1.15, S * .06); say(c, d, 0, S * 1.08, 'ticketBold', S * .42, S * .05); } }; }
  // round and oval: letters stand on the ring
  const px = S * .52, tr = px * .12, need = Math.max(wide('ticketBold', px, a, tr), wide('ticketBold', px, d, tr) * 1.1), mid = b ? b.split('/') : [], midW = Math.max(0, ...mid.map(t => wide('sign', S, t, S * .05)));
  const per = (rx: number, ry: number) => Math.PI * (3 * (rx + ry) - Math.sqrt((3 * rx + ry) * (rx + 3 * ry)));
  let ry = S * 1.9, rx = ry; const flat = q.style === 'oval' ? 1.55 : 1; for (rx = ry * flat; per(rx - px * .9, ry - px * .9) * .47 < need || (rx - px * 1.9) * 2 < midW * 1.12; ) { ry *= 1.04; rx = ry * flat; }
  const ring = (c: C2D, t: string, top: boolean) => {
    if (!t) return; c.font = faceFont('ticketBold', px); c.textAlign = 'center'; c.textBaseline = 'alphabetic'; const r1 = rx - px * (top ? 1.18 : .5), r2 = ry - px * (top ? 1.18 : .5), dir = top ? 1 : -1, ch = [...t], ws = ch.map(l => width('ticketBold', px, l) + tr), total = ws.reduce((p, n) => p + n, 0);
    const pos = (th: number) => [r1 * Math.cos(th), r2 * Math.sin(th)] as const, len = (th: number) => Math.hypot(r1 * Math.sin(th), r2 * Math.cos(th)), go = (th: number, l: number) => { for (let i = 0; i < 8; i++) th += dir * l / 8 / len(th); return th; };
    let th = go(top ? -Math.PI / 2 : Math.PI / 2, -total / 2); ch.forEach((l, i) => { const m = go(th, ws[i]! / 2), [x, y] = pos(m), nx = Math.cos(m) / r1, ny = Math.sin(m) / r2; c.save(); c.translate(x, y); c.rotate(Math.atan2(ny, nx) + (top ? Math.PI / 2 : -Math.PI / 2)); c.fillText(l, 0, 0); c.restore(); th = go(th, ws[i]!); });
  };
  return { w: rx * 2, h: ry * 2, paint: c => {
    const oval = (d1: number, w: number) => { c.lineWidth = w; c.beginPath(); c.ellipse(0, 0, rx - d1, ry - d1, 0, 0, Math.PI * 2); c.stroke(); };
    oval(S * .06, S * .10); oval(px * 1.62, S * .035); ring(c, a, true); ring(c, d, false); const lead = S * 1.05; mid.forEach((t, i) => say(c, t, 0, (i - (mid.length - 1) / 2) * lead + S * .37, 'sign', S, S * .05));
    for (const sgn of [-1, 1]) { const x = sgn * (rx - px * .84); c.beginPath(); c.arc(x, 0, px * .13, 0, 7); c.fill(); }
  } };
}
export function drawStamp(k: Kit, q: StampSpec, x: number, y: number, rot: number, width: Parameters<typeof stampShape>[1], seed: number) {
  const { w, h, paint } = stampShape(q, width), r = rng(seed), b: Box = [-w / 2 - 3, -h / 2 - 3, w / 2 + 3, h / 2 + 3], wear = q.wear ?? .35;
  k.at(x, y, rot + (r() - .5) * 1.2, () => impress(k, b, paint, { tool: 'stamp', ink: rgb(q.ink ?? STAMP_INKS.violet), strength: .9, press: 0, wander: .35, wave: 26, shake: .25, weight: .07 - wear * .05, vary: .22 + wear * .2, seed: seed & 255, worn: .2 + wear * .55 }));
}
