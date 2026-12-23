/** Fish that swim to the right. The body runs from the tail at x = 0 to the snout at x = 100, thick around y = 0. */
import type { Press } from '../press';
import { between, brush, circle, svg } from '../shape';
import type { Tones } from './tones';

interface Shape {
  /** Greatest thickness above and below the middle, and where it is. */
  up: number;
  down: number;
  where: number;
  tail: string;
  fins: string;
  /** Lines cut into both. */
  rays: string;
}

const shapes = {
  sardine: {
    up: 12.5, down: 13.5, where: 0.55,
    tail: 'M5 -2.4 C-1 -5 -8 -11 -15 -18 C-13 -9 -10 -4 -7 0 C-10 4 -13 9 -15 18 C-8 11 -1 5 5 2.4 Z',
    fins: 'M42 -9 L46 -18.5 C51 -16.5 56 -13.5 61 -10 Z M49 11 L46 20 C52 18.5 57 15 60 11 Z M23 7 L20.5 13.5 C26 13 30 11 33 8 Z',
    rays: 'M48 -10.5 L49 -14.5 M53 -10.5 L53.4 -12.8 M50 13.6 L49.4 17 M54.4 13 L54.4 15 M-2 -3 L-9 -9.6 M-3 0 L-7 -3 M-3 0 L-7 3 M-2 3 L-9 9.6',
  },
  mackerel: {
    up: 14.5, down: 12.5, where: 0.6,
    tail: 'M5 -2.4 C-1 -5 -9 -12 -17 -21 C-14 -10 -10 -4 -7 0 C-10 4 -14 10 -17 21 C-9 12 -1 5 5 2.4 Z',
    fins: 'M55 -12 L60 -23 C65 -20.5 70 -16.5 74 -12 Z M27 -9 L29.5 -16.5 C34 -15 38 -13 42 -10.5 Z M56 11 L53.5 19.5 C59 18 64 14.6 67 10.5 Z M23 7 L20.5 13 C26 12.6 30 10.6 33 8 Z',
    rays: 'M61.4 -14.5 L62.4 -19 M66 -14.5 L66.8 -16.6 M57 13.4 L56.6 16.6 M-2 -3 L-10 -11 M-3 0 L-7 -3 M-3 0 L-7 3 M-2 3 L-10 11',
  },
  tuna: {
    up: 17.5, down: 17, where: 0.58,
    tail: 'M6 -2 C0 -7 -6 -18 -13 -27 C-11 -12 -10 -5 -8 0 C-10 5 -11 12 -13 27 C-6 18 0 7 6 2 Z',
    fins: 'M36 -14 C39 -21 43 -25.6 50 -28.4 C48 -23 49 -19 55 -15 Z M45 15 C45 21 47 25 52 29 C51 23 53 19 58 15 Z',
    rays: 'M43.4 -19.6 L46.4 -24 M49.6 18.4 L50 22.6 M-3 -5 L-9 -16 M-3 5 L-9 16',
  },
} as const satisfies Record<string, Shape>;

export type FishKind = keyof typeof shapes;

/** The lines of its back and belly, as functions of x: for whatever fills the fish. */
export interface Outline {
  back(x: number): number;
  belly(x: number): number;
}

/** Thin at the tail, round at the snout, with a rather flat forehead. */
function thickness(x: number, most: number, where: number): number {
  const t = Math.min(1, Math.max(0, x / 100));
  if (t < where) return most * (0.17 + 0.83 * Math.sin((t / where) * (Math.PI / 2)) ** 1.05);
  return most * Math.max(0, 1 - ((t - where) / (1 - where)) ** 2.1) ** 0.72;
}

/** A fish without markings, with a rim of `light` around it. `inner` prints on its body before the face is cut. */
export function fish(press: Press, { main, light }: Pick<Tones, 'main' | 'light'>, kind: FishKind, inner?: (outline: Outline) => void): void {
  const { up, down, where, tail, fins, rays } = shapes[kind];
  const outline: Outline = { back: (x) => -thickness(x, up, where), belly: (x) => thickness(x, down, where) };
  const body = between(0, 100, outline.back, outline.belly, 0.5);
  for (const part of [tail, fins].map(svg)) {
    press.stroke(light, part, 3);
    press.fill(main, part);
  }
  press.stroke(light, svg(rays), 0.9);
  press.stroke(light, body, 3);
  press.fill(main, body);
  inner?.(outline);
  if (kind === 'mackerel') press.inside(body, () => stripes(press, light, outline));
  press.fill(light, circle(89, -3.4, 3.1));
  press.fill(main, circle(89.8, -3.4, 1.5));
  press.stroke(light, svg(`M82 ${-up * 0.62} C86 -4 86 4 82 ${down * 0.6}`), 1.3);
  press.stroke(light, svg('M99 1.4 C96 3.2 93 4 90.5 4'), 1.1);
}

function stripes(press: Press, ink: Tones['light'], { back }: Outline): void {
  for (let x = 18; x < 74; x += 5) {
    press.fill(ink, brush([[x + 2.4, back(x) - 2], [x, back(x) + 1], [x + 2.2, back(x) + 3.6]], (t) => 1.05 * (1 - t * 0.8)));
  }
}

/** Rows of scales, for a fish that carries no name. */
export function scales(press: Press, ink: Tones['light'], { back, belly }: Outline): void {
  press.inside(between(8, 76, back, belly, 0.5), () => {
    for (let row = -4; row <= 4; row++) {
      for (let x = 6; x < 80; x += 8) {
        const [cx, cy] = [x + (row % 2) * 4, row * 5];
        press.stroke(ink, svg(`M${cx} ${cy - 3.6} C${cx - 4.6} ${cy - 2} ${cx - 4.6} ${cy + 2} ${cx} ${cy + 3.6}`), 1);
      }
    }
  });
}
