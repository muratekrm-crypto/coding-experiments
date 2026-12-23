import { BufferImageSource } from 'pixi.js';
import { arc, brushPath, curve, pathOf, printShop, type Brush, type Pts } from '../ink.ts';

/**
 * An atlas of separated printing plates instead of finished pictures, so that one drawing serves every colour of coat:
 *   r = ink, g = where anything is coloured, b = the part of it in the second colour, a = tone (halftone amount).
 * The shader gives the colours, slips the plates and sets the dots at the final size.
 */
export interface Cell {
  name: string;
  /** The part of the plane the cell shows, in the cell's own units: x0, y0, x1, y1. */
  box: readonly [number, number, number, number];
  /** Place in the atlas, 0..1. */
  uv: readonly [number, number, number, number];
}

interface Order {
  name: string;
  box: readonly [number, number, number, number];
  draw: (p: Plates) => void;
  scale: number;
}

const COLOR = '#00ff00';
const SECOND = '#00ffff';

/** Draws on the plates. Later colour covers earlier ink, as with paint; ink always lies on top of the colour below it. */
export class Plates {
  private seed = 3;
  /** `g` holds ink and the two colours, `t` the tone. */
  constructor(
    private readonly g: CanvasRenderingContext2D,
    private readonly t: CanvasRenderingContext2D,
  ) {}

  private cover(path: Path2D, color: string): this {
    this.g.globalCompositeOperation = 'source-over';
    this.g.fillStyle = color;
    this.g.fill(path);
    this.t.globalCompositeOperation = 'source-over';
    this.t.fillStyle = '#000';
    this.t.fill(path);
    return this;
  }

  /** First colour. */
  a(shape: Pts): this {
    return this.cover(pathOf(shape), COLOR);
  }
  /** Second colour. */
  b(shape: Pts): this {
    return this.cover(pathOf(shape), SECOND);
  }
  /** Nothing here: a hole through everything. */
  cut(shape: Pts): this {
    return this.cover(pathOf(shape), '#000');
  }
  /** A broad line in the first or second colour. */
  stripe(which: 'a' | 'b', p: Pts, w: number, o: Omit<Brush, 'w'> = {}): this {
    return this.cover(brushPath(p, { seed: this.seed++, ends: [1, 1], uneven: 0.1, ...o, w }), which === 'a' ? COLOR : SECOND);
  }

  private stamp(path: Path2D): this {
    this.g.globalCompositeOperation = 'lighter';
    this.g.fillStyle = '#ff0000';
    this.g.fill(path);
    return this;
  }
  line(p: Pts, w: number, o: Omit<Brush, 'w'> = {}): this {
    return this.stamp(brushPath(p, { seed: this.seed++, ...o, w }));
  }
  /** Solid ink. */
  blot(shape: Pts): this {
    return this.stamp(pathOf(shape));
  }
  /** Ink taken away again, colour stays: for light strands in dark hair. */
  scratch(p: Pts, w: number, o: Omit<Brush, 'w'> = {}): this {
    this.g.globalCompositeOperation = 'multiply';
    this.g.fillStyle = '#00ffff';
    this.g.fill(brushPath(p, { seed: this.seed++, ...o, w }));
    return this;
  }

  /** First colour with an outline. */
  A(shape: Pts, w: number): this {
    return this.a(shape).line(shape, w, { closed: true });
  }
  /** Second colour with an outline. */
  B(shape: Pts, w: number): this {
    return this.b(shape).line(shape, w, { closed: true });
  }

  /** Tone inside a shape: even, or running from v0 at (x0, y0) to v1 at (x1, y1). */
  tone(shape: Pts, v0: number, v1 = v0, x0 = 0, y0 = 0, x1 = 0, y1 = 1): this {
    const f = this.t.createLinearGradient(x0, y0, x1, y1);
    const c = (v: number): string => `rgb(${v * 255},${v * 255},${v * 255})`;
    f.addColorStop(0, c(v0));
    f.addColorStop(1, c(v1));
    this.t.globalCompositeOperation = 'lighten';
    this.t.fillStyle = f;
    this.t.fill(pathOf(shape));
    return this;
  }

  /** Tone as a soft round spot: blush. */
  blush(x: number, y: number, r: number, v: number): this {
    const f = this.t.createRadialGradient(x, y, 0, x, y, r);
    f.addColorStop(0, `rgb(${v * 255},${v * 255},${v * 255})`);
    f.addColorStop(1, '#000');
    this.t.globalCompositeOperation = 'lighten';
    this.t.fillStyle = f;
    this.t.beginPath();
    this.t.arc(x, y, r, 0, Math.PI * 2);
    this.t.fill();
    return this;
  }

  /** Draw only inside a shape until the matching `end()`. */
  within(shape: Pts, draw: (p: Plates) => void): this {
    const path = pathOf(shape);
    this.g.save();
    this.t.save();
    this.g.clip(path);
    this.t.clip(path);
    draw(this);
    this.g.restore();
    this.t.restore();
    return this;
  }

  /** The same again, mirrored about x = 0. */
  both(draw: (p: Plates) => void): this {
    draw(this);
    this.g.save();
    this.t.save();
    this.g.scale(-1, 1);
    this.t.scale(-1, 1);
    draw(this);
    this.g.restore();
    this.t.restore();
    return this;
  }
}

/** Collects drawings, then prints them all on one texture. */
export class PlateAtlas {
  readonly cells = new Map<string, Cell>();
  private readonly orders: Order[] = [];

  /** `scale` is a factor on the atlas's pixels per unit, for things that are seen larger or smaller. */
  add(name: string, box: readonly [number, number, number, number], draw: (p: Plates) => void, scale = 1): void {
    this.orders.push({ name, box, draw, scale });
  }

  get(name: string): Cell {
    const c = this.cells.get(name);
    if (!c) throw new Error(`No drawing '${name}' in the atlas`);
    return c;
  }

  /** Lay out by shelves, draw, and pack the channels. `unit` = pixels per unit; the height follows from the content. */
  print(size: number, unit: number): BufferImageSource {
    const gap = 16; // Wide enough that the smaller mip levels do not mix neighbours.
    const list = this.orders.map((o) => ({
      o,
      w: Math.ceil((o.box[2] - o.box[0]) * unit * o.scale),
      h: Math.ceil((o.box[3] - o.box[1]) * unit * o.scale),
    })).sort((p, q) => q.h - p.h || q.w - p.w);
    // Shelves with a memory: a small cell may still fill the end of an earlier shelf.
    const shelves: { y: number; h: number; x: number }[] = [];
    let bottom = gap;
    const spots = list.map(({ w, h }) => {
      let s = shelves.find((k) => k.h >= h && k.x + w + gap <= size);
      if (!s) {
        s = { y: bottom, h, x: gap };
        shelves.push(s);
        bottom += h + gap;
      }
      const spot = { x: s.x, y: s.y };
      s.x += w + gap;
      return spot;
    });
    const height = Math.ceil(bottom / 64) * 64;
    const make = (): CanvasRenderingContext2D => {
      const c = document.createElement('canvas');
      c.width = size;
      c.height = height;
      const g = c.getContext('2d', { willReadFrequently: true, alpha: false })!;
      g.fillStyle = '#000';
      g.fillRect(0, 0, size, height);
      return g;
    };
    const g = make();
    const t = make();
    list.forEach(({ o, w, h }, i) => {
      const s = spots[i]!;
      const k = unit * o.scale;
      this.cells.set(o.name, { name: o.name, box: o.box, uv: [s.x / size, s.y / height, (s.x + w) / size, (s.y + h) / height] });
      printShop.order(() => {
        for (const c of [g, t]) {
          c.save();
          c.beginPath();
          c.rect(s.x, s.y, w, h);
          c.clip();
          c.translate(s.x - o.box[0] * k, s.y - o.box[1] * k);
          c.scale(k, k);
        }
        o.draw(new Plates(g, t));
        g.restore();
        t.restore();
      });
    });
    const out = new Uint8Array(size * height * 4);
    // Read and mixed in strips: all at once it would be a pause that one can see.
    const strip = 128;
    for (let y = 0; y < height; y += strip) {
      printShop.order(() => {
        const rows = Math.min(strip, height - y);
        const ci = g.getImageData(0, y, size, rows).data;
        const ti = t.getImageData(0, y, size, rows).data;
        const o = y * size * 4;
        for (let i = 0; i < ci.length; i += 4) {
          out[o + i] = ci[i]!;
          out[o + i + 1] = ci[i + 1]!;
          out[o + i + 2] = ci[i + 2]!;
          out[o + i + 3] = ti[i]!;
        }
      });
    }
    for (const pass of soften(out, size, height)) printShop.order(pass);
    return new BufferImageSource({
      resource: out, width: size, height, format: 'rgba8unorm', alphaMode: 'no-premultiply-alpha',
      scaleMode: 'linear', addressMode: 'clamp-to-edge', autoGenerateMipmaps: true,
    });
  }
}

/** A small blur, so that the shader can find crisp edges at any zoom and roughen them like ink. In pieces, to be done in order. */
function soften(px: Uint8Array, n: number, rows: number): (() => void)[] {
  const s = n * 4;
  const strip = 256;
  const row = new Uint8Array(s);
  const prev = new Uint8Array(s);
  const cur = new Uint8Array(s);
  const across = (from: number): void => {
    for (let y = from; y < Math.min(rows, from + strip); y++) {
      const o = y * s;
      row.set(px.subarray(o, o + s));
      for (let i = 4; i < s - 4; i++) px[o + i] = (row[i - 4]! + 2 * row[i]! + row[i + 4]! + 2) >> 2;
    }
  };
  const down = (from: number): void => {
    if (from === 0) prev.set(px.subarray(0, s));
    for (let y = Math.max(1, from); y < Math.min(rows - 1, from + strip); y++) {
      const o = y * s;
      cur.set(px.subarray(o, o + s));
      for (let i = 0; i < s; i++) px[o + i] = (prev[i]! + 2 * cur[i]! + px[o + s + i]! + 2) >> 2;
      prev.set(cur);
    }
  };
  const jobs: (() => void)[] = [];
  for (const pass of [across, down]) for (let y = 0; y < rows; y += strip) jobs.push(() => pass(y));
  return jobs;
}

/** The edge of a smooth closed shape between two of its points (by index), as an open line. */
export function part(shape: Pts, from: number, to: number): number[] {
  const n = shape.length / 2;
  const out: number[] = [];
  for (let i = from; ; i++) {
    const k = ((i % n) + n) % n;
    out.push(shape[k * 2]!, shape[k * 2 + 1]!);
    if (i >= to) break;
  }
  return out;
}

export { arc, curve };
