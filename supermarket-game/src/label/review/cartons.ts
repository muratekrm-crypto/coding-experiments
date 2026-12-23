/** Cartons from the front, with the print where the shape in art/goods has it. */
import { palette } from '../../data';
import { CARD } from '../carton';
import { printCarton, type Design } from '../library';

/** The print covers this share of a side's width. */
const PRINT = 0.8;
/** Height of a side by its width. Real ones differ from product to product. */
const HIGH = 0.62;

export function drawCartons(ctx: CanvasRenderingContext2D, designs: readonly Design[], width: number, height: number): void {
  const gap = 18;
  let columns = 1;
  const sideFor = (n: number) => (width - gap) / n - gap;
  while (Math.ceil(designs.length / columns) * (sideFor(columns) * HIGH + gap) + gap > height) columns++;
  const w = sideFor(columns);
  const h = w * HIGH;
  designs.forEach((design, i) => {
    const [x, y] = [gap + (i % columns) * (w + gap), gap + Math.floor(i / columns) * (h + gap)];
    ctx.fillStyle = palette[CARD];
    ctx.fillRect(x, y, w, h);
    // Tape over the middle of the lid, folded down a little.
    ctx.fillStyle = 'rgba(140, 106, 80, 0.45)';
    ctx.fillRect(x + w * 0.45, y, w * 0.1, h * 0.09);
    ctx.drawImage(printCarton(design).canvas, x + (w * (1 - PRINT)) / 2, y + (h - (w * PRINT) / 2) * 0.62, w * PRINT, (w * PRINT) / 2);
  });
}
