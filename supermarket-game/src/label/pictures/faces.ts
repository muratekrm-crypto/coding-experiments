/** Sun and moon with faces. Both have a radius of 50 around the origin and look to the left. */
import type { Press } from '../press';
import { circle, svg } from '../shape';
import type { Tones } from './tones';

/** `main` the disc, `dark` the features, `light` the cheeks. */
export function sunFace(press: Press, { main, dark, light }: Tones): void {
  press.fill(main, circle(0, 0, 50));
  press.fill(light, circle(-31, 13, 9));
  press.fill(light, circle(27, 13, 10));
  // Brow and nose in one line, as one would cut them.
  press.stroke(dark, svg('M-33 -17 C-26 -26 -14 -24 -9 -16 C-7 -6 -11 4 -16 11 C-15 16 -9 17 -4 14'), 3.6);
  press.stroke(dark, svg('M8 -17 C15 -26 28 -25 34 -16'), 3.6);
  for (const x of [-23, 19]) {
    press.fill(dark, svg(`M${x - 10} -5 C${x - 5} -14 ${x + 6} -14 ${x + 11} -5 C${x + 6} 0 ${x - 5} 0 ${x - 10} -5 Z`));
    press.fill(main, circle(x - 2.6, -6.4, 2.4));
  }
  press.fill(dark, svg('M-25 23 C-14 27 4 27 17 21 C12 37 -15 40 -25 23 Z'));
  press.fill(light, svg('M-14 32.4 C-8 28.6 2 28.6 7 30.6 C1 35.4 -8 36 -14 32.4 Z'));
}

/** A crescent that sleeps, its face in the hollow side. */
export function moonFace(press: Press, { main, dark, light }: Tones): void {
  press.fill(main, svg(`M-24 -46 C4 -58 34 -46 46 -18 C56 8 46 38 20 48 C4 54 -14 51 -28 41 C-20 42 -12 40 -8 35
    C-6 32 -9 30 -13 29 C-17 28 -18 25 -15 23 C-19 22 -20 18 -17 16 C-19 13 -18 11 -15 9 C-20 9 -26 7 -25 3 C-23 -3 -14 -8 -13 -15 C-12 -28 -14 -38 -24 -46 Z`));
  press.fill(light, circle(17, 17, 9));
  press.stroke(dark, svg('M-6 -8 C-1 0 9 0 15 -8'), 3.4);
  press.stroke(dark, svg('M-2 -3.6 L-4 2 M4.5 -2 L4.5 4 M11 -3.6 L13.5 1.6'), 2.4);
  press.stroke(dark, svg('M-9 -19 C-2 -26 10 -25 17 -17'), 3.2);
  press.stroke(dark, svg('M-16 19.4 C-10 21 -5 20 -1 15'), 2.8);
}

/** Head thrown back, eyes shut, mouth wide open: hair, face, mouth and two eyes. `light` the teeth. */
export function laugh(press: Press, { main, dark, light }: Tones): void {
  press.fill(dark, circle(6, -47, 14));
  press.fill(dark, svg('M-48 6 C-54 -30 -28 -48 2 -48 C34 -48 54 -28 48 6 C46 22 40 30 36 30 H-36 C-42 28 -46 18 -48 6 Z'));
  press.fill(main, svg('M-38 -8 C-22 -10 -8 -18 -2 -30 C8 -18 24 -12 38 -10 C44 24 28 50 0 50 C-28 50 -44 24 -38 -8 Z'));
  press.stroke(dark, svg('M-29 3 C-25 -5 -14 -5 -10 3 M10 3 C14 -5 25 -5 29 3'), 4);
  press.fill(dark, svg('M-25 14 C-10 18 10 18 25 14 C24 34 12 43 0 43 C-12 43 -24 34 -25 14 Z'));
  press.fill(light, svg('M-20 17 C-8 20 8 20 20 17 C19 22 17 25 15 26 C5 28 -5 28 -15 26 C-17 25 -19 22 -20 17 Z'));
}

/** A woman looking to the left, hair up. `main` the skin, `dark` the hair, `light` lips and earring. */
export function profile(press: Press, { main, dark, light }: Tones): void {
  press.fill(dark, circle(38, -34, 15));
  press.fill(main, svg(`M-14 -44 C-26 -40 -30 -30 -29 -20 C-31 -13 -36 -8 -41 -1 C-42 2 -39 4 -35 4 C-36 7 -36 9 -37 11 C-39 13 -38 16 -36 17 C-38 19 -37 22 -35 23
    C-36 29 -31 34 -20 33 C-12 32 -8 34 -7 40 C-6 46 -10 52 -18 58 H36 C28 46 26 34 28 22 L30 -30 Z`));
  press.fill(dark, svg('M-20 -44 C-10 -58 24 -58 36 -38 C48 -18 42 8 28 24 C22 16 20 10 12 8 C6 0 8 -8 4 -14 C-6 -16 -18 -24 -20 -44 Z'));
  press.fill(light, svg('M-37 11 C-31 11 -28 13 -26 16 C-28 21 -31 22 -36 22 C-37 20 -37 18.6 -35.6 17 C-38 15 -38.4 13 -37 11 Z'));
  press.stroke(dark, svg('M-27 -12 C-22 -8 -16 -8 -12 -12 M-28 -23 C-24 -29 -16 -30 -10 -26'), 2.8);
  press.fill(light, circle(11, 18, 4.6));
}
