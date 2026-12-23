/** Parts of a face. Each is a beginning for one person's own, not a set of masks to choose from. */
import { rng, type Cut } from '../render/kit.ts';
import { Clay, Draw, U, trace, type Outline, type Pt } from './draw.ts';

export interface Eye {
  x: number; y: number;
  /** Half the width, height of the opening above and below the line between the corners. */
  w: number; up: number; dn: number;
  /** Where the iris stands: -1..1 across and down. */
  look?: [number, number];
  /** 1 as given, 0 shut, more than 1 wide open. */
  open?: number;
  /** Radius of the iris, its ink if it is not simply black. */
  r?: number; iris?: string;
  /** How much higher the outer corner stands than the inner one, units. The outer corner is on the left for the near eye, on the right for the far one. */
  slant?: number;
  /** Weight of the upper lid line; how far above it the fold runs (0: none); how much of a bag below. */
  lid?: number; fold?: number; bag?: number;
  white?: string;
}
/** An eye: ball, lids with thickness, iris that is cut by the lids. Shut it is one falling line, whatever it was before. */
export function eye(d: Draw, e: Eye) {
  const { x, y, w, r = 10, lid = 7, fold = 9, bag = 1, slant = 0 } = e, o = Math.max(0, e.open ?? 1), [lx, ly] = e.look ?? [0, 0], up = e.up * o, dn = e.dn * (o < 1 ? 1 : (1 + o) / 2);
  const L: Pt = [x - w, y - slant / 2 + 1, 1], R: Pt = [x + w, y + slant / 2, 1], top: Pt[] = [[x - w * .45, y - up * .86 - slant * .2], [x + w * .1, y - up], [x + w * .6, y - up * .7 + slant * .25]], low: Pt[] = [[x + w * .5, y + dn * .85 + slant * .2], [x - w * .05, y + dn], [x - w * .55, y + dn * .7 - slant * .2]];
  const shut = o < .12, line: Pt[] = shut ? [L, [x - w * .5, y + e.dn * .75], [x + w * .1, y + e.dn], [x + w * .6, y + e.dn * .65], R] : [L, ...top, R];
  if (!shut) {
    const ball: Pt[] = [L, ...top, R, ...low]; d.form(ball, { ink: e.white ?? '#efe4ca', cut: 'enamel', gloss: 0, base: 0, top: 9, bevel: w * .7, mode: 'over', ang: 20 }).white(ball, .55);
    d.within(ball, () => {
      const ix = x + lx * (w - r * .8), iy = y - e.up * .3 + ly * (e.up + dn) * .32; d.black(d.ell(ix, iy, r + (e.iris ? 1.6 : 0)));
      if (e.iris) { const c = d.k.key; c.fillStyle = '#000'; c.fill(d.ell(ix, iy, r - .6).p); d.ink(d.ell(ix, iy, r), e.iris).black(d.ell(ix, iy, r * .52)); }
      d.line([x - w, y - slant / 2 - 1, 2], ...top.map(p => [p[0], p[1] + 1, lid * 1.3] as Pt), [x + w, y + slant / 2 - 1, 2]); // the shadow of the lid on the ball
      d.white(d.ell(ix + r * .34, Math.max(iy - r * .3, y - up + lid * .9), Math.max(1.9, r * .24)));
    });
    if (bag) d.line([x - w * .75, y + dn * .8 + 3, .6], [x - w * .1, y + dn + 3.5, 1.4 + bag], [x + w * .7, y + dn * .7 + 3, .6]);
  }
  d.line(...line.map((p, i) => [p[0] + (i === 0 ? -3 : i === line.length - 1 ? 2 : 0), p[1] - (shut ? 0 : lid * .3), [.42, 1, 1.12, .9, .3][i]! * lid] as Pt));
  if (fold) { const f = shut ? e.up * .75 : up + fold; d.line([x - w * .9, y - f * .62 - slant / 2, .5], [x - w * .1, y - f, 2.4], [x + w * .85, y - f * .55 + slant / 2, .5]); }
}

/** The hollow and the ball of an eye in the clay, before the skin is cut. */
export const socket = (c: Clay, x: number, y: number, w: number, deep = 16, ball = 12) => c.ball(x, y - 4, w * 1.9, w * 1.15, -deep).ball(x, y, w * 1.15, w * .75, ball, 1);

export interface Nose {
  /** From between the eyes over the bridge to the tip, as [x, y, height over the cheek]. */
  ridge: readonly Pt[];
  /** Middle of the near wing and its size; how far the side of the nose runs out into the cheek. */
  wing: readonly [x: number, y: number, r: number]; side: number;
  /** Size of the ball at the tip and how much it stands out. */
  ball: number; tip?: number;
  /** Where the underside meets the lip. */
  base: Pt;
  /** Weight of the black strokes. */
  ink?: number;
}
/** A nose with a ridge, a side in the shade, a ball, a wing and an underside. Puts the clay in place and gives back what cuts the black afterwards. */
export function nose(d: Draw, c: Clay, n: Nose) {
  const T = n.ridge[n.ridge.length - 1]!, M = n.ridge[n.ridge.length - 2]!, [wx, wy, wr] = n.wing, r = n.ball, k = n.ink ?? 1, [bx, by] = n.base;
  c.ridge(n.ridge, r * .55, n.side, .8, 1.5).ball(T[0], T[1], r * 1.15, r, n.tip ?? r * .5, 1.4).ball(wx, wy, wr * 1.2, wr, wr * .8, 1.2);
  c.ball((wx + bx) / 2 + 4, by - 9, (T[0] - wx) * .42, 11, -6, 2); // its lower rim lies under the black of the nostril, or it stands there as a dash
  return () => {
    const q = Math.hypot(T[0] - M[0], T[1] - M[1]) || 1, ux = (T[0] - M[0]) / q, uy = (T[1] - M[1]) / q, o = r * .62; // the far side of the bridge
    d.line([M[0] + uy * o * .7, M[1] - ux * o * .7, .5], [T[0] + uy * o - ux * r * .5, T[1] - ux * o - uy * r * .5, 3.4 * k], [T[0] + r * .98, T[1] + r * .1, 5.4 * k], [T[0] + r * .62, T[1] + r * .82, 5.2 * k], [bx + r * .25, by, 2 * k]);
    d.line([wx + wr * .5, by - 2, 2 * k], [(wx + bx) / 2 + wr * .5, by + 1, 7.5 * k], [bx, by - 1, 2 * k]);
    d.line([wx - wr * .1, by, 2 * k], [wx - wr * .98, wy + wr * .2, 5.2 * k], [wx - wr * .55, wy - wr * .95, .6]);
  };
}

/** Strokes between two guide lines, the way hair falls: each a little different, all of one family. The guides may be of any length. */
export function locks(d: Draw, a: readonly Pt[], b: readonly Pt[], n: number, w = 3, o: { white?: boolean; seed?: number; from?: number; to?: number } = {}) {
  const A = trace(a, false, undefined, 6), B = trace(b, false, undefined, 6), r = rng(o.seed ?? 7), at = (l: ReturnType<typeof trace>, t: number) => { const f = Math.max(0, Math.min(.9999, t)) * (l.length - 1), i = f | 0, u = f - i; return [l[i]![0] * (1 - u) + l[i + 1]![0] * u, l[i]![1] * (1 - u) + l[i + 1]![1] * u] as const; };
  for (let i = 0; i < n; i++) { const m = (i + .5 + (r() - .5) * .7) / n, t0 = (o.from ?? 0) + r() * .16, t1 = (o.to ?? 1) - r() * .22, p: Pt[] = []; for (let j = 0; j <= 5; j++) { const t = t0 + (t1 - t0) * j / 5, u = at(A, t), v = at(B, t); p.push([u[0] + (v[0] - u[0]) * m, u[1] + (v[1] - u[1]) * m, Math.max(.4, w * (.65 + r() * .7) * Math.sin(Math.PI * (.08 + .84 * j / 5)))]); } if (o.white) d.cut(...p); else d.line(...p); }
}

/** Spectacles: two rims, the bridge, the arm to the ear. Rims as [x, y, half width, half height]. */
export function spectacles(d: Draw, o: { rims: readonly (readonly [number, number, number, number])[]; arm?: readonly Pt[]; ink: string; base?: number; glint?: boolean; w?: number }) {
  const { base = 100, ink, w = 6 } = o, wire = (s: Outline) => { d.k.line(d.shape(s, false), w + 3.4); d.k.form(d.shape(s, false), { ink, cut: 'metal', stroke: w, base: base * U, top: (base + 12) * U, bevel: w / 2, gloss: .8 }); };
  const [a, b] = o.rims as [readonly [number, number, number, number], readonly [number, number, number, number]]; if (o.arm) wire(o.arm);
  wire([[a[0] + a[2], a[1] - 8], [(a[0] + a[2] + b[0] - b[2]) / 2, Math.min(a[1], b[1]) - 20], [b[0] - b[2], b[1] - 8]]); for (const r of [a, b]) wire(d.ell(r[0], r[1], r[2], r[3]));
  if (o.glint !== false) for (const r of [a, b]) d.cut([r[0] - r[2] * .62, r[1] - r[3] * .2, .6], [r[0] - r[2] * .4, r[1] - r[3] * .56, 4], [r[0] - r[2] * .05, r[1] - r[3] * .74, .6]);
}

/** Hair wound to a bun: strands that turn inwards, with one deep groove between them. A cut that hardly follows the relief, or it looks like a target. */
export function bun(d: Draw, x: number, y: number, a: number, b: number, o: { ink: string; h?: number; turns?: number; halo?: number }) {
  const s = d.ell(x, y, a, b), cx = x - a * .16, cy = y + b * .14, w = Math.max(a, b) / (o.turns ?? 4.5);
  d.form(s, { ink: o.ink, cut: 'air', gloss: .2, base: 6, top: o.h ?? 30, bevel: b * .9, prof: 'dome', halo: o.halo ?? 3, round: [cx, cy], arms: 5, fn: (px, py, t) => Math.sin(Math.hypot(px - cx, py - cy) / w * Math.PI * 2 - Math.atan2(py - cy, px - cx) * (d.flip ? -1 : 1)) * 3.4 * t }).region('bun', s);
}

// ───────────────────────────────────────────────────────────── heads to begin with

/** Head shapes, three quarters from the front, -1..1 both ways: the outline of the face, and the edge between its front and its side for Clay.break. */
const SKULLS = {
  egg: [[-1, -.39], [-.99, -.68], [-.68, -.9], [-.14, -1], [.46, -.94], [.88, -.74], [.95, -.47], [.9, -.3], [1, -.11], [.99, .07], [.9, .28], [.76, .63], [.45, .9], [.06, 1], [-.34, .93], [-.68, .7], [-.9, .37], [-1, -.05], [-.44, -.89], [-.47, -.39], [-.66, .03], [-.44, .53], [0, 1]],
  block: [[-.69, -.68], [-.45, -.89], [0, -1], [.49, -.92], [.68, -.68], [.73, -.45], [.69, -.3], [.83, -.05], [.96, .31], [1, .6], [.89, .87], [.38, 1], [-.28, .98], [-.8, .87], [-1, .56], [-.99, .14], [-.86, -.32], [-.34, -.75], [-.34, -.32], [-.52, .05], [-.56, .48], [-.12, .98]],
  ball: [[-.57, -.67], [-.24, -.91], [.28, -1], [.7, -.87], [.85, -.58], [.86, -.35], [.98, -.06], [1, .28], [.88, .63], [.59, .89], [.07, 1], [-.47, .92], [-.84, .61], [-1, .2], [-.93, -.29], [-.34, -.84], [-.34, -.37], [-.53, .06], [-.45, .48], [0, 1]],
  wedge: [[-.92, -.55], [-.7, -.88], [-.1, -1], [.55, -.95], [.92, -.72], [1, -.42], [.93, -.26], [.98, -.05], [.88, .2], [.66, .55], [.46, .86], [.2, 1], [-.08, .97], [-.38, .76], [-.7, .36], [-.92, -.02], [-1, -.3], [-.4, -.88], [-.44, -.35], [-.58, 0], [-.26, .5], [.04, .97]],
  loaf: [[-.95, -.5], [-.8, -.9], [-.2, -1], [.5, -.98], [.86, -.8], [.92, -.42], [.86, -.26], [.97, 0], [1, .4], [.9, .78], [.55, .96], [0, 1], [-.6, .96], [-.92, .74], [-1, .3], [-1, -.1], [-.42, -.88], [-.44, -.36], [-.6, .04], [-.56, .5], [-.1, 1]],
  oval: [[-.96, -.4], [-.82, -.78], [-.4, -.97], [.1, -1], [.56, -.9], [.86, -.66], [.93, -.4], [.87, -.24], [.98, -.04], [1, .2], [.93, .48], [.74, .78], [.4, .97], [0, 1], [-.42, .92], [-.74, .66], [-.93, .28], [-1, -.06], [-.44, -.86], [-.46, -.36], [-.64, .06], [-.46, .56], [0, 1]],
  pear: [[-.6, -.7], [-.4, -.92], [0, -1], [.4, -.94], [.62, -.7], [.66, -.42], [.62, -.28], [.8, 0], [.98, .36], [1, .66], [.84, .9], [.4, 1], [-.3, 1], [-.8, .9], [-1, .6], [-.94, .2], [-.72, -.25], [-.22, -.86], [-.24, -.36], [-.46, .08], [-.56, .56], [-.1, 1]],
} satisfies Record<string, [number, number][]>;
export type Skull = keyof typeof SKULLS;
/** Outline and edge of a head round x, y with half the width `a` and half the height `b`. A thin triangle is a wedge with a small `a`. Take the points, then pull at them: no two heads may be the same. */
export function skull(kind: Skull, x: number, y: number, a: number, b: number): { face: Pt[]; edge: Pt[] } { const p = SKULLS[kind].map(([u, v]) => [x + u * a, y + v * b] as Pt); return { face: p.slice(0, -5), edge: p.slice(-5) }; }

/** An ear on the near side: x, y is its middle. `cup` how deep it is, `out` how far it stands off. */
export function ear(d: Draw, e: { x: number; y: number; w: number; h: number; ink: string; cup?: number; out?: number }) {
  const { x, y, w, h, cup = 16, out = 0 } = e, o: Pt[] = [[x + w * .95, y - h * .52], [x + w * .1, y - h * .98], [x - w * (.9 + out), y - h * .6], [x - w * (.85 + out * .6), y + h * .2], [x - w * .1, y + h * .96], [x + w * .8, y + h * .8]];
  d.form(o, { ink: e.ink, cut: 'skin', ang: 60, base: 30, top: 54, bevel: w * .45, halo: 2, fn: (px, py) => -cup * Math.max(0, 1 - ((px - x) / (w * .5)) ** 2 - ((py - y) / (h * .52)) ** 2) }).region('ears', o);
  d.line([x + w * .4, y - h * .5, 1], [x - w * .36, y - h * .64, 3.4], [x - w * .5, y - h * .2, 2.6], [x - w * .02, y + h * .14, 4.6], [x + w * .04, y + h * .5, 1]); return d;
}

/** A mass of hair in one direction, with deeper strands and ends that stand out of the outline: beard, whiskers, moustache, brush, bushy brow. The strands run from line a to line b on both sides of the mass. */
export function tuft(d: Draw, o: readonly Pt[], a: readonly Pt[], b: readonly Pt[], f: { ink: string; h?: number; base?: number; n?: number; w?: number; ends?: number; cut?: Cut; halo?: number; seed?: number }) {
  const { h = 46, base = 40, n = 9, w = 3.4, ends = 0, seed = 5 } = f, mid = a.length === b.length ? a.map((p, i) => [(p[0] + b[i]![0]) / 2, (p[1] + b[i]![1]) / 2] as Pt) : a, r = rng(seed);
  if (ends) { // ragged where the hair ends
    const A = trace(a), B = trace(b), e = A[A.length - 1]!, g = B[B.length - 1]!, e0 = A[Math.max(0, A.length - 8)]!, g0 = B[Math.max(0, B.length - 8)]!, k = Math.max(4, Math.round(Math.hypot(g[0] - e[0], g[1] - e[1]) / 13));
    for (let i = 0; i <= k; i++) { const t = i / k, x = e[0] + (g[0] - e[0]) * t, y = e[1] + (g[1] - e[1]) * t, u = e[0] - e0[0] + (g[0] - g0[0] - e[0] + e0[0]) * t, v = e[1] - e0[1] + (g[1] - g0[1] - e[1] + e0[1]) * t, m = Math.hypot(u, v) || 1, l = ends * (.5 + r()), s = (r() - .5) * .5; d.form(d.brush([[x - u / m * 24, y - v / m * 24, 15], [x + u / m * l * .4, y + v / m * l * .4, 9], [x + (u / m - v / m * s) * l, y + (v / m + u / m * s) * l, 1]]), { ink: f.ink, cut: f.cut ?? 'hair', base, top: base + 8, bevel: 5, halo: f.halo ?? 2 }); }
  }
  d.form(o, { ink: f.ink, cut: f.cut ?? 'hair', bevel: Math.min(16, h * .4), halo: f.halo ?? 2.4, clay: d.clay().mass(o, h, .5, base), along: mid }); d.within(o, () => { locks(d, a, b, n, w, { seed }); }); return d;
}
/** A moustache under a nose at x, y: two wings with a parting. `droop` lets the ends hang (positive) or turns them up, `brush` cuts them off short and straight. */
export function moustache(d: Draw, m: { x: number; y: number; w: number; h: number; ink: string; droop?: number; brush?: boolean; n?: number }) {
  const { x, y, w, h, droop = 0, n = 6 } = m, all: Pt[] = [];
  for (const [s, l] of [[-1, w * 1.12], [1, w * .82]] as const) { // the far wing is shorter
    const P = (u: number, v: number, c = 0): Pt => [x + s * u * l, y + v * h, c]; if (m.brush) { const o = [P(-.04, -.4), P(.5, -.5), P(1, -.1), P(1.04, .7, 1), P(.5, .86), P(-.04, .8, 1)]; tuft(d, o, [P(0, -.5), P(.02, .9)], [P(.86, -.4), P(1.06, .8)], { ink: m.ink, h: 24, base: 60, n: n + 3, ends: h * .3, seed: 5 + s }); all.push(...o); continue; }
    const o = [P(-.03, -.32), P(.34, -.5), P(.74, -.16 + droop * .3), P(1.08, .06 + droop, 1), P(.7, .52 + droop * .6), P(.3, .62), P(-.03, .4)]; tuft(d, o, [P(0, -.3), P(.4, -.4), P(1.05, droop)], [P(0, .4), P(.4, .6), P(1.05, .1 + droop)], { ink: m.ink, h: 26, base: 60, n, ends: h * .35, seed: 5 + s }); all.push(...o);
  }
  return d.region('moustache', d.ell(x + w * -.12, y + h * (.15 + droop * .3), w, h * (.7 + Math.abs(droop) * .4)));
}
/** An open mouth: black, and in it whatever is seen of teeth and tongue, cut off by the lips. */
export function gape(d: Draw, hole: readonly Pt[], o: { teeth?: Outline; gaps?: readonly number[]; tongue?: Outline; tooth?: string; skin?: string } = {}) {
  const s = d.shape(hole); d.black(s).within(s, () => {
    if (o.teeth) { const t = d.shape(o.teeth); d.form(t, { ink: o.tooth ?? '#ece2ca', cut: 'enamel', gloss: .3, base: 40, top: 50, bevel: 12, ang: 0 }).white(t, .35); const [, y0, , y1] = t.b; for (const x of o.gaps ?? []) d.line([x, y0 - 8, 2], [x + 1, y1 + 8, 3]); }
    if (o.tongue) d.form(o.tongue, { ink: o.skin ?? '#a4745a', cut: 'skin', base: 20, top: 40, bevel: 18 });
  }); return d.line(...hole.slice(0, Math.ceil(hole.length / 2)).map((p, i, l) => [p[0], p[1] - 1, i && i < l.length - 1 ? 5 : 7] as Pt));
}
