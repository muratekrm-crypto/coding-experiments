/** Vegetables, large and flat. Each fills about 100 × 100 around the origin; the light comes from the upper left. */
import type { Press } from '../press';
import { between, blob, box, brush, circle, ellipse, polygon, svg, type Dot } from '../shape';
import { gleam, roundShade, type Tones } from './tones';

/** Kernels in upright rows, larger in the middle, on a cob that stands and swells. `dark` shows between them. */
export function cob(press: Press, { main, dark, light, screen }: Tones, rows = 7): void {
  const body = blob([[-30, 60], [-34, 20], [-30, -22], [-16, -48], [0, -56], [16, -48], [30, -22], [34, 20], [30, 60]]);
  press.fill(dark, body);
  press.inside(body, () => {
    for (let i = 0; i < rows; i++) {
      // Rows are evenly spread around the cob, so they crowd towards its sides.
      const [a, b] = [i, i + 1].map((k) => Math.sin(((k / rows) * 2 - 1) * 1.32)) as [number, number];
      const across = (y: number) => 34.5 * Math.sqrt(Math.max(0.02, 1 - (Math.max(0, 14 - y) / 74) ** 2.4));
      for (let y = -56 + (i % 2) * 5; y < 64; y += 10.6) {
        const [left, right] = [a * across(y) + 0.75, b * across(y) - 0.75];
        const wide = right - left;
        if (wide < 1) continue;
        press.fill(main, box(left, y + 0.7, wide, 9.2, Math.min(3.6, wide / 2.2)));
        if (i < rows / 2 && wide > 5) press.fill(light, ellipse(left + wide * 0.34, y + 3.2, wide * 0.17, 1.5, -0.3));
      }
    }
    if (screen) press.tone(dark, body, { x: 4, y: -60, w: 32, h: 124 }, screen, (x) => (x - 8) / 42);
  });
}

const TOMATO: readonly Dot[] = [
  [-6, -39], [-24, -43], [-42, -33], [-52, -8], [-47, 20], [-29, 41], [0, 46], [29, 41], [47, 20], [52, -8], [42, -33], [24, -43], [6, -39],
];

/** `main` is the skin, `dark` the leaves, `light` the window that shines on it. */
export function tomato(press: Press, tones: Tones): void {
  const skin = blob(TOMATO);
  press.fill(tones.main, skin);
  roundShade(press, tones, skin, { x: -52, y: -44, w: 104, h: 91 });
  press.fill(tones.light, svg('M-41 -9 C-41 -23 -32 -32 -20 -34 C-14 -35 -12 -30 -18 -28 C-28 -25 -33 -18 -34 -8 C-34 -2 -41 -2 -41 -9 Z'));
}

/** The star of leaves on a tomato, with its stalk. */
export function calyx(press: Press, ink: Tones['dark']): void {
  press.fill(
    ink,
    svg(`M-3 -42 C-3 -50 -1 -57 5 -62 L12 -58 C8 -53 6 -49 6 -43 C16 -47 27 -46 36 -36 C26 -37 19 -35 13 -32
      C20 -26 22 -18 20 -9 C13 -18 8 -24 3 -28 C2 -18 -3 -9 -11 -4 C-9 -14 -9 -22 -10 -29 C-17 -24 -26 -22 -36 -25 C-27 -30 -21 -36 -17 -41 C-12 -44 -8 -44 -3 -42 Z`),
  );
}

/** A broad flat bean that lies like a smile. */
export function bean(press: Press, tones: Tones): void {
  const skin = svg('M-52 -4 C-54 -30 -33 -41 -16 -33 C-5 -27 5 -24 15 -28 C30 -34 47 -27 48 -6 C49 19 27 37 -4 37 C-32 37 -50 20 -52 -4 Z');
  press.fill(tones.main, skin);
  roundShade(press, tones, skin, { x: -50, y: -38, w: 100, h: 75 });
  press.fill(tones.light, svg('M-40 -5 C-42 -17 -36 -25 -26 -26 C-19 -26 -19 -19 -25 -18 C-31 -17 -33 -12 -32 -6 C-31 1 -39 2 -40 -5 Z'));
  press.fill(tones.dark, svg('M-9 -28.6 C-2 -25 6 -24.6 12 -26.6 C11 -17 -7 -18 -9 -28.6 Z'));
}

export function pea(press: Press, tones: Tones, x: number, y: number, r: number): void {
  const skin = circle(x, y, r);
  press.fill(tones.main, skin);
  roundShade(press, tones, skin, { x: x - r, y: y - r, w: r * 2, h: r * 2 });
  gleam(press, tones.light, x, y, r);
}

/**
 * An open pod that runs from one side to the other without an end, with a pea every `pitch`: it meets itself behind a tin.
 * `rim` is the light edge of the shell, `floor` is how far down the shell goes.
 */
export function endlessPod(
  press: Press,
  tones: Tones & { shell: Tones['main']; rim: Tones['main'] },
  { from, to, y, r, pitch, floor }: { from: number; to: number; y: number; r: number; pitch: number; floor: number },
): void {
  const swell = (x: number) => Math.cos(((x - from) / pitch) * Math.PI * 2 - Math.PI);
  const line = (at: number, bulge: number) => (x: number) => y + r * (at + swell(x) * bulge);
  const thick = r * 0.1;
  press.fill(tones.shell, between(from, to, line(-1.3, -0.07), () => floor));
  press.fill(tones.rim, between(from, to, line(-1.12, -0.09), (x) => line(-1.12, -0.09)(x) + thick));
  press.fill(tones.dark, between(from, to, (x) => line(-1.12, -0.09)(x) + thick, () => floor));
  for (let x = from - pitch / 2; x < to + pitch; x += pitch) pea(press, tones, x, y, r);
  press.fill(tones.dark, between(from, to, (x) => line(0.62, 0.05)(x) - thick * 0.6, () => floor));
  press.fill(tones.rim, between(from, to, line(0.62, 0.05), (x) => line(0.62, 0.05)(x) + thick));
  press.fill(tones.shell, between(from, to, (x) => line(0.62, 0.05)(x) + thick, () => floor));
}

/** Points down and a little to the left, as one holds it. */
export function carrot(press: Press, tones: Tones): void {
  const { main, dark, light } = tones;
  press.move({ turn: 0.42 }, () => {
    for (const [x, turn, long] of [[-7, -0.5, 26], [7, 0.55, 25], [-3, -0.18, 33], [3, 0.2, 32]] as const) {
      press.move({ x, y: -26, turn }, () => press.fill(dark, svg(`M-3 4 C-9 ${-long * 0.4} -7 ${-long * 0.9} 0 ${-long} C7 ${-long * 0.9} 9 ${-long * 0.4} 3 4 Z`)));
    }
    const root = svg('M-19 -22 C-10 -31 10 -31 19 -22 C27 -10 14 24 4 54 C2 59 -2 59 -4 54 C-14 24 -27 -10 -19 -22 Z');
    press.fill(main, root);
    roundShade(press, tones, root, { x: -28, y: -36, w: 52, h: 96 }, 0.75, 0.42);
    press.inside(root, () => {
      for (const [x, y, wide] of [[14, -10, 15], [-16, 2, 13], [10, 15, 11], [-10, 27, 9]] as const) {
        press.fill(dark, brush([[x - wide / 2, y], [x, y + 1.6], [x + wide / 2, y]], (t) => 1.5 * Math.sin(Math.PI * t)));
      }
    });
    press.fill(light, svg('M-14 -15 C-10 -19 -6 -20 -3 -19 C1 -17 -2 -13 -6 -12 C-9 -10 -10 -5 -9 1 C-9 6 -14 6 -15 1 C-17 -5 -17 -11 -14 -15 Z'));
  });
}

/** Cap, gills and a stout stem, seen from a little below. */
export function mushroom(press: Press, tones: Tones): void {
  const { main, dark, light } = tones;
  const stem = svg('M-15 4 C-12 18 -14 30 -20 42 C-22 50 22 50 20 42 C14 30 12 18 15 4 Z');
  press.fill(light, stem);
  if (tones.screen) press.tone(dark, stem, { x: 0, y: 4, w: 22, h: 46 }, tones.screen, (x) => (x - 3) / 22);
  press.fill(dark, svg('M-46 0 C-40 18 40 18 46 0 Z'));
  press.inside(svg('M-46 0 C-40 18 40 18 46 0 Z'), () => {
    for (let i = -9; i <= 9; i++) press.fill(light, polygon([[i * 1.4 - 0.4, -4], [i * 1.4 + 0.4, -4], [i * 5.4 + 0.9, 18], [i * 5.4 - 0.9, 18]]));
  });
  const cap = svg('M-50 0 C-52 -32 -26 -48 0 -48 C26 -48 52 -32 50 0 C49 7 -49 7 -50 0 Z');
  press.fill(main, cap);
  roundShade(press, tones, cap, { x: -50, y: -48, w: 100, h: 62 }, 0.6);
  gleam(press, light, -3, -6, 46);
}

/** Skin that runs in lines from root to neck. */
export function onion(press: Press, tones: Tones): void {
  const { main, dark, light } = tones;
  press.fill(dark, svg('M-3 -26 C-4 -40 -12 -48 -20 -54 C-8 -54 -2 -48 1 -40 C3 -48 10 -56 18 -58 C12 -50 7 -40 6 -26 Z'));
  const skin = svg('M0 -36 C5 -24 46 -22 46 10 C46 36 22 46 0 46 C-22 46 -46 36 -46 10 C-46 -22 -5 -24 0 -36 Z');
  press.fill(main, skin);
  roundShade(press, tones, skin, { x: -46, y: -36, w: 92, h: 82 });
  press.inside(skin, () => {
    for (const bow of [-28, -11, 7, 25]) press.fill(dark, brush([[0, -34], [bow * 0.8, -12], [bow * 1.06, 12], [bow * 0.6, 36], [0, 47]], (t) => 1.1 * Math.sin(Math.PI * t) + 0.3));
  });
  gleam(press, light, 0, 8, 47);
  press.fill(dark, svg('M-7 45 L-9 53 L-4 47 L-2 55 L1 47 L5 54 L6 45 Z'));
}
