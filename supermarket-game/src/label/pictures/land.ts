/** Sky, sea and land, and the mills between them. */
import type { Ink } from '../../data/types';
import type { Press, Screen } from '../press';
import { between, box, brush, circle, sector, svg, type Dot } from '../shape';
import type { Tones } from './tones';

/** Rays around a point. Up to `solid` from its middle they are full, then they break into dots until `end`. */
export interface Rays {
  x: number;
  y: number;
  r: number;
  count: number;
  solid: number;
  end: number;
  screen: Screen;
  /** Which of them to print, by the angle where they begin, 0 to the right and growing clockwise. */
  wanted?: (angle: number) => boolean;
}

export function rays(press: Press, ink: Ink, { x, y, r, count, solid, end, screen, wanted }: Rays): void {
  const all = new Path2D();
  for (let i = 0; i < count; i++) {
    const at = (i / count) * Math.PI * 2;
    if (wanted?.(at) ?? true) all.addPath(sector(x, y, r, end, at, at + Math.PI / count));
  }
  press.inside(all, () => {
    press.fill(ink, circle(x, y, solid));
    press.tone(ink, all, { x: x - end, y: y - end, w: end * 2, h: end * 2 }, screen, (px, py) => (end - Math.hypot(px - x, py - y)) / (end - solid));
  });
}

export interface Waves {
  /** From here to there, at this height, and how far down the water goes. */
  from: number;
  to: number;
  y: number;
  floor: number;
  /** Length of a wave, and how far the row is moved along. */
  long: number;
  shift?: number;
  /** Lines along the backs of the waves. */
  cuts?: boolean;
}

/** A row of waves cut in lino: each climbs slowly and leans over. `gap` keeps it apart from the row behind and draws the cuts. */
export function waves(press: Press, ink: Ink, gap: Ink, { from, to, y, floor, long, shift = 0, cuts = true }: Waves): void {
  const k = long / 44;
  const first = from + shift - long * Math.ceil(shift / long + 1);
  const row = (rise: number) => {
    let line = `M${first} ${floor + rise} V${y - rise}`;
    for (let x = first; x < to; x += long) {
      line += ` L${x} ${y - rise} C${x + 14 * k} ${y - rise} ${x + 25 * k} ${y - 4 * k - rise} ${x + 33 * k} ${y - 12.5 * k - rise} C${x + 31 * k} ${y - 7 * k - rise} ${x + 34 * k} ${y - rise} ${x + long} ${y - rise}`;
    }
    return svg(`${line} V${floor + rise} Z`);
  };
  press.fill(gap, row(1.7 * k));
  press.fill(ink, row(0));
  if (!cuts) return;
  for (let x = first; x < to; x += long) {
    press.move({ x, y, scale: k }, () => {
      const cut = (dots: readonly Dot[], half: number) => press.fill(gap, brush(dots, (t) => half * Math.sin(Math.PI * t ** 0.6)));
      cut([[9, 2.6], [19, 0.6], [27, -4]], 0.8);
      cut([[15, 6], [25, 3.4], [31, -1.6]], 0.9);
      cut([[35, 3], [41, 4.4], [48, 4.2]], 0.7);
    });
  }
}

/** A field that runs over a hill, its furrows towards one point. 100 wide around the origin; `main` the earth, `light` the furrows. */
export function field(press: Press, { main, light }: Pick<Tones, 'main' | 'light'>, wide = 100): void {
  const hill = between(-wide / 2, wide / 2, (x) => -14 * Math.cos((x / wide) * Math.PI * 1.1), () => 42);
  press.fill(main, hill);
  press.inside(hill, () => {
    for (let i = -7; i <= 7; i++) {
      const [top, foot] = [i * wide * 0.028, i * wide * 0.13];
      press.fill(light, brush([[top - 8, -20], [top * 1.35 - 5, -6], [foot * 0.66, 16], [foot + 6, 46]], (t) => 0.35 + 2.3 * t ** 1.4));
    }
  });
}

/** The wheel of a water mill, all arcs, so that it seems to turn. `main` the wheel, `light` its gaps. */
export function wheel(press: Press, { main, light }: Pick<Tones, 'main' | 'light'>, blades = 9): void {
  for (let i = 0; i < blades * 2; i++) {
    press.move({ turn: (i / blades) * Math.PI }, () => press.fill(main, svg('M-5 -42 L-3 -53 C0 -54.4 4 -54.4 7 -53 L5 -42 Z')));
  }
  press.fill(main, circle(0, 0, 47));
  for (let i = 0; i < blades; i++) {
    press.move({ turn: (i / blades) * Math.PI * 2 }, () => press.fill(light, svg('M11 -7 C13 -21 20 -31 31.5 -26 C34 -22 37 -17 37.5 -11 C28 -15 19 -13 12.4 -4 Z')));
  }
  press.fill(light, circle(0, 0, 9.5));
  press.fill(main, circle(0, 0, 5));
}

/** A windmill. `main` the lit side, `dark` the other one and the frames of the sails, `light` their cloth. */
export function windmill(press: Press, { main, dark, light, screen }: Tones): void {
  const tower = svg('M-13 -12 H13 L21 50 H-21 Z');
  press.fill(main, tower);
  press.fill(dark, svg('M3 -12 H13 L21 50 H7 Z'));
  if (screen) press.tone(dark, svg('M-6 -12 H3 L7 50 H-9 Z'), { x: -9, y: -12, w: 16, h: 62 }, screen, (x) => (x + 9) / 18);
  press.fill(dark, svg('M-15 -11 C-14 -28 14 -28 15 -11 Z'));
  press.fill(light, svg('M-8 50 V38 C-8 32 1 32 1 38 V50 Z'));
  for (let i = 0; i < 4; i++) {
    press.move({ y: -18, turn: (i * Math.PI) / 2 + 0.36 }, () => {
      press.fill(light, box(1, -46, 12, 34));
      for (let y = -46; y <= -12; y += 8.5) press.fill(dark, box(0, y - 0.8, 13.6, 1.6));
      press.fill(dark, box(12, -46.8, 1.6, 35.6));
      press.fill(dark, box(-1.6, -48, 3.2, 48));
    });
  }
  press.fill(dark, circle(0, -18, 4.4));
}
