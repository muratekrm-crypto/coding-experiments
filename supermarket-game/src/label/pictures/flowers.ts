/** Flowers, leaves, a feather. About 100 × 100 around the origin, light from the upper left. */
import type { Press } from '../press';
import { brush, circle, pointOn, polygon, svg, type Dot } from '../shape';
import { roundShade, type Tones } from './tones';

/** Head of a daisy. `main` the petals, `dark` the eye and the gaps, `light` where the eye shines. */
export function daisy(press: Press, tones: Tones, petals = 13): void {
  const { main, dark, light } = tones;
  for (let i = 0; i < petals; i++) {
    // Petals are never quite even.
    const [turn, long] = [(i / petals) * Math.PI * 2 + 0.05 * Math.sin(i * 5.1), 1 + 0.07 * Math.sin(i * 3.7)];
    press.move({ turn, scale: [1, long] }, () => {
      const petal = svg('M-3 -12 C-14 -28 -12 -47 0 -47 C12 -47 14 -28 3 -12 Z');
      press.stroke(dark, petal, 1.2);
      press.fill(main, petal);
      press.fill(dark, brush([[-1, -17], [-2.4, -26], [-1.4, -35]], (t) => 0.9 * (1 - t)));
    });
  }
  press.fill(dark, circle(0, 0, 16));
  press.fill(light, svg('M-11 -1 C-11 -8 -6 -11 -1 -11 C3 -11 2 -7 -1 -7 C-5 -6 -7 -4 -7 -1 C-7 2 -11 2 -11 -1 Z'));
}

export function tulip(press: Press, tones: Tones): void {
  const { main, dark, light } = tones;
  press.fill(dark, brush([[1, 0], [3, 24], [-1, 58]], () => 2.2));
  press.fill(dark, svg('M0 56 C-24 50 -36 24 -32 2 C-18 14 -4 32 0 56 Z M0 58 C14 48 28 32 28 12 C14 20 2 36 0 58 Z'));
  press.fill(light, brush([[-28, 10], [-18, 28], [-6, 50]], (t) => 1 - t * 0.7));
  press.fill(main, svg('M-20 -20 C-20 -34 -10 -46 1 -57 C12 -46 22 -34 22 -20 Z'));
  press.fill(light, brush([[1, -54], [-3, -40], [-9, -28]], (t) => 1.2 * Math.sin(Math.PI * t)));
  const cup = svg('M-27 -48 C-12 -42 -2 -30 1 -18 C4 -30 14 -42 28 -48 C34 -18 26 8 1 8 C-24 8 -34 -18 -27 -48 Z');
  press.stroke(light, cup, 1.8);
  press.fill(main, cup);
  roundShade(press, tones, cup, { x: -30, y: -48, w: 62, h: 56 });
  press.fill(light, svg('M-23 -30 C-25 -16 -20 -5 -12 0 C-8 1 -8 -3 -11 -6 C-17 -12 -18 -20 -17 -29 C-17 -34 -22 -35 -23 -30 Z'));
}

/** A rose from above: rings of petals that lie over each other. `light` the edges that catch the light. */
export function rose(press: Press, tones: Tones): void {
  const { main, dark, light } = tones;
  for (const turn of [0.5, 2.7, 4.6]) press.move({ turn }, () => press.fill(dark, svg('M30 -14 C44 -20 56 -12 60 0 C56 12 44 18 30 14 Z')));
  for (const [petals, away, size, begin] of [[5, 26, 24, 0.3], [4, 17, 19, 0.9], [3, 8.5, 13, 0.2]] as const) {
    for (let i = 0; i < petals; i++) {
      const turn = begin + (i / petals) * Math.PI * 2;
      press.move({ turn }, () => {
        const petal = svg(`M${away - size} ${-size * 0.9} C${away + size * 0.4} ${-size * 1.5} ${away + size * 1.1} ${-size * 0.7} ${away + size} ${size * 0.1} C${away + size * 1.05} ${size * 0.9} ${away + size * 0.2} ${size * 1.3} ${away - size} ${size * 0.9} Z`);
        press.stroke(dark, petal, 1.6);
        press.fill(main, petal);
        press.fill(light, brush([[away + size * 0.1, -size * 0.94], [away + size * 0.82, -size * 0.4], [away + size * 0.84, size * 0.3], [away + size * 0.4, size * 0.86]], (t) => size * 0.085 * Math.sin(Math.PI * t) ** 0.7));
      });
    }
  }
  press.fill(dark, brush([[-5, 1], [-1, -6], [6, -2], [3, 5], [-1, 2]], (t) => 1.5 * Math.sin(Math.PI * t) + 0.2));
}

/** A branch of olives. `dark` branch and shaded leaves, `main` lit leaves, `light` the fruit. */
export function olive(press: Press, { main, dark, light }: Tones): void {
  const branch: Dot[] = [[-46, 48], [-26, 18], [0, -6], [32, -30]];
  press.fill(dark, brush(branch, (t) => 1.9 - t * 1.2));
  for (let i = 0; i < 7; i++) {
    const [x, y, turn] = pointOn(branch, 0.12 + i * 0.138);
    for (const side of [-1, 1]) {
      press.move({ x, y, turn: turn + side * 0.72, scale: 1.02 - i * 0.05 }, () => press.fill(side < 0 ? main : dark, svg('M0 0 C8 -9 24 -10 36 0 C24 7 8 7 0 0 Z')));
    }
  }
  for (const [x, y] of [[-8, 24], [17, 8]] as const) {
    press.stroke(dark, svg(`M${x - 5} ${y - 16} L${x} ${y - 6}`), 1.6);
    press.move({ x, y: y + 4, turn: 0.35 }, () => {
      press.fill(light, svg('M0 -13 C9 -13 11 -4 10 3 C9 11 4 15 0 15 C-4 15 -9 11 -10 3 C-11 -4 -9 -13 0 -13 Z'));
      press.fill(main, svg('M-6 1 C-7 -5 -4 -9 0 -9 C2 -9 2 -6 0 -6 C-3 -5 -3 -2 -3 1 C-3 4 -6 4 -6 1 Z'));
    });
  }
}

/** A feather that has just landed. `main` its vane, `light` the quill, `dark` the barbs of the shaded half. */
export function feather(press: Press, { main, dark, light, screen }: Tones): void {
  const quill: Dot[] = [[-50, 54], [-28, 22], [4, -10], [46, -50]];
  const [above, below] = [-1, 1].map((side) => {
    // The barbs of one half: they part here and there, and stand off a little more towards the foot.
    const vane = new Path2D();
    const parts = [0.24, 0.42, 0.56, 0.78, 1];
    parts.slice(1).forEach((to, i) => {
      const from = parts[i] as number;
      const edge: Dot[] = [];
      for (let k = 0; k <= 12; k++) {
        const t = from + ((to - from) * k) / 12;
        const [x, y, turn] = pointOn(quill, t);
        const wide = side * 24 * Math.sin(Math.PI * Math.min(1, (t - 0.1) / 0.9) ** 0.8) ** 0.6 * (side < 0 ? 1 : 0.86);
        // Barbs lean towards the tip.
        const lean = 15 * (1 - t) + 4 + (k === 0 ? 5 : 0);
        edge.push([x + Math.cos(turn) * lean - Math.sin(turn) * wide, y + Math.sin(turn) * lean + Math.cos(turn) * wide]);
      }
      const root = (t: number): Dot => pointOn(quill, t).slice(0, 2) as unknown as Dot;
      vane.addPath(polygon([root(from), ...edge, root(to)]));
    });
    return vane;
  }) as [Path2D, Path2D];
  press.fill(main, above);
  press.fill(main, below);
  if (screen) press.tone(dark, below, { x: -60, y: -60, w: 120, h: 120 }, { ...screen, lines: true, turn: -0.25 }, 0.3);
  press.fill(light, brush(quill, (t) => 1.9 * (1 - t) + 0.3));
}
