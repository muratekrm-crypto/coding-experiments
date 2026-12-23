/** Finds the label of a product, loads what it needs and prints it, at any size, in the build as well as in the game. */
import { brands, products } from '../data';
import type { BrandId, Ink, ProductId } from '../data/types';
import { areaOf, type Area } from './area';
import { CARD, CARTON, drawCarton } from './carton';
import { rgbOf } from './colour';
import { Press, type Marked, type Printed, type Watch } from './press';
import { proof } from './proof';
import { loadFaces, type Context } from './type';
import type { Goods, Label, LabelBrand } from './types';

/** One file per brand, loaded when the first of its labels is wanted: rules in brands/, products in products/. */
const brandFiles = import.meta.glob<{ brand: LabelBrand }>('./brands/*.ts');
const labelFiles = import.meta.glob<{ labels: Record<ProductId, Label> }>('./products/*.ts');

export interface Design {
  brand: LabelBrand;
  goods: Goods;
}

export interface Size {
  width: number;
  height: number;
}

/** A layer of the texture array. */
export const CELL: Size = { width: 512, height: 256 };

export function hasLabels(brand: BrandId): boolean {
  return `./brands/${brand}.ts` in brandFiles && `./products/${brand}.ts` in labelFiles;
}

/** All products that have a label, in the order of the tables. */
export async function labelled(): Promise<ProductId[]> {
  const known = new Set<ProductId>();
  for (const [path, load] of Object.entries(labelFiles)) {
    const brand = path.slice(path.lastIndexOf('/') + 1, -3);
    if (hasLabels(brand)) for (const id of Object.keys((await load()).labels)) known.add(id);
  }
  return products.all.map(({ id }) => id).filter((id) => known.has(id));
}

export async function loadDesign(id: ProductId): Promise<Design> {
  const product = products.get(id);
  const loadBrand = brandFiles[`./brands/${product.brand}.ts`];
  const loadLabel = labelFiles[`./products/${product.brand}.ts`];
  if (!loadBrand || !loadLabel) throw new Error(`Nobody has drawn labels for ${product.brand}`);
  const [{ brand }, { labels }] = await Promise.all([loadBrand(), loadLabel()]);
  const label = labels[id];
  if (!label) throw new Error(`Nobody has drawn a label for ${id}`);
  await loadFaces(brand.faces);
  return { brand, goods: { product, label, maker: brands.get(product.brand).name } };
}

export interface Print {
  canvas: HTMLCanvasElement;
  /** Every line of type on it, and its bars and marks. */
  printed: Printed[];
  marked: Marked[];
}

export interface PrintOptions extends Partial<Size> {
  watch?: Watch;
}

/** Prints a label whose brand is loaded. Takes about 80 ms at 512 × 256 on a slow processor, a quarter of that at half the size. */
export function printLabel({ brand, goods }: Design, options: PrintOptions = {}): Print {
  const area = areaOf(goods.product.package);
  const { inks, paper } = goods.label;
  return print(area, { inks: inks.filter((ink) => ink !== undefined), paper, name: goods.product.id, slip: brand.slip, grain: brand.grain }, options, (press) =>
    brand.draw(press, goods),
  );
}

/** The print for its carton. Its ground is the plain colour of the card. */
export function printCarton({ brand, goods }: Design, options: PrintOptions = {}): Print {
  const inks = brand.carton.inks(goods.label).filter((ink) => ink !== undefined);
  return print(CARTON, { inks, paper: CARD, name: `${goods.product.id}/carton`, slip: 0.9, grain: 2.4, fibres: 0 }, options, (press) => drawCarton(press, brand, goods));
}

interface Run {
  inks: readonly Ink[];
  paper?: Ink;
  /** The same name always gives the same print. */
  name: string;
  slip?: number;
  grain?: number;
  /** How much the paper shows of itself, as much as `grain` unless given. */
  fibres?: number;
}

/** Any drawing, on any area. */
export function print(area: Area, { inks, paper = 'paper', name, slip = 0.15, grain = 1, fibres = grain }: Run, options: PrintOptions, draw: (press: Press) => void): Print {
  const { width = CELL.width, height = CELL.height, watch = null } = options;
  // Every pixel is the mean of 16 samples; of 4 on large pictures, where nobody can tell.
  const times = width > CELL.width ? 2 : 4;
  const separation = canvasOf(width * times, height * times);
  const press = new Press(separation.ctx, width * times, height * times, area, inks, paper);
  press.watch = watch;
  draw(press);
  const look = { w: area.w, h: area.h, slip, grain, fibres, folds: area.map === 'panels' ? [0, area.front.w, area.w] : [], seed: name };
  const { data } = proof(separation.ctx.getImageData(0, 0, width * times, height * times), inks.map(rgbOf), rgbOf(paper), width, height, look);
  const { canvas, ctx } = canvasOf(width, height);
  ctx.putImageData(new ImageData(data as Uint8ClampedArray<ArrayBuffer>, width, height), 0, 0);
  return { canvas, printed: press.printed, marked: press.marked };
}

/** Drawn by the processor, because we read it back and because every machine should draw the same. */
function canvasOf(width: number, height: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D & Context } {
  // A worker has no page; there it is one without a place in it, and nobody asks for more than its picture.
  const canvas = typeof document === 'undefined' ? (new OffscreenCanvas(width, height) as unknown as HTMLCanvasElement) : document.createElement('canvas');
  Object.assign(canvas, { width, height });
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('This browser does not draw');
  return { canvas, ctx };
}
