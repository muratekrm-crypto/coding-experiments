/**
 * Vob, tins. One huge vegetable on one flat colour, sinking into the dark green ground that carries its name.
 * Heavy small letters, set solid, from one left edge; the block they make stands in the middle, where a tin does not turn away yet.
 * Inks: the flat colour, the dark one, the vegetable.
 */
import condensed from '@fontsource/barlow-condensed/files/barlow-condensed-latin-600-normal.woff2?url';
import londrina from '@fontsource/londrina-solid/files/londrina-solid-latin-900-normal.woff2?url';
import type { Ink } from '../../data/types';
import { column, smallMarks } from '../layout';
import { pictures as drawings } from '../pictures';
import { bean, calyx, cob, endlessPod, tomato } from '../pictures/vegetables';
import type { Press } from '../press';
import { between, box, polygon, svg } from '../shape';
import { face, measure } from '../type';
import type { Goods, Label, LabelBrand } from '../types';

const HEAVY = face('Londrina Solid', londrina);
const PLAIN = face('Barlow Condensed', condensed);
const DOTS = { pitch: 2.1 };
/** Tall enough for the shop, and the longest line fits what one sees of a tin. */
const NAME = { face: HEAVY, size: 23.4, track: -0.042 };
/** The name stands on ground from here down. */
const GROUND = 77;

export interface VobLabel extends Label {
  inks: readonly [flat: Ink, dark: Ink, vegetable: Ink];
  picture: keyof typeof pictures;
  /** The name as it is stacked. */
  lines: readonly [string, string];
}

/**
 * Every vegetable grows out of its own green: pod, husk, leaves. Drawn around the middle of the front, y down from the top;
 * whatever is dark from GROUND down carries the name.
 */
const pictures = {
  peas(press: Press, [, dark, main]: VobLabel['inks']) {
    const { w, h } = press.area;
    endlessPod(press, { main, dark, light: 'paper', shell: dark, rim: main, screen: DOTS }, { from: -w / 2, to: w / 2, y: 60.4, r: 22.6, pitch: w / 5, floor: h });
  },
  corn(press: Press, [flat, dark, main]: VobLabel['inks']) {
    const { w, h } = press.area;
    press.fill(main, svg('M20 100 C44 86 60 60 61 20 C77 50 77 84 62 110 Z'));
    press.move({ x: 22, y: 62, scale: 0.95, turn: 0.15 }, () => cob(press, { main: flat, dark, light: 'paper', screen: DOTS }));
    press.fill(main, svg('M-46 110 C-56 84 -57 58 -47 36 C-30 50 -8 66 4 100 Z'));
    press.stroke(dark, svg('M-47 42 C-45 60 -37 78 -22 96 M-50 54 C-51 68 -47 82 -41 94 M-39 48 C-31 58 -19 70 -9 88'), 1.1);
    press.fill(dark, svg(`M${-w / 2} 80 C-90 74 -72 78 -54 75 C-30 78 -10 75 8 78 C28 80 46 70 54 48 C64 64 74 78 90 81 C110 77 130 78 ${w / 2} 80 V${h} H${-w / 2} Z`));
    press.stroke(main, svg('M50 65 C46 82 38 96 24 110 M56 65 C58 84 55 100 48 113'), 1.1);
  },
  tomato(press: Press, [flat, dark, main]: VobLabel['inks']) {
    const { w, h } = press.area;
    // Chopped: two slices are off already.
    const cuts = [-80, 23, 40, 80];
    for (let i = 0; i < 3; i++) {
      const [from, to] = [cuts[i] as number, cuts[i + 1] as number];
      press.move({ x: i * 4.4, y: i * i * 1.6 }, () =>
        press.inside(polygon([[from + 6, 0], [to + 6, 0], [to - 6, h], [from - 6, h]]), () =>
          press.move({ x: -2, y: 80, scale: [1.08, 1.12] }, () => {
            tomato(press, { main, dark, light: flat, screen: DOTS });
            press.move({ x: 8, y: -2, turn: 0.1, scale: 0.86 }, () => calyx(press, dark));
          }),
        ),
      );
    }
    press.fill(dark, box(-w / 2, GROUND, w, h - GROUND));
  },
  beans(press: Press, [, dark, main]: VobLabel['inks']) {
    const { w, h } = press.area;
    press.move({ x: 11, y: 68, scale: 1.12, turn: -0.62 }, () => bean(press, { main, dark, light: 'paper', screen: DOTS }));
    press.fill(dark, between(-w / 2, w / 2, (x) => GROUND + 1 - 2 * Math.cos((x / w) * Math.PI * 2), () => h));
  },
};

const stamps = { peas: 'pod', corn: 'cob', tomato: 'tomato', beans: 'bean' } as const;

export const brand: LabelBrand<VobLabel> = {
  id: 'vob',
  faces: [HEAVY, PLAIN],
  draw(press, goods) {
    const { inks, picture, lines } = goods.label;
    const { front, read } = press.area;
    const wide = Math.max(...lines.map((line) => { const { left: from, right } = measure(press.ctx, line, HEAVY, NAME.track); return right - from; }));
    const size = Math.min(NAME.size, read.w / wide);
    const left = read.x + (read.w - wide * size) / 2;
    press.flood(inks[0]);
    press.move({ x: front.x + front.w / 2 }, () => pictures[picture](press, inks));
    press.text(inks[1], goods.maker.toLowerCase(), { face: HEAVY, size: 37, width: read.w, x: left, y: 30.4, role: 'brand' });
    lines.forEach((line, i) => press.text('paper', line, { ...NAME, size, x: left, y: 95 + i * 17.4, role: 'name' }));
    sides(press, goods);
  },
  carton: {
    inks: ({ inks: [flat, dark, main], picture }) => [dark, picture === 'corn' ? flat : main],
    face: HEAVY,
    name: ({ lines }) => lines,
    sign: (press, ink, maker) => press.text(ink, maker.toLowerCase(), { face: HEAVY, size: 46, width: 186, x: 0, y: 0, role: 'brand' }),
    picture(press, { label }) {
      const [dark, main] = press.inks as [Ink, Ink];
      press.move({ y: 3, scale: 0.92 }, () => drawings[stamps[label.picture]](press, { main, dark, light: press.paper, screen: { pitch: 4.4 } }));
    },
  },
};

/** Weight and what is in it on the right, the voice of the house and its marks on the left. */
function sides(press: Press, { product, label, maker }: Goods<VobLabel>): void {
  const [, dark] = label.inks;
  const [before, after] = press.area.quiet;
  if (!before || !after) return;
  const type = { face: PLAIN, size: 5.6, leading: 1.1 };
  press.text(dark, product.size, { face: HEAVY, size: 20, x: after.x, y: 20 });
  column(press, 'paper', { ...after, y: 86 }, [label.contents, label.use], type);
  column(press, dark, { ...before, y: 6.6 }, [label.aside], { ...type, size: 6.6 });
  smallMarks(press, 'paper', before.x, 83.4, 14, product.id);
  column(press, 'paper', { ...before, h: 111 }, [`${maker} Canning Works,`, `Upper Vennow. ${label.number}`], { ...type, foot: true });
}
