/** What stands on a table. About 100 × 100 around the origin, light from the upper left. */
import type { Press } from '../press';
import { brush, circle, ellipse, svg, type Dot } from '../shape';
import type { Tones } from './tones';

/** A bowl of soup from above, a line of cream stirred in. `main` is the soup, `light` the bowl. */
export function bowl(press: Press, { main, dark, light, screen }: Tones): void {
  press.fill(dark, circle(2.4, 3, 50));
  press.fill(light, circle(0, 0, 50));
  press.fill(dark, circle(0, 0, 42));
  press.fill(main, circle(1, 1.4, 40.2));
  // The rim throws its shade on the soup, from the side of the light.
  if (screen) press.tone(dark, circle(1, 1.4, 40.2), { x: -42, y: -42, w: 84, h: 84 }, screen, (x, y) => (Math.hypot(x - 11, y - 13) - 40) / 22);
  const cream = Array.from({ length: 26 }, (_, i): Dot => {
    const [at, r] = [i * 0.46 + 0.6, 3 + i * 0.98];
    return [Math.cos(at) * r + 2, Math.sin(at) * r + 3];
  });
  press.fill(light, brush(cream, (t) => 2.6 * Math.sin(Math.PI * Math.min(1, t * 0.96 + 0.04)) ** 0.7, 160));
}

/** A cup from the side. The steam is in `main`, so that it shows on any ground. */
export function cup(press: Press, { main, dark, light, screen }: Tones): void {
  for (const [x, shift] of [[-14, 0], [2, 1], [18, 0]] as const) {
    press.fill(main, brush([[x, -21 - shift * 3], [x + 5, -31 - shift * 3], [x - 3, -42 - shift * 3], [x + 3, -54 - shift * 3]], (t) => 2.5 * Math.sin(Math.PI * t) + 0.3));
  }
  press.stroke(main, svg('M28 -5 C52 -12 54 20 20 22'), 6.4);
  const body = svg('M-37 -14 H35 C35 16 21 35 -1 35 C-23 35 -37 16 -37 -14 Z');
  press.fill(main, body);
  if (screen) press.tone(dark, body, { x: -37, y: -14, w: 72, h: 50 }, screen, (x, y) => (x + y * 0.5 - 6) / 44);
  press.fill(light, svg('M-29 -6 C-28 8 -23 18 -15 24 C-12 27 -8 23 -11 20 C-18 13 -21 5 -22 -6 C-22 -10 -29 -10 -29 -6 Z'));
  press.fill(dark, ellipse(-1, 41, 48, 5.4));
  press.fill(main, svg('M-50 38 C-34 44 32 44 48 38 C44 50 28 52 -1 52 C-30 52 -46 50 -50 38 Z'));
}

export function coffeeBean(press: Press, { main, dark, light, screen }: Tones): void {
  press.move({ turn: 0.6 }, () => {
    const skin = ellipse(0, 0, 34, 49);
    press.fill(main, skin);
    if (screen) press.tone(dark, skin, { x: -34, y: -49, w: 68, h: 98 }, screen, (x, y) => (Math.hypot(x + 10, y - 6) - 32) / 34);
    press.fill(dark, brush([[4, -50], [-7, -22], [2, 0], [9, 22], [-4, 50]], (t) => 1 + 3 * Math.sin(Math.PI * t)));
    press.fill(light, svg('M-26 6 C-28 -14 -20 -32 -10 -36 C-5 -37 -4 -32 -8 -29 C-16 -22 -20 -10 -19 5 C-19 11 -26 12 -26 6 Z'));
  });
}
