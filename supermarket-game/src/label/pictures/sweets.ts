/** Company for sun and moon, for a maker of sweets. All have a radius of 50 around the origin and look to the left. */
import type { Press } from '../press';
import { circle, polygon, sector, svg, type Dot } from '../shape';
import type { Tones } from './tones';

/** Brow, nose, eyes and mouth, as in faces.ts but smaller. `light` the cheeks, `shine` the light in the eyes. */
function features(press: Press, { dark, light, main }: Tones): void {
  press.fill(light, circle(-25, 10, 7.5));
  press.fill(light, circle(22, 10, 8.5));
  press.stroke(dark, svg('M-28 -14 C-22 -21 -12 -20 -8 -13 C-6 -5 -9 3 -13 8 C-12 12 -7 13 -3 10.6 M7 -14 C13 -20 23 -20 28 -13'), 3.2);
  for (const x of [-19, 15.5]) {
    press.fill(dark, svg(`M${x - 8.4} -4 C${x - 4} -11.6 ${x + 5} -11.6 ${x + 9} -4 C${x + 5} 0.4 ${x - 4} 0.4 ${x - 8.4} -4 Z`));
    press.fill(main, circle(x - 2.2, -5.4, 2));
  }
  press.fill(dark, svg('M-20 18 C-11 21.6 4 21.6 14 17 C10 30 -12 32 -20 18 Z'));
}

/** A hazelnut that still has its frill on. `main` the shell, `light` the lines of the frill and the cheeks. */
export function nutFace(press: Press, tones: Tones): void {
  const { main, dark, light } = tones;
  press.fill(main, svg('M0 51 C-6 48 -12 47 -20 44 C-40 36 -48 16 -46 -6 C-44 -26 -26 -36 0 -36 C26 -36 44 -26 46 -6 C48 16 40 36 20 44 C12 47 6 48 0 51 Z'));
  // Grain of the shell, and the light on it.
  press.stroke(dark, svg('M-40 2 C-38 18 -32 30 -20 38 M40 2 C38 18 32 30 20 38 M-9 41 L0 48 L9 41'), 1.5);
  press.stroke(light, svg('M-34 -2 C-34 6 -32 14 -28 20'), 3);
  press.move({ y: 7, scale: 0.92 }, () => features(press, tones));
  const frill = svg('M-51 -4 C-56 -30 -36 -50 -7 -51 C-5 -57 2 -61 9 -57 L7 -51 C36 -50 56 -30 51 -4 L45 -16 L37 -5 L30 -18 L20 -8 L10 -20 L0 -9 L-10 -20 L-20 -8 L-30 -18 L-37 -5 L-45 -16 Z');
  press.stroke(light, frill, 4.4);
  press.fill(dark, frill);
  press.stroke(light, svg('M-39 -17 C-36 -31 -24 -42 -10 -46 M-20 -17 C-19 -30 -13 -40 -5 -46 M0 -18 L0 -45 M20 -17 C19 -30 13 -40 5 -46 M39 -17 C36 -31 24 -42 10 -46'), 1.7);
}

/** A star baked from wafer: its points show the pattern of the iron. */
export function starFace(press: Press, tones: Tones): void {
  const { main, dark } = tones;
  const points = 8;
  const star = polygon(Array.from({ length: points * 2 }, (_, i): Dot => {
    const at = (i / points) * Math.PI - Math.PI / 2 + 0.12;
    const r = i % 2 ? 39 : 52;
    return [Math.cos(at) * r, Math.sin(at) * r];
  }));
  press.fill(main, star);
  press.inside(star, () => {
    const lines = Array.from({ length: 15 }, (_, i) => `M${(i - 7) * 9 - 60} -60 L${(i - 7) * 9 + 60} 60 M${(i - 7) * 9 + 60} -60 L${(i - 7) * 9 - 60} 60`);
    press.stroke(dark, svg(lines.join(' ')), 1.3, 'butt');
  });
  press.fill(dark, circle(0, 0, 38.4));
  press.fill(main, circle(0, 0, 36));
  press.move({ scale: 0.96 }, () => features(press, tones));
}

/** A sweet in its paper, both ends twisted. `main` the sweet, `light` the stripes of the paper. */
export function sweetFace(press: Press, tones: Tones): void {
  const { main, dark, light } = tones;
  for (const side of [-1, 1]) {
    press.move({ scale: [side, side], turn: 0.86 }, () => {
      const fan = svg('M31 0 C38 -4 44 -14 51 -25 L55 -17 L61 -19 L62 -10 L68 -8 L65 0 L68 8 L62 10 L61 19 L55 17 L51 25 C44 14 38 4 31 0 Z');
      press.stroke(dark, fan, 3);
      press.fill(light, fan);
      press.stroke(main, svg('M36 -1 L55 -13 M38 0 L64 -4 M38 1 L64 6 M36 1 L55 14'), 1.8);
    });
  }
  press.fill(dark, circle(0, 0, 38.6));
  press.fill(main, circle(0, 0, 36));
  // Stripes at the edge, where the paper turns away.
  press.inside(circle(0, 0, 36), () => {
    for (const at of [-0.75, 0.75, 2.39, 3.89]) press.fill(light, sector(0, 0, 30.4, 40, at - 0.3, at + 0.3));
  });
  press.move({ scale: 0.9 }, () => features(press, tones));
}
