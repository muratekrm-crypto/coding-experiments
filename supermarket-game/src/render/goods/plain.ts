/**
 * What a package shows for which nobody has drawn a label yet, printed while the game runs: bare paper with a band in the
 * colour of its brand, and what is in it. Honest, and plainly not finished.
 */
import { brands, packages, products } from '../../data/index';
import type { Ink, ProductId } from '../../data/types';
import { areaOf, inset, type Area } from '../../label/area';
import { CARD, CARTON } from '../../label/carton';
import { CELL, print, type Size } from '../../label/library';
import type { Press } from '../../label/press';
import { box } from '../../label/shape';
import type { Face } from '../../label/type';
import { colourOf } from './brands';
import { fitText, LINE, NAME, SMALL } from './letters';

/** As large as it goes in this width and height, in as many lines as that takes. */
function setLines(press: Press, ink: Ink, text: string, used: Face, at: { x: number; y: number; w: number; h: number }): void {
  const { lines, size } = fitText(press.ctx, text, used, at.w, at.h);
  const start = at.y + (at.h - lines.length * size * LINE) / 2;
  lines.forEach((line, i) => press.text(ink, line, { face: used, size, x: at.x + at.w / 2, y: start + (i + 0.8) * size * LINE, align: 'middle', role: 'name' }));
}

function draw(press: Press, area: Area, product: ProductId): void {
  const { name, brand, size } = products.get(product);
  const [colour] = press.inks as [Ink];
  const { front, w, h } = area;
  press.fill(colour, box(0, 0, w, h * 0.24));
  press.fill(colour, box(0, h * 0.93, w, h * 0.07));
  for (const panel of [front, ...area.sides]) {
    const inner = inset(panel, panel.w * 0.08, h * 0.04, panel.w * 0.08, 0);
    setLines(press, 'paper', brands.all.find(({ id }) => id === brand)?.name ?? 'Loose', NAME, { ...inner, h: h * 0.16 });
  }
  const middle = inset(front, front.w * 0.08, h * 0.3, front.w * 0.08, 0);
  setLines(press, 'ink', name, NAME, { ...middle, h: h * 0.42 });
  setLines(press, 'ink', size, SMALL, { ...middle, y: h * 0.76, h: h * 0.12 });
}

export function printPlain(product: ProductId, size: Size = CELL): HTMLCanvasElement {
  const { package: shape, brand } = products.get(product);
  const area = areaOf(packages.get(shape).id);
  return print(area, { inks: [colourOf(brand), 'ink'], name: `${product}/plain` }, size, (press) => draw(press, area, product)).canvas;
}

/** The name and the number of units, stencilled on the card. */
export function printPlainCarton(product: ProductId, size: Size = CELL): HTMLCanvasElement {
  const { name, brand, carton, size: each } = products.get(product);
  return print(CARTON, { inks: ['ink', colourOf(brand)], paper: CARD, name: `${product}/plain carton`, slip: 0.9, grain: 2.4, fibres: 0 }, size, (press) => {
    press.fill(press.inks[1] as Ink, box(30, 28, 340, 34));
    setLines(press, CARD, brands.all.find(({ id }) => id === brand)?.name ?? 'Loose', NAME, { x: 40, y: 31, w: 320, h: 27 });
    setLines(press, 'ink', name, NAME, { x: 30, y: 70, w: 340, h: 74 });
    setLines(press, 'ink', `${carton} × ${each}`, SMALL, { x: 30, y: 152, w: 340, h: 24 });
  }).canvas;
}
