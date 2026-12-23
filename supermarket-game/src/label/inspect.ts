/** What must be true of every print, looked up in the finished drawing: names one can read, small print that stays on its side. */
import type { Product } from '../data/types';
import { areaOf, contains, inset, type Area, type Box } from './area';
import { CARTON } from './carton';
import { contrast, rgbOf, toLight, toScreen, type Rgb } from './colour';
import { printCarton, printLabel, type Design, type Print, type PrintOptions } from './library';
import type { Marked, Press, Printed, Role, Watch } from './press';
import { missingLetters } from './type';

interface Limits {
  /** Least contrast to the ground. */
  contrast: Record<Role, number>;
  /** Least size of type as a share of the height of the package, */
  size: Partial<Record<Role, number>>;
  /** and in millimetres for the small print. */
  smallest: number;
  marks: readonly Marked['what'][];
}

const LABEL: Limits = { contrast: { name: 4.5, more: 4.5, brand: 3, small: 3 }, size: { name: 1 / 6, more: 1 / 9 }, smallest: 3.4, marks: ['bars', 'crate'] };
/** Type on a carton is three times as large, and brown card leaves less room for contrast. */
const CARD: Limits = { contrast: { name: 4, more: 4, brand: 4, small: 4 }, size: { name: 1 / 6 }, smallest: 8, marks: [] };

/** This share of the letters must stand out: a corner may touch a dot of halftone. */
const MOST = 0.97;
/** Type keeps this far from the edges of its side, in millimetres. */
const MARGIN = 1;

const letters = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

/** One line of text per problem with a label or its carton. Empty when both are good. */
export function inspect(design: Design): string[] {
  const { product, label } = design.goods;
  return [
    ...examine((options) => printLabel(design, options), areaOf(product.package), LABEL, product, [label.contents, label.use, label.aside, label.number]),
    ...examine((options) => printCarton(design, options), CARTON, CARD, product, [`${product.carton}`, label.number]).map((problem) => `Carton of ${problem}`),
  ];
}

function examine(print: (options: PrintOptions) => Print, area: Area, limits: Limits, product: Product, words: readonly string[]): string[] {
  const problems: string[] = [];
  const complain = (line: Printed, what: string) => problems.push(`${product.id}: "${line.text}" ${what}`);

  let ground: ImageData | null = null;
  const watch: Watch = {
    before: (press) => (ground = plates(press)),
    after(press, line) {
      const missing = missingLetters(press.ctx, line.text, line.face);
      if (missing.length > 0) complain(line, `has letters its typeface does not have: ${missing.join(' ')}`);
      const least = limits.contrast[line.role];
      const share = ground ? readable(ground, plates(press), press, line.ink, least) : 0;
      if (share < MOST) complain(line, `stands out from its ground by less than ${least} to 1 in ${Math.round((1 - share) * 100)} % of its letters`);
    },
  };
  const { printed, marked } = print({ width: 256, height: 128, watch });

  for (const line of printed) {
    const place = [area.front, ...area.sides].find((side) => contains(inset(side, MARGIN), line.box));
    if (!place) complain(line, 'leaves the side it stands on');
    else if (line.role !== 'small' && place !== area.front) complain(line, 'should be on the front');
    else if (line.role !== 'small' && !contains(area.read, line.box)) complain(line, 'runs round the curve');
    const least = Math.max(limits.smallest, (limits.size[line.role] ?? 0) * area.tall);
    if (line.size < least - 0.05) complain(line, `is ${line.size.toFixed(1)} mm large, but should have ${least.toFixed(1)} mm`);
  }
  // Two lines of one name may sit so tight that their boxes touch.
  printed.forEach((line, i) => {
    const other = printed.slice(i + 1).find((next) => (next.role !== line.role || line.role === 'small') && overlap(line.box, next.box) > 0.12);
    if (other) complain(line, `runs into "${other.text}"`);
    const mark = marked.find(({ box }) => overlap(line.box, box) > 0.05);
    if (mark) complain(line, `runs into the ${mark.what}`);
  });
  for (const what of limits.marks) if (!marked.some((mark) => mark.what === what)) problems.push(`${product.id}: has no ${what}`);

  const all = letters(printed.map(({ text }) => text).join(''));
  const name = letters(printed.filter(({ role }) => role === 'name' || role === 'more').map(({ text }) => text).join(''));
  if (name !== letters(product.name)) problems.push(`${product.id}: is called "${product.name}", but says "${name}"`);
  if (!printed.some(({ role }) => role === 'brand')) problems.push(`${product.id}: does not say who made it`);
  for (const text of [product.size, ...words]) if (!all.includes(letters(text))) problems.push(`${product.id}: does not say "${text}"`);
  return problems;
}

/** Share of the smaller box that lies in the other one. */
function overlap(a: Box, b: Box): number {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return w > 0 && h > 0 ? (w * h) / Math.min(a.w * a.h, b.w * b.h) : 0;
}

const plates = ({ ctx }: Press) => ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height);

/** Of all places that turned into letters, the share that was a ground they stand out from. */
function readable(before: ImageData, after: ImageData, press: Press, ink: Printed['ink'], least: number): number {
  const colours = [...press.inks, press.paper].map(rgbOf);
  const type = rgbOf(ink);
  const known = new Map<number, boolean>();
  let [good, all] = [0, 0];
  for (let i = 0; i < after.data.length; i += 4) {
    const [r = 0, g = 0, b = 0] = before.data.subarray(i, i + 3);
    const changed = Math.abs(r - (after.data[i] as number)) + Math.abs(g - (after.data[i + 1] as number)) + Math.abs(b - (after.data[i + 2] as number));
    if (changed < 200) continue;
    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
    let fine = known.get(key);
    if (fine === undefined) known.set(key, (fine = contrast(type, mix([r, g, b], colours)) >= least));
    all++;
    if (fine) good++;
  }
  return all === 0 ? 0 : good / all;
}

/** Colour of a place on the separation. */
function mix(shares: Rgb, colours: readonly Rgb[]): Rgb {
  const paper = colours.at(-1) as Rgb;
  const bare = Math.max(0, 1 - (shares[0] + shares[1] + shares[2]) / 255);
  return [0, 1, 2].map((k) =>
    toScreen(shares.reduce((sum, share, i) => sum + (share / 255) * toLight((i < colours.length - 1 ? (colours[i] as Rgb) : paper)[k] as number), bare * toLight(paper[k] as number))),
  ) as unknown as Rgb;
}
