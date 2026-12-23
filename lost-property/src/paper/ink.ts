/**
 * How a mark gets onto paper: by pencil, pen, typewriter or rubber stamp. The mark is drawn once as a clean mask, then
 * bent a little (no two letters are alike), made thicker and thinner, inked according to the tool, and pressed into the relief.
 */
import { noise, type Box, type C2D, type Kit } from '../render/kit.ts';

export type Tool = 'pencil' | 'copying' | 'nib' | 'fountain' | 'type' | 'stamp';
export type RGB = [number, number, number];
export interface Look {
  tool: Tool; ink: RGB;
  /** 0..1, how much ink is left. */
  strength: number;
  /** Depth of the groove, px. */
  press: number;
  /** How far lines are bent, px, and over what length. */
  wander: number; wave: number;
  /** Trembling, px. */
  shake: number;
  /** Heavier (+) or lighter (−) strokes, about −.2 … .3, and how much that changes along the way. */
  weight: number; vary: number;
  seed: number;
  /** Pen dipped every so many px of writing; `along` is how much has been written before this mark. */
  dip?: number; along?: number;
  /** 0..1, ink that has run in the wet. */
  run?: number;
  /** Stamps: 0 even … 1 patchy. */
  worn?: number;
}
export const rgb = (c: string): RGB => { const h = c.replace('#', ''), n = parseInt(h.length === 3 ? [...h].map(x => x + x).join('') : h, 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };

/** Smooth noise that repeats every 256 cells of a table; 8 cells = one bump. Reading it costs nothing. */
const table = (seed: number, per: number) => { const t = new Float32Array(65536), n = 256 / per; const at = (x: number, y: number) => noise((x % n) + seed, (y % n) + seed * 1.7); for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { const u = x / per, v = y / per, i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g), p = at(i, j), q = at(i + 1, j), r = at(i, j + 1), s = at(i + 1, j + 1); t[y << 8 | x] = p + (q - p) * a + (r - p) * b + (p - q - r + s) * a * b; } return t; };
let N1: Float32Array | undefined, N2: Float32Array, FINE: Float32Array;
const tables = () => { if (!N1) { N1 = table(11, 8); N2 = table(57, 8); FINE = table(131, 2); } };
export const softNoise = () => { tables(); return N1!; };
export const fineNoise = () => { tables(); return FINE; };

let sA: OffscreenCanvas | HTMLCanvasElement | undefined, sB: typeof sA, cA: C2D, cB: C2D, m0 = new Float32Array(0), m1 = m0, m2 = m0, m3 = m0, img: ImageData | undefined;
const surf = (w: number, h: number) => (typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h }));
function room(w: number, h: number) {
  if (!sA || sA.width < w || sA.height < h) { const W = Math.max(w, sA?.width ?? 512), H = Math.max(h, sA?.height ?? 96); sA = surf(W, H); sB = surf(W, H); cA = sA.getContext('2d', { willReadFrequently: true }) as C2D; cB = sB.getContext('2d', { willReadFrequently: true }) as C2D; }
  if (m0.length < w * h) { const n = Math.ceil(w * h * 1.3); m0 = new Float32Array(n); m1 = new Float32Array(n); m2 = new Float32Array(n); m3 = new Float32Array(n); }
}
function soften(a: Float32Array, t: Float32Array, w: number, h: number) { // [1 2 1] both ways, a → a
  for (let y = 0; y < h; y++) { const o = y * w; t[o] = a[o]!; t[o + w - 1] = a[o + w - 1]!; for (let i = o + 1, e = o + w - 1; i < e; i++) t[i] = (a[i - 1]! + a[i + 1]!) * .25 + a[i]! * .5; }
  for (let y = 0; y < h; y++) { const o = y * w, u = y ? -w : 0, d = y < h - 1 ? w : 0; for (let i = o, e = o + w; i < e; i++) a[i] = (t[i + u]! + t[i + d]!) * .25 + t[i]! * .5; }
}
function spread(a: Float32Array, out: Float32Array, t: Float32Array, w: number, h: number, r: number) { // box average, a → out
  const k = 1 / (2 * r + 1);
  for (let y = 0; y < h; y++) { const o = y * w; let s = 0; for (let x = 0; x < Math.min(r, w); x++) s += a[o + x]!; for (let x = 0; x < w; x++) { if (x + r < w) s += a[o + x + r]!; if (x - r - 1 >= 0) s -= a[o + x - r - 1]!; t[o + x] = s * k; } }
  for (let x = 0; x < w; x++) { let s = 0; for (let y = 0; y < Math.min(r, h); y++) s += t[y * w + x]!; for (let y = 0; y < h; y++) { if (y + r < h) s += t[(y + r) * w + x]!; if (y - r - 1 >= 0) s -= t[(y - r - 1) * w + x]!; out[y * w + x] = s * k; } }
}

/** Put a mark on the plate. `b` is where `paint` draws (in the present coordinates of the kit), `paint` draws it in white. */
export function impress(k: Kit, b: Box, paint: (c: C2D) => void, L: Look) {
  tables(); const T = k.col.getTransform(), s = Math.hypot(T.a, T.b), mg = (L.wander + L.shake + 3) * s + 2 + (L.run ? 6 * s : 0);
  let ax = Infinity, ay = Infinity, bx = -Infinity, by = -Infinity; for (const [x, y] of [[b[0], b[1]], [b[2], b[1]], [b[0], b[3]], [b[2], b[3]]] as const) { const X = T.a * x + T.c * y + T.e, Y = T.b * x + T.d * y + T.f; ax = Math.min(ax, X); bx = Math.max(bx, X); ay = Math.min(ay, Y); by = Math.max(by, Y); }
  const x0 = Math.max(0, Math.floor(ax - mg)), y0 = Math.max(0, Math.floor(ay - mg)), w = Math.min(k.pw, Math.ceil(bx + mg)) - x0, h = Math.min(k.ph, Math.ceil(by + mg)) - y0; if (!(w > 2 && h > 2)) return;
  room(w, h); cA.setTransform(1, 0, 0, 1, 0, 0); cA.clearRect(0, 0, w, h); cA.save(); cA.setTransform(T.a, T.b, T.c, T.d, T.e - x0, T.f - y0); cA.fillStyle = cA.strokeStyle = '#fff'; paint(cA); cA.restore();
  const d = cA.getImageData(0, 0, w, h).data, sh = !L.run && (L.wander + L.shake) * s < 2.4 ? 2 : 3, cell = 1 << sh, cw = (w >> sh) + 1, ch = (h >> sh) + 1, occ = new Uint8Array(cw * ch);
  for (let y = 0, i = 0; y < h; y++) for (let x = 0, o = (y >> sh) * cw; x < w; x++, i++) { const a = d[i * 4 + 3]!; m0[i] = a / 255; if (a > 8) occ[o + (x >> sh)] = 1; }
  const near = (cx: number, cy: number) => { for (let j = Math.max(0, cy - 1); j <= Math.min(ch - 1, cy + 1); j++) for (let i = Math.max(0, cx - 1); i <= Math.min(cw - 1, cx + 1); i++) if (occ[j * cw + i]) return true; return false; };
  const soft = s < 1.3 ? 1 : s < 1.9 ? 2 : 3, deep = !!L.run, press = L.press * (deep ? 1 : 1.25); if (deep) { spread(m0, m2, m1, w, h, Math.max(1, Math.round((L.run ? 2 : .8) * s))); spread(m2, m3, m1, w, h, Math.max(1, Math.round((L.run ? 2 : .5) * s))); }
  for (let i = 0; i < soft; i++) soften(m0, m1, w, h);
  if (!img || img.width < w || img.height < h) img = new ImageData(Math.max(w, img?.width ?? 0), Math.max(h, img?.height ?? 0));
  const px = img.data, IW = img.width, H = k.H, PW = k.pw, F1 = N1!, F2 = N2, FF = FINE, is = 1 / s;
  for (let y = 0; y < h; y++) px.fill(0, y * IW * 4, (y * IW + w) * 4);
  const fa = 8 / Math.max(3, L.wave), A = L.wander * 2 * s, fb = 8 / 5, B = L.shake * 2 * s, gain = (s < 1.3 ? 2.1 : s < 1.9 ? 1.9 : 1.7), th = .36 - L.weight, sd = (L.seed * 97) & 255, sd2 = (L.seed * 61) & 255;
  const [R0, G0, B0] = L.ink, pencil = L.tool === 'pencil' || L.tool === 'copying', copying = L.tool === 'copying', wet = L.tool === 'nib' || L.tool === 'fountain', stamp = L.tool === 'stamp', type = L.tool === 'type', worn = L.worn ?? .4, run = wet || copying ? L.run ?? 0 : 0;
  const ca = T.a / s * is, sa = T.b / s * is, u0 = -((T.e - x0) * ca + (T.f - y0) * sa) - b[0], dip = L.dip ?? 0, along = L.along ?? 0;
  for (let cy = 0; cy < ch; cy++) for (let cx = 0; cx < cw; cx++) {
    if (!near(cx, cy)) continue;
    for (let y = cy << sh, ye = Math.min(h - 2, y + cell); y < ye; y++) for (let x = cx << sh, xe = Math.min(w - 2, x + cell); x < xe; x++) {
      const X = (x + x0) * is, Y = (y + y0) * is, i1 = ((Y * fa + sd2) & 255) << 8 | ((X * fa + sd) & 255), i2 = ((Y * fb + sd) & 255) << 8 | ((X * fb + sd2) & 255);
      let sx = x + (F1[i1]! - .5) * A + (F1[i2]! - .5) * B, sy = y + (F2[i1]! - .5) * A + (F2[i2]! - .5) * B; if (sx < 0) sx = 0; if (sy < 0) sy = 0; if (sx > w - 2) sx = w - 2; if (sy > h - 2) sy = h - 2;
      const ix = sx | 0, iy = sy | 0, fx = sx - ix, fy = sy - iy, j = iy * w + ix;
      const v = (m0[j]! * (1 - fx) + m0[j + 1]! * fx) * (1 - fy) + (m0[j + w]! * (1 - fx) + m0[j + w + 1]! * fx) * fy;
      if (press) { const g = deep ? m3[j]! : v; if (g > .01) { const p = (y + y0) * PW + x + x0; H[p] = H[p]! - press * (g > .6 ? 1 : g * 1.667); } } // the groove is as narrow as the stroke: loops must stay open
      const i3 = ((Y * 1.6 + sd) & 255) << 8 | ((X * 1.6 + sd2) & 255); // about one bump every 5 px
      let a = (v - th + (F2[i3]! - .5) * L.vary) * gain; a = a <= 0 ? 0 : a >= 1 ? 1 : a;
      if (!a && !run) continue;
      const fine = FF[((Y * 1.7) & 255) << 8 | ((X * 1.7) & 255)]!; let r = R0, g = G0, bl = B0, dens = 1;
      if (pencil) {
        let q = (a * 1.5 + fine * 1.0 - .82) * 1.9; q = q < 0 ? 0 : q > 1 ? 1 : q; dens = .62 + .3 * F1[i3]!;
        if (copying) { const m = (F1[((Y * .22 + sd) & 255) << 8 | ((X * .22) & 255)]! - .52) * 6, z = m < 0 ? 0 : m > 1 ? 1 : m; r = r * (1 - z) + 74 * z; g = g * (1 - z) + 40 * z; bl = bl * (1 - z) + 142 * z; q = q * (1 - z) + a * z; dens += z * .2; }
        a = q * dens;
      } else if (wet) {
        const core = (v - .62) * 2.6; dens = .97 - .2 * (core < 0 ? 0 : core > 1 ? 1 : core); // darker where the ink stands at the edges
        if (dip) { const u = ((x * ca + y * sa + u0 + along) % dip + dip) % dip / dip; dens *= 1.04 - .32 * u * u; } dens -= (1 - fine) * .08; a *= dens > 1 ? 1 : dens;
      } else if (type) { a *= .80 + .2 * F1[i3]! - (fine > .74 ? .3 : 0); }
      else if (stamp) {
        const pat = F2[((Y * .11 + sd) & 255) << 8 | ((X * .11 + sd2) & 255)]!, rim = 1 - (v - .5) * 1.1; let q = 1 - worn * (.9 * (1 - pat) * 1.1 + .55 * (1 - fine)) + (rim > 0 ? .12 * rim : 0);
        q = (q - worn * .28 * (fine < .34 ? 2 : 0)) * 1.12; a *= q < 0 ? 0 : q > 1 ? 1 : q;
      }
      if (run) { const g3 = m3[j]!; a = Math.max(a * (1 - .45 * run), Math.min(1, g3 * 1.2) * .5 * run); }
      const o = (y * IW + x) * 4; px[o] = r; px[o + 1] = g; px[o + 2] = bl; px[o + 3] = a * L.strength * 255;
    }
  }
  if (L.strength <= 0) return;
  cB.setTransform(1, 0, 0, 1, 0, 0); cB.putImageData(img, 0, 0, 0, 0, w, h);
  const c = k.col; c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'multiply'; c.drawImage(sB!, 0, 0, w, h, x0, y0, w, h); c.restore();
}
