/** The small honest things every label carries: bars, the mark for the crate, weights. */
import type { Ink } from '../data/types';
import { hashText } from '../shared/hash';
import type { Box } from './area';
import type { Press } from './press';
import { box, join, polygon, svg } from './shape';

/** A row of bars, different for every product. A pattern, not a code: nothing in Ternsea could read it. */
export function bars(press: Press, ink: Ink, { x, y, w, h }: Box, name: string): void {
  press.mark('bars', { x, y, w, h });
  const [a, b] = hashText(name);
  // Two bits per bar: how wide it is, and how wide the gap after it.
  const units: number[] = [];
  for (let i = 0; i < 16; i++) units.push(1 + ((a >>> (i * 2)) & 1) + ((b >>> i) & 1), 1 + ((a >>> (i * 2 + 1)) & 1));
  const unit = w / (units.reduce((sum, wide) => sum + wide, 0) - (units.at(-1) as number));
  const all = new Path2D();
  let at = x;
  units.forEach((wide, i) => {
    if (i % 2 === 0) all.rect(at, y, wide * unit, h);
    at += wide * unit;
  });
  press.fill(ink, all);
}

/** "Bring the crate back": a crate with an arrow that turns round into it. `size` is its width. */
export function crateMark(press: Press, ink: Ink, x: number, y: number, size: number): void {
  press.move({ x, y, scale: size / 20 }, () => {
    press.mark('crate', { x: 0, y: 0, w: 20, h: 20 });
    press.fill(ink, join(box(0, 11, 20, 2.6), box(0, 15.4, 20, 2.6), box(0, 9, 2.8, 11), box(17.2, 9, 2.8, 11)));
    press.stroke(ink, svg('M3.2 7.4 A7 7 0 0 1 15.2 4.2'), 2.4, 'butt');
    press.fill(ink, polygon([[11.6, 6.6], [18.6, 7.6], [17.2, 0.6]]));
  });
}

/** "This way up": two arrows on a line. `size` is the width, as below. */
export function arrowsUp(press: Press, ink: Ink, x: number, y: number, size: number): void {
  press.move({ x, y, scale: size / 20 }, () => {
    for (const left of [1, 11]) press.fill(ink, polygon([[left + 4, 0], [left + 8, 6.4], [left + 5.4, 6.4], [left + 5.4, 15], [left + 2.6, 15], [left + 2.6, 6.4], [left, 6.4]]));
    press.fill(ink, box(0, 17, 20, 2.4));
  });
}

/** An umbrella: cartons go soft in the rain. */
export function keepDry(press: Press, ink: Ink, x: number, y: number, size: number): void {
  press.move({ x, y, scale: size / 20 }, () => {
    press.fill(ink, svg('M0 10.4 C1 -2 19 -2 20 10.4 C17.6 8.2 15.2 8.2 13.4 10.4 C11.4 8.2 8.6 8.2 6.6 10.4 C4.8 8.2 2.4 8.2 0 10.4 Z'));
    press.stroke(ink, svg('M10 8 V16.4 C10 20 14.6 20 14.6 16.6'), 1.8, 'butt');
  });
}
