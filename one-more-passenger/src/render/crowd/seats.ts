import { Buffer, BufferUsage, Geometry, Matrix, Shader, State, TextureSource, type Renderer, type UniformGroup } from 'pixi.js';
import { sharpOf } from '../../engine/quality.ts';
import { COLS, NC, NODES } from './floor.ts';
import { STRIDE, WIDE, type Net } from './net.ts';
import { SEATER, SEATER_VERTEX } from './shader.ts';

/** Heads smaller than this (pixels of the screen) are dots: they get by without a seat. So there is never more than one seat for every five pixels. */
const DOT = 2.2;

/** The screen, seen from the bus: `m` = from the bus to the screen. */
export function windowOf(m: Matrix, { width, height }: { width: number; height: number }): { x0: number; y0: number; x1: number; y1: number } {
  const back = m.clone().invert();
  const o = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  for (const [x, y] of [[0, 0], [width, 0], [0, height], [width, height]] as const) {
    const [u, v] = [back.a * x + back.c * y + back.tx, back.b * x + back.d * y + back.ty];
    o.x0 = Math.min(o.x0, u);
    o.x1 = Math.max(o.x1, u);
    o.y0 = Math.min(o.y0, v);
    o.y1 = Math.max(o.y1, v);
  }
  return o;
}

/** So many rows of seats are made room for at once. */
const ROOMS = [16, 64, 256, 1024] as const;

/**
 * Where everybody is, person by person, worked out on the graphics card: a picture with one texel for each of them, painted once a frame before
 * the crowd is. With a few thousand people, or with something in their way, the processor does that by itself (`Net.sit`, `Pack`).
 *
 * Why it is needed: the crowd shader asks for each pixel who is near. If every pixel worked out by itself where they are, from the slopes of
 * the net at its own place, two pixels of one face would disagree as soon as the net bends between them, and under a dent that made streaks of
 * faces. With a seat all pixels look up the same number. It costs less, too: the sum is done once for each person, and not
 * nine times for each pixel. Only those who can be seen get one: people are numbered along the bus.
 */
export class Seater {
  private readonly shader: Shader;
  private readonly geometry: Geometry;
  private readonly buffer: Buffer;
  private readonly quad = new Float32Array(8);
  private readonly state = new State();
  private readonly at = new Matrix();
  /** Painted for: rows from … to, and whether anything has moved since. */
  private from = -1;
  private to = -1;
  private stale = true;
  private tested = false;
  source: TextureSource | null = null;
  /** The first row of seats that is there, or -1: nobody has one. */
  base = -1;

  constructor(uniforms: UniformGroup, net: TextureSource) {
    this.buffer = new Buffer({ data: this.quad, usage: BufferUsage.VERTEX | BufferUsage.COPY_DST, label: 'crowd seats' });
    this.geometry = new Geometry({ attributes: { aPos: { buffer: this.buffer, format: 'float32x2' } }, topology: 'triangle-strip' });
    this.shader = Shader.from({ gl: { vertex: SEATER_VERTEX, fragment: SEATER, name: 'crowd-seats' }, resources: { uNet: net, crowdUniforms: uniforms } });
    this.state.blend = false;
  }

  destroy(): void {
    this.geometry.destroy(true);
    this.shader.destroy();
    this.source?.destroy();
  }

  /** The net has changed. */
  moved(): void {
    this.stale = true;
  }

  private small: TextureSource | null = null;
  /** Which of them can be seen, and are they more than dots? Before the crowd is drawn. True: `base` or `source` has changed. */
  choose(r: Renderer, net: Net, view: { getGlobalTransform(m: Matrix, skip: boolean): Matrix }, total: number): boolean {
    const [was, old] = [this.base, this.source];
    this.base = -1;
    if (net.seated || !(r as unknown as { context?: { extensions?: { colorBufferFloat?: unknown } } }).context?.extensions?.colorBufferFloat) return was !== -1;
    const m = view.getGlobalTransform(this.at, false);
    const px = Math.sqrt(Math.abs(m.a * m.d - m.b * m.c)) * sharpOf(r);
    if (px * Math.sqrt(net.floor.area / net.n) < DOT) return was !== -1;
    const { x0, x1 } = windowOf(m, r.screen);
    const far = 6 * Math.sqrt(net.floor.area / net.n);
    const [lo, hi] = [x0 - far, x1 + far];
    const { rx } = net.floor;
    let [k0, k1] = [Infinity, -Infinity];
    for (let o = 0; o < NODES; o++) {
      const i = o % NC;
      // One column more on either side: who lives between two of them is seen between them.
      if (rx[o + (i < COLS ? 1 : 0)]! < lo || rx[o - (i > 0 ? 1 : 0)]! > hi) continue;
      const k = net.out[o * STRIDE + 2]!;
      if (k < k0) k0 = k;
      if (k > k1) k1 = k;
    }
    if (k1 < k0) return was !== -1;
    const from = Math.max(0, Math.floor((net.ref + k0) / WIDE));
    const to = Math.min(Math.ceil(total / WIDE), Math.floor((net.ref + k1) / WIDE) + 1);
    if (to <= from) return was !== -1;
    const rows = ROOMS.find((n) => n >= to - from) ?? ROOMS[ROOMS.length - 1]!;
    if (!this.source || this.source.pixelHeight < rows) {
      this.small = this.source;
      this.source = new TextureSource({ width: WIDE, height: rows, format: 'rgba32float', alphaMode: 'no-premultiply-alpha', scaleMode: 'nearest', addressMode: 'clamp-to-edge', autoGenerateMipmaps: false, label: 'crowd seats' });
      this.stale = true;
    }
    if (from !== this.from || to !== this.to) this.stale = true;
    this.from = from;
    this.to = to;
    this.base = from;
    return was !== from || old !== this.source;
  }

  /** The sheet that has become too small. Call it once nobody draws with that one any more. */
  clear(): void {
    this.small?.destroy();
    this.small = null;
  }

  /** And paint them, if anything has moved. The uniforms have to be up to date. */
  paint(r: Renderer): void {
    const { source, quad } = this;
    if (this.base < 0 || !source || !this.stale) return;
    this.stale = false;
    const y = (2 * (this.to - this.from)) / source.pixelHeight - 1;
    quad.set([-1, -1, 1, -1, -1, y, 1, y]);
    this.buffer.update();
    const targets = r.renderTarget;
    targets.push({ target: source, clear: false } as never);
    (r as unknown as { encoder: { draw(o: object): void } }).encoder.draw({ geometry: this.geometry, shader: this.shader, state: this.state });
    targets.pop();
  }

  /** While nobody is looking: let the graphics card read the program, or the first crowd that needs it would stand still for that. */
  warm(r: Renderer): void {
    if (this.tested) return;
    this.tested = true;
    if (this.base >= 0 || !(r as unknown as { context?: { extensions?: { colorBufferFloat?: unknown } } }).context?.extensions?.colorBufferFloat) return;
    this.source ??= new TextureSource({ width: WIDE, height: ROOMS[0], format: 'rgba32float', alphaMode: 'no-premultiply-alpha', scaleMode: 'nearest', addressMode: 'clamp-to-edge', autoGenerateMipmaps: false, label: 'crowd seats' });
    [this.from, this.to, this.base, this.stale] = [0, 0, 0, true];
    this.paint(r);
    this.base = -1;
  }
}
