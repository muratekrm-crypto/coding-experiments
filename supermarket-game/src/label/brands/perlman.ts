/**
 * Perlman, chocolate and sweets. Rays around somebody with a face, the name written across them. The ground of each is a
 * colour nobody else in the family has, so that one finds one's own from the door.
 * Milk by day, dark by night: a sun that is awake, a moon that is not. A hazelnut, a star and a sweet keep them company.
 * Inks: the dark one, the bright one, and one more.
 */
import molle from '@fontsource/molle/files/molle-latin-400-italic.woff2?url';
import suez from '@fontsource/suez-one/files/suez-one-latin-400-normal.woff2?url';
import type { Ink } from '../../data/types';
import { column, smallMarks } from '../layout';
import { moonFace, sunFace } from '../pictures/faces';
import { rays } from '../pictures/land';
import { nutFace, starFace, sweetFace } from '../pictures/sweets';
import { box, circle } from '../shape';
import { face } from '../type';
import type { Label, LabelBrand } from '../types';

const SCRIPT = face('Molle', molle);
const SOFT = face('Suez One', suez);

export interface PerlmanLabel extends Label {
  inks: readonly [dark: Ink, bright: Ink, third: Ink];
  /** Who looks out of the rays. */
  sky: keyof typeof skies;
  lines: readonly [string, string];
  /** Which of the inks, or the bare paper, lies where. */
  ground: Ink;
  rays: Ink;
  type: Ink;
  /** Of the figure: its body, and cheeks or trimmings. */
  body: Ink;
  cheeks: Ink;
}

const skies = { sun: sunFace, moon: moonFace, nut: nutFace, star: starFace, sweet: sweetFace };

const SUN = { x: 116, y: 46, r: 27.5 };
/** The sun rises behind this strip. */
const HORIZON = 65.6;

export const brand: LabelBrand<PerlmanLabel> = {
  id: 'perlman',
  faces: [SCRIPT, SOFT],
  draw(press, { product, label, maker }) {
    const { paper } = press;
    const { ground, type } = label;
    const [dark, bright] = label.inks;
    press.flood(ground);
    rays(press, label.rays, {
      ...SUN,
      count: 30,
      solid: SUN.r + 16,
      end: SUN.r + 54,
      screen: { pitch: 2 },
      // None where only scraps of it would show between the lines of type.
      wanted: (at) => !(at > 0.7 && at < 3.1) && !(at > 3.5 && at < 3.7),
    });
    press.fill(ground, circle(SUN.x, SUN.y, SUN.r + 6.4));
    press.move({ x: SUN.x, y: SUN.y, scale: SUN.r / 50, turn: -0.12 }, () => skies[label.sky](press, { main: label.body, dark, light: label.cheeks }));
    const name = { face: SCRIPT, size: 26, width: 80, x: 8, y: 31, turn: -0.07 };
    press.text(ground, maker, { ...name, stroke: 3.4 });
    press.text(type, maker, { ...name, role: 'brand' });
    label.lines.forEach((line, i) => {
      const at = { face: SOFT, size: 17.5, x: 9, y: 46.8 + i * 15 };
      press.text(ground, line, { ...at, stroke: 2.6 });
      press.text(type, line, { ...at, role: 'name' });
    });
    press.fill(dark, box(0, HORIZON, press.area.w, 20));
    const small = { face: SOFT, size: 3.6 };
    column(press, bright, { x: 9, y: 0, w: 104, h: 73.1 }, [`${product.size}. Otto ${maker}, sweet maker, Ternsea. ${label.number}`, `${label.contents} ${label.use}`], { ...small, leading: 1.03, foot: true });
    smallMarks(press, bright, 119.4, 68, 5, product.id);
    // Around the sun, from its left shoulder down to the horizon.
    const ring = SUN.r + 1.8;
    const arc = (s: number) => [SUN.x + ring * Math.cos(s / ring - 1.25), SUN.y + ring * Math.sin(s / ring - 1.25), s / ring - 1.25 + Math.PI / 2] as const;
    press.along(ground === dark ? bright : ground === paper ? dark : type, label.aside, arc, { ...small, x: 0 });
  },
  carton: {
    inks: ({ inks: [dark, , third] }) => [dark, third],
    face: SOFT,
    name: ({ lines }) => lines,
    sign: (press, ink, maker) => press.text(ink, maker, { face: SCRIPT, size: 46, width: 186, x: 0, y: 0, role: 'brand' }),
    picture(press, { label }) {
      const [dark, third] = press.inks as [Ink, Ink];
      rays(press, dark, { x: 0, y: 0, r: 36, count: 20, solid: 44, end: 54, screen: { pitch: 4 } });
      press.move({ scale: 0.64 }, () => skies[label.sky](press, { main: press.paper, dark, light: third }));
    },
  },
};
