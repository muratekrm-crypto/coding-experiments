/** Case 2: the tag, a letter, a bag of peppermints, the shop's label in the coat. Words: strings/en/papers1.json. */
import { curve, P, poly, rect, rng, type Kit } from '../../render/kit.ts';
import type { Block, Doc } from '../../paper/index.ts';
import { tag, withTool } from '../../things/forms.ts';

/** His slip is in his own pencil. Here the same hand has a post-office pen, dips it often and leans on it. */
const PEN = withTool('pruett.pen', 'pruett', { tool: 'nib', ink: '#1d2843', dip: 520, line: 2.5, weight: .06, press: 1.1, vary: .26 });
const LEAD = 46, TOP = 84, END = { x: 313, y: TOP + 6 * LEAD - 4 };
/** Where the pen rested: one round blot, dried darker at the rim, and nothing after it. */
function blot(k: Kit) { const { x, y } = END, at = (f: number) => curve([[-6, -3], [-1, -6.5], [5, -5], [6.5, 1], [4, 5.5], [1, 9], [-2, 6], [-7, 3]].map(([a, b]): [number, number] => [x + a! * f, y + b! * f]), true); k.ink(at(1.25), 'rgba(29,40,67,.25)'); k.ink(at(1), '#2c3858'); k.ink(at(1), '#1d2843', 1.4); k.ink(P(`M${x + 1} ${y + 6}l3 6M${x - 6} ${y + 1}l-5 1.5`), '#2c3858', 1); k.swell(at(1), -.8, 6); }
/** It does not flow again at a larger text size: where the writing stops is part of the letter. */
const letter: Doc = {
  id: 'c02.letter', w: 640, h: 940, stock: 'letter', tint: '#e5e3d4', ruled: { from: TOP + 4, lead: LEAD, ink: '#8fa8b2' }, wear: [{ fold: 'thirds', depth: 1.2 }],
  body: [
    { key: 'c02.letter.day', x: 590, y: TOP, hand: PEN, size: 36, align: 'right' }, { key: 'c02.letter.dear', x: 48, y: TOP + LEAD, hand: PEN, size: 36 }, { key: 'c02.letter.p1', x: 48, y: TOP + 2 * LEAD, w: 480, hand: PEN, size: 36, lead: LEAD },
    { draw: blot, at: [END.x - 14, END.y - 14, 28, 28], id: 'blot', alt: 'c02.letter.blot' }, { draw: () => {}, at: [14, END.y + 26, 612, 592 - END.y], id: 'empty', alt: 'c02.letter.empty' }, { box: [14, 636, 612, 290], width: 0, id: 'empty.2' }, // the folds stay free
  ],
  back: [{ draw: () => {}, at: [14, 14, 612, 290], id: 'back', alt: 'c02.letter.back' }, { box: [14, 322, 612, 296], width: 0, id: 'back.2' }, { box: [14, 636, 612, 290], width: 0, id: 'back.3' }],
};

const GREEN = '#1b5a4c', GUTTER = '#b9b5a3';
/** A shop's paper bag: one colour, a pinked edge, the lower corners folded in. */
const mints: Doc = {
  id: 'c02.mints', w: 380, h: 520, stock: 'tissue', tint: '#e6e3d6', wear: [{ crumple: .45 }],
  body: [
    { draw: k => {
      const edge: [number, number][] = []; for (let i = 0; i <= 38; i++) edge.push([i * 10, i % 2 ? 4 : 15]); k.hole(poly([[-4, -4], ...edge, [384, -4]])); k.ink(poly(edge, false), '#a5a18e', 1.2);
      for (let i = 0; i < 24; i++) k.ink(P(`M${6 + i * 16} 70V476`), '#9dbab2', 5); k.ink(rect(36, 102, 308, 324), '#e6e3d6'); k.ink(P('M18 40V520M362 40V520'), GUTTER, 1.4); k.ink(P('M0 484L30 520M380 484L350 520M0 502H380'), GUTTER, 1.2);
      const r = rng(5); for (let i = 0; i < 9; i++) k.scratch(P(`M${20 + r() * 340} ${40 + r() * 60}l${(r() - .5) * 90} ${40 + r() * 60}`), 1, 5);
    } },
    { draw: () => {}, at: [0, 0, 380, 66], id: 'inside', alt: 'c02.mints.inside' }, { box: [36, 102, 308, 324], width: 0, id: 'print' }, { box: [42, 108, 296, 312], width: 3.4, ink: GREEN, oxford: true },
    ...([['maker', 166, 'formItalic', 34], ['name', 222, 'newsFat', 36], ['kind', 260, 'formCaps', 24], ['strong', 306, 'form', 22], ['price', 402, 'ticketBold', 24]] as const).map(([key, y, face, size]): Block => ({ key: `c02.mints.${key}`, id: key, x: 190, y, face, size, align: 'center', ink: GREEN, ...(key === 'strong' ? { lead: 26 } : {}) })),
  ],
};

/** Woven label inside the collar, sewn on by hand. */
const label: Doc = {
  id: 'c02.label', w: 420, h: 170, stock: 'card', tint: '#2a3140', round: 0,
  body: [
    { draw: k => { const b = rect(0, 0, 420, 170), r = rng(8); k.form(b, { ink: '#2a3140', cut: 'cloth', gloss: .1, base: 3, top: 5, bevel: 5 }); k.grain(b, 'canvas', .5); k.ink(rect(18, 18, 384, 134), '#c9a45a', 2.4); for (let i = 0; i < 21; i++) for (const y of [6, 163]) k.form(P(`M${8 + i * 19.6 + r() * 3} ${y + r() * 2}l${9 + r() * 2} ${r() * 2 - 1}`), { ink: '#8f97a0', cut: 'cloth', stroke: 2.8, base: 5, top: 7.5, bevel: 1.4 }); } },
    { key: 'c02.label.shop', x: 210, y: 78, face: 'formCaps', size: 30, align: 'center', track: .6, ink: '#d6b468' }, { key: 'c02.label.place', x: 38, y: 130, face: 'formItalic', size: 25, ink: '#d6b468' }, { key: 'c02.label.size', x: 382, y: 131, face: 'ticketBold', size: 30, align: 'right', ink: '#d6b468' },
  ],
};

export const PAPERS: Record<string, Doc> = { 'c02.coat.tag': tag('c02.coat'), 'c02.letter': letter, 'c02.mints': mints, 'c02.label': label };
