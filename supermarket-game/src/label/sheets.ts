/**
 * All prints on sheets of 2048 × 2048, 32 to a sheet, as the game loads them: `labels/index.json` says where each one is.
 * The build draws them here, in the page, see art/labels/build.mjs.
 */
import type { ProductId } from '../data/types';
import { CELL, labelled, loadDesign, printCarton, printLabel, type Design, type Print } from './library';

export const COLUMNS = 4;
export const ROWS = 8;
/** Share of the quality an unpacked picture has. */
const QUALITY = 0.85;

/** Sheet, counted from 0 in its own list, and cell, counted from the upper left along the rows. */
export type Place = readonly [sheet: number, cell: number];

interface Prints {
  /** File names next to the index. */
  sheets: string[];
  places: Record<ProductId, Place>;
}

export interface SheetIndex {
  /** Pixels of a sheet's side and of one cell. */
  size: number;
  cell: readonly [width: number, height: number];
  labels: Prints;
  /** Printed on the side of a carton, on the colour of the ink "sand". */
  cartons: Prints;
}

export interface Sheets {
  index: SheetIndex;
  /** WebP pictures as base64, by file name. */
  files: Record<string, string>;
}

export async function drawSheets(): Promise<Sheets> {
  const designs = await Promise.all((await labelled()).map(loadDesign));
  const files: Sheets['files'] = {};

  const pack = async (kind: 'labels' | 'cartons', print: (design: Design) => Print): Promise<Prints> => {
    const prints: Prints = { sheets: [], places: {} };
    for (let first = 0; first < designs.length; first += COLUMNS * ROWS) {
      const sheet = document.createElement('canvas');
      [sheet.width, sheet.height] = [CELL.width * COLUMNS, CELL.height * ROWS];
      const ctx = sheet.getContext('2d');
      if (!ctx) throw new Error('This browser does not draw');
      designs.slice(first, first + COLUMNS * ROWS).forEach((design, cell) => {
        ctx.drawImage(print(design).canvas, (cell % COLUMNS) * CELL.width, Math.floor(cell / COLUMNS) * CELL.height);
        prints.places[design.goods.product.id] = [prints.sheets.length, cell];
      });
      const name = `${kind}-${prints.sheets.length}.webp`;
      prints.sheets.push(name);
      files[name] = sheet.toDataURL('image/webp', QUALITY).split(',')[1] ?? '';
    }
    return prints;
  };

  const [labels, cartons] = [await pack('labels', printLabel), await pack('cartons', printCarton)];
  return { index: { size: CELL.width * COLUMNS, cell: [CELL.width, CELL.height], labels, cartons }, files };
}
