/**
 * The print shop. A Kit draws one plate: flat inks, black, white cuts, and a relief that the lamp engraves at run time.
 *
 * - Pure drawing on canvases, no DOM, so it runs in the page and in a worker.
 * - All lengths are design px: 1 = one px of the 1920×1080 stage when the plate is shown at scale 1.
 *   Heights use the same unit: `top: 12` stands 12 px proud of the ground.
 * - y points down, angles are degrees, clockwise.
 */

export type C2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
export type Surface = HTMLCanvasElement | OffscreenCanvas;
export type Box = [x0: number, y0: number, x1: number, y1: number];
type Mat = [number, number, number, number, number, number];

/** How the graver works a surface. The shader keeps one line pitch, stroke length and roughness for each. */
export const CUTS = ['plain', 'skin', 'cloth', 'metal', 'leather', 'wood', 'hair', 'fur', 'enamel', 'glass', 'stone', 'paper', 'air', 'rubber', 'feather', 'water'] as const;
export type Cut = (typeof CUTS)[number];
const GLOSS: Record<Cut, number> = { plain: 0, skin: .08, cloth: 0, metal: .9, leather: .35, wood: .12, hair: .25, fur: .05, enamel: 1, glass: 1, stone: 0, paper: 0, air: 0, rubber: .1, feather: .15, water: .8 };

// ───────────────────────────────────────────────────────────── shapes

/** A path that knows its own bounding box. */
export interface Shape { p: Path2D; b: Box }
export type ShapeLike = Shape | string;

/** SVG path data → shape. The box is the hull of all control points. */
export function P(d: string): Shape {
  const b: Box = [Infinity, Infinity, -Infinity, -Infinity];
  const grow = (x: number, y: number, r = 0) => { b[0] = Math.min(b[0], x - r); b[1] = Math.min(b[1], y - r); b[2] = Math.max(b[2], x + r); b[3] = Math.max(b[3], y + r); };
  let x = 0, y = 0, sx = 0, sy = 0;
  for (const m of d.matchAll(/([MLHVCSQTAZ])([^MLHVCSQTAZ]*)/gi)) {
    const c = m[1]!, up = c.toUpperCase(), rel = c !== up, n = (m[2]!.match(/[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi) ?? []).map(Number);
    if (up === 'Z') { x = sx; y = sy; continue; }
    const len = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7 }[up as 'M']!;
    for (let i = 0; i + len <= n.length; i += len) {
      const ox = rel ? x : 0, oy = rel ? y : 0;
      if (up === 'H') x = n[i]! + ox;
      else if (up === 'V') y = n[i]! + oy;
      else if (up === 'A') { const r = Math.max(n[i]!, n[i + 1]!); grow(x, y); const ex = n[i + 5]! + ox, ey = n[i + 6]! + oy; grow((x + ex) / 2, (y + ey) / 2, Math.max(r, Math.hypot(ex - x, ey - y) / 2)); x = ex; y = ey; }
      else { for (let k = 0; k < len; k += 2) grow(n[i + k]! + ox, n[i + k + 1]! + oy); x = n[i + len - 2]! + ox; y = n[i + len - 1]! + oy; }
      grow(x, y);
      if (up === 'M' && i === 0) { sx = x; sy = y; }
    }
  }
  return { p: new Path2D(d), b };
}
export const S = (s: ShapeLike): Shape => (typeof s === 'string' ? P(s) : s);
export function circle(x: number, y: number, r: number): Shape { const p = new Path2D(); p.arc(x, y, r, 0, Math.PI * 2); return { p, b: [x - r, y - r, x + r, y + r] }; }
export function ell(x: number, y: number, a: number, b: number, rot = 0): Shape { const p = new Path2D(), r = Math.max(a, b); p.ellipse(x, y, a, b, rot * Math.PI / 180, 0, Math.PI * 2); return { p, b: rot ? [x - r, y - r, x + r, y + r] : [x - a, y - b, x + a, y + b] }; }
export function rect(x: number, y: number, w: number, h: number, r: number | number[] = 0): Shape { const p = new Path2D(); if (r) p.roundRect(x, y, w, h, r); else p.rect(x, y, w, h); return { p, b: [x, y, x + w, y + h] }; }
export function poly(pts: readonly (readonly [number, number])[], closed = true): Shape { const p = new Path2D(), b: Box = [Infinity, Infinity, -Infinity, -Infinity]; pts.forEach(([x, y], i) => { if (i) p.lineTo(x, y); else p.moveTo(x, y); b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y); }); if (closed) p.closePath(); return { p, b }; }
/** A smooth curve through the points (Catmull-Rom). */
export function curve(pts: readonly (readonly [number, number])[], closed = false, tension = .5): Shape {
  const n = pts.length, at = (i: number) => (closed ? pts[(i + n) % n]! : pts[Math.max(0, Math.min(n - 1, i))]!), f = (v: number) => v.toFixed(2);
  let d = `M${f(pts[0]![0])} ${f(pts[0]![1])}`; const t = tension / 3 * 2;
  for (let i = 0; i < (closed ? n : n - 1); i++) { const a = at(i - 1), b = at(i), c = at(i + 1), e = at(i + 2); d += `C${f(b[0] + (c[0] - a[0]) * t / 2)} ${f(b[1] + (c[1] - a[1]) * t / 2)} ${f(c[0] - (e[0] - b[0]) * t / 2)} ${f(c[1] - (e[1] - b[1]) * t / 2)} ${f(c[0])} ${f(c[1])}`; }
  return P(closed ? d + 'Z' : d);
}
export function join(...s: ShapeLike[]): Shape { const p = new Path2D(), b: Box = [Infinity, Infinity, -Infinity, -Infinity]; for (const q of s) { const o = S(q); p.addPath(o.p); b[0] = Math.min(b[0], o.b[0]); b[1] = Math.min(b[1], o.b[1]); b[2] = Math.max(b[2], o.b[2]); b[3] = Math.max(b[3], o.b[3]); } return { p, b }; }

// ───────────────────────────────────────────────────────────── chance and noise (seeded, the same on every machine)

export function rng(seed: number | string) { let a = typeof seed === 'number' ? seed >>> 0 : [...seed].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261); return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const LAT = (() => { const r = rng(9), t = new Float32Array(65536); for (let i = 0; i < 65536; i++) t[i] = r(); return t; })();
/** Smooth value noise, 0..1, period 256. */
export function noise(x: number, y: number) { const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const a = i & 255, b = (i + 1) & 255, c = (j & 255) << 8, d = ((j + 1) & 255) << 8; const p = LAT[c | a]!, q = LAT[c | b]!, r = LAT[d | a]!, s = LAT[d | b]!; return p + (q - p) * u + (r - p) * v + (p - q - r + s) * u * v; }
export function fbm(x: number, y: number, oct = 4) { let s = 0, a = .5; for (let i = 0; i < oct; i++) { s += a * noise(x, y); x = x * 2.03 + 17.1; y = y * 2.03 + 9.7; a *= .5; } return s; }

// ───────────────────────────────────────────────────────────── exact distance to the edge (Felzenszwalb & Huttenlocher)

let F = new Float64Array(0), D = new Float64Array(0), V = new Int32Array(0), Z = new Float64Array(0), G = new Float64Array(0);
function line1(n: number) { const f = F, d = D, v = V, z = Z; let k = 0; v[0] = 0; z[0] = -1e20; z[1] = 1e20; for (let q = 1; q < n; q++) { let s: number; const fq = f[q]! + q * q; do { const r = v[k]!; s = (fq - f[r]! - r * r) / (2 * (q - r)); } while (s <= z[k]! && --k > -1); k++; v[k] = q; z[k] = s; z[k + 1] = 1e20; } k = 0; for (let q = 0; q < n; q++) { while (z[k + 1]! < q) k++; const r = v[k]!, e = q - r; d[q] = e * e + f[r]!; } }
/** Distance in px from every covered pixel to the nearest uncovered one. */
function distance(m: Float32Array, w: number, h: number, out: Float32Array) {
  const L = Math.max(w, h) + 2; if (F.length < L) { F = new Float64Array(L); D = new Float64Array(L); V = new Int32Array(L); Z = new Float64Array(L + 1); } if (G.length < w * h) G = new Float64Array(w * h);
  for (let x = 0; x < w; x++) { for (let y = 0, i = x; y < h; y++, i += w) F[y] = m[i]! > .5 ? 1e12 : 0; line1(h); for (let y = 0, i = x; y < h; y++, i += w) G[i] = D[y]!; }
  for (let y = 0, i = 0; y < h; y++, i += w) { for (let x = 0; x < w; x++) F[x] = G[i + x]!; line1(w); for (let x = 0; x < w; x++) out[i + x] = Math.sqrt(D[x]! > 1e8 ? 1e8 : D[x]!); }
}

// ───────────────────────────────────────────────────────────── the kit

export type Profile = 'round' | 'smooth' | 'dome' | 'flat' | 'chamfer';
export interface FormOpts {
  /** Flat colour under the engraving. Leave out to change only the relief. */
  ink?: string;
  /** Material: how the lines are cut here. */
  cut?: Cut;
  /** Direction the lines run, degrees. 0 = horizontal, 90 = upright. */
  ang?: number;
  /** 0..1, how sharply it catches the lamp. Default comes with the material. */
  gloss?: number;
  /** Height at the edge and in the middle, px. */
  base?: number; top?: number;
  /** How far in from the edge the full height is reached, px. */
  bevel?: number;
  prof?: Profile;
  /** 'over' replaces what lies below, 'add' lifts or lowers it. */
  mode?: 'over' | 'add';
  /** Draw the outline with this width instead of the filled shape. */
  stroke?: number;
  /** Extra relief in px. t = 0 at the edge, 1 where the full height is reached. */
  fn?: (x: number, y: number, t: number) => number;
  /** Black line around it, px. */
  edge?: number;
}
export interface TextOpts { align?: CanvasTextAlign; base?: CanvasTextBaseline; rot?: number; track?: number }

export interface PlateData {
  w: number; h: number; scale: number;
  /** Flat inks; alpha is the silhouette. */
  col: Surface | ImageBitmap;
  /** R black, G white cut, B free. */
  key: Surface | ImageBitmap;
  /** Two bytes per pixel: line angle (0..255 = -90..90°), material * 16 + gloss (0..15). Read without filtering. */
  cut: Uint8Array;
  /** Relief as half floats, design px. */
  height: Uint16Array;
  regions: RegionMap;
}
export interface RegionMap { names: string[]; map: Uint8Array; w: number; h: number; step: number }

const surface = (w: number, h: number): Surface => (typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h }));
const context = (s: Surface, read = false) => s.getContext('2d', { willReadFrequently: read }) as C2D;
const box4 = (m: Mat, b: Box): Box => { const xs = [b[0], b[2], b[0], b[2]], ys = [b[1], b[1], b[3], b[3]], o: Box = [Infinity, Infinity, -Infinity, -Infinity]; for (let i = 0; i < 4; i++) { const x = m[0] * xs[i]! + m[2] * ys[i]! + m[4], y = m[1] * xs[i]! + m[3] * ys[i]! + m[5]; o[0] = Math.min(o[0], x); o[1] = Math.min(o[1], y); o[2] = Math.max(o[2], x); o[3] = Math.max(o[3], y); } return o; };

export class Kit {
  readonly pw: number; readonly ph: number;
  private readonly cs: Surface; private readonly ks: Surface; private readonly ss: Surface;
  /** Flat inks. Draw here directly for anything the methods do not cover. */
  readonly col: C2D;
  /** Black (red channel) and white cuts (green channel). */
  readonly key: C2D;
  private readonly scr: C2D;
  readonly H: Float32Array; private readonly A: Uint8Array;
  private readonly rmap: Uint8Array; private readonly rw: number; private readonly rh: number; private readonly rnames: string[] = [''];
  private m: Mat; private stack: Mat[] = []; private mb: Float32Array = new Float32Array(0); private db: Float32Array = new Float32Array(0);
  readonly rand: () => number;

  constructor(readonly w: number, readonly h: number, readonly scale = 1, seed: string | number = 1) {
    this.pw = Math.max(1, Math.round(w * scale)); this.ph = Math.max(1, Math.round(h * scale)); this.rand = rng(seed);
    this.cs = surface(this.pw, this.ph); this.ks = surface(this.pw, this.ph); this.ss = surface(this.pw, this.ph);
    this.col = context(this.cs); this.key = context(this.ks); this.scr = context(this.ss, true);
    this.key.fillStyle = '#000'; this.key.fillRect(0, 0, this.pw, this.ph);
    this.H = new Float32Array(this.pw * this.ph); this.A = new Uint8Array(this.pw * this.ph * 2); for (let i = 0; i < this.A.length; i += 2) this.A[i] = 181; // 38°, the hand's own slant
    this.rw = Math.ceil(w / 2); this.rh = Math.ceil(h / 2); this.rmap = new Uint8Array(this.rw * this.rh);
    this.m = [scale, 0, 0, scale, 0, 0]; this.sync();
  }

  // — transform —
  private sync() { for (const c of [this.col, this.key, this.scr]) c.setTransform(...this.m); }
  push() { this.stack.push([...this.m] as Mat); for (const c of [this.col, this.key, this.scr]) c.save(); return this; }
  pop() { this.m = this.stack.pop()!; for (const c of [this.col, this.key, this.scr]) c.restore(); this.sync(); return this; }
  transform(a: number, b: number, c: number, d: number, e: number, f: number) { const m = this.m; this.m = [m[0] * a + m[2] * b, m[1] * a + m[3] * b, m[0] * c + m[2] * d, m[1] * c + m[3] * d, m[0] * e + m[2] * f + m[4], m[1] * e + m[3] * f + m[5]]; this.sync(); return this; }
  translate(x: number, y: number) { return this.transform(1, 0, 0, 1, x, y); }
  rotate(deg: number, cx = 0, cy = 0) { const r = deg * Math.PI / 180, c = Math.cos(r), s = Math.sin(r); return this.transform(c, s, -s, c, cx - cx * c + cy * s, cy - cx * s - cy * c); }
  scaleBy(x: number, y = x, cx = 0, cy = 0) { return this.transform(x, 0, 0, y, cx - cx * x, cy - cy * y); }
  /** Everything drawn in `fn` stays inside the shape. */
  within(s: ShapeLike, fn: () => void) { const o = S(s); this.push(); for (const c of [this.col, this.key, this.scr]) c.clip(o.p); fn(); return this.pop(); }
  /** Run `fn` in its own coordinate system. */
  at(x: number, y: number, rot: number, fn: () => void, sc = 1) { this.push(); this.translate(x, y); if (rot) this.rotate(rot); if (sc !== 1) this.scaleBy(sc); fn(); return this.pop(); }

  // — masks —
  private mask(b: Box, grow: number, draw: (c: C2D) => void): { x0: number; y0: number; w: number; h: number; m: Float32Array } | null {
    const q = box4(this.m, [b[0] - grow, b[1] - grow, b[2] + grow, b[3] + grow]); const x0 = Math.max(0, Math.floor(q[0]) - 2), y0 = Math.max(0, Math.floor(q[1]) - 2), x1 = Math.min(this.pw, Math.ceil(q[2]) + 2), y1 = Math.min(this.ph, Math.ceil(q[3]) + 2), w = x1 - x0, h = y1 - y0;
    if (!(w > 0 && h > 0)) return null; const c = this.scr;
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'copy'; c.fillStyle = 'rgba(0,0,0,0)'; c.fillRect(0, 0, this.pw, this.ph); c.restore(); // 'copy' respects the clip, so wipe the box as well
    c.save(); c.resetTransform(); c.clearRect(x0, y0, w, h); c.restore();
    c.fillStyle = '#fff'; c.strokeStyle = '#fff'; draw(c);
    const d = c.getImageData(x0, y0, w, h).data; if (this.mb.length < w * h) this.mb = new Float32Array(w * h); const m = this.mb; let any = false; for (let i = 0, j = 3, n = w * h; i < n; i++, j += 4) { const a = d[j]!; m[i] = a / 255; if (a) any = true; }
    return any ? { x0, y0, w, h, m } : null;
  }
  private relief(M: NonNullable<ReturnType<Kit['mask']>>, o: FormOpts) {
    const { x0, y0, w, h, m } = M, { base = 0, top = 6, bevel = 8, prof = 'round', mode = 'over', fn } = o, s = this.scale, W = this.pw, H = this.H, A = this.A, k = Math.hypot(this.m[0], this.m[1]) / s;
    const need = bevel > 0 && prof !== 'flat', bv = Math.max(.75, bevel * s * k); if (need) { if (this.db.length < w * h) this.db = new Float32Array(w * h); distance(m, w, h, this.db); }
    const cut = o.cut ?? 'plain', byte = (CUTS.indexOf(cut) << 4) | Math.round(Math.max(0, Math.min(1, o.gloss ?? GLOSS[cut])) * 15), rot = Math.atan2(this.m[1], this.m[0]) * 180 / Math.PI, an = o.ang == null ? 181 : Math.round((((((o.ang + rot + 90) % 180) + 180) % 180) / 180) * 255), set = mode === 'over';
    const im = 1 / (this.m[0] * this.m[3] - this.m[1] * this.m[2]), ia = this.m[3] * im, ib = -this.m[1] * im, ic = -this.m[2] * im, id = this.m[0] * im;
    for (let y = 0, i = 0; y < h; y++) { let j = (y + y0) * W + x0; const dy = y + y0 + .5 - this.m[5]; for (let x = 0; x < w; x++, i++, j++) { const a = m[i]!; if (!a) continue; let t = 1; if (need) { t = (this.db[i]! - .5) / bv; t = t <= 0 ? 0 : t >= 1 ? 1 : t; if (t < 1) t = prof === 'round' ? Math.sqrt(1 - (1 - t) * (1 - t)) : prof === 'smooth' ? t * t * (3 - 2 * t) : prof === 'dome' ? Math.sin(t * Math.PI / 2) : t; }
      let v = base + (top - base) * t; if (fn) { const dx = x + x0 + .5 - this.m[4]; v += fn(ia * dx + ic * dy, ib * dx + id * dy, t); }
      if (set) { H[j] = H[j]! * (1 - a) + v * a; if (a > .5) { A[j * 2] = an; A[j * 2 + 1] = byte; } } else H[j] = H[j]! + v * a; } }
  }

  // — drawing —
  /** The main tool: a solid piece with an ink, a material and a relief. */
  form(s: ShapeLike, o: FormOpts = {}) {
    const q = S(s), dr = (c: C2D) => { if (o.stroke) { c.lineWidth = o.stroke; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke(q.p); } else c.fill(q.p); };
    if (o.ink) { this.col.fillStyle = o.ink; this.col.strokeStyle = o.ink; dr(this.col); if ((o.mode ?? 'over') === 'over') { this.key.fillStyle = '#000'; this.key.strokeStyle = '#000'; dr(this.key); } }
    const M = this.mask(q.b, (o.stroke ?? 0) / 2 + 1, dr); if (M) this.relief(M, o); if (o.edge) this.line(q, o.edge); return this;
  }
  /** Raise (or with a negative amount press in) a soft ridge along a path. No colour. */
  bump(s: ShapeLike, amount: number, width: number, prof: Profile = 'dome') { return this.form(s, { top: amount, bevel: width / 2, stroke: width, mode: 'add', prof }); }
  /** Raise or press in a whole area with a soft border. */
  swell(s: ShapeLike, amount: number, bevel: number, prof: Profile = 'smooth') { return this.form(s, { top: amount, bevel, mode: 'add', prof }); }
  /** A scratch or an engraved line: only relief, so a low lamp shows it best. */
  scratch(s: ShapeLike, depth: number, width: number) { return this.form(s, { top: -depth, bevel: width / 2, stroke: width, mode: 'add', prof: 'smooth' }); }
  /** Relief from a function over an area. */
  rough(s: ShapeLike, fn: (x: number, y: number) => number) { const q = S(s), M = this.mask(q.b, 1, c => c.fill(q.p)); if (M) this.relief(M, { mode: 'add', top: 0, bevel: 0, prof: 'flat', fn }); return this; }
  /** Surface texture of a material, as relief. `amt` in px. */
  grain(s: ShapeLike, kind: 'wool' | 'twill' | 'canvas' | 'leather' | 'wood' | 'hammered' | 'fur' | 'paper' | 'brushed' | 'pitted', amt = 1, ang = 0) {
    const r = ang * Math.PI / 180, c = Math.cos(r), n = Math.sin(r), u = (x: number, y: number) => x * c + y * n, v = (x: number, y: number) => -x * n + y * c;
    const f: Record<typeof kind, (x: number, y: number) => number> = {
      wool: (x, y) => (noise(x * .34, y * .34) - .5) * 1.6 + (noise(x * .9, y * .9) - .5), twill: (x, y) => Math.sin((u(x, y) + v(x, y)) * 1.1) * .5 + (noise(x * .4, y * .4) - .5) * .7, canvas: (x, y) => Math.sin(u(x, y) * 1.3) * Math.sin(v(x, y) * 1.3) * .8,
      leather: (x, y) => -Math.pow(Math.abs(noise(x * .16, y * .16) - .5) * 2, .5) * -.9 - Math.pow(1 - Math.abs(noise(x * .22 + 40, y * .22) * 2 - 1), 6) * .9, wood: (x, y) => { const a = u(x, y), b = v(x, y), w = fbm(a * .008, b * .06) * 9; return Math.sin((b * .28 + w) * 1.6) * .55 + (noise(a * .03, b * .9) - .5) * .7; },
      hammered: (x, y) => (noise(x * .07, y * .07) - .5) * 2.4, fur: (x, y) => { const a = u(x, y), b = v(x, y); return Math.sin(b * .5 + noise(a * .05, b * .05) * 9) * .6 + (noise(a * .09, b * .7) - .5) * 1.2; }, paper: (x, y) => (fbm(x * .05, y * .05) - .47) * 1.4, brushed: (x, y) => (noise(u(x, y) * .02, v(x, y) * 1.1) - .5) * 1.2, pitted: (x, y) => -Math.pow(noise(x * .2, y * .2), 5) * 3.2,
    }; const g = f[kind]; return this.rough(s, (x, y) => g(x, y) * amt);
  }
  /** Flat colour only. */
  ink(s: ShapeLike, color: string, width?: number) { const q = S(s), c = this.col; if (width) { c.strokeStyle = color; c.lineWidth = width; c.lineCap = c.lineJoin = 'round'; c.stroke(q.p); } else { c.fillStyle = color; c.fill(q.p); } return this; }
  /** Black line. */
  line(s: ShapeLike, width = 3, a = 1) { const c = this.key; c.strokeStyle = `rgba(255,0,0,${a})`; c.lineWidth = width; c.lineCap = c.lineJoin = 'round'; c.stroke(S(s).p); return this; }
  /** Black area. */
  solid(s: ShapeLike, a = 1) { this.key.fillStyle = `rgba(255,0,0,${a})`; this.key.fill(S(s).p); return this; }
  /** Bare paper: a cut that stays white in any light. */
  white(s: ShapeLike, width?: number) { const c = this.key, q = S(s); if (width) { c.strokeStyle = 'rgb(0,255,0)'; c.lineWidth = width; c.lineCap = c.lineJoin = 'round'; c.stroke(q.p); } else { c.fillStyle = 'rgb(0,255,0)'; c.fill(q.p); } return this; }
  /** Rub the silhouette away. */
  hole(s: ShapeLike) { const c = this.col; c.save(); c.globalCompositeOperation = 'destination-out'; c.fillStyle = '#000'; c.fill(S(s).p); c.restore(); return this; }

  // — lettering —
  private glyphs(c: C2D, t: string, x: number, y: number, font: string, o: TextOpts) { c.save(); c.translate(x, y); if (o.rot) c.rotate(o.rot * Math.PI / 180); c.font = font; c.textAlign = o.align ?? 'left'; c.textBaseline = o.base ?? 'alphabetic'; if (o.track && 'letterSpacing' in c) c.letterSpacing = `${o.track}px`; c.fillText(t, 0, 0); c.restore(); }
  private textBox(t: string, x: number, y: number, font: string, o: TextOpts): Box { const c = this.scr; c.save(); c.font = font; if (o.track && 'letterSpacing' in c) c.letterSpacing = `${o.track}px`; const w = c.measureText(t).width; c.restore(); const z = +(/(\d+(?:\.\d+)?)px/.exec(font)?.[1] ?? 20), r = o.rot ? Math.hypot(w, z * 1.4) : 0, l = o.align === 'center' ? w / 2 : o.align === 'right' || o.align === 'end' ? w : 0; return r ? [x - r, y - r, x + r, y + r] : [x - l - z * .3, y - z * 1.3, x - l + w + z * .3, y + z * 1.1]; }
  /** Printed letters. Black by default, or an ink. */
  text(t: string, x: number, y: number, font: string, o: TextOpts & { ink?: string; a?: number } = {}) { const c = o.ink ? this.col : this.key; c.fillStyle = o.ink ?? `rgba(255,0,0,${o.a ?? 1})`; this.glyphs(c, t, x, y, font, o); return this; }
  /** Letters cut into (depth > 0) or standing out of (depth < 0) the surface. Only relief unless `fill` puts black in the cut. */
  engrave(t: string, x: number, y: number, font: string, depth: number, o: TextOpts & { bevel?: number; fill?: number } = {}) { const M = this.mask(this.textBox(t, x, y, font, o), 2, c => this.glyphs(c, t, x, y, font, o)); if (M) this.relief(M, { mode: 'add', top: -depth, bevel: o.bevel ?? 2, prof: 'smooth' }); if (o.fill) this.text(t, x, y, font, { ...o, a: o.fill }); return this; }

  // — what can be pointed at —
  /** Name an area. Later areas lie on top of earlier ones. `pad` widens it, so that small marks are easy to hit. */
  region(id: string, s: ShapeLike, pad = 0) {
    const q = S(s); let n = this.rnames.indexOf(id); if (n < 0) { n = this.rnames.length; if (n > 255) throw new Error('more than 255 regions on a plate'); this.rnames.push(id); }
    const M = this.mask(q.b, pad + 1, c => { c.fill(q.p); if (pad) { c.lineWidth = pad * 2; c.lineJoin = 'round'; c.stroke(q.p); } }); if (!M) return this;
    const st = 2 * this.scale; for (let y = 0; y < this.rh; y++) { const py = Math.floor((y + .5) * st) - M.y0; if (py < 0 || py >= M.h) continue; for (let x = 0; x < this.rw; x++) { const px = Math.floor((x + .5) * st) - M.x0; if (px < 0 || px >= M.w) continue; if (M.m[py * M.w + px]! > .3) this.rmap[y * this.rw + x] = n; } } return this;
  }

  /** Close the plate. */
  finish(): PlateData {
    const w = this.pw, h = this.ph; let a = this.H, b = new Float32Array(w * h), c = new Float32Array(w * h);
    for (let it = 0; it < 2; it++) { for (let y = 0; y < h; y++) { const o = y * w; b[o] = a[o]!; b[o + w - 1] = a[o + w - 1]!; for (let i = o + 1, e = o + w - 1; i < e; i++) b[i] = (a[i - 1]! + a[i + 1]!) * .25 + a[i]! * .5; } for (let y = 0; y < h; y++) { const o = y * w, u = y ? -w : 0, d = y < h - 1 ? w : 0; for (let i = o, e = o + w; i < e; i++) c[i] = (b[i + u]! + b[i + d]!) * .25 + b[i]! * .5; } if (it === 0) { a = c; c = new Float32Array(w * h); } }
    const out = new Uint16Array(w * h); for (let i = 0; i < out.length; i++) out[i] = half(c[i]!);
    const img = (s: Surface) => ('transferToImageBitmap' in s ? s.transferToImageBitmap() : s);
    return { w: this.w, h: this.h, scale: this.scale, col: img(this.cs), key: img(this.ks), cut: this.A, height: out, regions: { names: this.rnames, map: this.rmap, w: this.rw, h: this.rh, step: 2 } };
  }
}

const f32 = new Float32Array(1), u32 = new Uint32Array(f32.buffer);
/** Number → half float bits. */
export function half(v: number) { f32[0] = v; const x = u32[0]!, s = (x >>> 16) & 0x8000, e = ((x >>> 23) & 255) - 112; if (e <= 0) return s; if (e >= 31) return s | 0x7bff; return s | (e << 10) | ((x >>> 13) & 1023); }

/** A plate as content modules register it. `v` are small switches such as { mood: 'hurt' } or { scratched: true }. */
export interface PlateDef<V = Record<string, unknown>> { w: number; h: number; draw(k: Kit, v: V): void }
