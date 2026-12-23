/**
 * Tidewell, tinned fish. Rows of waves cut in lino, in the colour of what the fish lies in: oil, tomato, water.
 * One fish crosses them and is its own name. The lid is the face.
 * Inks: navy, the light and the strong colour of the waves.
 */
import anton from '@fontsource/anton/files/anton-latin-400-normal.woff2?url';
import condensed from '@fontsource/barlow-condensed/files/barlow-condensed-latin-600-normal.woff2?url';
import type { Ink } from '../../data/types';
import { column, smallMarks } from '../layout';
import { fish, scales, type FishKind } from '../pictures/fish';
import { waves } from '../pictures/land';
import type { Press } from '../press';
import { between, box } from '../shape';
import { face } from '../type';
import type { Label, LabelBrand } from '../types';

const TALL = face('Anton', anton);
const PLAIN = face('Barlow Condensed', condensed);

export interface TidewellLabel extends Label {
  inks: readonly [navy: Ink, light: Ink, strong: Ink];
  fish: FishKind;
  word: string;
  after: string;
}


/** The name stands between these; the fish is 100 long. */
const words: Record<FishKind, readonly [from: number, to: number]> = { sardine: [7, 79], mackerel: [8, 79], tuna: [12, 78] };

export const brand: LabelBrand<TidewellLabel> = {
  id: 'tidewell',
  faces: [TALL, PLAIN],
  draw(press, { product, label, maker }) {
    const [navy, light, strong] = label.inks;
    const { w, h } = press.area;
    const row = { from: 0, to: w, floor: h, long: 44 };
    waves(press, strong, press.paper, { ...row, y: 33, shift: 4 });
    waves(press, light, press.paper, { ...row, y: 47, shift: 26 });
    waves(press, strong, press.paper, { ...row, y: 61, shift: 10 });
    press.move({ x: 11, y: 58, turn: -0.17, scale: 1.16 }, () => named(press, label));
    waves(press, light, press.paper, { ...row, y: 77.4, shift: 38, cuts: false });
    press.text(navy, maker, { face: TALL, size: 13.5, width: 58, x: 14, y: 17.6, role: 'brand' });
    press.text(navy, label.after, { face: TALL, size: 12.5, x: 125, y: 86.4, align: 'right', role: 'more' });
    const small = { face: PLAIN, size: 3.8, leading: 1 };
    smallMarks(press, navy, 72, 7.2, 6.4, product.id);
    press.text(navy, product.size, { face: TALL, size: 7, x: 118, y: 13.6, align: 'right' });
    press.text(navy, label.use, { ...small, x: 118, y: 18.4, align: 'right' });
    column(press, navy, { x: 13.5, y: 0, w: 70, h: 87.8 }, [label.aside, label.contents, `${maker}, East Mole, Ternsea. ${label.number}`], { ...small, foot: true });
  },
  carton: {
    inks: ({ inks: [navy, , strong] }) => [navy, strong],
    face: TALL,
    name: ({ word, after }) => [word, after],
    sign: (press, ink, maker) => press.text(ink, maker, { face: TALL, size: 36, width: 186, x: 0, y: 0, role: 'brand' }),
    picture(press, { label }) {
      const [navy, strong] = press.inks as [Ink, Ink];
      const row = { from: -50, to: 50, floor: 50, long: 40 };
      press.inside(box(-50, -50, 100, 100), () => {
        waves(press, strong, press.paper, { ...row, y: -14, shift: 8 });
        waves(press, strong, press.paper, { ...row, y: 4, shift: 28 });
        waves(press, strong, press.paper, { ...row, y: 22, shift: 14 });
      });
      press.move({ x: -40, y: 12, turn: -0.3, scale: 0.9 }, () =>
        fish(press, { main: navy, light: press.paper }, label.fish, (outline) => label.fish !== 'mackerel' && scales(press, press.paper, outline)),
      );
    },
  },
};

/** The fish that is its own name. */
function named(press: Press, { fish: kind, word, inks: [navy] }: TidewellLabel): void {
  const [from, to] = words[kind];
  fish(press, { main: navy, light: press.paper }, kind, ({ back, belly }) => {
    if (kind === 'tuna') return chunks(press, navy, word, from, to, back, belly);
    // The mackerel keeps its back for its stripes.
    const top = (x: number) => back(x) + (kind === 'mackerel' ? 1.8 + 4.4 * Math.sin(Math.PI * Math.min(1, x / 84)) : 1.7);
    swell(press, word, from, to, top, (x) => belly(x) - 1.8);
  });
}

/** Letters that fill the space between two lines. */
function swell(press: Press, word: string, from: number, to: number, top: (x: number) => number, bottom: (x: number) => number): void {
  press.bend({ x: from, y: -10, w: to - from, h: 10 }, top, bottom, () =>
    press.text(press.paper, word, { face: TALL, x: from, y: 0, width: to - from, height: 10, stretch: true, role: 'name' }),
  );
}

/** The body cut between its letters, one letter to a chunk. */
function chunks(press: Press, navy: Ink, word: string, from: number, to: number, back: (x: number) => number, belly: (x: number) => number): void {
  const wide = (to - from) / word.length;
  // A little more than the body, or its outline stays behind as a hair.
  press.fill(press.paper, between(from, to, (x) => back(x) - 0.6, (x) => belly(x) + 0.6, 0.5));
  [...word].forEach((letter, i) => {
    const [a, b] = [from + i * wide + 0.9, from + (i + 1) * wide - 0.9];
    press.move({ y: i % 2 ? 1.1 : -1.1 }, () => {
      press.fill(navy, between(a, b, back, belly, 0.5));
      swell(press, letter, a + 1.5, b - 1.5, (x) => back(x) + 2, (x) => belly(x) - 2);
    });
  });
}
