/** What grows on a field and what a baker makes of it. About 100 × 100 around the origin, light from the upper left. */
import type { Press } from '../press';
import { brush, circle, pointOn, polygon, svg, type Dot } from '../shape';
import { gleam, roundShade, type Tones } from './tones';

const KERNEL = 'M0 2 C-9 -3 -10 -17 0 -27 C10 -17 9 -3 0 2 Z';

/** One ear that nods to the right. `main` the kernels, `dark` the stalk and the shade, `light` their edges. */
export function ear(press: Press, { main, dark, light, screen }: Tones): void {
  const stalk: Dot[] = [[-8, 58], [-7, 28], [-3, 0], [6, -26]];
  press.fill(dark, brush(stalk, () => 1.5));
  for (let i = 0; i <= 5; i++) {
    const [x, y, turn] = pointOn(stalk, 0.4 + i * 0.12);
    const size = 1.02 - i * 0.05;
    for (const side of i === 5 ? [0] : [-1, 1]) {
      press.move({ x, y, turn: turn + Math.PI / 2 + side * 0.62, scale: size }, () => {
        press.stroke(dark, svg('M0 -24 C1 -36 2 -44 4 -54'), 1.1);
        press.stroke(light, svg(KERNEL), 1.6);
        press.fill(main, svg(KERNEL));
        if (screen && side >= 0) press.tone(dark, svg(KERNEL), { x: 0, y: -27, w: 10, h: 29 }, screen, (px) => px / 14 + 0.1);
        press.fill(light, brush([[-3, -5], [-4, -12], [-1, -20]], (t) => 1 * Math.sin(Math.PI * t)));
      });
    }
  }
}

/** A loaf from the side, cut three times before it went in. */
export function loaf(press: Press, tones: Tones): void {
  const { main, dark, light } = tones;
  const crust = svg('M-52 20 C-60 -8 -38 -28 0 -29 C38 -28 60 -8 52 20 C50 30 -50 30 -52 20 Z');
  press.fill(main, crust);
  roundShade(press, tones, crust, { x: -54, y: -29, w: 108, h: 60 }, 0.8);
  for (const x of [-28, 0, 28]) {
    press.move({ x, y: -12 + Math.abs(x) * 0.12, turn: 0.55 }, () => {
      press.fill(dark, svg('M0 -19 C10 -10 10 10 0 19 C-10 10 -10 -10 0 -19 Z'));
      press.fill(light, svg('M-1 -15 C6 -8 6 8 -1 15 C-8 8 -8 -8 -1 -15 Z'));
    });
  }
}

/** Round, with a wavy edge and holes. The middle is free for a name or a stamp if `holes` is false. */
export function biscuit(press: Press, tones: Tones, holes = true): void {
  const { main, dark, light } = tones;
  const waves = 22;
  const edge = polygon(Array.from({ length: waves * 12 }, (_, i): Dot => {
    const at = (i / (waves * 12)) * Math.PI * 2;
    const r = 47.4 + 2.6 * Math.cos(at * waves);
    return [Math.cos(at) * r, Math.sin(at) * r];
  }));
  press.fill(main, edge);
  roundShade(press, tones, edge, { x: -50, y: -50, w: 100, h: 100 }, 0.8);
  press.stroke(light, circle(0, 0, 37.5), 1.8);
  gleam(press, light, 1.5, 1.5, 58);
  if (!holes) return;
  for (const [n, r] of [[1, 0], [6, 13], [12, 26]] as const) {
    for (let i = 0; i < n; i++) {
      const at = (i / n) * Math.PI * 2 + 0.26;
      press.fill(dark, circle(Math.cos(at) * r, Math.sin(at) * r, 2));
    }
  }
}
