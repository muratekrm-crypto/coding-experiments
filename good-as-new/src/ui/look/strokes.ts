/**
 * Lines drawn by a hand: under a word, round a word, through a word, and the chalk drawings of the
 * hints. They come as SVG paths, so they stay sharp and can be drawn stroke by stroke.
 */
import { between, dice, wander } from './dice.ts';
import type { Dice } from './dice.ts';

export type Point = readonly [number, number];
export const SVG = 'http://www.w3.org/2000/svg';

const n = (value: number) => value.toFixed(1);

/** A smooth line through all points. */
export function through(points: readonly Point[]): string {
  if (points.length < 2) return '';
  let d = `M${n(points[0]![0])} ${n(points[0]![1])}`;
  for (let i = 0; i < points.length - 1; i++) {
    const [a, b, c, e] = [points[Math.max(0, i - 1)]!, points[i]!, points[i + 1]!, points[Math.min(points.length - 1, i + 2)]!];
    d += `C${n(b[0] + (c[0] - a[0]) / 6)} ${n(b[1] + (c[1] - a[1]) / 6)} ${n(c[0] - (e[0] - b[0]) / 6)} ${n(c[1] - (e[1] - b[1]) / 6)} ${n(c[0])} ${n(c[1])}`;
  }
  return d;
}

/** The same line as somebody with a hand would draw it. */
export function byHand(points: readonly Point[], roll: Dice, much = 1): string {
  const [x, y] = [wander(roll, 1.7), wander(roll, 1.7)];
  return through(points.map(([px, py], i) => [px + x(i) * much, py + y(i) * much]));
}

export function underline(width: number, unit: number, seed: number): string[] {
  const roll = dice(seed);
  const count = Math.max(3, Math.round(width / (46 * unit)));
  const wave = wander(roll, 1.3);
  const tilt = between(roll, -2.2, 0.6) * unit;
  const line = Array.from({ length: count + 1 }, (_, i): Point => {
    const t = i / count;
    return [width * (t * 1.03 - 0.015), t * tilt + wave(i) * 1.3 * unit];
  });
  // Pressed hard, the pencil comes back for a second go.
  const back = between(roll, 0.35, 0.7);
  return [through(line), through([[width * 1.015, tilt + 0.5 * unit], [width * (1 - back / 2), tilt * 0.6 + 3.4 * unit], [width * (1 - back), 3 * unit + tilt * 0.4]])];
}

/** Round a word, once and a bit more, never closing where it began. */
export function loop(width: number, height: number, seed: number): string[] {
  const roll = dice(seed);
  const wave = wander(roll, 1.1);
  const start = between(roll, 3.5, 4.1);
  const points: Point[] = [];
  for (let i = 0; i <= 17; i++) {
    const t = i / 17;
    const a = start + t * Math.PI * 2.22;
    const grow = 0.965 + 0.08 * t + wave(i * 0.6) * 0.02;
    // Flatter than an ellipse: a hand follows the word.
    const flat = (v: number) => Math.sign(v) * Math.abs(v) ** 0.72;
    points.push([width / 2 + (flat(Math.cos(a)) * width * grow) / 2, height / 2 + (flat(Math.sin(a)) * height * grow) / 2]);
  }
  return [through(points)];
}

export function strike(width: number, height: number, seed: number): string[] {
  const roll = dice(seed);
  return [byHand([[-width * 0.02, height * between(roll, 0.52, 0.66)], [width * 0.35, height * 0.55], [width * 0.7, height * 0.5], [width * 1.03, height * between(roll, 0.38, 0.52)]], roll, height * 0.03)];
}

export function tick(size: number, seed: number): string[] {
  const roll = dice(seed);
  const s = size;
  return [byHand([[s * 0.1, s * 0.5], [s * 0.26, s * 0.68], [s * 0.38, s * 0.92], [s * 0.6, s * 0.38], [s * 1.2, -s * 0.32]], roll, s * 0.03)];
}

/** A box for a tick, for lines that no printer has thought of. */
export function square(size: number, seed: number): string[] {
  const roll = dice(seed);
  const s = size;
  // One line round, with corners, that runs a little past where it began.
  const side = (from: Point, to: Point) => byHand([from, [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2], to], roll, s * 0.035);
  return [side([0, s * 0.04], [s * 1.02, 0]), side([s, -s * 0.05], [s * 0.97, s]), side([s * 1.03, s * 0.98], [0, s * 1.02]), side([s * 0.03, s * 1.05], [s * 0.01, -s * 0.06])];
}

/** The little sign in the margin that says "this one". */
export function pointer(size: number, seed: number): string[] {
  const roll = dice(seed);
  const s = size;
  return [
    byHand([[0, s * 0.52], [s * 0.5, s * 0.46], [s, s * 0.5]], roll, s * 0.04),
    byHand([[s * 0.6, s * 0.16], [s * 0.84, s * 0.34], [s, s * 0.5], [s * 0.78, s * 0.68], [s * 0.6, s * 0.86]], roll, s * 0.03),
  ];
}

/** An SVG with these paths, as large as its content. Style and colour come from its class. */
export function drawing(paths: readonly string[], name: string): SVGSVGElement {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('class', name);
  svg.setAttribute('aria-hidden', 'true');
  for (const d of paths) {
    const path = document.createElementNS(SVG, 'path');
    path.setAttribute('d', d);
    path.setAttribute('pathLength', '1');
    svg.append(path);
  }
  return svg;
}

/** Shows the first `t` of a drawing, one stroke after the other. */
export function drawn(svg: SVGSVGElement, t: number): void {
  const paths = [...svg.children] as SVGPathElement[];
  paths.forEach((path, i) => {
    const mine = Math.min(1, Math.max(0, t * paths.length - i));
    path.style.strokeDasharray = mine >= 1 ? 'none' : '1.2';
    path.style.strokeDashoffset = mine >= 1 ? '0' : String(1.2 - 1.2 * mine);
    path.style.visibility = mine <= 0 ? 'hidden' : 'visible';
  });
}
