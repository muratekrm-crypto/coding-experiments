/**
 * The print on a carton: one or two inks straight on the brown card, a cheap press, letters one can read from the van.
 * The same freight layout for everybody; name, type and picture are the brand's.
 */
import type { Ink } from '../data/types';
import type { Area } from './area';
import { arrowsUp, keepDry } from './marks';
import type { Press } from './press';
import { box, svg } from './shape';
import { measure, type Face } from './type';
import type { Goods, Label, LabelBrand } from './types';

/** The ink of the material "card". The print has no edge, because its ground is the card itself. */
export const CARD: Ink = 'sand';

/** On every side of a carton, twice as wide as high. Cartons differ in size, and the print grows with them. */
export const CARTON: Area = { map: 'face', w: 400, h: 200, tall: 200, front: { x: 0, y: 0, w: 400, h: 200 }, read: { x: 0, y: 0, w: 400, h: 200 }, sides: [], quiet: [] };

const LEFT = 204;
const WIDE = 186;
/** The name of the product stands between these two heights. */
const TOP = 60;
const FOOT = 135;

export function drawCarton<L extends Label>(press: Press, { carton }: LabelBrand<L>, goods: Goods<L>): void {
  const { product, label } = goods;
  const { face } = carton;
  const [dark] = press.inks as [Ink];
  press.move({ x: 100, y: 100, scale: 1.7 }, () => carton.picture(press, goods));
  press.move({ x: LEFT, y: 46 }, () => carton.sign(press, dark, goods.maker));
  name(press, dark, carton.name(label), face);

  press.fill(dark, box(LEFT, 145, WIDE, 3.4));
  const count = press.text(dark, `${product.carton}`, { face, size: 22, x: LEFT, y: 171 });
  const x = LEFT + count.w + 8;
  press.stroke(dark, svg(`M${x - 3.4} 160.6 L${x + 3.4} 167.4 M${x + 3.4} 160.6 L${x - 3.4} 167.4`), 2, 'butt');
  press.text(dark, product.size, { face, size: 22, x: x + 8, y: 171 });
  press.text(dark, `${label.number} Keep dry. Keep away from gulls.`, { face, size: 8.4, x: LEFT, y: 186 });
  arrowsUp(press, dark, LEFT + WIDE - 53, 153, 23);
  keepDry(press, dark, LEFT + WIDE - 23, 153, 23);
}

/** All lines equally large: as large as the longest one and the height allow. */
function name(press: Press, ink: Ink, lines: readonly string[], face: Face): void {
  const extents = lines.map((line) => measure(press.ctx, line, face));
  // Tails of a line hang into the gap below it; those of the last one may hang lower.
  const steps = extents.map(({ up }, i) => up + (i > 0 ? (extents[i - 1]?.down ?? 0) * 0.8 + 0.1 : 0));
  const size = Math.min(...extents.map(({ left, right }) => WIDE / (right - left)), (FOOT - TOP) / steps.reduce((sum, step) => sum + step, 0));
  let y = FOOT - steps.slice(1).reduce((sum, step) => sum + step, 0) * size;
  lines.forEach((line, i) => {
    if (i > 0) y += (steps[i] as number) * size;
    press.text(ink, line, { face, size, x: LEFT, y, role: 'name' });
  });
}
