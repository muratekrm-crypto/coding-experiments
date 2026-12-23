/** Clothes that have somebody inside. */
import { rng, type Cut } from '../render/kit.ts';
import { Clay, Draw, lengths, nearest, net, trace, type Near, type Outline, type Pt } from './draw.ts';

export interface Sleeve {
  /** Shoulder, elbow, wrist as [x, y, width of the sleeve there]. */
  pts: readonly [Pt, Pt, Pt]; ink: string; cut?: Cut;
  /** Height at the edge of the upper arm; the forearm comes towards us and lies higher. */
  base?: number; h?: number;
  /** Depth of the folds: 1 a jacket, 0.4 stiff new cloth, 1.6 something soft and old. */
  folds?: number;
  /** Only one of the two halves. */
  only?: 'upper' | 'fore'; halo?: number;
}
/** A bent arm in a sleeve. The folds spring from the crook of the elbow, as they do. */
export function sleeve(d: Draw, o: Sleeve) {
  const [a, b, c] = o.pts, { base = 20, h = 60, folds = 1, cut = 'cloth', halo = 3 } = o, wa = a[2]!, wb = b[2]!, wc = c[2]!, mix = (p: Pt, q: Pt, t: number): [number, number] => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
  const bend = Math.sign((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0])) || 1, unit = (p: Pt, q: Pt) => { const m = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [(q[0] - p[0]) / m, (q[1] - p[1]) / m] as const; };
  const u = unit(a, b), v = unit(b, c), nu = [-u[1] * bend, u[0] * bend] as const, nv = [-v[1] * bend, v[0] * bend] as const; // towards the inside of the bend
  const on = (p: Pt, n: readonly [number, number], t: readonly [number, number], x: number, y: number, z: number): Pt => [p[0] + n[0] * x + t[0] * y, p[1] + n[1] * x + t[1] * y, z], out = bend > 0 ? -1 : 1, into = bend > 0 ? 1 : -1;
  if (o.only !== 'fore') {
    const m = mix(a, b, .5), s = d.limb([a, [m[0] - nu[0] * wa * .07, m[1] - nu[1] * wa * .07, (wa + wb) / 2 * 1.02], on(b, nu, u, 0, wb * .12, wb * .86)]), k = d.clay().mass(s, h, .5, base), f = h * .34 * folds;
    k.fold([on(b, nu, u, wb * .5, -wb * .1, f), on(b, nu, u, wb * .05, -wb * .34, f), on(b, nu, u, -wb * .42, -wb * .42, 0)], wb * .2, out).fold([on(b, nu, u, wb * .5, -wb * .34, f * .9), on(b, nu, u, wb * .1, -wb * .72, f * .8), on(b, nu, u, -wb * .3, -wb * .95, 0)], wb * .2, out);
    k.fold([on(a, nu, u, wa * .48, wa * .2, f * .8), on(a, nu, u, wa * .12, wa * .46, f * .7), on(a, nu, u, -wa * .1, wa * .9, 0)], wa * .2, into);
    d.form(s, { ink: o.ink, cut, bevel: 14, clay: k, halo, across: [a, m, b] });
  }
  if (o.only !== 'upper') {
    const m = mix(b, c, .5), s = d.limb([[b[0], b[1], wb * .96], [m[0] - nv[0] * wb * .05, m[1] - nv[1] * wb * .05, (wb + wc) / 2], c]), k = d.clay().mass(s, h * .9, .5, base + h * .8), f = h * .32 * folds;
    k.fold([on(b, nv, v, wb * .5, wb * .12, f), on(b, nv, v, wb * .1, wb * .2, f), on(b, nv, v, -wb * .34, wb * .1, 0)], wb * .18, into).fold([on(b, nv, v, wb * .46, wb * .42, f * .8), on(b, nv, v, wb * .06, wb * .56, f * .7), on(b, nv, v, -wb * .3, wb * .5, 0)], wb * .18, into);
    d.form(s, { ink: o.ink, cut, bevel: 14, clay: k, halo: halo * 1.15, across: [b, m, c] });
  }
}

/** Knitting: rows of stitches along a guide, over whatever relief the clay has. For shawls, mufflers, cardigans. */
export function knit(d: Draw, o: Outline, guide: readonly Pt[], f: { ink: string; clay?: Clay; base?: number; top?: number; bevel?: number; halo?: number; row?: number; stitch?: number; deep?: number }) {
  const { row = 15, stitch = 13, deep = 3.4, clay } = f, l = trace(guide, false, undefined, 8), c = lengths(l), r: Near = { s: 0, d: 0, w: 0, past: false }, s = d.shape(o), un = (x: number, y: number) => nearest(l, c, x, y, r);
  // Distances from the guide change slowly: a coarse net is enough, and far quicker.
  const ds: number[] = [], S = net(s.b, 16, (x, y) => { un(d.flip ? d.w - x : x, y); ds.push(r.d); return r.s; }); let next = 0; const D = net(s.b, 16, () => ds[next++]!);
  const pat = d.clay().with(s.b, (_h, x, y) => { const u = S(x, y) / stitch, v = D(x, y) / row, k = Math.floor(v), q = v - k - .5; return deep * (1 - 3.4 * q * q) * (.55 + .45 * Math.cos((u + Math.abs(q) * 1.1) * Math.PI * 2)); });
  d.form(s, { ink: f.ink, cut: 'fur', bevel: f.bevel ?? 16, halo: f.halo ?? 3, across: guide, clay: d.clay().with(s.b, () => 0).also((x, y, t) => (clay ? clay.fn(x, y, t) : (f.base ?? 20) + ((f.top ?? 50) - (f.base ?? 20)) * t) + pat.fn(x, y, t)), creases: clay?.creases });
}
/** Threads that hang from an edge. */
export function fringe(d: Draw, edge: readonly Pt[], len: number, ink: string, n = 24, seed = 3) {
  const l = trace(edge, false, undefined, 4), r = rng(seed);
  for (let i = 0; i < n; i++) { const p = l[Math.min(l.length - 1, Math.round((i + .5) / n * (l.length - 1)))]!, m = len * (.75 + r() * .5), a = (r() - .5) * 10, w = 6 + r() * 2; d.line([p[0], p[1] - 4, w + 3], [p[0] + a * .4, p[1] + m * .5, w + 2], [p[0] + a, p[1] + m + 1, 2]).form(d.brush([[p[0], p[1] - 6, w], [p[0] + a * .4, p[1] + m * .5, w * .9], [p[0] + a, p[1] + m, 1.4]]), { ink, cut: 'hair', base: 20, top: 26, bevel: 4, ang: 90 }); }
}

/** Both halves of a jacket from one set of points: s = 1 the left of the picture, -1 the right, mirrored at `mid`. Buttons, lapels and pockets that exist only once stay outside. */
export const half = (s: 1 | -1, mid = 518) => (p: readonly Pt[]): Pt[] => p.map(q => [s > 0 ? q[0] : 2 * mid - q[0], q[1], q[2] ?? 0]);
/** The bulge of something round and upright, such as the crown of a hat: for the `fn` of a form. */
export const barrel = (x: number, a: number, h: number) => (X: number) => h * Math.sqrt(Math.max(0, 1 - ((X - x) / a) ** 2));

/** The crown of a hat and its band. The band follows the bulge by itself; `rows` is the distance of plaits in straw. */
export function crown(d: Draw, o: readonly Pt[], f: { ink: string; cut?: Cut; h?: number; rows?: number; gloss?: number; band?: readonly Pt[]; bandInk?: string }) {
  const s = d.shape(o), x0 = d.flip ? d.w - s.b[2] : s.b[0], x1 = d.flip ? d.w - s.b[0] : s.b[2], up = barrel((x0 + x1) / 2, (x1 - x0) / 2 + 4, f.h ?? 84), mid = (x0 + x1) / 2, { rows } = f;
  d.form(s, { ink: f.ink, cut: f.cut ?? 'cloth', ...(f.gloss != null ? { gloss: f.gloss } : {}), base: 16, top: 30, bevel: 11, across: [[mid, s.b[1] - 30], [mid, s.b[3] + 30]], fn: (x, y) => up(x) + (rows ? Math.sin(y / rows * Math.PI * 2) * 1.7 : 0) }).region('hat', s);
  if (f.band) d.form(f.band, { ink: f.bandInk ?? f.ink, cut: 'cloth', base: 36, top: 41, bevel: 4, ang: 87, halo: 2, fn: up }).region('band', f.band); return d;
}
/** A brim seen from a little above. `dip` raises (or with a minus lowers) the front edge against the light. */
export function brim(d: Draw, x: number, y: number, a: number, b: number, f: { ink: string; cut?: Cut; tilt?: number; rows?: number; gloss?: number; dip?: number }) {
  const s = d.ell(x, y, a, b, f.tilt ?? 0), { dip = .5, rows } = f;
  return d.form(s, { ink: f.ink, cut: f.cut ?? 'cloth', ...(f.gloss != null ? { gloss: f.gloss } : {}), base: 60, top: 76, bevel: 11, halo: 3, fn: (X, Y) => (Y - y) * dip + (rows ? Math.sin(Math.hypot((X - x) / a, (Y - y) / b) * b / rows * Math.PI * 2) * 1.5 : 0), across: [[x, y - b * 1.2], [x + 2, y + b * 1.2]] }).region('hat', s);
}
/** The peak of a cap: a stiff tongue that throws the forehead into the dark. */
export function peak(d: Draw, o: readonly Pt[], ink: string, gloss = .7) { return d.form(o, { ink, cut: 'leather', gloss, base: 90, top: 116, bevel: 26, prof: 'dome', halo: 4, ang: 4 }).region('hat', o); }
/** Two flaps of a collar, as outlines that meet at the throat. */
export function collar(d: Draw, near: readonly Pt[], far: readonly Pt[], ink: string, o: { cut?: Cut; h?: number; stiff?: boolean } = {}) { const { h = 14, cut = 'cloth', stiff } = o; [near, far].forEach((p, i) => d.form(p, { ink, cut: stiff ? 'enamel' : cut, gloss: stiff ? .25 : 0, base: 50, top: 50 + h, bevel: stiff ? 5 : 10, ang: i ? 140 : 40, halo: 2 }).region('collar', p)); return d; }
/** One turn of a knitted muffler: a path with the width of the roll. Lay several over each other, the last one on top. */
export function muffler(d: Draw, path: readonly Pt[], ink: string, o: { base?: number; h?: number; stripe?: string; at?: readonly number[]; region?: string } = {}) {
  const s = d.limb(path), { base = 60, h = 40 } = o; if (!o.stripe) { knit(d, s, path, { ink, clay: d.clay().mass(s, h, .5, base), halo: 3.4 }); return d.region(o.region ?? 'scarf', s); }
  const l = trace(path, false, undefined, 8); knit(d, s, path, { ink, clay: d.clay().mass(s, h, .5, base), halo: 3.4 }); d.within(s, () => { for (const t of o.at ?? [.2, .5, .8]) { const i = Math.max(1, Math.min(l.length - 2, Math.round(t * (l.length - 1)))), p = l[i]!, q = l[i + 1]!, m = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, nx = -(q[1] - p[1]) / m, ny = (q[0] - p[0]) / m, w = p[2] * .6; d.stroke(o.stripe!, [p[0] - nx * w, p[1] - ny * w, 20], [p[0] + (q[0] - p[0]) / m * 8, p[1] + (q[1] - p[1]) / m * 8, 20], [p[0] + nx * w, p[1] + ny * w, 20]); } }); return d.region(o.region ?? 'scarf', s);
}
