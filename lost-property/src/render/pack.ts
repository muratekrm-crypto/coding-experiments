/**
 * Turns a finished Kit into three small textures for the lamp-cut shader. Runs in the worker.
 *
 *   ink  r g b a   flat colours, multiplied by the silhouette in a
 *   key  r         0 black · 128 neither · 255 bare paper
 *        g b       slope of the relief in x and y (see `slope`)
 *        a         over the middle: how deep a spot lies below its surroundings. Under it: how near it is to lettering
 *   cut  r         direction of the lines, -90..90°
 *        g         material * 16 + gloss
 *        b a       phase of the lines at the middle of the texel, in lines modulo WRAP. Read without filtering;
 *                  the shader carries it on along the slope, so the lines stay smooth at any magnification.
 */
import { CUTS, noise, type Cut, type Kit, type RegionMap } from './kit.ts';
import { LOOK, PITCH, WRAP } from './cuts.ts';

export interface Packed {
  w: number; h: number; scale: number; tw: number; th: number; ink: Uint8Array; key: Uint8Array; cut: Uint8Array; regions: RegionMap;
  /** Smaller and smaller copies of `key`, if there are scratches: the first still has them, the others not. */
  soft?: Uint8Array[];
  /** Nothing but glass: drawn after everything else, so that what lies behind is there already. */
  clear: boolean;
}

/** Values of region cells that lie outside the silhouette, and of glass without a name: one points through it. */
export const OUTSIDE = 255, THROUGH = 254;
const GLASS = CUTS.indexOf('glass');
/** Slopes from flat to vertical in one byte, finest near flat. The shader undoes it. */
const slope = (g: number) => Math.round(127 * g / (1 + Math.abs(g))) + 128;
const NX = new Float32Array(256), NY = new Float32Array(256);
for (let i = 0; i < 256; i++) { const a = (i / 255 - .5) * Math.PI; NX[i] = -Math.sin(a); NY[i] = Math.cos(a); }
const PAPER = CUTS.indexOf('paper'), PER = CUTS.map((c: Cut) => 1 / (PITCH * LOOK[c].pitch)), FOLLOW = CUTS.map((c: Cut) => LOOK[c].follow), WAVER = CUTS.map((c: Cut) => LOOK[c].waver);

export function pack(k: Kit, H = k.smooth()): Packed {
  const w = k.pw, h = k.ph, s = k.scale, n = w * h, { A, O, B } = k, col = k.col.getImageData(0, 0, w, h).data, kk = k.key.getImageData(0, 0, w, h).data;
  // Three coarse copies: the wide form, for the darkness of hollows; the near form as far as the lines can follow it; and lettering.
  const { F, X } = k, bare = F ? H.map((v, i) => v - F[i]!) : H, guide = X ? bare.map((v, i) => v - X[i]!) : bare, soft = F && new Uint8Array(n * 4);
  const wide = coarse(H, 1, 0, w, h, 4 * s, 2, 2), near = coarse(guide, 1, 0, w, h, 3 * s, 1, 1), type = coarse(kk, 4, 2, w, h, 4 * s, 3, 1), sway = waver(w, h, s);
  const ink = new Uint8Array(n * 4), key = new Uint8Array(n * 4), cut = new Uint8Array(n * 4), g = s / 2;
  for (let y = 0, i = 0, j = 0; y < h; y++) {
    const up = y ? w : 0, dn = y < h - 1 ? w : 0, py = (y + .5) / s; wide.row(y); near.row(y); type.row(y); sway.row(y);
    for (let x = 0; x < w; x++, i++, j += 4) {
      const a = col[j + 3]!; if (a === 255) { ink[j] = col[j]!; ink[j + 1] = col[j + 1]!; ink[j + 2] = col[j + 2]!; } else { ink[j] = col[j]! * a / 255; ink[j + 1] = col[j + 1]! * a / 255; ink[j + 2] = col[j + 2]! * a / 255; } ink[j + 3] = a;
      const an = A[i * 2]!, mg = A[i * 2 + 1]!, m = mg >> 4, l = x ? i - 1 : i, r = x < w - 1 ? i + 1 : i;
      const px = (x + .5) / s, deep = wide.at(x) - (m === PAPER ? H : bare)[i]!, t = type.at(x) - 2;
      key[j] = 128 + (kk[j + 1]! - kk[j]!) / 2; key[j + 1] = slope((H[r]! - H[l]!) * g); key[j + 2] = slope((H[i + dn]! - H[i - up]!) * g); key[j + 3] = t > 0 ? 128 - Math.min(127, t * 14) : deep <= 0 ? 128 : 128 + Math.min(127, deep * 10.6);
      if (soft) { soft[j] = key[j]!; soft[j + 1] = slope((bare[r]! - bare[l]!) * g); soft[j + 2] = slope((bare[i + dn]! - bare[i - up]!) * g); soft[j + 3] = key[j + 3]!; }
      let ph = (px * NX[an]! + py * NY[an]! + (O ? O[i]! : 0) + (FOLLOW[m]! * near.at(x) + sway.at(x) * WAVER[m]!) * (B && B[i] ? -1 : 1)) * PER[m]!;
      ph = ph / WRAP; const q = Math.min(65535, Math.floor((ph - Math.floor(ph)) * 65536));
      cut[j] = an; cut[j + 1] = mg; cut[j + 2] = q >> 8; cut[j + 3] = q & 255;
    }
  }
  const r = k.regions(), st = r.step * s; let clear = true; for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) { const q = Math.min(h - 1, Math.floor((y + .5) * st)) * w + Math.min(w - 1, Math.floor((x + .5) * st)); const c = y * r.w + x; if (col[q * 4 + 3]! < 128) r.map[c] = OUTSIDE; else if (k.A[q * 2 + 1]! >> 4 !== GLASS) clear = false; else if (!r.map[c]) r.map[c] = THROUGH; }
  return { w: k.w, h: k.h, scale: s, tw: w, th: h, ink, key, cut, regions: r, clear, ...(soft ? { soft: copies(key, soft, w, h) } : {}) };
}

/** Half the size, a quarter, and so on down to one texel. The shader takes the broad light from the second copy on, and there it must not meet scratches. */
function copies(key: Uint8Array, soft: Uint8Array, w: number, h: number): Uint8Array[] {
  const out: Uint8Array[] = [], first = halve(key, w, h);
  for (let a = soft; w > 1 || h > 1; w = Math.max(1, w >> 1), h = Math.max(1, h >> 1)) out.push(a = halve(a, w, h));
  if (out.length) out[0] = first; return out;
}
function halve(a: Uint8Array, w: number, h: number): Uint8Array {
  const W = Math.max(1, w >> 1), H = Math.max(1, h >> 1), o = new Uint8Array(W * H * 4), r = w > 1 ? 4 : 0, d = h > 1 ? w * 4 : 0;
  for (let y = 0, j = 0; y < H; y++) for (let x = 0, i = y * w * 8; x < W; x++, i += 8) for (let c = i; c < i + 4; c++, j++) o[j] = (a[c]! + a[c + r]! + a[c + d]! + a[c + d + r]! + 2) >> 2;
  return o;
}

/** Reads a small plane at the size of the large one, row by row. `q`: texels per value. */
function reader(a: Float32Array, cw: number, ch: number, q: number, w: number) {
  const I = new Int32Array(w), U = new Float32Array(w), line = new Float32Array(cw + 1); for (let x = 0; x < w; x++) { const f = Math.max(0, (x + .5) / q - .5); I[x] = Math.min(cw - 2, f | 0); U[x] = f - I[x]!; }
  return {
    row(y: number) { const f = Math.max(0, (y + .5) / q - .5), j = Math.min(ch - 2, f | 0), t = f - j; for (let x = 0; x < cw; x++) line[x] = a[j * cw + x]! * (1 - t) + a[(j + 1) * cw + x]! * t; },
    at(x: number) { const i = I[x]!, u = U[x]!; return line[i]! * (1 - u) + line[i + 1]! * u; },
  };
}
/** The slow waver of the hand: noise that is worked out for one texel in 64. */
function waver(w: number, h: number, s: number) {
  const q = 8, cw = Math.ceil(w / q) + 2, ch = Math.ceil(h / q) + 2, a = new Float32Array(cw * ch); for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) a[y * cw + x] = noise((x + .5) * q / s * .01, (y + .5) * q / s * .01) - .5; return reader(a, cw, ch, q, w);
}
/** A small copy of a plane (one value in `step`, from `off`), blurred `passes` times over R values to each side. `cell`: texels per value of the copy. */
function coarse(H: ArrayLike<number>, step: number, off: number, w: number, h: number, cell: number, R: number, passes: number) {
  const q = Math.max(1, Math.round(cell)), cw = Math.ceil(w / q) + 1, ch = Math.ceil(h / q) + 1, d = q > 3 ? 2 : 1; let a = new Float32Array(cw * ch), b = new Float32Array(cw * ch);
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) { let t = 0, c = 0; for (let j = Math.min(h - 1, y * q), e = Math.min(h, j + q); j < e; j += d) for (let i = Math.min(w - 1, x * q), f = Math.min(w, i + q); i < f; i += d) { t += H[(j * w + i) * step + off]!; c++; } a[y * cw + x] = t / c; }
  // Running sums along each row, then along each column.
  const run = (n: number, lines: number, by: number, next: number) => { const k = 1 / (2 * R + 1); for (let l = 0; l < lines; l++) { const o = l * next, last = o + (n - 1) * by; let t = a[o]! * (R + 1); for (let i = 1; i <= R; i++) t += a[Math.min(last, o + i * by)]!; for (let i = 0, p = o; i < n; i++, p += by) { b[p] = t * k; t += a[i + R + 1 < n ? p + (R + 1) * by : last]! - a[i >= R ? p - R * by : o]!; } } [a, b] = [b, a]; };
  for (let it = 0; it < passes; it++) { run(cw, ch, 1, cw); run(ch, cw, cw, 1); } return reader(a, cw, ch, q, w);
}

/** A plate of one texel: the same ink and material everywhere. The phase carries on from it without end. */
export function plain(ink: string, cut: Cut, gloss: number, ang: number): Pick<Packed, 'ink' | 'key' | 'cut'> {
  const v = parseInt(ink.slice(1), 16), a = Math.round(((((ang + 90) % 180) + 180) % 180) / 180 * 255);
  return { ink: new Uint8Array([v >> 16, (v >> 8) & 255, v & 255, 255]), key: new Uint8Array([128, 128, 128, 128]), cut: new Uint8Array([a, (CUTS.indexOf(cut) << 4) | Math.round(gloss * 15), 0, 0]) };
}
