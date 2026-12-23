/** Measures on pictures: how much two differ, and how clearly an area can be read. */
import { Problem } from './args.mjs';
import { crop } from './png.mjs';

/** Changed pixels are shown in yellow on a pale grey copy of the first picture. `limit`: a change of a channel up to this value (0 to 255) is not counted. */
export function difference(a, b, limit = 8) {
  if (a.w !== b.w || a.h !== b.h) throw new Problem(`The pictures have different sizes: ${a.w}×${a.h} and ${b.w}×${b.h}.`);
  const out = { w: a.w, h: a.h, data: new Uint8Array(a.data.length) }; let changed = 0, sum = 0, max = 0, x0 = a.w, y0 = a.h, x1 = -1, y1 = -1;
  for (let i = 0; i < a.w * a.h; i++) {
    const o = i * 4, d = Math.max(Math.abs(a.data[o] - b.data[o]), Math.abs(a.data[o + 1] - b.data[o + 1]), Math.abs(a.data[o + 2] - b.data[o + 2])), grey = 60 + (a.data[o] * .3 + a.data[o + 1] * .59 + a.data[o + 2] * .11) * .25;
    sum += d; if (d > max) max = d; out.data[o + 3] = 255;
    if (d > limit) { changed++; const x = i % a.w, y = (i - x) / a.w; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; out.data[o] = 255; out.data[o + 1] = 235 - d * .5; out.data[o + 2] = 20; } else out.data[o] = out.data[o + 1] = out.data[o + 2] = grey;
  }
  const n = a.w * a.h; return { changed: changed / n * 100, mean: sum / n / 2.55, max: max / 2.55, box: changed ? [x0, y0, x1 - x0 + 1, y1 - y0 + 1] : null, picture: out };
}

/** Lightness as the eye sees it, 0 to 100. */
const LIN = Float32Array.from({ length: 256 }, (_, i) => { const c = i / 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; });
const lum = (d, o) => LIN[d[o]] * .2126 + LIN[d[o + 1]] * .7152 + LIN[d[o + 2]] * .0722;
function lightness(p) { const f = new Float32Array(p.w * p.h); for (let i = 0; i < f.length; i++) { const y = lum(p.data, i * 4); f[i] = y > .008856 ? 116 * Math.cbrt(y) - 16 : 903.3 * y; } return f; }

/** Three box blurs are nearly a round one. */
function blur(src, w, h, sigma) {
  const r = Math.max(1, Math.round((Math.sqrt(4 * sigma * sigma + 1) - 1) / 2)); let a = src, b = new Float32Array(src.length);
  const pass = (from, to, n, m, step, jump) => { for (let l = 0; l < m; l++) { const s = l * jump; let sum = 0; const at = i => from[s + Math.min(n - 1, Math.max(0, i)) * step]; for (let i = -r; i <= r; i++) sum += at(i); for (let i = 0; i < n; i++) { to[s + i * step] = sum / (2 * r + 1); sum += at(i + r + 1) - at(i - r); } } };
  for (let k = 0; k < 3; k++) { const c = new Float32Array(src.length); pass(a, b, w, h, 1, w); pass(b, c, h, w, w, 1); a = c; } return a;
}
const spread = (f, w, [x, y, bw, bh], inside) => { let s = 0, q = 0, n = 0; const H = f.length / w; for (let j = 0; j < H; j++) for (let i = 0; i < w; i++) { const isIn = i >= x && i < x + bw && j >= y && j < y + bh; if (isIn !== inside) continue; const v = f[j * w + i]; s += v; q += v * v; n++; } return n > 40 ? Math.sqrt(Math.max(0, q / n - (s / n) ** 2)) : NaN; };

/**
 * How clearly the area [x, y, w, h] can be read.
 *  mark    strength of shapes in the area that are larger than one engraving line and smaller than the slow change of the light (0 = nothing there)
 *  around  the same for a frame around it: what the plain surface does by itself
 *  ratio   contrast between the darkest and lightest tenth, like the measure for text (1 to 21); means something for type, not for scratches
 */
export function readable(pic, [x, y, w, h], line = 4.5) {
  if (!(w >= 8 && h >= 8)) throw new Problem('The area must be at least 8 by 8 px.');
  if (x < 0 || y < 0 || x + w > pic.w || y + h > pic.h) throw new Problem(`The area does not lie inside the picture (${pic.w}×${pic.h}).`);
  const m = Math.round(Math.max(24, Math.min(w, h) * .6)), px = Math.max(0, x - m), py = Math.max(0, y - m), c = crop(pic, px, py, x + w + m - px, y + h + m - py), box = [x - px, y - py, w, h];
  const L = lightness(c), fine = blur(L, c.w, c.h, line * .6), slow = blur(L, c.w, c.h, Math.max(line * 4, Math.min(w, h) / 3)), band = fine.map((v, i) => v - slow[i]);
  const own = crop(pic, x, y, w, h), all = new Float32Array(own.w * own.h).map((_, i) => lum(own.data, i * 4)).sort(), part = (a, b) => { let s = 0; for (let i = a; i < b; i++) s += all[i]; return s / Math.max(1, b - a); }, t = Math.max(1, Math.floor(all.length / 10));
  const mark = spread(band, c.w, box, true), around = spread(band, c.w, box, false), over = Number.isNaN(around) ? mark : Math.sqrt(Math.max(0, mark ** 2 - around ** 2));
  return { mark, around, ratio: (part(all.length - t, all.length) + .05) / (part(0, t) + .05), verdict: over < 1.2 ? 'not visible' : over < 3.5 ? 'faint' : 'clear', over };
}
