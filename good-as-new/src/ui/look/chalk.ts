/**
 * A chalk drawing that moves. Somebody draws it on the shutter, wipes some of it away with the ball of
 * the hand and draws it again, nine times a second: the lines tremble, and what has been wiped away
 * stays there as grey dust. Everything is in units, x to the right and y down.
 */
import { ink } from './colours.ts';
import { dice, wander } from './dice.ts';
import type { Point } from './strokes.ts';

type Pen = CanvasRenderingContext2D;

export interface Chalk {
  /** In units. A piece of chalk held flat is wide. */
  readonly width?: number;
  /** How hard it is pressed, 0 to 1. */
  readonly light?: number;
  readonly colour?: string;
}

/** A smooth line through these points, in short pieces, by a hand that is never quite steady. */
export function chalkLine(points: readonly Point[], seed: number, much = 0.8, step = 4): Point[] {
  const roll = dice(seed);
  const [x, y] = [wander(roll, 13), wander(roll, 13)];
  const line: Point[] = [];
  let far = 0;
  const put = (px: number, py: number): void => {
    const last = line.at(-1);
    if (last !== undefined) far += Math.hypot(px - last[0], py - last[1]);
    line.push([px + x(far) * much, py + y(far + 200) * much]);
  };
  for (let i = 0; i < points.length - 1; i++) {
    const [a, b, c, d] = [points[Math.max(0, i - 1)]!, points[i]!, points[i + 1]!, points[Math.min(points.length - 1, i + 2)]!];
    const pieces = Math.max(1, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / step));
    const at = (n: 0 | 1, t: number): number => {
      const [from, to] = [b[n] + (c[n] - a[n]) / 6, c[n] - (d[n] - b[n]) / 6];
      const s = 1 - t;
      return s * s * s * b[n] + 3 * s * s * t * from + 3 * s * t * t * to + t * t * t * c[n];
    };
    for (let k = i === 0 ? 0 : 1; k <= pieces; k++) put(at(0, k / pieces), at(1, k / pieces));
  }
  return line;
}

/** Straight from one point to the next, with corners. */
export const angular = (...points: Point[]): Point[] => points.flatMap((point, i) => (i === 0 || i === points.length - 1 ? [point] : [point, point]));

export function ring(x: number, y: number, r: number, from = 0, turns = 1.04): Point[] {
  return Array.from({ length: 11 }, (_, i): Point => {
    const a = from + (i / 10) * Math.PI * 2 * turns;
    return [x + Math.cos(a) * r, y + Math.sin(a) * r];
  });
}

/** Where the steel of a slat is too low for the chalk, or has thrown it off again: as large as on the letters. */
let grain: HTMLCanvasElement | null = null;
function grainTile(): HTMLCanvasElement {
  if (grain !== null) return grain;
  const [wide, high] = [256, 192];
  grain = document.createElement('canvas');
  [grain.width, grain.height] = [wide, high];
  const pen = grain.getContext('2d')!;
  const image = pen.createImageData(wide, high);
  const roll = dice(14);
  // Three lattices that fit into the tile, each twice as fine as the one before and half as strong.
  const layers = [[86, 118], [170, 192], [256, 192]].map(([nx, ny]) => ({ nx: nx!, ny: ny!, values: Float32Array.from({ length: nx! * ny! }, roll) }));
  const at = ({ nx, ny, values }: (typeof layers)[number], px: number, py: number): number => {
    const [gx, gy] = [(px / wide) * nx, (py / high) * ny];
    const [ix, iy] = [Math.floor(gx), Math.floor(gy)];
    const [fx, fy] = [gx - ix, gy - iy];
    const v = (a: number, b: number): number => values[((iy + b) % ny) * nx + ((ix + a) % nx)]!;
    return (v(0, 0) * (1 - fx) + v(1, 0) * fx) * (1 - fy) + (v(0, 1) * (1 - fx) + v(1, 1) * fx) * fy;
  };
  for (let y = 0; y < high; y++) {
    for (let x = 0; x < wide; x++) {
      const n = (at(layers[0]!, x, y) + at(layers[1]!, x, y) / 2 + at(layers[2]!, x, y) / 4) / 1.75;
      image.data[(y * wide + x) * 4 + 3] = 255 * Math.min(1, Math.max(0, (0.69 - n) * 7));
    }
  }
  pen.putImageData(image, 0, 0);
  return grain;
}

export class ChalkBoard {
  readonly canvas = document.createElement('canvas');
  readonly width: number;
  readonly height: number;
  /** What stays: drawn once and never touched again. And what is left of all the rest. */
  readonly #still = document.createElement('canvas');
  readonly #dust = document.createElement('canvas');
  #scale = 0;
  #unit = 0;

  constructor(width: number, height: number) {
    [this.width, this.height] = [width, height];
    this.canvas.setAttribute('aria-hidden', 'true');
  }

  /** True if it is another size now, and as empty as a new one. */
  fit(unit: number): boolean {
    const scale = unit * Math.min(1.5, window.devicePixelRatio || 1);
    if (scale === this.#scale && unit === this.#unit) return false;
    [this.#scale, this.#unit] = [scale, unit];
    for (const one of [this.canvas, this.#still, this.#dust]) {
      one.width = Math.ceil(this.width * scale);
      one.height = Math.ceil(this.height * scale);
    }
    Object.assign(this.canvas.style, { width: `${this.width * unit}px`, height: `${this.height * unit}px` });
    return true;
  }

  #pen(of: HTMLCanvasElement): Pen {
    const pen = of.getContext('2d')!;
    pen.setTransform(this.#scale, 0, 0, this.#scale, 0, 0);
    pen.lineCap = pen.lineJoin = 'round';
    return pen;
  }

  #trace(pen: Pen, line: readonly Point[], { width = 3, light = 1, colour = ink('chalk') }: Chalk): void {
    if (line.length < 2) return;
    pen.strokeStyle = colour;
    pen.beginPath();
    line.forEach(([x, y], i) => (i === 0 ? pen.moveTo(x, y) : pen.lineTo(x, y)));
    // Crumbs beside the line, then the line.
    pen.lineWidth = width * 1.7;
    pen.globalAlpha = 0.16 * light;
    pen.stroke();
    pen.lineWidth = width;
    pen.globalAlpha = light;
    pen.stroke();
    pen.globalAlpha = 1;
  }

  /** Stays there from now on. */
  stay(line: readonly Point[], chalk: Chalk = {}): void {
    this.#trace(this.#pen(this.#still), line, chalk);
  }

  letters(text: string, x: number, y: number, size: number, { light = 1, colour = ink('chalk') }: Chalk = {}, turn = 0): void {
    const pen = this.#pen(this.#still);
    pen.save();
    pen.translate(x, y);
    pen.rotate(turn);
    pen.font = `${size}px "Marker"`;
    pen.fillStyle = colour;
    pen.globalAlpha = light;
    pen.fillText(text, 0, 0);
    pen.restore();
  }

  /** One of the nine pictures a second: `lines` are only on this one. What is wiped away afterwards leaves a little dust, if it `smears`. */
  picture(lines: readonly { readonly line: readonly Point[]; readonly chalk?: Chalk; readonly smears?: boolean }[], dust = 0.03): void {
    const pen = this.#pen(this.canvas);
    const { width, height } = this.canvas;
    pen.save();
    pen.setTransform(1, 0, 0, 1, 0, 0);
    pen.clearRect(0, 0, width, height);
    pen.drawImage(this.#still, 0, 0);
    pen.restore();
    for (const { line, chalk } of lines) this.#trace(pen, line, chalk ?? {});
    pen.save();
    // The grain is the steel's: it stays where it is while the drawing moves over it.
    const share = this.#scale / this.#unit;
    pen.setTransform(share, 0, 0, share, 0, 0);
    pen.globalCompositeOperation = 'destination-in';
    pen.fillStyle = pen.createPattern(grainTile(), 'repeat')!;
    pen.fillRect(0, 0, width / share, height / share);
    pen.setTransform(1, 0, 0, 1, 0, 0);
    pen.globalCompositeOperation = 'destination-over';
    pen.drawImage(this.#dust, 0, 0);
    pen.restore();
    const wipes = this.#pen(this.#dust);
    for (const { line, chalk, smears } of lines) if (smears === true) this.#trace(wipes, line, { ...chalk, width: (chalk?.width ?? 3) * 3.2, light: dust * (chalk?.light ?? 1) });
  }
}
