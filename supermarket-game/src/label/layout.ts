/** Small print, set the same way on every package: paragraphs in a column, the bars beside the crate. */
import type { Ink } from '../data/types';
import type { Box } from './area';
import { bars, crateMark } from './marks';
import type { Press } from './press';
import { measure, wrapText, type Face } from './type';

export interface Column {
  face: Face;
  /** Millimetres. */
  size: number;
  /** Distance of the lines and extra space between paragraphs, as shares of the size. */
  leading?: number;
  gap?: number;
  align?: 'left' | 'right';
  /** The last line stands on the foot of the box, instead of the first one hanging from its top. */
  foot?: boolean;
}

/** Breaks the paragraphs to the width of the box. */
export function column(press: Press, ink: Ink, box: Box, paragraphs: readonly string[], { face, size, leading = 1.15, gap = 0, align = 'left', foot = false }: Column): void {
  const lines = paragraphs.flatMap((text, i) => wrapText(press.ctx, text, face, box.w / size).map((line, k) => ({ line, skip: i > 0 && k === 0 ? gap : 0 })));
  const high = lines.reduce((sum, { skip }, i) => sum + (i > 0 ? leading : 0) + skip, 0) * size;
  let y = foot ? box.y + box.h - high : box.y + measure(press.ctx, 'H', face).up * size;
  lines.forEach(({ line, skip }, i) => {
    y += ((i > 0 ? leading : 0) + skip) * size;
    press.text(ink, line, { face, size, x: align === 'left' ? box.x : box.x + box.w, y, align });
  });
}

/** Bars and the crate that wants to come back, `h` high. Returns how wide they are. */
export function smallMarks(press: Press, ink: Ink, x: number, y: number, h: number, name: string): number {
  const [wide, gap] = [h * 2.6, h * 0.8];
  bars(press, ink, { x, y: y + h * 0.08, w: wide, h: h * 0.92 }, name);
  crateMark(press, ink, x + wide + gap, y, h);
  return wide + gap + h;
}
