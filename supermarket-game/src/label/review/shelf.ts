/** Shelves full of labels, seen straight from the front. */
import { packages, palette, products } from '../../data';
import type { ProductId } from '../../data/types';
import { drawUnit } from './unit';

type Sheet = CanvasRenderingContext2D;

export interface Shelf {
  /** One block after the other. */
  products: readonly ProductId[];
  /** Units side by side and on top of each other in each block. */
  columns: number;
  layers: number;
}

/** Metres between two units, two blocks, and of air above the goods. */
const GAP = 0.004;
const BETWEEN = 0.018;
const AIR = 0.05;
const BOARD = 0.022;

const shapeOf = (id: ProductId) => packages.get(products.get(id).package);

export function sizeOfShelf({ products: ids, columns, layers }: Shelf): { w: number; h: number } {
  const w = ids.reduce((sum, id) => sum + columns * (shapeOf(id).w + GAP) + BETWEEN, BETWEEN);
  return { w, h: Math.max(...ids.map((id) => shapeOf(id).h * layers)) + AIR + BOARD };
}

/** Draws one shelf with its upper left corner at x, y, `k` pixels per metre. `width` in metres, at least that of its goods. */
export function drawShelf(ctx: Sheet, labels: ReadonlyMap<ProductId, HTMLCanvasElement>, shelf: Shelf, x: number, y: number, width: number, k: number): void {
  const { w, h } = sizeOfShelf(shelf);
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  const floor = Math.round((h - BOARD) * k);
  const dark = ctx.createLinearGradient(0, 0, 0, floor);
  dark.addColorStop(0, '#7a6349');
  dark.addColorStop(1, '#a58a66');
  ctx.fillStyle = dark;
  ctx.fillRect(0, 0, width * k, floor);
  let left = BETWEEN + (width - w) / 2;
  for (const id of shelf.products) {
    const shape = shapeOf(id);
    const label = labels.get(id);
    if (!label) continue;
    const unit = drawUnit(id, label, k);
    for (let i = 0; i < shelf.columns; i++) {
      const at = Math.round((left + i * (shape.w + GAP)) * k);
      ctx.fillStyle = 'rgba(37, 33, 45, 0.35)';
      ctx.fillRect(at + unit.width, floor - unit.height * shelf.layers + 0.01 * k, 0.006 * k, unit.height * shelf.layers);
      for (let j = 1; j <= shelf.layers; j++) ctx.drawImage(unit, at, floor - unit.height * j);
    }
    left += shelf.columns * (shape.w + GAP) + BETWEEN;
  }
  ctx.fillStyle = palette.oat;
  ctx.fillRect(0, floor, width * k, BOARD * k);
  ctx.fillStyle = 'rgba(37, 33, 45, 0.3)';
  ctx.fillRect(0, floor, width * k, 0.002 * k);
  ctx.restore();
}
