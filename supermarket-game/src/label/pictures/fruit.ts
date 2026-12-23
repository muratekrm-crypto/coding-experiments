/** Fruit, large and flat. Each fills about 100 × 100 around the origin; the light comes from the upper left. */
import type { Ink } from '../../data/types';
import type { Press } from '../press';
import { brush, circle, polygon, sector, svg, type Dot } from '../shape';
import { gleam, roundShade, type Tones } from './tones';

/** A leaf that points to the right, its foot in the origin, about 40 long. */
function leaf(press: Press, ink: Ink, vein: Ink, x: number, y: number, turn = 0, scale = 1): void {
  press.move({ x, y, turn, scale }, () => {
    press.fill(ink, svg('M0 0 C6 -18 28 -22 42 -9 C32 8 10 12 0 0 Z'));
    press.fill(vein, brush([[3, -0.6], [18, -5], [35, -7.4]], (t) => 1.2 * (1 - t) + 0.2));
  });
}

export function apple(press: Press, tones: Tones): void {
  const { main, dark, light } = tones;
  const skin = svg('M0 -25 C9 -36 33 -38 43 -21 C54 0 42 35 23 45 C13 50 8 44 0 44 C-8 44 -13 50 -23 45 C-42 35 -54 0 -43 -21 C-33 -38 -9 -36 0 -25 Z');
  press.fill(main, skin);
  roundShade(press, tones, skin, { x: -48, y: -36, w: 96, h: 84 });
  press.fill(dark, svg('M-15 -28.4 C-7 -20 7 -20 15 -28.4 C8 -14 -8 -14 -15 -28.4 Z'));
  press.fill(dark, brush([[0, -20], [2, -34], [9, -50]], (t) => 1.8 + t * 1.6));
  leaf(press, dark, light, 4, -33, -0.35);
  gleam(press, light, 1, 6, 48);
}

export function pear(press: Press, tones: Tones): void {
  const { main, dark, light } = tones;
  const skin = svg('M3 -41 C14 -41 17 -30 19 -18 C22 -4 39 4 39 23 C39 41 23 49 2 49 C-21 49 -37 40 -36 21 C-35 4 -19 -4 -15 -18 C-12 -32 -9 -41 3 -41 Z');
  press.fill(main, skin);
  roundShade(press, tones, skin, { x: -40, y: -46, w: 82, h: 96 });
  press.fill(dark, brush([[3, -39], [4, -48], [11, -58]], (t) => 1.7 + t * 1.6));
  leaf(press, dark, light, 1, -43, 3.5, 0.85);
  gleam(press, light, 4, 22, 41);
}

export function lemon(press: Press, tones: Tones): void {
  const { main, dark, light } = tones;
  press.move({ turn: -0.5 }, () => {
    leaf(press, dark, light, -44, -2, -1.1, 0.9);
    const skin = svg('M-54 -4 C-46 -5 -45 -11 -37 -18 C-20 -36 22 -36 37 -17 C43 -10 46 -8 53 -8 C58 -2 56 6 50 8 C44 10 43 13 37 18 C20 36 -20 36 -37 18 C-44 11 -46 6 -54 5 C-57 2 -57 -2 -54 -4 Z');
    press.fill(main, skin);
    roundShade(press, tones, skin, { x: -52, y: -36, w: 104, h: 72 }, 0.75, -0.5);
    for (const [x, y] of [[-6, 14], [4, 21], [14, 13], [23, 3], [-18, 18], [6, 5]] as const) press.fill(dark, circle(x, y, 1.1));
    press.fill(light, svg('M-32 -7 C-26 -20 -12 -26 1 -26 C7 -25 6 -19 0 -19 C-11 -19 -19 -14 -25 -5 C-28 -1 -34 -2 -32 -7 Z'));
  });
}

/** Orange, lemon or anything like it, cut across. Also as a rising sun: print it behind a hill. */
export function slice(press: Press, { main, light }: Pick<Tones, 'main' | 'light'>, wedges = 10): void {
  press.fill(main, circle(0, 0, 50));
  press.fill(light, circle(0, 0, 44.5));
  const step = (Math.PI * 2) / wedges;
  for (let i = 0; i < wedges; i++) {
    const at = i * step - Math.PI / 2 + 0.12;
    const wedge = sector(0, 0, 8.5, 38.6, at + step * 0.13, at + step * 0.87);
    press.fill(main, wedge);
    press.stroke(main, wedge, 3.4);
    // The cells catch the light, each wedge a little differently.
    for (const [from, to, side] of [[17, 27, 0.4], [24, 34, 0.62]] as const) {
      const turn = at + step * (side + 0.05 * Math.sin(i * 2.4));
      press.fill(light, brush([[Math.cos(turn) * from, Math.sin(turn) * from], [Math.cos(turn) * to, Math.sin(turn) * to]], (t) => 1.1 * Math.sin(Math.PI * t)));
    }
  }
}

export function plum(press: Press, tones: Tones): void {
  const { main, dark, light } = tones;
  const skin = svg('M-4 -35 C-28 -42 -47 -22 -46 5 C-45 32 -24 48 0 48 C27 48 46 29 46 2 C46 -25 24 -43 -4 -35 Z');
  press.fill(main, skin);
  roundShade(press, tones, skin, { x: -46, y: -40, w: 92, h: 88 });
  press.fill(dark, brush([[-4, -36], [13, -18], [18, 10], [7, 45]], (t) => 1.9 * Math.sin(Math.PI * t) + 0.5));
  press.fill(dark, brush([[-4, -34], [-3, -44], [3, -54]], (t) => 1.6 + t * 1.3));
  leaf(press, dark, light, -3, -39, -0.25, 1.05);
  gleam(press, light, -2, 5, 46);
}

export function cherries(press: Press, tones: Tones): void {
  const { main, dark, light } = tones;
  press.stroke(dark, svg('M-21 12 C-18 -14 -8 -34 8 -47 M24 20 C24 -8 18 -32 8 -47'), 2.6);
  leaf(press, dark, light, 8, -46, 0.25, 1.05);
  for (const [x, y] of [[-23, 24], [25, 30]] as const) {
    const skin = svg(`M${x} ${y - 16} C${x + 8} ${y - 23} ${x + 23} ${y - 16} ${x + 22} ${y + 2} C${x + 21} ${y + 14} ${x + 12} ${y + 21} ${x} ${y + 21} C${x - 12} ${y + 21} ${x - 21} ${y + 14} ${x - 22} ${y + 2} C${x - 23} ${y - 16} ${x - 8} ${y - 23} ${x} ${y - 16} Z`);
    press.fill(main, skin);
    roundShade(press, tones, skin, { x: x - 22, y: y - 21, w: 44, h: 42 });
    press.stroke(dark, svg(`M${x - 5} ${y - 13} C${x - 2} ${y - 10} ${x + 2} ${y - 10} ${x + 5} ${y - 13}`), 2);
    gleam(press, light, x, y + 2, 22);
  }
}

export function strawberry(press: Press, tones: Tones): void {
  const { main, dark, light } = tones;
  const skin = svg('M1 52 C-15 47 -45 16 -43 -11 C-42 -29 -20 -36 0 -29 C20 -36 42 -29 43 -11 C45 16 17 47 1 52 Z');
  press.fill(main, skin);
  roundShade(press, tones, skin, { x: -46, y: -34, w: 92, h: 84 });
  press.inside(skin, () => {
    for (let row = 0; row < 5; row++) {
      for (let i = -3; i <= 3; i++) {
        const [x, y] = [(i + (row % 2) / 2) * 15.5, -9 + row * 12.5 - Math.abs(i + (row % 2) / 2) * 1.5];
        if (Math.abs(x) < 37 - row * 6.6) press.fill(light, svg(`M${x} ${y - 3.4} C${x + 3} ${y} ${x + 1.8} ${y + 3} ${x} ${y + 3} C${x - 1.8} ${y + 3} ${x - 3} ${y} ${x} ${y - 3.4} Z`));
      }
    }
  });
  press.fill(dark, svg(`M0 -27 C-6 -18 -14 -14 -24 -12 C-24 -20 -30 -26 -41 -29 C-31 -36 -18 -39 -7 -37 C-7 -44 -5 -50 3 -57 L10 -53
    C6 -48 5 -43 6 -37 C18 -39 32 -36 41 -29 C31 -26 25 -20 25 -12 C14 -14 6 -18 0 -27 Z`));
}

/** A bunch that hangs from its stalk. */
export function currants(press: Press, tones: Tones): void {
  const { main, dark, light } = tones;
  press.stroke(dark, svg('M6 -56 C2 -34 0 -10 -1 34'), 2.4);
  press.fill(dark, svg('M4 -44 C-6 -58 -22 -58 -30 -50 C-38 -50 -46 -44 -48 -34 C-40 -30 -36 -28 -32 -22 C-24 -26 -18 -24 -12 -18 C-10 -28 -4 -36 4 -44 Z'));
  press.fill(light, brush([[2, -43], [-16, -40], [-38, -36]], (t) => 1.2 * (1 - t) + 0.2));
  const dots: Dot[] = [[-19, -10], [18, -19], [1, -2], [-26, 12], [23, 5], [-9, 19], [13, 25], [-1, 42]];
  for (const [x, y] of dots) {
    const skin = circle(x, y, 13.5);
    press.stroke(light, skin, 2.6);
    press.fill(main, skin);
    roundShade(press, tones, skin, { x: x - 13.5, y: y - 13.5, w: 27, h: 27 });
    gleam(press, light, x, y, 13.5);
    press.fill(dark, polygon([[x + 1, y + 10], [x + 4, y + 7], [x + 6, y + 8], [x + 9, y + 6], [x + 9, y + 10], [x + 6, y + 13]]));
  }
}
