/** The sheet itself: what it is made of, how it was cut, and what has happened to it. Drawn before and after the words. */
import { CUTS, circle, curve, noise, poly, rng, type C2D, type Kit, type Shape } from '../render/kit.ts';
import { fineNoise, softNoise } from './ink.ts';
import type { Corner, Doc, Ruled, StockId, Wear } from './types.ts';

export interface Stock {
  tint: string; /** The other side, if it differs. */ back?: string;
  /** Roughness, px, and how coarse it is (px from bump to bump). */
  tooth: number; per: number;
  /** Thickness, px. */ thick: number;
  /** A sheet never lies quite flat: height and length of its waves, px. */ wave?: number;
  edge?: 'cut' | 'deckle' | 'rough' | 'perf'; round?: number;
  gloss?: number; cut?: 'paper' | 'leather' | 'cloth';
  /** Laid paper: fine lines across, wide apart lines down. */ laid?: true;
  /** Fibres and specks, 0..1. */ fleck?: number; fibre?: string;
  /** Woven grain (book cover), px. */ weave?: number;
  crinkle?: number;
  /** Ink of print and rules on it. */ ink?: string;
}
export const STOCKS: Record<StockId, Stock> = {
  form: { tint: '#e9e4d3', tooth: .10, per: 2.6, thick: 1.6, wave: 1.2, fleck: .15 },
  letter: { tint: '#e6e6dc', tooth: .08, per: 2.4, thick: 1.6, wave: 1.6, edge: 'cut', laid: true },
  card: { tint: '#e8dcbd', tooth: .13, per: 3.4, thick: 5, wave: .6, round: 5, fleck: .3 },
  ticket: { tint: '#c9d3b4', tooth: .12, per: 2.8, thick: 2.6, wave: .5, edge: 'cut', fleck: .5 },
  newsprint: { tint: '#dedacb', tooth: .15, per: 2.2, thick: 1.2, wave: 2.4, edge: 'rough', fleck: .9 },
  label: { tint: '#d8b67a', tooth: .16, per: 3, thick: 5, wave: .5, fleck: .8, fibre: '#7d5a2a' },
  ledger: { tint: '#e4e6d6', tooth: .08, per: 2.4, thick: 2, wave: 1.6 },
  oilcloth: { tint: '#23383b', tooth: .1, per: 3, thick: 8, wave: .5, round: 9, cut: 'leather', gloss: .35, weave: .42, ink: '#c9a45a' },
  telegram: { tint: '#dcc78f', tooth: .13, per: 2.6, thick: 1.4, wave: 2, fleck: .6 },
  tissue: { tint: '#e9e7df', tooth: .05, per: 2, thick: .7, wave: 2, crinkle: .5 },
  wrapping: { tint: '#b58d58', tooth: .18, per: 3.6, thick: 2, wave: 2.6, fleck: 1, fibre: '#6d4d22', crinkle: .7 },
  photograph: { tint: '#e7e2d2', tooth: .02, per: 3, thick: 4, wave: .8, gloss: .5, edge: 'deckle' },
  poster: { tint: '#ebe5d2', tooth: .12, per: 3.2, thick: 2.4, wave: 1.8, fleck: .2 },
};
export const inkOn = (d: Doc) => STOCKS[d.stock].ink;

type Pt = [number, number];
interface Sheet { shape: Shape; torn: Pt[][]; burnt: Pt[][]; ears: { at: Corner; c: number }[] }
const mirror = (c: Corner): Corner => (({ tl: 'tr', tr: 'tl', bl: 'br', br: 'bl' }) as const)[c];
/** What happened to the sheet, seen from its other side. */
export function turned(w: Wear[], width: number): Wear[] {
  return w.map((q): Wear => {
    if ('stain' in q) return { ...q, stain: [width - q.stain[0], q.stain[1], q.stain[2]] };
    if ('hole' in q) return { ...q, hole: [width - q.hole[0], q.hole[1], q.hole[2]] };
    if ('fold' in q && Array.isArray(q.fold)) return { ...q, fold: q.fold.map(([a, b, c, d]) => [width - a, b, width - c, d]) };
    if ('torn' in q) return { ...q, torn: q.torn === 'left' ? 'right' : q.torn === 'right' ? 'left' : q.torn, at: mirror(q.at ?? 'tr') };
    if ('burnt' in q) return { ...q, at: mirror(q.at ?? 'tr') };
    if ('dogear' in q) return { ...q, at: mirror(q.at ?? 'br') };
    return q;
  });
}

/** The outline, with everything that is gone from it. */
export function cutOut(d: Doc, w: number, h: number, wear: Wear[], u: number, seed: number): Sheet {
  const st = STOCKS[d.stock], round = (d.round ?? st.round ?? 0) * u, out: Pt[] = [], torn: Pt[][] = [], burnt: Pt[][] = [], ears: Sheet['ears'] = [];
  const jag = (t: number, dp: number, s: number) => dp * (.25 + .55 * noise(t * .012 + s, s) + .25 * noise(t * .06 + s, s + 9) + .10 * noise(t * .35, s + 4) + .05 * noise(t * 1.1, s));
  type Cut = { kind: 'torn' | 'burnt' | 'ear' | 'snip'; c: number }; const corner: Partial<Record<Corner, Cut>> = {}, side: Partial<Record<'top' | 'right' | 'bottom' | 'left', { kind: 'torn' | 'burnt'; dp: number }>> = {};
  if (d.stock === 'label') { const holes = wear.filter(q => 'hole' in q), left = holes.length ? holes[0]!.hole[0] < d.w / 2 : true; corner[left ? 'tl' : 'tr'] = corner[left ? 'bl' : 'br'] = { kind: 'snip', c: Math.min(h * .24, 44 * u) }; }
  for (const q of wear) {
    if ('torn' in q) { const dp = (q.depth ?? (q.torn === 'corner' ? 90 : 16)) * u; if (q.torn === 'corner') corner[q.at ?? 'tr'] = { kind: 'torn', c: dp }; else side[q.torn] = { kind: 'torn', dp }; }
    if ('burnt' in q) { const dp = (q.depth ?? (q.burnt === 'corner' ? 110 : 26)) * u; if (q.burnt === 'corner') corner[q.at ?? 'tr'] = { kind: 'burnt', c: dp }; else side.bottom = { kind: 'burnt', dp }; }
    if ('dogear' in q) { const c = (q.dogear === true ? 46 : q.dogear) * u, at = q.at ?? 'br'; corner[at] = { kind: 'ear', c }; ears.push({ at, c }); }
  }
  const C: Record<Corner, { p: Pt; into: Pt; from: Pt }> = { tl: { p: [0, 0], from: [0, 1], into: [1, 0] }, tr: { p: [w, 0], from: [-1, 0], into: [0, 1] }, br: { p: [w, h], from: [0, -1], into: [-1, 0] }, bl: { p: [0, h], from: [1, 0], into: [0, -1] } };
  const order: [Corner, 'top' | 'right' | 'bottom' | 'left'][] = [['tl', 'top'], ['tr', 'right'], ['br', 'bottom'], ['bl', 'left']];
  const inset = (s: string, t: number): number => { const e = st.edge, n = s.length * 13 + seed; if (e === 'deckle') return (noise(t * .11 / u + n, n) * 3.2 + noise(t * .3 / u, n + 5) * 1.6) * u; if (e === 'rough') return s === 'top' || s === 'bottom' ? Math.abs(((t / u) % 7) - 3.5) * .55 * u + noise(t * .2 / u, n) * u : noise(t * .05 / u, n) * .8 * u; if (e === 'perf') return Math.max(0, Math.sqrt(Math.max(0, 9 - (((t / u) % 11) - 5.5) ** 2))) * u; return noise(t * .02 / u + n, n) * .5 * u; };
  const at = (s: 'top' | 'right' | 'bottom' | 'left', t: number, i: number): Pt => (s === 'top' ? [t, i] : s === 'right' ? [w - i, t] : s === 'bottom' ? [w - t, h - i] : [i, h - t]);
  for (const [c, s] of order) {
    const { p, from, into } = C[c], cut = corner[c], r = cut ? cut.c : round;
    if (cut) {
      const a: Pt = [p[0] + from[0] * r, p[1] + from[1] * r], b: Pt = [p[0] + into[0] * r, p[1] + into[1] * r], n = cut.kind === 'ear' || cut.kind === 'snip' ? 1 : Math.max(8, Math.round(r / (2.2 * u))), nx = -(b[1] - a[1]) / Math.hypot(b[0] - a[0], b[1] - a[1]), ny = (b[0] - a[0]) / Math.hypot(b[0] - a[0], b[1] - a[1]), line: Pt[] = [];
      for (let i = 0; i <= n; i++) { const t = i / n, j = n === 1 ? 0 : (cut.kind === 'burnt' ? Math.sin(t * Math.PI) * r * .16 + (noise(t * 7 + seed, 3) - .5) * r * .22 : (noise(t * 5 + seed, 7) - .5) * r * .34 * Math.sin(t * Math.PI)) + (noise(t * n * .5, seed + 2) - .5) * 4 * u; line.push([a[0] + (b[0] - a[0]) * t + nx * j, a[1] + (b[1] - a[1]) * t + ny * j]); }
      out.push(...line); if (cut.kind === 'torn') torn.push(line); if (cut.kind === 'burnt') burnt.push(line);
    } else if (r > 0) for (let i = 0; i <= 6; i++) { const t = i / 6 * Math.PI / 2, k = r * (1 - Math.sin(t)), l = r * (1 - Math.cos(t)); out.push([p[0] + from[0] * k + into[0] * l, p[1] + from[1] * k + into[1] * l]); }
    const next = order[(order.findIndex(o => o[0] === c) + 1) % 4]![0], L = s === 'top' || s === 'bottom' ? w : h, t0 = r, t1 = L - (corner[next] ? corner[next]!.c : round), dmg = side[s], step = (dmg ? 2 : st.edge === 'perf' ? 1 : st.edge === 'cut' || !st.edge ? 30 : 2.5) * u, line: Pt[] = [];
    for (let t = t0; t <= t1; t += step) { const ends = Math.min(1, Math.min(t - 0, L - t) / (6 * u) + .3); line.push(at(s, t, dmg ? jag(t / u, dmg.dp, seed + s.length) * ends : inset(s, t))); }
    if (!line.length) continue; out.push(...line); if (dmg) (dmg.kind === 'torn' ? torn : burnt).push(line);
  }
  return { shape: poly(out), torn, burnt, ears };
}

// ───────────────────────────────────────────────────────────── before the words

const tiles = new Map<string, CanvasPattern>();
/** A repeating patch of specks and fibres. */
function flecks(c: C2D, name: string, draw: (c: C2D, r: () => number) => void): CanvasPattern { let p = tiles.get(name); if (!p) { const s = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(384, 384) : Object.assign(document.createElement('canvas'), { width: 384, height: 384 }), q = s.getContext('2d') as C2D; draw(q, rng(name)); p = c.createPattern(s, 'repeat')!; tiles.set(name, p); } return p; }

export function drawSheet(k: Kit, d: Doc, sh: Sheet, wear: Wear[], u: number, back: boolean, seed: number) {
  const st = STOCKS[d.stock], T = st.thick, tint = d.tint ?? (back ? st.back : undefined) ?? st.tint;
  // The same as k.form with a flat top, but a whole sheet at once: only its border needs a look at the outline.
  k.col.fillStyle = tint; k.col.fill(sh.shape.p); new Uint16Array(k.A.buffer, k.A.byteOffset, k.A.length / 2).fill(128 | (CUTS.indexOf(st.cut ?? 'paper') << 4 | Math.round((st.gloss ?? 0) * 15)) << 8); k.H.fill(T);
  const hurt = Math.min(Math.min(k.w, k.h) / 2, wear.reduce((a, q) => Math.max(a, 'torn' in q ? (q.depth ?? (q.torn === 'corner' ? 90 : 16)) * 1.4 : 'burnt' in q ? (q.depth ?? 110) * 1.4 : 'dogear' in q ? (q.dogear === true ? 46 : q.dogear) : 0), d.stock === 'label' ? 50 : 6) * u + 4 + (d.round ?? st.round ?? 0) * u);
  for (const [x, y, w, h] of [[0, 0, k.w, hurt], [0, k.h - hurt, k.w, hurt], [0, hurt, hurt, k.h - 2 * hurt], [k.w - hurt, hurt, hurt, k.h - 2 * hurt]] as const) {
    const x0 = Math.floor(x * k.scale), y0 = Math.floor(y * k.scale), w0 = Math.min(k.pw - x0, Math.ceil(w * k.scale) + 1), h0 = Math.min(k.ph - y0, Math.ceil(h * k.scale) + 1); if (w0 < 1 || h0 < 1) continue; const a = k.col.getImageData(x0, y0, w0, h0).data; for (let j = 0, i = 3; j < h0; j++) for (let n = (y0 + j) * k.pw + x0, e = n + w0; n < e; n++, i += 4) if (a[i]! < 255) k.H[n] = T * a[i]! / 255;
  }
  // Relief: tooth, laid lines, waves, crumpling. One pass over the pixels, everything from tables.
  const s = k.scale, W = k.pw, H = k.ph, A = k.H, N = softNoise(), F = fineNoise(), wet = wear.reduce((a, q) => ('wet' in q ? Math.max(a, q.wet) : a), 0), crumple = wear.reduce((a, q) => ('crumple' in q ? Math.max(a, q.crumple) : a), st.crinkle ? st.crinkle * .22 : 0);
  const fx = new Uint8Array(W), wv = (st.wave ?? 1), rowF = 2 / st.per / s, colLaid = new Float32Array(W), sd = seed & 255; for (let x = 0; x < W; x++) { fx[x] = (x * rowF) & 255; const cx = ((x / s + seed % 40) % 46) - 23; colLaid[x] = st.laid ? .08 * Math.exp(-cx * cx / 1.6) : 0; }
  const step = 4, gw = Math.ceil(W / step) + 2, gh = Math.ceil(H / step) + 2, big = new Float32Array(gw * gh), facets = crumple > 0 ? crush(crumple, seed) : null;
  for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) { const X = x * step / s, Y = y * step / s; let v = (noise(X * .006 + sd, Y * .005) - .5) * 2.4 * wv; if (wet) v += (noise(X * .021 + 40, Y * .017 + sd) - .5) * 13 * wet + (noise(X * .05, Y * .045 + sd) - .5) * 4 * wet; if (facets) v += facets(X, Y); big[y * gw + x] = v; }
  if (facets) for (let y = 1; y < gh - 1; y++) for (let x = 1, a = big[y * gw]!; x < gw - 1; x++) { const i = y * gw + x, v = big[i]!; big[i] = v * .4 + (a + big[i + 1]! + big[i - gw]! + big[i + gw]!) * .15; a = v; } // creases are not sharper than the grid
  const amp = st.tooth * 1.5, weave = st.weave ?? 0, laid = st.laid ? .075 : 0;
  for (let y = 0, j = 0; y < H; y++) {
    const fy = ((y * rowF) & 255) << 8, gy = y / step | 0, ty = y / step - gy, o = gy * gw, l = laid * Math.sin(y / s * 1.9), wy = weave ? Math.sin(y / s * 1.15) : 0;
    for (let g = 0; g * step < W; g++) { const a = big[o + g]!, b = big[o + g + 1]!, v0 = a + (big[o + gw + g]! - a) * ty, dv = (b + (big[o + gw + g + 1]! - b) * ty - v0) / step; let v = v0 + l - .5 * amp; for (let x = g * step, e = Math.min(W, x + step); x < e; x++, j++, v += dv) A[j] = A[j]! + v + F[fy | fx[x]!]! * amp + colLaid[x]!; }
    if (weave) for (let x = 0, i = y * W; x < W; x++, i++) A[i] = A[i]! + weave * (Math.sin(x / s * 1.15) * wy + (N[fy | fx[x]!]! - .5) * 1.2);
  }
  k.within(sh.shape, () => {
    const c = k.col;
    if (st.fleck) {
      const p = flecks(c, `fleck-${st.fibre ?? ''}`, (q, r) => { for (let i = 0; i < 520; i++) { const a = r() * 6.3, l = .5 + r() * r() * r() * 6, x = r() * 384, y = r() * 384; q.strokeStyle = r() < .3 ? 'rgba(255,255,250,.5)' : st.fibre ?? '#6d6a5c'; q.globalAlpha = .08 + r() * .2; q.lineWidth = .4 + r() * .5; q.beginPath(); q.moveTo(x, y); q.quadraticCurveTo(x + Math.cos(a) * l, y + Math.sin(a) * l, x + Math.cos(a + .6) * l * 1.6, y + Math.sin(a + .6) * l * 1.6); q.stroke(); } });
      c.save(); c.globalAlpha = Math.min(1, st.fleck * .7); c.fillStyle = p; c.fillRect(0, 0, k.w, k.h); c.restore();
    }
    if (st.laid) { c.save(); c.globalAlpha = .025; c.fillStyle = '#26324a'; for (let y = 0; y < k.h; y += 3.3) c.fillRect(0, y, k.w, 1); c.globalAlpha = .03; for (let x = 23 - seed % 40; x < k.w; x += 46) c.fillRect(x, 0, 1.2, k.h); c.restore(); }
    let n = 0; for (const q of wear) if ('stain' in q) stain(k, q.stain.map(v => v * u) as [number, number, number], q.kind ?? 'tea', seed + 31 * ++n);
    if (wet) { c.save(); c.globalAlpha = .05 * wet; c.fillStyle = '#3f5358'; for (let i = 0; i < 5; i++) c.fill(blob(rng(seed + i)() * k.w, rng(seed + i * 7 + 1)() * k.h, (80 + 60 * i) * u, seed + i).p); c.restore(); }
  });
}

/** Crushed and smoothed out again: flat facets of two sizes that meet in creases. Heights on a bent lattice of triangles. */
function crush(amt: number, seed: number) {
  const at = (i: number, j: number, k: number) => { let t = Math.imul(i * 374761 + j * 668265 + k * 1274126 + seed, 2654435761) >>> 0; t ^= t >>> 13; t = Math.imul(t, 1540483477) >>> 0; return ((t ^ (t >>> 15)) >>> 0) / 4294967296 - .5; };
  const facet = (x: number, y: number, cell: number, k: number) => { x += (noise(x * .011 + k, y * .013) - .5) * cell * 1.5; y += (noise(x * .012, y * .011 + k) - .5) * cell * 1.5; const u = (x + y * .5774) / cell, v = y * 1.1547 / cell, i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j; return f > g ? at(i, j, k) * (1 - f) + at(i + 1, j, k) * (f - g) + at(i + 1, j + 1, k) * g : at(i, j, k) * (1 - g) + at(i, j + 1, k) * (g - f) + at(i + 1, j + 1, k) * f; };
  return (x: number, y: number) => amt * (facet(x, y, 118, 3) * 15 + facet(x, y, 52, 8) * 6);
}
function blob(x: number, y: number, r: number, seed: number, rough = .16): Shape { const n = 26, p: Pt[] = []; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, q = r * (1 + (noise(Math.cos(a) * 1.6 + seed % 97, Math.sin(a) * 1.6 + 9) - .5) * 2 * rough + (noise(Math.cos(a) * 5 + seed % 89, Math.sin(a) * 5) - .5) * rough * .5); p.push([x + Math.cos(a) * q, y + Math.sin(a) * q]); } return curve(p, true); }
function stain(k: Kit, [x, y, r]: [number, number, number], kind: 'tea' | 'water' | 'grease' | 'ink', seed: number) {
  const c = k.col, R = rng(seed);
  if (kind === 'ink') { const b = blob(x, y, r, seed, .12); c.save(); c.globalCompositeOperation = 'multiply'; c.globalAlpha = .93; c.fillStyle = '#1d2843'; c.fill(b.p); for (let i = 0; i < 6; i++) { const a = R() * 6.3, d = r * (1.2 + R() * 1.3), q = r * (.04 + R() * .13); c.fill(blob(x + Math.cos(a) * d, y + Math.sin(a) * d, q, seed + i).p); } c.restore(); return; }
  const col = { tea: '#8f6a34', water: '#6f7a72', grease: '#a68f4e' }[kind], b = blob(x, y, r, seed);
  c.save(); c.globalCompositeOperation = 'multiply'; c.fillStyle = c.strokeStyle = col;
  if (kind === 'grease') { c.globalAlpha = .2; c.fill(b.p); c.globalAlpha = .12; c.fill(blob(x, y, r * .82, seed + 3).p); }
  else {
    c.globalAlpha = kind === 'tea' ? .1 : .035; c.fill(b.p); c.clip(b.p); c.lineJoin = 'round';
    for (const [w, a] of kind === 'tea' ? [[r * .16, .10], [r * .08, .16], [3.4, .30], [1.6, .34]] as const : [[r * .10, .05], [4, .12], [1.8, .26]] as const) { c.globalAlpha = a; c.lineWidth = w; c.stroke(b.p); } // dries darkest at the rim
    c.globalAlpha = kind === 'tea' ? .04 : .03; c.fill(blob(x + r * .16, y - r * .1, r * .66, seed + 5, .2).p);
  }
  c.restore();
  const g = kind === 'grease' ? .9 : 3, N = softNoise(); k.rough(circle(x, y, r * 1.12), (px, py) => { const t = Math.min(1, 1.12 - Math.hypot(px - x, py - y) / r); return t > 0 ? g * t * (N[((py * .28 + seed) & 255) << 8 | ((px * .28) & 255)]! - .5) : 0; });
}
export function drawRuled(k: Kit, q: Ruled, gx: number, u: number, map: (y: number) => number, W: number, H: number) {
  const c = k.col, x0 = (q.x0 ?? 0) * gx, x1 = q.x1 != null ? q.x1 * gx : W, to = q.to != null ? map(q.to) : H - 4; c.save(); c.globalCompositeOperation = 'multiply'; c.fillStyle = q.ink ?? '#8fa8ab'; c.globalAlpha = .75;
  for (let y = q.from * u; y <= to; y += q.lead * u) c.fillRect(x0, y, x1 - x0, 1); c.fillStyle = q.marginInk ?? '#b08a4a'; for (const m of q.margins ?? []) c.fillRect(m * gx, 0, 1.2, H); c.restore();
}

/** Ink is never quite even: small bare spots and a slightly greyer side, over everything printed so far. */
export function unevenPrint(k: Kit) {
  const c = k.key, p = flecks(c, 'print', q => { const N = softNoise(), F = fineNoise(), im = q.createImageData(384, 384); for (let y = 0, i = 0; y < 384; y++) for (let x = 0; x < 384; x++, i += 4) { const e = Math.min(1, Math.min(x, y, 383 - x, 383 - y) / 20), n = N[((y * .3) & 255) << 8 | ((x * .3) & 255)]!, f = F[((y * 1.3) & 255) << 8 | ((x * 1.3) & 255)]!; im.data[i + 3] = 255 * e * Math.max(0, (n - .35) * .22 + (f > .78 && n > .5 ? .42 : 0)); } q.putImageData(im, 0, 0); });
  c.save(); c.fillStyle = p; c.fillRect(0, 0, k.w, k.h); c.restore();
}

// ───────────────────────────────────────────────────────────── after the words

export const folds = (q: Extract<Wear, { fold: unknown }>, w: number, h: number, gx: number, u: number): [number, number, number, number][] => (q.fold === 'half' ? [[0, h / 2, w, h / 2]] : q.fold === 'thirds' ? [[0, h * .335, w, h * .335], [0, h * .668, w, h * .668]] : q.fold === 'quarters' ? [[0, h / 2, w, h / 2], [w / 2, 0, w / 2, h]] : q.fold.map(([a, b, c, d]) => [a * gx, b * u, c * gx, d * u]));
export function finishSheet(k: Kit, d: Doc, sh: Sheet, wear: Wear[], u: number, gx: number, back: boolean, seed: number) {
  const st = STOCKS[d.stock], tint = d.tint ?? st.tint, W = k.w, H = k.h, s = k.scale, A = k.H, R = rng(seed + 5);
  k.within(sh.shape, () => {
    for (const q of wear) if ('fold' in q) for (const [i, [x0, y0, x1, y1]] of folds(q, W, H, gx, u).entries()) {
      const L = Math.hypot(x1 - x0, y1 - y0), ex = (x1 - x0) / L, ey = (y1 - y0) / L, dp = (q.depth ?? 1) * (back ? -1 : 1) * (i % 2 && q.fold !== 'thirds' ? -1 : 1), reach = 90, off = (t: number) => (noise(t * .03 + seed, i + 3) - .5) * 1.6;
      const bx0 = Math.max(0, Math.floor((Math.min(x0, x1) - reach * Math.abs(ey) - 3) * s)), bx1 = Math.min(k.pw, Math.ceil((Math.max(x0, x1) + reach * Math.abs(ey) + 3) * s)), by0 = Math.max(0, Math.floor((Math.min(y0, y1) - reach * Math.abs(ex) - 3) * s)), by1 = Math.min(k.ph, Math.ceil((Math.max(y0, y1) + reach * Math.abs(ex) + 3) * s));
      const lut = new Float32Array(reach * 8 + 8); for (let n = 0; n < lut.length; n++) { const v = n / 8; lut[n] = -(4.2 * Math.exp(-v / 26) * Math.max(0, 1 - v / reach) + .7 * Math.exp(-v * v / 3)) * dp; } // two faces that lean towards the crease, and the crease itself
      const wob = Float32Array.from({ length: Math.ceil(L) + 2 }, (_, t) => off(t));
      for (let y = by0; y < by1; y++) for (let x = bx0, j = y * k.pw + bx0; x < bx1; x++, j++) { const X = x / s - x0, Y = y / s - y0, t = X * ex + Y * ey; if (t < 0 || t > L) continue; const v = Math.abs(-X * ey + Y * ex + wob[t | 0]!); if (v < reach) A[j] = A[j]! + lut[(v * 8) | 0]!; }
      for (let t = 0; t < L; ) { const n = 2 + R() * 9, bare = R(); const x = x0 + ex * t - ey * -off(t) * -1, y = y0 + ey * t + ex * -off(t); const e = Math.min(L, t + n), x2 = x0 + ex * e + ey * off(e), y2 = y0 + ey * e - ex * off(e); if (bare < .72) { const wd = .6 + R() * 1.1; for (const [c, col] of [[k.key, `rgba(0,0,0,${(.35 + R() * .5).toFixed(2)})`], [k.col, lighter(tint)]] as const) { c.save(); c.globalAlpha = c === k.col ? .35 + R() * .45 : 1; c.strokeStyle = col; c.lineWidth = wd; c.beginPath(); c.moveTo(x, y); c.lineTo(x2, y2); c.stroke(); c.restore(); } } t = e; }
    }
    const rim = (line: Pt[], w: number, col: string, a: number, sd: number) => { const c = k.col; c.save(); c.globalAlpha = a; c.strokeStyle = col; c.lineCap = 'round'; for (let i = 1; i < line.length; i++) { const p = line[i - 1]!, q = line[i]!; c.lineWidth = w * (.45 + 1.1 * noise(i * .23 + sd, sd)); c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(q[0], q[1]); c.stroke(); } c.restore(); };
    for (const l of sh.torn) { const c = k.key; c.save(); c.strokeStyle = '#000'; c.lineJoin = 'round'; for (let i = 1; i < l.length; i++) { c.lineWidth = 9 * u * (.45 + 1.1 * noise(i * .23 + seed, seed)); c.beginPath(); c.moveTo(...l[i - 1]!); c.lineTo(...l[i]!); c.stroke(); } c.restore(); rim(l, 9 * u, lighter(tint), .95, seed); rim(l, 3 * u, lighter(lighter(tint)), .8, seed + 4); k.form(poly(l, false), { stroke: 10 * u, top: -st.thick * .6, bevel: 5 * u, mode: 'add', prof: 'smooth' }); }
    for (const l of sh.burnt) { rim(l, 58 * u, '#b48a4a', .18, seed); rim(l, 36 * u, '#8a5f2a', .34, seed + 2); rim(l, 19 * u, '#4f3517', .75, seed + 4); rim(l, 9 * u, '#211710', 1, seed + 6); k.line(poly(l, false), 4 * u, .9); k.form(poly(l, false), { stroke: 46 * u, top: 5 * u, bevel: 23 * u, mode: 'add', prof: 'smooth' }); }
  });
  for (const e of sh.ears) { // the corner lies folded over
    const c = e.c, X = e.at === 'tr' || e.at === 'br' ? W : 0, Y = e.at === 'bl' || e.at === 'br' ? H : 0, sx = X ? -1 : 1, sy = Y ? -1 : 1, a: Pt = [X + sx * c, Y], b: Pt = [X, Y + sy * c], t: Pt = [X + sx * c * .97, Y + sy * c * .95], flap = poly([a, b, t]);
    const q = k.col; q.save(); q.globalCompositeOperation = 'multiply'; q.globalAlpha = .28; q.fillStyle = '#6a6a5e'; q.fill(poly([a, b, [t[0] + sx * 5, t[1] + sy * 6]]).p); q.restore();
    k.form(flap, { ink: shade(d.tint && !back ? st.back ?? lighter(tint) : lighter(tint), .97), cut: 'paper', gloss: 0, base: st.thick + 1.5, top: st.thick + 6, bevel: c * .4, prof: 'smooth', ang: 0 }); q.save(); q.globalAlpha = .4; q.strokeStyle = shade(tint, .55); q.lineWidth = 1; q.beginPath(); q.moveTo(...a); q.lineTo(...t); q.lineTo(...b); q.stroke(); q.restore();
  }
  for (const q of wear) if ('hole' in q) {
    const x = q.hole[0] * gx, y = q.hole[1] * u, r = q.hole[2] * u;
    if (d.stock === 'label' && r >= 5 * u) { k.form(circle(x, y, r * 2.15), { ink: '#a87b40', cut: 'paper', gloss: 0, base: st.thick + .3, top: st.thick + 2, bevel: 2.4, prof: 'round', ang: 0 }); k.ink(circle(x, y, r * 2.15), '#7f5a2a', .9); k.bump(circle(x, y, r * 1.25), .8, r * .5); }
    else k.bump(circle(x, y, r + 1), .6, 3);
    k.form(circle(x, y, r), { base: 0, top: 0, bevel: 0, prof: 'flat', cut: 'paper' }); k.key.save(); k.key.fillStyle = '#000'; k.key.fill(circle(x, y, r).p); k.key.restore(); k.hole(circle(x, y, r));
  }
}
const mix = (c: string, to: number, a: number) => '#' + [1, 3, 5].map(i => Math.round(parseInt(c.slice(i, i + 2), 16) * (1 - a) + to * a).toString(16).padStart(2, '0')).join('');
export const lighter = (c: string) => mix(c, 255, .5);
export const shade = (c: string, k: number) => mix(c, 0, 1 - k);
