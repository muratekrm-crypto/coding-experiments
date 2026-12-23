/**
 * Bramble End, jam and honey. Fruit, leaf and blossom repeat round the jar like the paper on a bedroom wall, and in the
 * middle hangs an oval frame with the name, as if somebody had stuck it on by hand.
 * Inks: the fruit, the leaves, the ground of the wallpaper.
 */
import dm from '@fontsource/dm-serif-display/files/dm-serif-display-latin-400-normal.woff2?url';
import condensed from '@fontsource/barlow-condensed/files/barlow-condensed-latin-600-normal.woff2?url';
import type { Ink } from '../../data/types';
import { column, smallMarks } from '../layout';
import type { Press } from '../press';
import { box, brush, circle, ellipse, svg } from '../shape';
import { face } from '../type';
import type { Label, LabelBrand } from '../types';

const SERIF = face('DM Serif Display', dm);
const PLAIN = face('Barlow Condensed', condensed);

export interface BrambleEndLabel extends Label {
  inks: readonly [fruit: Ink, leaf: Ink, ground: Ink];
  fruit: keyof typeof fruits;
  lines: readonly [string, string];
}


/** Each about 20 high around the origin, its stalk at the top. */
const fruits = {
  plum(press: Press, fruit: Ink, shine: Ink) {
    press.fill(fruit, svg('M0 -9 C-9 -11 -12 -3 -11 3 C-10 9 -5 12 0 12 C6 12 11 8 11 1 C11 -7 6 -11 0 -9 Z'));
    press.stroke(shine, svg('M1 -8.6 C5.4 -4 5.8 4 2.6 11'), 0.9);
    press.fill(shine, svg('M-8 0 C-8 -4.6 -5.6 -7 -3 -6.6 C-1.8 -6 -2.6 -5 -3.6 -4.4 C-5.2 -3.4 -5.6 -1.8 -5.8 0.2 C-6 1.8 -8 1.6 -8 0 Z'));
  },
};

export const brand: LabelBrand<BrambleEndLabel> = {
  id: 'bramble_end',
  faces: [SERIF, PLAIN],
  draw(press, { product, label, maker }) {
    const { area, paper } = press;
    const [fruit, leaf, ground] = label.inks;
    const { read, w, h } = area;
    press.flood(ground);
    wallpaper(press, label.inks, paper, label.fruit);
    for (const y of [0, h - 3.4]) press.fill(leaf, box(0, y, w, 3.4));
    for (const y of [4.6, h - 5.4]) press.fill(leaf, box(0, y, w, 0.8));

    const [x, y] = [w / 2, h / 2];
    const [rx, ry] = [read.w / 2 + 3.2, h / 2 - 7.4];
    press.fill(leaf, ellipse(x, y, rx + 1.8, ry + 1.8));
    press.fill(paper, ellipse(x, y, rx, ry));
    press.stroke(fruit, ellipse(x, y, rx - 2.6, ry - 2.6), 0.9);
    // The maker follows the upper edge of the frame.
    press.text(leaf, maker, { face: SERIF, size: 9.6, width: 54, x, y: y - 16.6, align: 'middle', role: 'brand' });
    label.lines.forEach((line, i) => press.text(fruit, line, { face: SERIF, size: 27.4, x, y: y + 6.4 + i * 21.4, align: 'middle', track: -0.012, role: 'name' }));
    // One fruit has come out of the wallpaper and sits on the frame.
    press.move({ x, y: y - ry + 6.4 }, () => {
      for (const turn of [0.35, Math.PI - 0.35]) press.move({ y: -4, turn, scale: [0.72, turn > 1 ? -0.72 : 0.72] }, () => leafOf(press, leaf, paper));
      press.stroke(paper, circle(0, 0.6, 6.6), 1.6);
      press.move({ scale: 0.6 }, () => fruits[label.fruit](press, fruit, paper));
    });

    const [before, after] = area.quiet;
    if (!before || !after) return;
    for (const side of [before, after]) {
      press.fill(leaf, box(side.x - 2.4, 9.6, side.w + 4.8, h - 19.2, 4));
      press.fill(paper, box(side.x - 1.4, 10.6, side.w + 2.8, h - 21.2, 3));
    }
    const type = { face: PLAIN, size: 6, leading: 1.08, gap: 0.5 };
    const inner = (side: typeof before) => ({ x: side.x + 2.2, y: 14.6, w: side.w - 4.4, h: h - 29.2 });
    press.text(fruit, product.size, { face: SERIF, size: 13, x: inner(after).x, y: 23.6 });
    column(press, leaf, { ...inner(after), y: 28.4 }, [label.contents, label.use], type);
    column(press, leaf, inner(before), [label.aside], { ...type, size: 6.6 });
    smallMarks(press, leaf, inner(before).x, h - 31, 9, product.id);
    column(press, leaf, inner(before), [`${maker}, up the hill from Ternsea. ${label.number}`], { ...type, size: 4, foot: true });
  },
  carton: {
    inks: ({ inks: [fruit, leaf] }) => [fruit, leaf],
    face: SERIF,
    name: ({ lines }) => lines,
    sign: (press, ink, maker) => press.text(ink, maker, { face: SERIF, size: 46, width: 182, x: 0, y: 0, role: 'brand' }),
    picture(press, { label }) {
      const [fruit, leaf] = press.inks as [Ink, Ink];
      press.stroke(fruit, ellipse(0, 0, 47, 47), 3);
      press.stroke(leaf, ellipse(0, 0, 41, 41), 1.4);
      press.move({ y: 4, scale: 1.72 }, () => sprig(press, fruit, leaf, press.paper, label.fruit));
    },
  },
};

/** Two fruit under three leaves. About 40 × 40. */
function sprig(press: Press, fruit: Ink, leaf: Ink, shine: Ink, kind: BrambleEndLabel['fruit']): void {
  press.stroke(leaf, svg('M-8 -1 C-7 -8 -3 -12 1 -16 M9 2 C8 -6 5 -12 1 -16 M1 -16 C1.6 -18 2.4 -20 4 -22'), 1.3);
  for (const [x, y, turn, scale] of [[1, -16, 2.75, 0.85], [2, -16, 0.2, 0.95], [1, -17, -1.05, 0.62]] as const) press.move({ x, y, turn, scale }, () => leafOf(press, leaf, shine));
  press.move({ x: -8, y: 6, turn: 0.12, scale: 0.86 }, () => fruits[kind](press, fruit, shine));
  press.move({ x: 10, y: 9, turn: -0.12, scale: 0.86 }, () => fruits[kind](press, fruit, shine));
}

/** Points to the right, 20 long. */
function leafOf(press: Press, ink: Ink, vein: Ink): void {
  press.fill(ink, svg('M0 0 C4 -8 14 -9 21 -3 C15 4 6 5 0 0 Z'));
  press.fill(vein, brush([[2.4, -0.4], [9, -2.2], [16, -2.6]], (t) => 0.55 * (1 - t) + 0.12));
}

/** Half a drop lower in every second column, and mirrored there: that is all a wallpaper knows. */
function wallpaper(press: Press, [fruit, leaf, ground]: BrambleEndLabel['inks'], paper: Ink, kind: BrambleEndLabel['fruit']): void {
  const { w, h } = press.area;
  const columns = 14;
  const wide = w / columns;
  const high = 27;
  for (let i = -1; i <= columns; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    const x = (i + 0.5) * wide;
    // One stem climbs through each column.
    press.stroke(leaf, stem(x, h, side * 3.4, high), 0.9);
    for (let k = -1; k < 5; k++) {
      press.move({ x, y: k * high + (side > 0 ? 4 : 4 + high / 2), scale: [side, 1] }, () => {
        press.move({ x: 2, y: 9, turn: -0.75, scale: 0.6 }, () => leafOf(press, leaf, ground));
        press.move({ x: -2, y: 13, turn: Math.PI + 0.75, scale: [0.6, -0.6] }, () => leafOf(press, leaf, ground));
        press.move({ x: -3.4, y: -1, turn: 0.25, scale: 0.68 }, () => fruits[kind](press, fruit, paper));
        press.move({ x: 7, y: -4.6, scale: 0.86 }, () => blossom(press, paper, fruit));
      });
    }
  }
}

function stem(x: number, h: number, swing: number, high: number): Path2D {
  let line = `M${x} -10`;
  for (let y = -10; y < h + 10; y += high) line += ` C${x + swing} ${y + high * 0.25} ${x + swing} ${y + high * 0.25} ${x} ${y + high / 2} S${x - swing} ${y + high * 0.75} ${x} ${y + high}`;
  return svg(line);
}

function blossom(press: Press, petal: Ink, eye: Ink): void {
  for (let i = 0; i < 5; i++) press.move({ turn: (i / 5) * Math.PI * 2 }, () => press.fill(petal, ellipse(0, -3.1, 2.1, 2.7)));
  press.fill(eye, circle(0, 0, 1.35));
}
