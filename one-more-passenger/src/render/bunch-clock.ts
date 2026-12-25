import { brushed } from './bunch.ts';
import type { InkBatch } from './ink.ts';
import { INK, mix, PAPER, SUNFLOWER, TOMATO, TURQUOISE } from './palette.ts';

const BRASS = mix(SUNFLOWER, INK, 0.12);
const PALE = mix(PAPER, TURQUOISE, 0.18);
const TAU = Math.PI * 2;

export interface ClockDraw {
  x: number;
  y: number;
  /** Radius of its body. */
  r: number;
  rot: number;
  /** So much time is left, 1 … 0: the red part of the face. The hand is at twelve when it rings. */
  left: number;
  /** 0 = it ticks along … 1 = the last bars. */
  hot: number;
  /** The little hammer: -1 … 1. */
  hammer: number;
}

/** An alarm clock with two bells, as somebody packs it who gets up at seven. The large red part of the face is the time that is left. */
export function alarmClock(b: InkBatch, { x, y, r, rot, left, hot, hammer }: ClockDraw): void {
  const [c, s] = [Math.cos(rot), Math.sin(rot)];
  const p = (u: number, v: number): [number, number] => [x + (c * u - s * v) * r, y + (s * u + c * v) * r];
  const line = Math.max(2.2, 0.09 * r);
  // Feet, and the handle over the bells.
  for (const d of [-1, 1]) {
    b.ribbon([...p(d * 0.5, 0.7), ...p(d * 0.86, 1.22)], 0.13 * r + line * 0.7, INK);
    b.ribbon([...p(d * 0.5, 0.7), ...p(d * 0.82, 1.16)], 0.09 * r, BRASS);
  }
  const loop: number[] = [];
  for (let i = 0; i <= 10; i++) loop.push(...p(-0.5 * Math.cos((i / 10) * Math.PI), -1.1 - 0.62 * Math.sin((i / 10) * Math.PI)));
  b.ribbon(loop, 0.07 * r + line * 0.7, INK);
  b.ribbon(loop, 0.055 * r, BRASS);
  // The hammer between the bells.
  b.ribbon([...p(0, -0.9), ...p(0.2 * hammer, -1.42)], 0.05 * r + line * 0.4, INK);
  b.disc(...p(0.22 * hammer, -1.44), 0.15 * r, INK);
  for (const d of [-1, 1]) {
    const dome = (g: number): number[] => {
      const out: number[] = [];
      for (let i = 0; i <= 12; i++) {
        const a = Math.PI * (1 + i / 12);
        const [u, v] = [Math.cos(a) * (0.46 + g), Math.sin(a) * (0.42 + g) + g * 0.6];
        const t = d * 0.62;
        out.push(...p(d * 0.62 + Math.cos(t) * u - Math.sin(t) * v, -0.86 + Math.sin(t) * u + Math.cos(t) * v));
      }
      return out;
    };
    b.area(dome(line / r), INK);
    b.area(dome(0), mix(SUNFLOWER, TOMATO, 0.35 * hot));
  }
  // Its body, and the face.
  b.disc(x, y, r + line * 0.4, mix(TURQUOISE, TOMATO, hot > 0 ? 0.35 + 0.65 * hot : 0), line, 0.1, 0.34);
  b.disc(x, y, 0.78 * r, hot > 0.5 ? mix(PAPER, SUNFLOWER, 0.35) : PAPER, line * 0.8);
  const f = Math.max(0, Math.min(1, left));
  if (f > 0.004) {
    const n = Math.max(2, Math.ceil(f * 26));
    const wedge = [x, y];
    for (let i = 0; i <= n; i++) {
      const a = -Math.PI / 2 - f * TAU * (1 - i / n);
      wedge.push(...p(Math.cos(a) * 0.68, Math.sin(a) * 0.68));
    }
    // An area has to be seen from its first point: two halves of a large one.
    b.area(wedge, TOMATO, () => 0.18);
  }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    const long = i % 3 === 0 ? 0.17 : 0.08;
    b.ribbon([...p(Math.sin(a) * 0.68, -Math.cos(a) * 0.68), ...p(Math.sin(a) * (0.68 - long), -Math.cos(a) * (0.68 - long))], (i % 3 === 0 ? 0.045 : 0.03) * r, INK);
  }
  const a = -f * TAU;
  b.ribbon([...p(-Math.sin(a) * 0.14, Math.cos(a) * 0.14), ...p(Math.sin(a) * 0.6, -Math.cos(a) * 0.6)], [0.075 * r, 0.04 * r], INK);
  b.disc(x, y, 0.11 * r, INK);
  b.disc(x - 0.36 * r, y - 0.42 * r, 0.09 * r, PALE);
}

/** So many bars are left: a figure that jumps out over it. */
export function countDown(b: InkBatch, n: number, x: number, y: number, k: number): void {
  const text = String(n);
  const at = (u: number, v: number): [number, number] => [x + (u - 5) * k, y + v * k];
  brushed(b, text, at, 3.6 * k, INK);
  brushed(b, text, at, 1.7 * k, SUNFLOWER);
}

/** The spring with the clock on it, as it jumps out of a parcel. */
export function coil(b: InkBatch, x0: number, y0: number, x1: number, y1: number, w: number, k: number): void {
  const line: number[] = [];
  const [dx, dy] = [x1 - x0, y1 - y0];
  const l = Math.hypot(dx, dy) || 1;
  for (let i = 0; i <= 44; i++) {
    const u = i / 44;
    const a = u * TAU * 5.5;
    const [side, up] = [Math.sin(a) * w, Math.cos(a) * w * 0.32];
    line.push(x0 + dx * u - (dy / l) * side + (dx / l) * up, y0 + dy * u + (dx / l) * side + (dy / l) * up);
  }
  b.ribbon(line, 7 * k, INK);
  b.ribbon(line, 3.6 * k, PAPER);
}
