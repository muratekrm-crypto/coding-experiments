/**
 * Perlman, chocolate and sweets. Gold rays on a deep colour, the name written across them.
 * Milk by day, dark by night: a sun that is awake, a moon that is not.
 * Inks: the deep colour, gold, the cheeks.
 */
import molle from '@fontsource/molle/files/molle-latin-400-italic.woff2?url';
import suez from '@fontsource/suez-one/files/suez-one-latin-400-normal.woff2?url';
import type { Ink } from '../../data/types';
import { column, smallMarks } from '../layout';
import { moonFace, sunFace } from '../pictures/faces';
import { rays } from '../pictures/land';
import { box, circle } from '../shape';
import { face } from '../type';
import type { Label, LabelBrand } from '../types';

const SCRIPT = face('Molle', molle);
const SOFT = face('Suez One', suez);

export interface PerlmanLabel extends Label {
  inks: readonly [deep: Ink, gold: Ink, cheeks: Ink];
  sky: 'sun' | 'moon';
  lines: readonly [string, string];
}

const MAKER = 'Otto Perlman, sweet maker, Ternsea.';
const SUN = { x: 116, y: 46, r: 27.5 };
/** The sun rises behind this strip. */
const HORIZON = 65.6;

export const brand: LabelBrand<PerlmanLabel> = {
  id: 'perlman',
  faces: [SCRIPT, SOFT],
  draw(press, { product, label }) {
    const { paper } = press;
    const [deep, gold, cheeks] = label.inks;
    press.flood(deep);
    rays(press, gold, {
      ...SUN,
      count: 30,
      solid: SUN.r + 16,
      end: SUN.r + 54,
      screen: { pitch: 2 },
      // None where only scraps of it would show between the lines of type.
      wanted: (at) => !(at > 0.7 && at < 3.1) && !(at > 3.5 && at < 3.7),
    });
    press.fill(deep, circle(SUN.x, SUN.y, SUN.r + 6.4));
    press.move({ x: SUN.x, y: SUN.y, scale: SUN.r / 50, turn: -0.12 }, () =>
      (label.sky === 'sun' ? sunFace : moonFace)(press, { main: gold, dark: deep, light: cheeks }),
    );
    const name = { face: SCRIPT, size: 26, x: 8, y: 31, turn: -0.07 };
    press.text(deep, 'Perlman', { ...name, stroke: 3.4 });
    press.text(paper, 'Perlman', { ...name, role: 'brand' });
    label.lines.forEach((line, i) => {
      const at = { face: SOFT, size: 17.5, x: 9, y: 46.8 + i * 15 };
      press.text(deep, line, { ...at, stroke: 2.6 });
      press.text(paper, line, { ...at, role: 'name' });
    });
    press.fill(deep, box(0, HORIZON, press.area.w, 20));
    const small = { face: SOFT, size: 3.6 };
    column(press, gold, { x: 9, y: 0, w: 100, h: 73.1 }, [`${product.size}. ${MAKER} ${label.number}`, `${label.contents} ${label.use}`], { ...small, leading: 1.03, foot: true });
    smallMarks(press, gold, 119.4, 68, 5, product.id);
    // Around the sun, from its left shoulder down to the horizon.
    const ring = SUN.r + 1.8;
    const arc = (s: number) => [SUN.x + ring * Math.cos(s / ring - 1.25), SUN.y + ring * Math.sin(s / ring - 1.25), s / ring - 1.25 + Math.PI / 2] as const;
    press.along(gold, label.aside, arc, { ...small, x: 0 });
  },
  carton: {
    // The red of the milk chocolate is too light for type on brown card.
    inks: ({ sky, inks: [deep, gold] }) => [sky === 'sun' ? 'plum' : deep, gold],
    face: SOFT,
    name: ({ lines }) => lines,
    sign: (press, ink) => press.text(ink, 'Perlman', { face: SCRIPT, size: 46, x: 0, y: 0, role: 'brand' }),
    picture(press, { label }) {
      const [dark, gold] = press.inks as [Ink, Ink];
      rays(press, dark, { x: 0, y: 0, r: 36, count: 20, solid: 44, end: 54, screen: { pitch: 4 } });
      press.move({ scale: 0.64 }, () => (label.sky === 'sun' ? sunFace : moonFace)(press, { main: gold, dark, light: press.paper }));
    },
  },
};
