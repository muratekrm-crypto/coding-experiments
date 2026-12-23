/** What stands on a price tag and on the card of an empty slot: florins in our numerals, what people think of it, a name. */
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

const FACES: Readonly<Record<TagFace, { ground: Ink; ink: Ink }>> = {
  bargain: { ground: 'leaf', ink: 'milk' }, fair: { ground: 'sand', ink: 'ink' }, dear: { ground: 'tomato', ink: 'milk' },
};
/** Share of the width that says what people think of the price. */
const FIELD = 0.31;

let sheet: OffscreenCanvasRenderingContext2D | null = null;

/** Upside down, as textures want it. Always the same sheet: whoever wants to keep a print copies it. */
function pen(): OffscreenCanvasRenderingContext2D {
  const ctx = (sheet ??= new OffscreenCanvas(W, H).getContext('2d'));
  if (!ctx) throw new Error('This browser draws nothing in two dimensions');
  ctx.globalAlpha = 1;
  ctx.setLineDash([]);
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

/** Two eyes and a mouth. They are small, so the mouth and the colour say everything. */
function drawFace(ctx: Context, face: TagFace, x: number, y: number, r: number): void {
  const line = palette[FACES[face].ink];
  ctx.fillStyle = line;
  ctx.strokeStyle = line;
  ctx.lineWidth = r * 0.2;
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(x + side * r * 0.42, y - r * 0.36, r * 0.15, r * (face === 'dear' ? 0.25 : 0.19), 0, 0, 2 * Math.PI);
    ctx.fill();
  }
  ctx.beginPath();
  if (face === 'bargain') ctx.arc(x, y - r * 0.02, r * 0.68, 0.14 * Math.PI, 0.86 * Math.PI);
  else if (face === 'dear') ctx.arc(x, y + r * 0.98, r * 0.6, 1.22 * Math.PI, 1.78 * Math.PI);
  else {
    ctx.moveTo(x - r * 0.52, y + r * 0.42);
    ctx.lineTo(x + r * 0.52, y + r * 0.42);
  }
  ctx.stroke();
}

/** The left end of the tag, in a colour one sees from across the shop, with the word for who stands before it. */
function drawField(ctx: Context, face: TagFace): void {
  const { ground, ink } = FACES[face];
  const [w, c] = [W * FIELD, H * CLIP];
  ctx.fillStyle = palette[ground];
  ctx.beginPath();
  ctx.moveTo(c, 0);
  ctx.lineTo(w, 0);
  ctx.lineTo(w, H);
  ctx.lineTo(c, H);
  ctx.lineTo(0, H - c);
  ctx.lineTo(0, c);
  ctx.fill();
  const middle = (w + W * 0.012) / 2;
  drawFace(ctx, face, middle, H * 0.39, H * 0.215);
  const { right, left } = measure(ctx, face, SMALL);
  const size = Math.min(H * 0.21, (w * 0.84) / (right - left));
  write(ctx, ink, face, SMALL, size, middle - ((right - left) * size) / 2, H * 0.83);
}

/** Every numeral on a wheel of its own; between two prices they stand between two numerals. */
function drawSum(ctx: Context, cents: number, shown: number, x: number, baseline: number, size: number): void {
  const text = florins(cents);
  if (shown === cents) {
    write(ctx, 'ink', text, NAME, size, x, baseline);
    return;
  }
  const { stops, up, left } = measure(ctx, text, NAME);
  const high = up * size * 1.25;
  const digits = text.replaceAll(/\D/g, '').length;
  let nth = 0;
  [...text].forEach((letter, i) => {
    const [from, to] = [stops[i] as number, stops[i + 1] as number];
    const isDigit = letter >= '0' && letter <= '9';
    if (!isDigit) {
      write(ctx, 'ink', letter, NAME, size, x + (from + measure(ctx, letter, NAME).left - left) * size, baseline);
      return;
    }
    // The one before the next larger wheel goes on takes it along, over the last five cents.
    const place = 10 ** (digits - 1 - nth++);
    const rest = shown % place;
    const at = Math.floor(shown / place) + (place === 1 ? 0 : Math.max(0, (rest - place + 5) / 5));
    const off = at - Math.floor(at);
    const middle = x + ((from + to) / 2 - left) * size;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x + (from - left) * size - 1, baseline - high * 0.93, (to - from) * size + 2, high * 1.06);
    ctx.clip();
    for (const k of [0, 1]) {
      const digit = String((Math.floor(at) + k) % 10);
      const its = measure(ctx, digit, NAME);
      write(ctx, 'ink', digit, NAME, size, middle - ((its.stops[1] as number) / 2 - its.left) * size, baseline + (k - off) * high);
    }
    ctx.restore();
  });
}

/** The lower third is the place for the yellow sticker of goods that are sold off: then the name matters less than the price. */
function printTag(product: ProductId, cents: number, face: TagFace, shown = cents): OffscreenCanvas {
  const ctx = pen();
  const { name } = products.get(product);
  drawField(ctx, face);

  // The amount is read from two metres, the colour from three, the name only by who wants to know.
  const middle = H * 0.38;
  const text = florins(cents);
  const [from, to] = [W * (FIELD + 0.035), W * 0.965];
  const { right, left, up } = measure(ctx, text, NAME);
  const size = Math.min((H * 0.56) / up, (to - from) / (right - left));
  drawSum(ctx, cents, shown, from + (to - from - (right - left) * size) / 2, middle + (up * size) / 2, size);

  const line = fitText(ctx, name, SMALL, to - from, H * 0.17, 1);
  const wide = measure(ctx, name, SMALL).right * line.size;
  write(ctx, 'ink', name, SMALL, line.size, (from + to - wide) / 2, H * 0.87);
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
