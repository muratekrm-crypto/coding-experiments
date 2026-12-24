/**
 * What a package shows for which nobody has drawn a label yet, printed while the game runs. It is a house label, as every
 * grocer had them: the colour of the brand all the way round, a white shield with the name, a small picture of the kind
 * of goods. Plain, and it says so. Works on every shape; on round ones all of it stands where the curve does not begin yet.
 */
import { brands, packages, palette, products } from '../../data/index';
import type { Ink, Product, ProductId } from '../../data/types';
import { areaOf, inset, type Area, type Box } from '../../label/area';
import { CARD, CARTON } from '../../label/carton';
import { luminance, rgbOf } from '../../label/colour';
import { column, smallMarks } from '../../label/layout';
import { CELL, print, type Size } from '../../label/library';
import { pictures, type PictureName } from '../../label/pictures';
import type { Press } from '../../label/press';
import { box } from '../../label/shape';
import { colourOf } from './brands';
import { fitText, LINE, NAME, SMALL } from './letters';

/** What is drawn on goods of a kind. */
const PICTURES: Readonly<Partial<Record<Product['group'], PictureName>>> = {
  baking: 'ear', biscuits: 'biscuit', cereal: 'bowl', chocolate: 'coffeeBean', coffee_and_cocoa: 'coffeeBean', crisps_and_nuts: 'field',
  oil_and_vinegar: 'olive', pasta: 'ear', rice_and_grains: 'ear', salt_and_spices: 'windmill', sauces: 'tomato', soups: 'bowl',
  spreads: 'strawberry', sugar: 'wheel', sweets: 'cherries', tea: 'cup', tinned_fish: 'sardine', tinned_vegetables: 'pod',
};
/** What has a better picture than others of its kind. */
const OWN: Readonly<Partial<Record<ProductId, PictureName>>> = {
  bramble_end_honey: 'bee', bramble_end_marmalade: 'slice', brasko_drinking_cocoa: 'cup', crackle_and_daughters_popcorn: 'cob',
  crackle_and_daughters_roasted_peanuts: 'bean', ladle_and_co_mustard: 'field', ladle_and_co_pea_soup: 'pod', ladle_and_co_tomato_soup: 'tomato',
  lollops_corn_leaps: 'cob', lollops_puffed_wheat: 'ear', olio_fronda_wine_vinegar: 'currants', perlman_liquorice_wheels: 'wheel',
  ridolina_herb_sauce: 'bowl', tidewell_mackerel_in_tomato: 'mackerel', tidewell_tuna_chunks: 'tuna',
};
/** Small print, in millimetres. */
const FINE = 4.6;

/** As large as it goes in this width and height, in as many lines as that takes. */
function setLines(press: Press, ink: Ink, text: string, at: Box, align: 'left' | 'middle' = 'middle', most = Infinity): void {
  const fit = fitText(press.ctx, text, NAME, at.w, at.h);
  const size = Math.min(most, fit.size);
  const start = at.y + (at.h - fit.lines.length * size * LINE) / 2;
  fit.lines.forEach((line, i) => press.text(ink, line, { face: NAME, size, x: align === 'left' ? at.x : at.x + at.w / 2, y: start + (i + 0.8) * size * LINE, align, role: 'name' }));
}

const pictureOf = ({ id, group }: Product) => pictures[OWN[id] ?? PICTURES[group] ?? 'field'];

const makerOf = (brand: Product['brand']) => brands.all.find(({ id }) => id === brand)?.name ?? 'Loose';

function draw(press: Press, area: Area, id: ProductId): void {
  const product = products.get(id);
  const { name, brand, size } = product;
  const [colour, ink] = press.inks as [Ink, Ink];
  const { paper } = press;
  const { read, h } = area;
  // Type on the ground of the label: white, unless that is too pale for it.
  const onGround = luminance(rgbOf(colour)) > 0.36 ? ink : paper;
  press.flood(colour);
  const middle = inset(read, read.w * (area.map === 'wrap' ? 0 : 0.055), 0);
  const thin = Math.min(read.w, h) * 0.012;

  const head = h * 0.17;
  setLines(press, onGround, makerOf(brand), { ...middle, y: h * 0.035, h: head - h * 0.035 }, 'middle', h * 0.13);
  const shield: Box = { x: middle.x, y: head, w: middle.w, h: h * 0.93 - head };
  press.fill(paper, box(shield.x, shield.y, shield.w, shield.h, Math.min(shield.w, shield.h) * 0.07));
  const line = inset(shield, thin * 2.4);
  press.stroke(colour, box(line.x, line.y, line.w, line.h, Math.min(line.w, line.h) * 0.05), thin);

  // Beside the name on what is wide, above it on what is tall.
  const inner = inset(line, shield.w * 0.045, shield.h * 0.05);
  const isWide = inner.w > inner.h * 1.55;
  const side = isWide ? Math.min(inner.h * 0.72, inner.w * 0.36) : Math.min(inner.h * 0.4, inner.w * 0.72);
  const foot = Math.min(inner.h * 0.15, 13);
  const at = isWide ? { x: inner.x + inner.w - side * 0.52, y: inner.y + side * 0.55 } : { x: inner.x + inner.w / 2, y: inner.y + side * 0.54 };
  press.move({ ...at, scale: side / (isWide ? 108 : 122) }, () => pictureOf(product)(press, { main: colour, dark: ink, light: paper, screen: { pitch: Math.max(1.5, h * 0.016) } }));
  const room: Box = isWide
    ? { x: inner.x, y: inner.y, w: inner.w - side * 1.1, h: inner.h - foot }
    : { x: inner.x, y: inner.y + side * 1.06, w: inner.w, h: inner.h - foot - side * 1.06 };
  setLines(press, ink, name, room);
  press.fill(colour, box(inner.x, inner.y + inner.h - foot, inner.w, thin));
  const { w: taken } = press.text(ink, size, { face: NAME, size: foot * 0.78, x: inner.x, y: inner.y + inner.h - foot * 0.08 });
  const words = 'Plain label. Same contents.';
  if (inner.w - taken > 52 && foot > 6) press.text(ink, words, { face: SMALL, size: Math.min(foot * 0.42, 4.4), x: inner.x + inner.w, y: inner.y + inner.h - foot * 0.12, align: 'right' });

  // What faces the neighbour, or the wall.
  area.quiet.forEach((back, i) => {
    if (back.w < 14) return;
    const type = { face: SMALL, size: Math.min(FINE * 1.3, back.w / 9), leading: 1.16, gap: 0.6 };
    if (i === 0) column(press, onGround, { ...back, y: h * 0.12, h: h * 0.7 }, [`${name}, ${size}.`, `Put up for ${makerOf(brand)}. ${words}`], type);
    smallMarks(press, onGround, back.x, h * 0.82, Math.min(h * 0.1, back.w / 5), id);
  });
}

/** Ink on paper; the ink of the colour itself if the brand is black. */
const inksOf = (brand: Product['brand']): [Ink, Ink] => {
  const colour = colourOf(brand);
  return [colour, colour === 'ink' || !(colour in palette) ? 'cocoa' : 'ink'];
};

export function printPlain(product: ProductId, size: Size = CELL): HTMLCanvasElement {
  const { package: shape, brand } = products.get(product);
  const area = areaOf(packages.get(shape).id);
  return print(area, { inks: inksOf(brand), paper: 'milk', name: `${product}/plain` }, size, (press) => draw(press, area, product)).canvas;
}

/** The same, stencilled on the card. */
export function printPlainCarton(product: ProductId, size: Size = CELL): HTMLCanvasElement {
  const goods = products.get(product);
  const { name, brand, carton, size: each } = goods;
  return print(CARTON, { inks: ['ink', colourOf(brand)], paper: CARD, name: `${product}/plain carton`, slip: 0.9, grain: 2.4, fibres: 0 }, size, (press) => {
    const [ink, colour] = press.inks as [Ink, Ink];
    press.move({ x: 100, y: 100, scale: 1.45 }, () => pictureOf(goods)(press, { main: colour, dark: ink, light: CARD, screen: { pitch: 4 } }));
    setLines(press, ink, makerOf(brand), { x: 196, y: 26, w: 184, h: 26 }, 'left', 24);
    press.fill(ink, box(196, 56, 184, 2.4));
    setLines(press, ink, name, { x: 196, y: 62, w: 184, h: 76 }, 'left', 42);
    press.fill(ink, box(196, 142, 184, 2.4));
    setLines(press, ink, `${carton} × ${each}`, { x: 196, y: 149, w: 184, h: 26 }, 'left', 24);
  }).canvas;
}
