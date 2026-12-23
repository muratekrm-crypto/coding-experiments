/** What stands on a price tag and on the card of an empty slot: florins in our numerals, a face that says what people think of it, a name. */
import { palette, products } from '../../data/index';
import type { Ink, ProductId } from '../../data/types';
import type { TagFace } from '../../sim/state/prices';
import { measure, setFace, EM, type Context, type Face } from '../../label/type';
import { florins } from '../../ui/money';
import { fitText, LINE, NAME, SMALL } from './letters';
import { CLIP } from './plates';

/** Pixels of a picture: more than a tag ever has on the screen at arm's length. */
export const PRINT = { width: 224, height: 112 };
const { width: W, height: H } = PRINT;

const FACES: Readonly<Record<TagFace, Ink>> = { bargain: 'leaf', fair: 'sand', dear: 'tomato' };

/** Upside down, as textures want it. */
function pen(): OffscreenCanvasRenderingContext2D {
  const ctx = new OffscreenCanvas(W, H).getContext('2d');
  if (!ctx) throw new Error('This browser draws nothing in two dimensions');
  ctx.setTransform(1, 0, 0, -1, 0, H);
  ctx.fillStyle = palette.paper;
  ctx.fillRect(0, 0, W, H);
  return ctx;
}

/** `x` is its left end, `y` its baseline. */
function write(ctx: Context, ink: Ink, text: string, used: Face, size: number, x: number, y: number): void {
  ctx.save();
  setFace(ctx, used);
  ctx.fillStyle = palette[ink];
  ctx.translate(x - measure(ctx, text, used).left * size, y);
  ctx.scale(size / EM, size / EM);
  ctx.fillText(text, 0, 0);
  ctx.restore();
}

/** A stamp with two eyes and a mouth. It is small, so the mouth and the colour say everything. */
function drawFace(ctx: Context, face: TagFace, x: number, y: number, r: number): void {
  ctx.fillStyle = palette[FACES[face]];
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 2 * Math.PI);
  ctx.fill();
  const line = palette[face === 'fair' ? 'ink' : 'paper'];
  ctx.fillStyle = line;
  ctx.strokeStyle = line;
  ctx.lineWidth = r * 0.17;
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(x + side * r * 0.34, y - r * 0.24, r * 0.12, r * (face === 'dear' ? 0.2 : 0.15), 0, 0, 2 * Math.PI);
    ctx.fill();
  }
  ctx.beginPath();
  if (face === 'bargain') ctx.arc(x, y + r * 0.02, r * 0.52, 0.16 * Math.PI, 0.84 * Math.PI);
  else if (face === 'dear') ctx.arc(x, y + r * 0.8, r * 0.46, 1.22 * Math.PI, 1.78 * Math.PI);
  else {
    ctx.moveTo(x - r * 0.38, y + r * 0.36);
    ctx.lineTo(x + r * 0.38, y + r * 0.36);
  }
  ctx.stroke();
}

/** The lower third is the place for the yellow sticker of goods that are sold off: then the name matters less than the price. */
function printTag(product: ProductId, cents: number, face: TagFace): OffscreenCanvas {
  const ctx = pen();
  const { name } = products.get(product);
  // A thin printed line that follows the edge, clipped corners and all.
  const [m, c] = [H * 0.055, H * CLIP * 0.94];
  ctx.strokeStyle = palette.clay;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = H * 0.016;
  ctx.beginPath();
  ctx.moveTo(c + m * 0.4, m);
  ctx.lineTo(W - m, m);
  ctx.lineTo(W - m, H - m);
  ctx.lineTo(c + m * 0.4, H - m);
  ctx.lineTo(m, H - c - m * 0.4);
  ctx.lineTo(m, c + m * 0.4);
  ctx.closePath();
  ctx.stroke();
  ctx.globalAlpha = 1;

  // The amount is read from two metres, the face from one, the name only by who wants to know.
  const r = H * 0.15;
  const middle = H * 0.41;
  drawFace(ctx, face, H * 0.13 + r, middle, r);
  const text = florins(cents);
  const from = H * 0.48;
  const room = W - H * 0.11 - from;
  const { right, left, up } = measure(ctx, text, NAME);
  const size = Math.min((H * 0.6) / up, room / (right - left));
  write(ctx, 'ink', text, NAME, size, from + (room - (right - left) * size) / 2, middle + (up * size) / 2);

  const line = fitText(ctx, name, SMALL, W - H * 0.36, H * 0.17, 1);
  const wide = measure(ctx, name, SMALL).right * line.size;
  write(ctx, 'ink', name, SMALL, line.size, (W - wide) / 2 + H * 0.02, H * 0.87);
  return ctx.canvas;
}

/** Pale: it says what will stand here, and nothing is for sale yet. */
function printCard(product: ProductId): OffscreenCanvas {
  const ctx = pen();
  const [m, r] = [H * 0.09, H * 0.09];
  ctx.strokeStyle = palette.clay;
  ctx.lineWidth = H * 0.026;
  ctx.setLineDash([H * 0.085, H * 0.06]);
  ctx.globalAlpha = 0.8;
  ctx.beginPath();
  ctx.roundRect(m, m, W - 2 * m, H - 2 * m, r);
  ctx.stroke();
  const { lines, size } = fitText(ctx, products.get(product).name, NAME, W * 0.78, H * 0.56, 3);
  const top = (H - lines.length * size * LINE) / 2;
  ctx.globalAlpha = 0.72;
  lines.forEach((line, i) => write(ctx, 'ink', line, NAME, size, (W - measure(ctx, line, NAME).right * size) / 2, top + (i + 0.78) * size * LINE));
  return ctx.canvas;
}

export const tagPrinter = { tag: printTag, card: printCard };
