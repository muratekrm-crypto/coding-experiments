/**
 * Dunkerby, biscuits. The cloth of a tea table, woven from two bands, and on it one biscuit so large that it hangs over
 * the corner of the box. The name is baked into it. The maker is sewn on as a tab.
 * Inks: the check, the crust, the dark of the oven.
 */
import caprasimo from '@fontsource/caprasimo/files/caprasimo-latin-400-normal.woff2?url';
import condensed from '@fontsource/barlow-condensed/files/barlow-condensed-latin-600-normal.woff2?url';
import type { Ink } from '../../data/types';
import { column, smallMarks } from '../layout';
import { biscuit } from '../pictures/grain';
import type { Press } from '../press';
import { box, circle, polygon, svg, type Dot } from '../shape';
import { face } from '../type';
import type { Label, LabelBrand } from '../types';

const FAT = face('Caprasimo', caprasimo);
const PLAIN = face('Barlow Condensed', condensed);

export interface DunkerbyLabel extends Label {
  inks: readonly [check: Ink, crust: Ink, oven: Ink];
  lines: readonly [string, string];
}

/** Of the cloth: the front of a medium box is five squares wide. */
const SQUARE = 15;
const BISCUIT = { x: 75, y: 87, r: 58 };
/** Below it the cloth is folded over, dark, and carries the name. */
const FOLD = 142;

export const brand: LabelBrand<DunkerbyLabel> = {
  id: 'dunkerby',
  faces: [FAT, PLAIN],
  draw(press, { product, label, maker }) {
    const { area, paper } = press;
    const [check, crust, oven] = label.inks;
    weave(press, check, area.w, area.h);
    // The biscuit lies on the cloth and throws a little shade on it.
    press.fill(oven, wavy(BISCUIT.x + 2.6, BISCUIT.y + 3.4, BISCUIT.r + 1));
    baked(press, label.inks, paper);
    pricks(press, oven);
    pressed(press, oven, paper);
    press.fill(oven, box(0, FOLD, 150, area.h - FOLD));
    press.fill(crust, box(0, FOLD + 2, 150, 1.3));
    crumbs(press, crust, check);
    label.lines.forEach((line, i) => press.text(paper, line, { face: FAT, size: 35.1, x: 75, y: 173 + i * 30.4, align: 'middle', role: 'name' }));
    tab(press, check, oven, paper);
    press.text(paper, maker, { face: FAT, size: 21, width: 100, x: 75, y: 27.4, align: 'middle', role: 'brand' });
    press.fill(paper, box(5, 125.4, 31, 11.6, 2));
    press.text(oven, product.size, { face: FAT, size: 9.4, x: 20.5, y: 134.5, align: 'middle' });
    const side = area.quiet[0];
    if (!side) return;
    // A card on the narrow side, stitched to the cloth.
    press.fill(paper, box(side.x - 1.5, 8, side.w + 3, 122, 2));
    press.stroke(check, box(side.x + 0.8, 10.3, side.w - 1.6, 117.4, 1), 0.7);
    press.text(oven, label.number, { face: FAT, size: 12, x: side.x + 4.5, y: 23.6 });
    column(press, oven, { x: side.x + 4.5, y: 29, w: side.w - 9, h: 90 }, [label.contents, label.use, label.aside], { face: PLAIN, size: 6.6, leading: 1.08, gap: 0.55 });
    press.fill(oven, box(side.x - 1.5, 182, side.w + 3, 20.5, 2));
    smallMarks(press, paper, side.x + 2.5, 185, 7.6, product.id);
    column(press, paper, { x: side.x + 2.5, y: 0, w: side.w - 4, h: 200.2 }, [`${maker} Bakehouse, Mill Street, Ternsea.`], { face: PLAIN, size: 3.7, foot: true });
  },
  carton: {
    inks: ({ inks: [, crust, oven] }) => [oven, crust],
    face: FAT,
    name: ({ lines }) => lines,
    sign: (press, ink, maker) => press.text(ink, maker, { face: FAT, size: 40, width: 186, x: 0, y: 0, role: 'brand' }),
    picture(press) {
      const [dark, crust] = press.inks as [Ink, Ink];
      press.fill(dark, wavy(1.8, 2.4, 49));
      press.move({ scale: 0.94 }, () => biscuit(press, { main: crust, dark, light: press.paper, screen: { pitch: 4.2 } }));
    },
  },
};

/** Bands across and along; where they cross, the thread is dense. The thin line is the second colour of every tea towel. */
function weave(press: Press, ink: Ink, w: number, h: number): void {
  const cloth = new Path2D();
  const dense = new Path2D();
  const thread = new Path2D();
  for (let x = 0; x < w; x += SQUARE * 2) cloth.rect(x, 0, SQUARE, h);
  for (let y = 0; y < h; y += SQUARE * 2) cloth.rect(0, y, w, SQUARE);
  for (let x = 0; x < w; x += SQUARE * 2) {
    for (let y = 0; y < h; y += SQUARE * 2) dense.rect(x, y, SQUARE, SQUARE);
    thread.rect(x + SQUARE * 1.44, 0, SQUARE * 0.12, h);
  }
  for (let y = 0; y < h; y += SQUARE * 2) thread.rect(0, y + SQUARE * 1.44, w, SQUARE * 0.12);
  press.tone(ink, cloth, { x: 0, y: 0, w, h }, { pitch: 1.9, turn: Math.PI / 4, lines: true }, 0.5);
  press.fill(ink, dense);
  press.fill(ink, thread);
}

function wavy(x: number, y: number, r: number): Path2D {
  const waves = 34;
  return polygon(Array.from({ length: waves * 12 }, (_, i): Dot => {
    const at = (i / (waves * 12)) * Math.PI * 2;
    const far = r * (0.976 + 0.024 * Math.cos(at * waves));
    return [x + Math.cos(at) * far, y + Math.sin(at) * far];
  }));
}

/** The biscuit: brown at its rim, where the oven is hottest, pale in the middle, with a raised ring. */
function baked(press: Press, [check, crust, oven]: DunkerbyLabel['inks'], paper: Ink): void {
  const { x, y, r } = BISCUIT;
  const edge = wavy(x, y, r);
  const over = { x: x - r, y: y - r, w: r * 2, h: r * 2 };
  press.fill(crust, edge);
  // Red dots on yellow dough are the brown of the crust; the oven itself is only in the shade.
  press.tone(check, edge, over, { pitch: 2 }, (px, py) =>
    (Math.hypot(px - x, py - y) / r - 0.74) * 2.1);
  press.tone(oven, edge, over, { pitch: 2, turn: 0.26 }, (px, py) => (Math.hypot(px - x + r * 0.3, py - y + r * 0.34) / r - 1.2) * 1.3);
  press.stroke(oven, circle(x + 0.8, y + 0.9, r * 0.765), 1.5);
  press.stroke(paper, circle(x, y, r * 0.765), 1.4);
}

/** Small holes in a ring, as every biscuit has them. */
function pricks(press: Press, ink: Ink): void {
  const holes = new Path2D();
  for (let i = 0; i < 34; i++) {
    const at = ((i + 0.5) / 34) * Math.PI * 2;
    holes.addPath(circle(BISCUIT.x + Math.cos(at) * BISCUIT.r * 0.86, BISCUIT.y + Math.sin(at) * BISCUIT.r * 0.86, 1.35));
  }
  press.fill(ink, holes);
}

/** A flower from the wooden stamp: the lower edge of every line catches the light. */
function pressed(press: Press, dark: Ink, light: Ink): void {
  const petal = svg('M0 -7 C-10.5 -15 -9.5 -31 0 -36 C9.5 -31 10.5 -15 0 -7 Z');
  const vein = svg('M0 -14 V-27');
  for (const [ink, by] of [[light, 1], [dark, 0]] as const) {
    press.move({ x: BISCUIT.x + by, y: BISCUIT.y + by }, () => {
      for (let i = 0; i < 8; i++) {
        press.move({ turn: (i * Math.PI) / 4 }, () => {
          press.stroke(ink, petal, 1.5);
          press.stroke(ink, vein, 1.3);
        });
      }
      press.fill(ink, circle(0, 0, 3.6));
    });
  }
}

/** Somebody could not wait. */
function crumbs(press: Press, main: Ink, dark: Ink): void {
  for (const [x, y, r, turn] of [[134, 139.5, 3.4, 0.4], [143, 137, 2, 1.2], [126, 140.4, 1.8, 2]] as const) {
    press.move({ x, y, turn, scale: r }, () => {
      press.move({ x: 0.3, y: 0.3 }, () => press.fill(dark, svg('M-1 -0.4 L0.1 -1 L1 -0.2 L0.6 0.9 L-0.7 0.8 Z')));
      press.fill(main, svg('M-1 -0.4 L0.1 -1 L1 -0.2 L0.6 0.9 L-0.7 0.8 Z'));
    });
  }
}

/** A woven tab with the name of the maker, its ends cut in a notch. */
function tab(press: Press, check: Ink, dark: Ink, paper: Ink): void {
  const shape = (by: number) => svg(`M${14 - by} ${9 - by} H${136 + by} L${130 + by} 21.5 L${136 + by} ${34 + by} H${14 - by} L${20 - by} 21.5 Z`);
  press.fill(paper, shape(1.6));
  press.fill(dark, shape(0));
  press.stroke(check, svg('M22 12.4 H128 M22 30.6 H128'), 0.9, 'butt');
}
