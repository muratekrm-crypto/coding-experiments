/** Packages seen straight from the front, drawn flat: to judge labels without the 3D shapes. Not part of the game. */
import { packages, palette, products } from '../../data';
import type { PackageSpec, ProductId } from '../../data/types';

/** Pixels per metre in the middle of a screen 1080 pixels high, for something one metre away (view of 58 degrees). */
const NEAR = 540 / Math.tan((29 * Math.PI) / 180);

export const pixelsPerMetre = (distance: number): number => NEAR / distance;

type Sheet = CanvasRenderingContext2D;

/** Everything is drawn this much larger and then reduced, as a graphics card would smooth it. */
const FINER = 4;

/** One package, `k` pixels per metre, on a transparent ground as large as the package. */
export function drawUnit(id: ProductId, label: HTMLCanvasElement, k: number): HTMLCanvasElement {
  const shape = packages.get(products.get(id).package);
  const [width, height] = [Math.round(shape.w * k), Math.round(shape.h * k)];
  const [large, ctx] = sheetOf(width * FINER, height * FINER);
  ctx.scale((width * FINER) / shape.w, (height * FINER) / shape.h);
  if (shape.label.map === 'wrap') drawRound(ctx, shape, label);
  else drawFlat(ctx, shape, label);
  const [small, reduced] = sheetOf(width, height);
  reduced.imageSmoothingQuality = 'high';
  reduced.drawImage(large, 0, 0, width, height);
  return small;
}

export function sheetOf(width: number, height: number): [HTMLCanvasElement, Sheet] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('This browser does not draw');
  return [canvas, ctx];
}

/** A cylinder with rims of tin above and below the label. */
function drawRound(ctx: Sheet, { w, h, label: area }: PackageSpec, label: HTMLCanvasElement): void {
  const r = w / 2;
  ctx.fillStyle = palette.steel;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = palette.ice;
  for (const y of [0.0012, h - 0.0065]) ctx.fillRect(0, y, w, 0.0022);
  const strips = Math.ceil(w * 1600);
  // The label may be a little narrower than the way around, on bottles for example.
  const share = Math.min(1, area.around / (Math.PI * w));
  for (let i = 0; i < strips; i++) {
    const [a, b] = [i, i + 1].map((j) => Math.asin((j / strips) * 2 - 1) / (2 * Math.PI * share) + 0.5) as [number, number];
    ctx.drawImage(label, a * label.width, 0, (b - a) * label.width, label.height, (i * w) / strips, h - area.to, (w / strips) * 1.2, area.to - area.from);
  }
  const shade = ctx.createLinearGradient(0, 0, w, 0);
  shade.addColorStop(0, 'rgba(37, 33, 45, 0.34)');
  shade.addColorStop(0.14, 'rgba(255, 246, 226, 0.02)');
  shade.addColorStop(0.27, 'rgba(255, 246, 226, 0.2)');
  shade.addColorStop(0.4, 'rgba(255, 246, 226, 0)');
  shade.addColorStop(0.66, 'rgba(37, 33, 45, 0.06)');
  shade.addColorStop(1, 'rgba(37, 33, 45, 0.5)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, r * 2, h);
}

function drawFlat(ctx: Sheet, { id, w, h, label: area }: PackageSpec, label: HTMLCanvasElement): void {
  const isTin = id === 'flat_tin';
  const round = isTin ? 0.02 : id === 'bar' ? 0.0015 : 0.002;
  const outline = new Path2D();
  outline.roundRect(0, 0, w, h, round);
  ctx.save();
  ctx.clip(outline);
  ctx.fillStyle = isTin ? palette.steel : palette.milk;
  ctx.fillRect(0, 0, w, h);
  const wide = area.map === 'panels' ? w : area.around;
  const part = area.map === 'panels' ? w / area.around : 1;
  const face = new Path2D();
  face.roundRect((w - wide) / 2, h - area.to, wide, area.to - area.from, isTin ? 0.016 : 0);
  ctx.save();
  ctx.clip(face);
  ctx.drawImage(label, 0, 0, label.width * part, label.height, (w - wide) / 2, h - area.to, wide, area.to - area.from);
  ctx.restore();
  if (isTin) {
    ctx.strokeStyle = 'rgba(37, 33, 29, 0.3)';
    ctx.lineWidth = 0.0012;
    ctx.stroke(face);
  }
  const shade = ctx.createLinearGradient(0, 0, w * 0.5, h);
  shade.addColorStop(0, 'rgba(255, 246, 226, 0.12)');
  shade.addColorStop(1, 'rgba(37, 33, 45, 0.12)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}
