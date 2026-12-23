/** Animals as one or two large shapes. About 100 × 100 around the origin, light from the upper left. `main` is the coat. */
import type { Press } from '../press';
import { brush, circle, ellipse, svg } from '../shape';
import type { Tones } from './tones';

/** Flies to the right, wings up. `dark` the tips of its wings, `light` its beak. */
export function gull(press: Press, { main, dark, light }: Tones): void {
  const far = svg('M2 6 C-2 -16 8 -38 34 -54 C32 -34 30 -14 22 6 Z');
  press.fill(main, far);
  press.inside(far, () => press.fill(dark, svg('M0 -60 H60 V-34 C40 -34 26 -30 8 -18 Z')));
  press.fill(main, svg('M-58 28 L-46 14 C-32 14 -20 6 -6 2 C10 -3 18 -10 30 -10 C39 -10 44 -5 46 1 C44 14 22 28 -6 28 C-24 28 -40 24 -58 28 Z'));
  press.fill(light, svg('M44 -5 C50 -5 56 -2 60 3 C56 6 50 6 45 5 Z'));
  const near = svg('M16 8 C4 -8 -14 -30 -58 -34 C-46 -20 -32 6 -10 14 C0 18 12 16 16 8 Z');
  press.stroke(dark, svg('M16 9 C12 17 0 19 -10 15 C-22 10 -32 0 -40 -12'), 2);
  press.fill(main, near);
  press.inside(near, () => press.fill(dark, svg('M-62 -40 H-20 C-30 -26 -34 -16 -34 -4 H-62 Z')));
  press.fill(dark, circle(36, -3, 2));
}

/** Sits on her eggs, looking to the left. One curve from beak to tail. */
export function hen(press: Press, { main, dark, light, screen }: Tones): void {
  press.fill(light, svg('M-31 -38 C-38 -44 -36 -52 -30 -50 C-30 -58 -21 -58 -20 -51 C-15 -57 -8 -53 -11 -45 C-14 -38 -24 -34 -31 -38 Z'));
  press.fill(light, svg('M-33 -27 C-40 -26 -40 -14 -34 -13 C-29 -14 -28 -22 -33 -27 Z'));
  const body = svg('M-35 -32 C-34 -43 -24 -46 -16 -43 C-6 -39 -5 -27 0 -17 C8 -5 24 -8 33 -24 C37 -34 46 -42 57 -42 C52 -32 56 -26 55 -16 C52 18 34 44 2 44 C-30 44 -44 22 -36 -4 C-33 -14 -31 -20 -33 -27 Z');
  press.fill(main, body);
  if (screen) press.tone(dark, body, { x: -45, y: -45, w: 102, h: 90 }, screen, (x, y) => (Math.hypot(x + 10, y + 12) - 38) / 52);
  press.fill(dark, svg('M-34 -33 L-46 -27 L-33 -25 Z'));
  press.fill(dark, circle(-24, -33, 2.4));
  for (const [y, long] of [[4, 34], [13, 27], [22, 18]] as const) {
    press.fill(dark, brush([[-10, y - 6], [-4, y + 6], [long * 0.55, y + 7], [long, y - 6]], (t) => 2.2 * Math.sin(Math.PI * t ** 0.8)));
  }
}

/** A cow who has found a flower. `dark` the patch, `light` the muzzle and the petals. */
export function cow(press: Press, { main, dark, light, screen }: Tones): void {
  for (const side of [-1, 1]) {
    press.move({ scale: [side, 1] }, () => {
      press.fill(light, svg('M15 -38 C18 -46 24 -50 32 -50 C31 -42 28 -34 22 -31 Z'));
      press.fill(side > 0 ? dark : main, svg('M19 -30 C30 -36 46 -34 55 -24 C46 -14 30 -12 21 -18 Z'));
    });
  }
  const head = svg('M0 -40 C10 -40 22 -38 25 -28 C28 -14 22 2 22 14 C26 20 28 28 25 36 C20 48 -20 48 -25 36 C-28 28 -26 20 -22 14 C-22 2 -28 -14 -25 -28 C-22 -38 -10 -40 0 -40 Z');
  press.fill(main, head);
  press.inside(head, () => {
    press.fill(dark, svg('M4 -50 C2 -36 10 -30 7 -20 C4 -10 10 0 18 2 C24 4 30 2 40 0 V-50 Z'));
    press.fill(light, svg('M-40 60 V24 C-26 12 -12 14 0 14 C12 14 26 12 40 24 V60 Z'));
    if (screen) press.tone(dark, head, { x: 0, y: -40, w: 30, h: 88 }, screen, (x) => (x - 12) / 26);
  });
  for (const side of [-1, 1]) {
    press.fill(side > 0 ? main : dark, ellipse(side * 13.5, -10, 3.6, 4.6));
    press.fill(dark, ellipse(side * 10, 25, 3.4, 2.4, side * 0.5));
  }
  press.stroke(dark, svg('M-12 36 C-6 40 6 40 12 36'), 2.2);
  press.stroke(dark, svg('M10 37 C20 42 28 38 37 31'), 2);
  for (let i = 0; i < 6; i++) press.move({ x: 41, y: 28, turn: (i / 6) * Math.PI * 2 }, () => press.fill(main, ellipse(0, -7, 3.6, 5.4)));
  press.fill(dark, circle(41, 28, 3.2));
}

/** In the middle of a leap to the right, all four feet off the ground. */
export function hare(press: Press, { main, dark, light, screen }: Tones): void {
  press.move({ y: 6, scale: 0.84 }, () => {
    press.fill(dark, svg('M37 -26 C24 -30 6 -44 -2 -58 C16 -58 34 -44 44 -30 Z'));
    press.fill(dark, svg('M-26 6 C-34 16 -44 24 -62 26 L-60 33 C-42 34 -24 26 -12 14 Z'));
    press.fill(light, circle(-43, -12, 7));
    const body = svg(`M-66 44 C-56 32 -50 20 -44 6 C-44 -16 -26 -29 -4 -27 C10 -26 20 -24 29 -30 C32 -36 38 -39 46 -38 C55 -37 62 -31 64 -25 C63 -20 56 -18 49 -17
      C45 -9 41 -3 36 2 C46 6 56 12 65 22 L60 27 C50 18 38 14 26 13 C18 12 12 9 5 7 C-2 14 -12 16 -20 15 C-30 26 -44 38 -62 49 Z`);
    press.fill(main, body);
    if (screen) press.tone(dark, body, { x: -66, y: -39, w: 132, h: 90 }, screen, (x, y) => (y + 6 - x * 0.12) / 34);
    press.stroke(dark, svg('M-41 -2 C-34 -14 -18 -14 -12 -4 C-8 4 -12 12 -20 15'), 2.2);
    press.fill(main, svg('M43 -32 C28 -34 10 -46 2 -62 C20 -62 38 -50 50 -35 Z'));
    press.fill(light, svg('M40 -36 C30 -40 18 -48 11 -57 C24 -54 34 -46 43 -37 Z'));
    press.fill(dark, circle(49.4, -29.4, 2.3));
  });
}

/** Sits with its back half to us and looks round. `light` the eyes. */
export function cat(press: Press, { main, dark, light, screen }: Tones): void {
  press.fill(main, brush([[14, 42], [38, 46], [50, 30], [42, 14], [48, 0]], (t) => 5.4 * (1 - t * 0.35)));
  const body = svg('M-30 -6 C-16 -12 4 -10 14 4 C26 20 28 36 24 48 H-26 C-30 40 -26 30 -28 18 Z');
  press.fill(main, body);
  if (screen) press.tone(dark, body, { x: -30, y: -10, w: 58, h: 58 }, screen, (x, y) => (x + 4) / 40 + (y - 20) / 160);
  const head = svg('M-46 -52 C-40 -50 -33 -45 -28 -40 C-20 -42 -12 -42 -4 -40 C1 -45 8 -50 14 -52 C16 -42 15 -32 13 -24 C11 -8 -2 0 -16 0 C-30 0 -43 -8 -45 -24 C-47 -32 -48 -42 -46 -52 Z');
  press.stroke(dark, head, 2);
  press.fill(main, head);
  for (const x of [-28, -4]) {
    press.fill(light, svg(`M${x - 7.6} -23 C${x - 3} -31 ${x + 4} -31 ${x + 7.6} -24 C${x + 3} -18 ${x - 4} -18 ${x - 7.6} -23 Z`));
    press.fill(dark, ellipse(x + 0.6, -24.2, 1.7, 5));
  }
  press.fill(light, svg('M-19 -15.6 H-12.6 L-15.8 -11.4 Z'));
  press.stroke(light, svg('M-15.8 -11 V-9 C-17 -6 -21 -6 -23 -8 M-15.8 -9 C-14.6 -6 -11 -6 -9 -8'), 1.3);
  press.stroke(light, svg('M-31 -12 L-54 -15 M-31 -9 L-53 -5 M-1 -12 L22 -15 M-1 -9 L21 -5'), 1);
}

/** Sits and hopes. `light` is what it keeps its eye on: the bone. */
export function dog(press: Press, { main, dark, light, screen }: Tones): void {
  press.fill(main, brush([[-20, 40], [-38, 38], [-50, 24], [-54, 8]], (t) => 5 * (1 - t * 0.6)));
  const body = svg('M-12 -14 C-26 0 -30 24 -26 48 H26 C28 40 22 36 18 36 C18 20 22 4 18 -12 Z');
  press.fill(main, body);
  if (screen) press.tone(dark, body, { x: -30, y: -16, w: 60, h: 64 }, screen, (x, y) => (y - 6) / 70 + (x - 4) / 60);
  press.fill(main, svg('M-20 -30 C-20 -46 -4 -54 10 -50 C20 -47 24 -40 30 -36 C40 -34 50 -32 52 -26 C54 -16 42 -10 28 -10 C22 -4 12 -2 2 -4 C-12 -8 -20 -16 -20 -30 Z'));
  press.fill(dark, svg('M46 -34 C52 -35 57 -31 55 -26 C52 -23 47 -25 46 -28 Z'));
  press.fill(dark, circle(17, -33, 2.8));
  press.stroke(dark, svg('M50 -18 C42 -14 34 -15 28 -18'), 2.2);
  press.fill(dark, svg('M-10 -46 C-24 -46 -34 -30 -32 -10 C-31 -2 -20 0 -14 -8 C-8 -18 -2 -34 -10 -46 Z'));
  press.move({ x: 38, y: 43, turn: -0.12, scale: 0.72 }, () => press.fill(light, svg('M-12 -3 C-18 -10 -26 -4 -21 1 C-26 6 -18 12 -12 5 H12 C18 12 26 6 21 1 C26 -4 18 -10 12 -3 Z')));
}

/** Seen from above, on its way. `light` the wings. */
export function bee(press: Press, { main, dark, light }: Tones): void {
  press.move({ turn: 0.5 }, () => {
    for (const side of [-1, 1]) {
      press.move({ scale: [side, 1] }, () => {
        press.stroke(dark, svg('M4 -34 C6 -44 12 -48 18 -48'), 2.4);
        press.fill(light, svg('M5 -14 C20 -36 48 -40 52 -26 C54 -12 28 0 6 -4 Z'));
        press.fill(light, svg('M6 -4 C24 -4 42 4 38 14 C34 22 14 14 5 4 Z'));
      });
    }
    const body = svg('M0 52 C-14 44 -22 26 -20 8 C-18 -6 -10 -12 0 -12 C10 -12 18 -6 20 8 C22 26 14 44 0 52 Z');
    press.fill(main, body);
    press.inside(body, () => {
      for (const y of [2, 17, 32]) press.stroke(dark, svg(`M-26 ${y - 2} C-10 ${y + 5} 10 ${y + 5} 26 ${y - 2}`), 7, 'butt');
    });
    press.fill(dark, circle(0, -23, 13));
    press.fill(light, circle(-5, -28, 2.4));
    press.fill(light, circle(5, -28, 2.4));
  });
}
