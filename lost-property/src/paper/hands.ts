/**
 * Everybody's handwriting: a font plus habits. The same person always writes the same way, with whatever they write on;
 * no font is used by two people. Who they are is in the story bible; here is only how they write.
 */
import type { Box, C2D, Kit } from '../render/kit.ts';
import { cssFont, fontFile } from './fonts.ts';
import { impress, rgb, type Look, type Tool } from './ink.ts';
import type { Line, Style, Word } from './text.ts';

/** How somebody crosses out. */
export type Strike = 'line' | 'two' | 'zigzag' | 'loops' | 'hatch' | 'black';
export interface Hand {
  font: string; tool: Tool; ink: string;
  /** Size beside other hands, 1 = average. */
  size?: number;
  /** Extra slope in degrees, + leans forward. */
  slant?: number;
  /** Letters squeezed or drawn out, 1 = as the font has them. */
  wide?: number;
  /** px between letters, and the space between words, both at size 30. */
  track?: number; gap?: number;
  /** Thickness of the line, px at size 30, evened out between fonts. Default: pencil 2.3, copying pencil 2.2, fountain pen 2.1, steel nib 1.9. */
  line?: number;
  /** Lighter or heavier hand, and how much that changes along the way. */
  weight?: number; vary?: number;
  /** Bent letters and trembling, px at size 30. */
  wander?: number; shake?: number;
  /** Lines climb (+) or sink (−), degrees; words leave the line by up to so many px. */
  rise?: number; hop?: number;
  /** Letters stand singly and each a little differently (for hands that do not join). */
  loose?: number;
  press?: number; strike?: Strike; caps?: boolean;
  /** How far a dip of ink lasts, px. 0 for pencils and fountain pens. */
  dip?: number;
}

const BLUEBLACK = '#1d2843', BLACK = '#1b1a20', LEAD = '#3d3e45', SOFT = '#2f3036', HARD = '#565962', COPY = '#4c4668', VIOLET = '#432f72', BLUE = '#1f3f86', GREEN = '#1c4f3e', BROWN = '#43301c', PETROL = '#14505a';

export const HANDS = {
  // the office
  clerk: { font: 'nothing-you-could-do', tool: 'pencil', ink: LEAD, size: .95, wander: .5, hop: .5, press: .5, strike: 'line' },
  askew: { font: 'bad-script', tool: 'nib', ink: BLUEBLACK, size: .94, slant: -3, vary: .12, wander: .3, hop: .25, press: .3, dip: 1500, strike: 'line' },
  registry: { font: 'annie', tool: 'nib', ink: GREEN, size: .98, caps: true, track: 1.4, wander: .3, press: .4, dip: 1800, strike: 'black' },
  // people of the twelve
  tarrant: { font: 'ms-madi', tool: 'fountain', ink: PETROL, size: 1.08, wide: 1.06, wander: .5, hop: .8, rise: .7, press: .2, strike: 'loops' },
  vaughan: { font: 'architects-daughter', tool: 'pencil', ink: HARD, size: .92, line: 2, wide: .94, wander: .25, hop: .2, press: .7, strike: 'line' },
  alfie: { font: 'girl-next-door', tool: 'pencil', ink: SOFT, size: 1.16, wander: 1.7, shake: .5, hop: 2.4, loose: 1.1, rise: -.4, press: 1.1, vary: .25, strike: 'hatch' },
  zofia: { font: 'playwrite-pl', tool: 'fountain', ink: BLACK, size: .92, slant: 5, wide: .9, wander: .7, hop: .5, press: .25, strike: 'two' },
  dot: { font: 'reenie-beanie', tool: 'copying', ink: COPY, size: 1, slant: 6, wander: .8, hop: 1.4, rise: 1, press: .6, strike: 'zigzag' },
  nora: { font: 'cedarville', tool: 'nib', ink: BLUEBLACK, size: 1.02, gap: 5, wander: .6, hop: .6, press: .3, dip: 700, strike: 'line' },
  flood: { font: 'belle-aurore', tool: 'fountain', ink: BLACK, size: .98, slant: 8, wide: 1.05, wander: .6, rise: -.9, press: .2, strike: 'line' },
  pruett: { font: 'give-you-glory', tool: 'pencil', ink: SOFT, size: 1.08, wander: .8, shake: .25, hop: .8, gap: 2, loose: .5, press: 1, vary: .2, strike: 'two' },
  rook: { font: 'meddon', tool: 'nib', ink: BROWN, size: 1.02, wide: .86, wander: .9, shake: .25, hop: 1, rise: 1.3, press: .5, dip: 420, vary: .3, strike: 'loops' },
  tilda: { font: 'just-me-again', tool: 'pencil', ink: LEAD, size: 1.1, wander: .9, hop: 1.5, loose: .8, press: .8, strike: 'hatch' },
  pym: { font: 'petit-formal', tool: 'fountain', ink: BLACK, size: .88, line: 1.7, wide: .88, wander: .25, hop: .1, press: .1, strike: 'line' },
  // people of the small cases
  sidney: { font: 'marck-script', tool: 'pencil', ink: SOFT, size: 1.1, slant: 4, wander: .7, hop: 1, rise: 1.1, press: .8, strike: 'zigzag' },
  silas: { font: 'beth-ellen', tool: 'nib', ink: BLACK, size: 1.04, wide: .92, wander: .8, shake: .4, hop: .9, rise: -.5, press: .7, dip: 380, vary: .25, strike: 'black' },
  tom: { font: 'mynerve', tool: 'copying', ink: COPY, size: .98, slant: 3, wander: .7, hop: .7, press: .5, strike: 'line' },
  violet: { font: 'sacramento', tool: 'fountain', ink: VIOLET, size: 1.02, wander: .4, hop: .3, press: .15, strike: 'line' },
  ned: { font: 'playwrite-gb', tool: 'nib', ink: BLUEBLACK, size: 1, wander: 1, shake: .3, hop: 1.1, press: .5, dip: 460, vary: .25, strike: 'hatch' },
  stott: { font: 'bilbo', tool: 'nib', ink: BLACK, size: 1.04, wander: .35, hop: .2, track: .3, press: .35, dip: 900, strike: 'two' },
  lil: { font: 'square-peg', tool: 'copying', ink: COPY, size: .94, wander: .6, hop: .9, rise: -.7, press: .4, strike: 'line' },
  basil: { font: 'licorice', tool: 'fountain', ink: BLUE, size: .98, line: 1.8, wander: .5, hop: .5, press: .12, strike: 'zigzag' },
  ivy: { font: 'vujahday', tool: 'fountain', ink: VIOLET, size: 1, slant: 3, wander: .5, rise: .5, press: .3, strike: 'two' },
  rose: { font: 'swanky', tool: 'pencil', ink: LEAD, size: 1.12, wide: .96, wander: .8, hop: 1, loose: .5, press: .5, strike: 'loops' },
  enid: { font: 'playwrite-nl', tool: 'nib', ink: BLUEBLACK, size: 1, wide: .94, wander: .3, hop: .15, press: .35, dip: 1100, strike: 'line' },
  maud: { font: 'loved-by-the-king', tool: 'pencil', ink: SOFT, size: 1.3, wander: .5, hop: .4, press: .9, strike: 'line' },
  harry: { font: 'whisper', tool: 'fountain', ink: BLUE, size: 1.08, slant: 4, wander: .6, hop: .9, rise: 1.4, press: .2, strike: 'loops' },
  norman: { font: 'moon-dance', tool: 'nib', ink: BLUEBLACK, size: .92, slant: -9, wide: 1.16, track: .5, wander: .25, hop: .15, press: .2, dip: 1000, strike: 'line' },
  dora: { font: 'zeyada', tool: 'fountain', ink: PETROL, size: 1.06, wander: .7, hop: .9, press: .35, strike: 'two' },
  oriel: { font: 'saint-delafield', tool: 'nib', ink: BROWN, size: 1.24, wander: 1.4, shake: .55, hop: 3, rise: -1.2, press: .3, dip: 500, vary: .2, strike: 'line' },
  purvis: { font: 'rouge-script', tool: 'nib', ink: BLACK, size: .96, line: 1.7, slant: -4, wander: .15, hop: .05, press: .25, dip: 1600, strike: 'line' },
  frith: { font: 'waiting-sunrise', tool: 'pencil', ink: HARD, size: 1.08, line: 2, wander: .5, shake: .15, hop: .5, loose: .3, press: .4, strike: 'line' },
  clough: { font: 'hurricane', tool: 'fountain', ink: BLACK, size: 1.3, wander: .7, hop: .8, rise: 1.6, press: .6, strike: 'black' },
  // 1901
  edith: { font: 'playwrite-us', tool: 'pencil', ink: LEAD, size: 1.04, slant: -2, gap: 4, wander: .5, hop: .5, press: 1, strike: 'line' },
  thomas: { font: 'handlee', tool: 'pencil', ink: SOFT, size: .98, slant: -4, wander: .6, hop: .6, press: 1, strike: 'line' },
  lomas: { font: 'gwendolyn', tool: 'nib', ink: BROWN, size: 1.02, wander: .4, press: .3, dip: 700, strike: 'line' },
  dace: { font: 'parisienne', tool: 'nib', ink: BLUEBLACK, size: 1, wander: .4, press: .25, dip: 800, strike: 'line' },
  // for anybody
  post: { font: 'caramel', tool: 'copying', ink: COPY, size: 1.06, wander: .6, hop: .7, rise: .5, press: .7, strike: 'line' },
  doctor: { font: 'ruthie', tool: 'fountain', ink: BLACK, size: 1.05, slant: 6, wander: 1, hop: 1.2, rise: 1, press: .2, strike: 'zigzag' },
  constable: { font: 'sofia', tool: 'copying', ink: COPY, size: 1, wide: .96, track: .4, wander: .5, hop: .3, press: .8, strike: 'two' },
  housekeeper: { font: 'my-soul', tool: 'nib', ink: BLUEBLACK, size: 1, slant: -6, wide: 1.06, wander: .5, hop: .5, press: .3, dip: 600, strike: 'line' },
  editor: { font: 'over-the-rainbow', tool: 'pencil', ink: '#27457e', size: 1.24, line: 2, wander: .7, hop: 1, rise: .8, press: .7, strike: 'loops' },
} satisfies Record<string, Hand>;
export type HandName = keyof typeof HANDS;
export const hand = (id: string): Hand => { const h = (HANDS as Record<string, Hand>)[id]; if (!h) throw new Error(`nobody writes like "${id}"; see src/paper/hands.ts`); return h; };

const LINE: Record<Tool, number> = { pencil: 2.3, copying: 2.2, fountain: 2.1, nib: 1.9, type: 2, stamp: 2 };
/** Hands are evened out by the height of their small letters: at size 30 these are 12.6 px high, times the person's own size. */
export function handStyle(h: Hand, size: number, squeeze = 1): Style {
  const px = size * .42 * (h.size ?? 1) / fontFile(h.font).x, u = size / 30, wide = (h.wide ?? 1) * squeeze;
  return { font: h.font, px, track: (h.track ?? 0) * u, wide, space: size * .30 * (h.size ?? 1) + (h.gap ?? 0) * u };
}

export interface Pencil { strength?: number | undefined; press?: number | undefined; ink?: string | undefined; run?: number; along?: number; seed: number; rand: () => number }
/** Write one line. x, y is the start of the base line. Returns how far the pen has travelled. */
export function write(k: Kit, h: Hand, line: Line, x: number, y: number, size: number, o: Pencil): number {
  const u = size / 30, f = fontFile(h.font), r = o.rand, em = (h.size ?? 1) * size * .42 / f.x, figs = line.words.some(w => /[0-9¼½¾⅛⅜⅝⅞№]/.test(w.text)), up = (figs ? f.figUp : f.up) * em, dn = (figs ? f.figDown : f.down) * em, lean = Math.tan((h.slant ?? 0) * Math.PI / 180), rise = -(h.rise ?? 0) * Math.PI / 180 * Math.min(1, 420 / Math.max(1, line.w)) * (.7 + r() * .6);
  if (!line.words.length) return 0;
  const w0 = line.words[0]!, w1 = line.words[line.words.length - 1]!, spots = line.words.map(() => ({ dy: (r() - .5) * 2 * (h.hop ?? .4) * u, sc: 1 + (r() - .5) * .05, a: (r() - .5) * .012 * (h.hop ?? .4) }));
  const b: Box = [x + w0.x - 10 * u - Math.max(0, -lean) * up - up * .3, y - up - 8 * u - Math.abs(rise) * line.w, x + w1.x + w1.w + 10 * u + up * .35 + Math.abs(lean) * up, y + dn + 8 * u + Math.abs(rise) * line.w];
  const stem = f.stem * size * .42 * (h.size ?? 1) / f.x, pen = Math.max(0, (h.line ?? LINE[h.tool]) * ((o.strength ?? 1) < .15 ? .7 : 1) * u - stem), seed = o.seed + (r() * 200 | 0);
  /** Fractions are made of smaller figures: their line is thinner by nature and gets more help, up to nine tenths of the full line. */
  const fine = Math.max(pen > .05 ? pen * .6 : 0, .9 * (pen + stem) - .78 * stem);
  const paint = (c: C2D) => {
    c.lineJoin = c.lineCap = 'round'; c.textBaseline = 'alphabetic';
    line.words.forEach((w, i) => {
      const s = spots[i]!, st = w.st; c.save(); c.translate(x + w.x, y + s.dy + (w.x - w0.x + w.w / 2) * rise); c.rotate(s.a + rise); c.transform(st.wide * s.sc, 0, -lean, s.sc, 0, 0); c.font = cssFont(st.font, st.px); c.lineWidth = pen;
      const small = /[¼½¾⅛⅜⅝⅞№¹²³]/, put = (t: string, tx: number, ty: number) => { if (t.length > 1 && small.test(t)) { let done = ''; for (const ch of t) { put(ch, tx + c.measureText(done).width, ty); done += ch; } return; } c.fillText(t, tx, ty); const l = small.test(t) ? fine : pen; if (l > .05) { c.lineWidth = l; c.strokeText(t, tx, ty); } }, chars = [...w.text];
      if (h.loose || st.track) { let done = ''; for (const ch of chars) { const at = c.measureText(done + ch).width - c.measureText(ch).width + st.track / st.wide * [...done].length; if (h.loose) { const l = h.loose; c.save(); c.translate(at, (rnd(seed, i, done.length) - .5) * 1.9 * l * u); c.rotate((rnd(seed + 7, i, done.length) - .5) * .075 * l); const z = 1 + (rnd(seed + 13, i, done.length) - .5) * .11 * l; c.scale(z, z); put(ch, 0, 0); c.restore(); } else put(ch, at, 0); done += ch; } }
      else put(w.text, 0, 0);
      c.restore();
      const gy = (t: number) => y + s.dy + (w.x - w0.x + t * w.w) * rise, xh = size * .42 * (h.size ?? 1);
      if (w.under) { c.lineWidth = 1.5 * u + pen * .6; c.beginPath(); c.moveTo(x + w.x - 2 * u, gy(0) + 5 * u + r() * 1.5); c.quadraticCurveTo(x + w.x + w.w * .5, gy(.5) + (5 + r() * 3) * u, x + w.x + w.w + 3 * u, gy(1) + (4.5 + r() * 2) * u); c.stroke(); }
      if (w.struck) strike(c, h.strike ?? 'line', x + w.x, y + s.dy + (w.x - w0.x + w.w / 2) * rise, w.w, xh, u, 1.5 * u + pen * .5, r);
    });
  };
  const look: Look = { tool: h.tool, ink: rgb(o.ink ?? h.ink), strength: o.strength ?? 1, press: o.press ?? (h.press ?? .5) * .4, wander: (h.wander ?? .4) * u, wave: 15 * u, shake: (h.shake ?? .08) * u, weight: h.weight ?? 0, vary: h.vary ?? .14, seed, run: h.tool === 'pencil' ? 0 : o.run ?? 0, ...(h.dip ? { dip: h.dip * u } : {}), along: o.along ?? 0 };
  impress(k, b, paint, look); return w1.x + w1.w;
}
const rnd = (a: number, b: number, c: number) => { let t = Math.imul(a * 131 + b * 7919 + c * 104729 + 17, 2654435761) >>> 0; t ^= t >>> 15; t = Math.imul(t, 2246822519) >>> 0; return ((t ^ (t >>> 13)) >>> 0) / 4294967296; };

/** Cross something out. */
export function strike(c: C2D, how: Strike, x: number, y: number, w: number, xh: number, u: number, lw: number, r: () => number) {
  const m = y - xh * .48, j = (n: number) => (r() - .5) * n * u; c.lineWidth = lw; c.beginPath();
  if (how === 'line' || how === 'two') for (const d of how === 'line' ? [0] : [-.2, .22]) { c.moveTo(x - 4 * u + j(3), m + d * xh + j(3)); c.quadraticCurveTo(x + w * .5, m + d * xh + j(5), x + w + 5 * u + j(4), m + d * xh + j(4) - u); }
  else if (how === 'zigzag') { c.moveTo(x - 3 * u, m + xh * .4); for (let i = 0, n = Math.max(3, Math.round(w / (8 * u))); i <= n; i++) c.lineTo(x + w * (i + .5) / n + j(3), m + (i % 2 ? .45 : -.5) * xh + j(3)); }
  else if (how === 'loops') { c.moveTo(x - 3 * u, m); const n = Math.max(2, Math.round(w / (11 * u))); for (let i = 0; i < n; i++) { const a = x + w * i / n, b = w / n; c.bezierCurveTo(a + b * 1.5, m - xh * .95 + j(3), a + b * .1, m - xh * .9 + j(3), a + b * .55, m + xh * .1); c.bezierCurveTo(a + b * .75, m + xh * .65 + j(2), a + b * .9, m + xh * .3, a + b, m); } }
  else if (how === 'hatch') { for (let i = 0, n = Math.max(3, Math.round(w / (6 * u))); i < n; i++) { const a = x + w * (i + .2) / n; c.moveTo(a + j(2), m + xh * .75 + j(2)); c.lineTo(a + xh * .55 + j(3), m - xh * .75 + j(3)); } c.moveTo(x - 3 * u, m + j(3)); c.lineTo(x + w + 3 * u, m + j(3)); }
  else { c.lineWidth = xh * .55; for (const d of [-.32, .1, .45]) { c.moveTo(x - 1 * u + j(3), m + d * xh + j(2)); c.lineTo(x + w + j(5), m + d * xh + j(3)); } }
  c.stroke();
}
export type { Word };
