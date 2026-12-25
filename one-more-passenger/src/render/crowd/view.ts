import { Buffer, BufferImageSource, BufferUsage, Geometry, Matrix, Shader, UniformGroup, type Container, type Renderer } from 'pixi.js';
import { care } from '../../engine/quality.ts';
import { RAYS, type BeanPose } from '../../squeeze/types.ts';
import { noiseTexture, PrintMesh } from '../ink.ts';
import { mix, PAPER } from '../palette.ts';
import { peopleAtlas } from '../people/view.ts';
import type { Look, Piece } from '../people/look.ts';
import { COLS, NC, NODES, NR, ROWS } from './floor.ts';
import { Flesh, type Knead } from './flesh.ts';
import { HOLE, MAX_HOLES, type Bubble } from './holes.ts';
import { LOOKS, looks, rowOf } from './looks.ts';
import { Net, SEATS, STRIDE, WIDE, type Hit } from './net.ts';
import { heightBits, heightOf } from './order.ts';
import { paintGiants, PICTURES, SHAPE, SHEET, type Drawings } from './giants.ts';
import { MOST, TABLE, TABLE_ROWS } from './pack.ts';
import { Seater, windowOf } from './seats.ts';
import { showFor, shownBy, type Show } from './show.ts';
import { EXTRAS, fragment, MOUTHS, TEXELS, VERTEX } from './shader.ts';

export type { Bubble } from './holes.ts';

/** So many are a crowd that costs a processor something. */
const MANY = 1500;

export interface CrowdFrame {
  /** The inside of the bus: x, y, … of a closed line. Every vertical line may meet it twice. Live object, read in every frame. */
  outline: ArrayLike<number>;
  /** People aboard, without those who are drawn as beans in front. */
  count: number;
  /** -1 = all air is out … 1 = full of air. */
  breath?: number;
  /** 0 … 1 = about to burst. */
  strain?: number;
  /** On which side people get in. Default: left. */
  door?: 'left' | 'right';
  /** Pull of driving, in units/s²: braking throws them forward. */
  ax?: number;
  ay?: number;
  /** A hand in the dough. */
  knead?: Knead | null;
  /** Everybody looks there. `look` = how many of them care, 0..1 (default 1). */
  lookAt?: { x: number; y: number } | null;
  look?: number;
  /** The stadium wave: its crest, 0 = rear … 1 = front, and how high it goes, 0..1. */
  wave?: { at: number; high: number } | null;
  /** Middle of the picture when the camera is very near. Default: the middle of the crowd. */
  focus?: { x: number; y: number } | null;
}

export interface CrowdOpts {
  /** 2 = everything (default); 1 and 0 draw noses, mouths and halftone only on larger faces, and tiny people more simply. */
  quality?: number;
  /** Shade of the whole crowd towards the floor, 0..1. Default 0.35. */
  form?: number;
}

/** Cells of the feeling map: across the bus, and from roof to floor. */
const FX = 48;
const FY = 32;
const smooth = (a: number, b: number, x: number): number => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

interface Table {
  source: BufferImageSource;
  cells: Float32Array;
  unit: [number, number];
}
let shared: Table | null = null;

/** The thousand looks as numbers for the shader, and the drawings they use. Made once. */
function table(): Table {
  if (shared) return shared;
  const { atlas, source } = peopleAtlas();
  const names: string[] = [...MOUTHS, ...EXTRAS];
  const number = new Map(names.map((n, i) => [n, i]));
  const cell = (name: string | undefined): number => {
    if (!name) return -1;
    let i = number.get(name);
    if (i === undefined) {
      i = names.push(name) - 1;
      number.set(name, i);
    }
    return i;
  };
  const px = source.resource as Uint8Array;
  const [w, h] = [source.width, source.height];
  /** How far down a drawing reaches at x, from the top. */
  const reach = (name: string, x: number): number => {
    const c = atlas.get(name);
    const [x0, y0, x1, y1] = c.box;
    if (x <= x0 || x >= x1) return -9;
    const col = Math.floor((c.uv[0] + ((c.uv[2] - c.uv[0]) * (x - x0)) / (x1 - x0)) * w);
    let low = -9;
    for (let y = y0; y < y1; y += 0.02) {
      const row = Math.floor((c.uv[1] + ((c.uv[3] - c.uv[1]) * (y - y0)) / (y1 - y0)) * h);
      const i = (row * w + col) * 4;
      if (Math.max(px[i]!, px[i + 1]!) > 110) low = y;
      else if (low > -9) break;
    }
    return low;
  };
  const shapes = new Map<string, [number, number, number]>();
  const shapeOf = (name: string): [number, number, number] => {
    let s = shapes.get(name);
    if (!s) {
      const mid = reach(name, 0);
      const half = (reach(name, -0.5) + reach(name, 0.5)) / 2;
      const side = Math.max(reach(name, -0.98), reach(name, 0.98), reach(name, 1.04));
      s = [mid, half < -3 ? mid : half, side < -3 ? half : side];
      shapes.set(name, s);
    }
    return s;
  };
  const data = new Float32Array(LOOKS * TEXELS * 4);
  looks().forEach((l: Look, row) => {
    const o = row * TEXELS * 4;
    const put = (t: number, a: number, b = 0, c = 0, d = 0): void => void data.set([a, b, c, d], o + t * 4);
    const piece = (t: number, p: Piece | null, more = 0): void => put(t, cell(p?.cell), p?.a, p?.b, more);
    const cat = l.kind === 'cat';
    // Many small faces side by side turn into one brown field: in the crowd everybody is printed a little lighter.
    const skin = cat ? l.skin : mix(l.skin, PAPER, 0.13);
    const top = l.hat ?? l.hair;
    put(0, skin, top?.a ?? skin, l.clothes.a);
    const scarf = l.hat?.cell === 'c_scarf' || l.hat?.cell === 'c_hijab';
    piece(1, l.hat, scarf ? 0.2 : 1);
    piece(2, l.hair);
    piece(3, l.beard, l.beard?.cell === 's_goatee' ? 1 : 0);
    const clothes = atlas.get(l.clothes.cell);
    piece(4, l.clothes, clothes.box[3] - 1.12);
    put(5, cell(cat ? 'n_cat' : l.nose), l.noseSize, cell(l.stache?.cell));
    put(6, l.stache?.a ?? 0, l.stache?.b ?? 0, cell(l.glasses?.cell), cell(l.neck?.cell));
    put(7, l.glasses?.a ?? 0, l.glasses?.b ?? 0, l.neck?.a ?? 0, l.neck?.b ?? 0);
    const flag = (on: boolean, bit: number): number => (on ? bit : 0);
    put(8, l.eyeSize, l.eyeGap, l.lid, flag(l.bags, 1) + flag(l.lashes, 2) + flag(cat, 4) + flag(l.glasses?.cell === 'g_sun', 8) + flag(l.old, 16) + flag(l.mole && !l.old, 32) + flag(l.kind === 'sleeper', 64));
    put(9, cell(l.brow), l.hairColor, l.browY, l.browTilt);
    put(10, cell(l.mouth), 0, l.strain === 'shut' ? 0 : l.strain === 'pop' ? 1 : 2);
    const [mid, half, side] = top ? shapeOf(top.cell) : [-9, -9, -9];
    put(11, mid, half, side);
  });
  const cells = new Float32Array(names.length * 4);
  const unit: [number, number] = [0, 0];
  names.forEach((n, i) => {
    const c = atlas.get(n);
    const [x0, y0, x1, y1] = c.box;
    const place = (lo: number, hi: number): [number, number, number] => {
      const mid = Math.round(((lo + hi) / 2 + 4) * 128);
      return [mid / 128 - 4, mid * 1024 + Math.floor(((hi - lo) / 2 - Math.abs(mid / 128 - 4 - (lo + hi) / 2)) * 128), 0];
    };
    const [mx, bx] = place(x0, x1);
    const [my, by] = place(y0, y1);
    const ux = (c.uv[2] - c.uv[0]) / (x1 - x0);
    const uy = (c.uv[3] - c.uv[1]) / (y1 - y0);
    if (n === 'e_tight') [unit[0], unit[1]] = [ux, uy];
    cells.set([c.uv[0] + (mx - x0) * ux, c.uv[1] + (my - y0) * uy, bx, by], i * 4);
  });
  shared = {
    cells, unit,
    source: new BufferImageSource({
      resource: data, width: TEXELS, height: LOOKS, format: 'rgba32float', alphaMode: 'no-premultiply-alpha', scaleMode: 'nearest', autoGenerateMipmaps: false,
    }),
  };
  return shared;
}

/** The pictures of giants for buses of one shape: 0 = `SHAPE`, each step up is half as wide again. */
interface Sheet {
  px: Uint8Array;
  source: BufferImageSource;
  /** What is left to paint; null = it is ready. */
  work: Iterator<void> | null;
  /** So many views show it, or wait for it. */
  users: number;
}
/** The one that was wanted last is the last. */
const sheets = new Map<number, Sheet>();
/** So many are kept that nobody shows just now. A bus that grows goes through a dozen shapes, and each of them is 4 MB here and 5 on the card. */
const SPARE = 3;
const STEP = Math.log(1.35);
/** For one view more. Give it back with `leave`. */
function sheetFor(step: number): Sheet {
  let s = sheets.get(step);
  if (s) sheets.delete(step);
  else {
    const { atlas, source } = peopleAtlas();
    const drawings: Drawings = { px: source.resource as Uint8Array, width: source.width, height: source.height, cell: (n) => atlas.get(n) };
    const px = new Uint8Array(SHEET * SHEET * 4);
    s = {
      px, users: 0, work: paintGiants(px, drawings, SHAPE * Math.exp(step * STEP)),
      source: new BufferImageSource({
        resource: px, width: SHEET, height: SHEET, format: 'rgba8unorm', alphaMode: 'no-premultiply-alpha', scaleMode: 'linear', addressMode: 'clamp-to-edge', autoGenerateMipmaps: true,
      }),
    };
  }
  sheets.set(step, s);
  s.users++;
  return s;
}
function leave(s: Sheet | null): void {
  if (!s) return;
  s.users--;
  let idle = 0;
  for (const [step, { users, source }] of [...sheets].reverse()) if (users === 0 && ++idle > SPARE) {
    sheets.delete(step);
    source.destroy();
  }
}
/** Milliseconds per frame for painting them, while nobody needs them yet. */
const PAINT = 1.5;
/** And when they are in the picture already, and there are none. */
const HURRY = 8;

/**
 * Any number of people in one bus, from 1 to a million, in one draw call: every person is one cell with a cap, a face and a
 * temper of their own, and the cost depends on the pixels.
 *
 *   const crowd = new CrowdView();
 *   scene.addChild(crowd.view);                       // zoom and move it, or what it sits in, as you like
 *   crowd.update({ outline, count: 2000, breath, strain }, dt);   // once a frame
 *   crowd.impulse(x, y, 900, 0, 80);                  // a shove: walks through the bus as a wave
 *   crowd.bubbles = [{ x, y, r: 40 }];                // air: people make room for it
 *   crowd.hole(beans);                                // and for real beans, drawn in front by somebody else
 */
export class CrowdView {
  /** The giants are still being painted, and somebody should see them already. */
  static busy = false;
  readonly view: PrintMesh;
  readonly net = new Net();
  readonly flesh = new Flesh(this.net);
  /** Pockets of air. Yours to change; read in every update. */
  bubbles: Bubble[] = [];
  quality: number;
  form: number;
  /** Pixels of the screen per design unit: how large people look, not how finely they are drawn. */
  density = 1;
  /** Colours every person by their number instead (id + 1 as red + 256 green + 65536 blue): for counting in the picture. */
  debug: false | 'number' | 'scramble' = false;

  private beans: readonly { x: number; y: number; r: number }[] = [];
  private readonly buffer: Buffer;
  private readonly feelMap = new Uint8Array(FX * FY * 4);
  private readonly feelSource: BufferImageSource;
  /** The numbers of all nodes once more, for pixels whose person comes from another place of the net. */
  private readonly netSource: BufferImageSource;
  /** Seats that the processor has given out, and the table that says who is near a place: in several sizes, so that no more is sent than there is. */
  private readonly seatSources: BufferImageSource[];
  private readonly tableSources: BufferImageSource[];
  private readonly field = new Float32Array(4);
  /** The screen, as it was the last time that anything was drawn. */
  private screen: { width: number; height: number } | null = null;
  private readonly from = new Matrix();
  /** And the same for more of them, painted by the graphics card. */
  private readonly seater: Seater;
  private readonly feel = new Float32Array(NODES * 4);
  private readonly count4 = new Int32Array(4);
  private readonly more = new Float32Array(4);
  private readonly air = new Float32Array(4);
  private readonly look = new Float32Array(4);
  private readonly shade = new Float32Array(4);
  private readonly uniforms: UniformGroup;
  private readonly unit: number;
  private readonly last: number[] = [];
  private readonly grid = new Float32Array(4);
  private readonly shown = new Float32Array(4);
  private readonly show: Show = { which: 0, next: 0, share: 0 };
  private step = 0;
  /** The sheet on view, and the next one while it is being painted. */
  private sheet: Sheet | null = null;
  private coming: Sheet | null = null;
  /** How many of those who hold a picture up still do, while it is changed for one that fits a new shape of the bus. */
  private lift = 1;
  private door: 'left' | 'right' = 'left';
  private laidFor = 0;
  private aboard = -1;
  private time = 0;
  private lean = 0;
  /** Where the last shove came from, and how much it still matters. */
  private shoveX = 0;
  private shoveY = 0;
  /** Time that has gone by since the last picture of them. */
  private owed = 0;
  private startled = 0;
  private lookX = 0;
  private lookY = 0;

  constructor(opts: CrowdOpts = {}) {
    this.quality = opts.quality ?? 2;
    this.form = opts.form ?? 0.35;
    const { source, cells, unit } = table();
    const atlas = peopleAtlas().source;
    this.unit = unit[0] * atlas.width;
    this.feelSource = new BufferImageSource({
      resource: this.feelMap, width: FX, height: FY, format: 'rgba8unorm', alphaMode: 'no-premultiply-alpha', scaleMode: 'linear', addressMode: 'clamp-to-edge', autoGenerateMipmaps: false,
    });
    this.netSource = new BufferImageSource({
      resource: this.net.out, width: (NC * STRIDE) / 4, height: NR, format: 'rgba32float', alphaMode: 'no-premultiply-alpha', scaleMode: 'nearest', addressMode: 'clamp-to-edge', autoGenerateMipmaps: false,
    });
    const numbers = (all: Float32Array, width: number, height: number): BufferImageSource => new BufferImageSource({
      resource: all.subarray(0, width * height * 4), width, height, format: 'rgba32float', alphaMode: 'no-premultiply-alpha', scaleMode: 'nearest', addressMode: 'clamp-to-edge', autoGenerateMipmaps: false,
    });
    const { sorted, table: near } = this.net.pack;
    this.seatSources = [1, 4, MOST / WIDE].map((rows) => numbers(sorted, WIDE, rows));
    this.tableSources = [8, 32, 96, TABLE_ROWS].map((rows) => numbers(near, TABLE, rows));
    this.buffer = new Buffer({ data: this.net.out, usage: BufferUsage.VERTEX | BufferUsage.COPY_DST, label: 'crowd net' });
    const index = new Uint16Array(COLS * ROWS * 6);
    for (let j = 0, k = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) {
      const o = j * NC + i;
      index.set([o, o + NC, o + 1, o + NC, o + NC + 1, o + 1], k);
      k += 6;
    }
    const at = (format: 'float32x2' | 'float32x4', offset: number): object => ({ buffer: this.buffer, format, stride: STRIDE * 4, offset: offset * 4 });
    const geometry = new Geometry({
      attributes: { aPos: at('float32x2', 0), aPlace: at('float32x2', 2), aStep: at('float32x4', 4), aWall: at('float32x4', 8), aFeel: at('float32x4', 16), aFree: at('float32x4', 20) } as never,
      indexBuffer: new Buffer({ data: index, usage: BufferUsage.INDEX | BufferUsage.COPY_DST, label: 'crowd index' }),
    });
    this.uniforms = new UniformGroup({
      uCells: { value: cells, type: 'vec4<f32>', size: cells.length / 4 },
      uHoles: { value: this.net.holes, type: 'vec4<f32>', size: (MAX_HOLES * HOLE) / 4 },
      uCount: { value: this.count4, type: 'vec4<i32>' },
      uMore: { value: this.more, type: 'vec4<f32>' },
      uBreath: { value: this.air, type: 'vec4<f32>' },
      uLook: { value: this.look, type: 'vec4<f32>' },
      uUnit: { value: new Float32Array(unit), type: 'vec2<f32>' },
      uForm: { value: this.shade, type: 'vec4<f32>' },
      uGrid: { value: this.grid, type: 'vec4<f32>' },
      uField: { value: this.field, type: 'vec4<f32>' },
      uPics: { value: new Float32Array(PICTURES.flatMap(({ at }) => at.map((v) => v / SHEET))), type: 'vec4<f32>', size: PICTURES.length },
      uShow: { value: this.shown, type: 'vec4<f32>' },
    });
    const shader = Shader.from({
      gl: { vertex: VERTEX, fragment: fragment(cells.length / 4), name: 'crowd' },
      resources: { uAtlas: atlas, uNoise: noiseTexture(), uLooks: source, uFeel: this.feelSource, uNet: this.netSource, uSeats: this.seatSources[0], uTable: this.tableSources[0], uGiants: noiseTexture(), crowdUniforms: this.uniforms },
    });
    this.view = new PrintMesh({ geometry, shader, label: 'crowd' });
    this.seater = new Seater(this.uniforms, this.netSource);
    this.view.onRender = (r) => this.seat(r);
  }

  /** Just before the picture is drawn, for only then it is known what the camera sees: everybody who is seen gets a seat. */
  private seat(r: Renderer): void {
    const { seater, net, grid } = this;
    if (this.aboard <= 0) return;
    for (let c: Container | null = this.view; c; c = c.parent) if (!c.visible || !c.renderable) return;
    seater.warm(r);
    this.screen = { width: r.screen.width, height: r.screen.height };
    // The camera has gone further than anybody thought: those who are there now need seats as well.
    if (net.window && (net.holeCount > 0 || net.n <= SEATS)) {
      const [w, h] = [windowOf(this.view.getGlobalTransform(this.from, false), this.screen), net.window];
      if (w.x0 < h.x0 || w.x1 > h.x1 || w.y0 < h.y0 || w.y1 > h.y1) {
        this.frame();
        net.sit(0);
        this.hand();
        this.uniforms.update();
      }
    }
    if (seater.choose(r, net, this.view, this.count4[2]!)) {
      if (!net.seated) {
        grid[3] = seater.base + 1;
        if (seater.source) this.view.shader!.resources.uSeats = seater.source;
      }
      this.uniforms.update();
    }
    seater.clear();
    seater.paint(r);
  }
  /** What the camera sees, and a little more on every side, for it may move until the picture is drawn. */
  private frame(): void {
    this.net.window = null;
    if (!this.screen) return;
    const w = windowOf(this.view.getGlobalTransform(this.from, false), this.screen);
    const [x, y] = [(w.x1 - w.x0) * 0.06, (w.y1 - w.y0) * 0.06];
    // A few thousand all have a seat, but not while the camera is inside the bus among them and sees no more than the next ones.
    const { box } = this.net.floor;
    const wide = Math.max(0, Math.min(w.x1, box.x1) - Math.max(w.x0, box.x0));
    const high = Math.max(0, Math.min(w.y1, box.y1) - Math.max(w.y0, box.y0));
    if (this.net.n <= SEATS && wide * high > 0.3 * (box.x1 - box.x0) * (box.y1 - box.y0)) return;
    this.net.window = { x0: w.x0 - x, x1: w.x1 + x, y0: w.y0 - y, y1: w.y1 + y };
  }
  /** Gives the seats and the table to the graphics card. */
  private hand(): void {
    const { net, field, grid } = this;
    const { pack } = net;
    grid[3] = net.seated ? -1 : this.seater.base + 1;
    if (!net.seated) return;
    const { resources } = this.view.shader!;
    const seats = this.seatSources.find((s) => s.width * s.height >= pack.count)!;
    const table = this.tableSources.find((s) => s.width * s.height >= pack.wide * pack.high)!;
    seats.update(0, Math.max(1, pack.count));
    table.update(0, pack.wide * pack.high);
    if (resources.uSeats !== seats) resources.uSeats = seats;
    if (resources.uTable !== table) resources.uTable = table;
    field[0] = pack.left;
    field[1] = pack.top;
    field[2] = pack.pitch;
    field[3] = pack.wide;
  }

  destroy(): void {
    const { geometry, shader } = this.view;
    this.view.destroy();
    geometry.destroy(true);
    shader?.destroy();
    leave(this.sheet);
    leave(this.coming);
    this.sheet = this.coming = null;
    this.feelSource.destroy();
    this.netSource.destroy();
    for (const s of [...this.seatSources, ...this.tableSources]) s.destroy();
    this.seater.destroy();
  }

  /** A shove at (x, y): speed in units/s for whoever stands there, fading over `r`. */
  impulse(x: number, y: number, fx: number, fy: number, r = 70): void {
    this.flesh.impulse(x, y, fx, fy, r);
    // Everybody turns round to see who that was.
    this.shoveX = x;
    this.shoveY = y;
    this.startled = Math.max(this.startled, Math.min(1, Math.hypot(fx, fy) / 1200));
  }

  /** Real beans in front of the crowd. The cells give way around them. Call it before `update`; they stay until the next call. */
  hole(beans: readonly { x: number; y: number; r: number }[]): void {
    this.beans = beans;
  }

  /** At once as many as wished, without anybody squeezing in: for a new or loaded game. */
  settle(count: number): void {
    this.aboard = count;
    this.flesh.still();
  }

  update(f: CrowdFrame, dt: number): void {
    // Where the processor is short of time thousands are only looked after in every other frame.
    this.owed += dt;
    if (care.lean > 0 && this.aboard > MANY && f.count > MANY && dt > 0 && this.owed < 0.03) return;
    dt = this.owed;
    this.owed = 0;
    const { net } = this;
    const { floor } = net;
    this.time += dt;
    const strain = Math.max(0, Math.min(1, f.strain ?? 0));
    const breath = f.breath ?? 0;

    // -- how many: each one squeezes in, and a thousand do not take a thousand times as long
    const goal = Math.max(0, Math.floor(f.count));
    if (this.aboard < 0) this.aboard = goal;
    const gap = goal - this.aboard;
    if (gap !== 0) {
      const go = Math.max(16 * dt, Math.abs(gap) * (1 - Math.pow(2, -dt / 0.06)));
      this.aboard = Math.abs(gap) <= go ? goal : this.aboard + Math.sign(gap) * go;
    }
    const n = this.aboard;
    this.view.visible = n > 0;
    if (n <= 0) return;
    net.n = n;

    // -- the room
    if (this.changed(f.outline) || Math.abs(this.laidFor / n - 1) > 0.02) {
      floor.set(f.outline, n, f.door);
      this.laidFor = n;
    }
    const cell = Math.sqrt(floor.area / n);
    this.flesh.cell = cell;
    this.flesh.step(dt, f.ax ?? 0, f.ay ?? 0, f.knead ?? null);
    net.dig(this.bubbles, this.beans);
    // Close to bursting everybody trembles: by a part of a head, and by no more than a hand's breadth.
    net.lay(Math.min(1.3, cell * 0.06) * smooth(0.6, 1, strain), this.time, f.wave ?? null);
    this.sense(strain, breath, f, dt);
    this.hang(n, f.door ?? 'left', dt);
    const total = Math.ceil(n - 1e-9);
    net.ref = f.focus ? Math.max(0, this.at(f.focus.x, f.focus.y).id) : total >> 1;
    net.write(this.feel);
    this.buffer.update();
    this.feelSource.update();
    this.frame();
    net.sit(dt);
    this.hand();
    if (!net.seated) this.netSource.update();
    this.seater.moved();

    // -- and the numbers for all
    this.count4[0] = net.ref;
    this.count4[1] = heightBits(net.ref) | 0;
    this.count4[2] = total;
    this.count4[3] = net.holeCount;
    this.more[0] = heightOf(net.ref);
    this.more[1] = n;
    this.more[2] = n - total + 1;
    this.more[3] = this.debug === 'scramble' ? 2 : this.debug ? 1 : 0;
    this.air[0] = breath;
    this.air[1] = strain;
    this.air[2] = this.time;
    this.air[3] = this.unit;
    this.grid[0] = net.cols;
    this.grid[1] = net.rows;
    this.grid[2] = this.density;
    const k = 1 - Math.pow(2, -dt / 0.07);
    this.startled = Math.max(0, this.startled - dt / 1.1);
    const to = f.lookAt ?? (this.startled > 0 ? { x: this.shoveX, y: this.shoveY } : null);
    if (to) {
      const jump = this.look[2]! < 0.05 ? 1 : k;
      this.lookX += (to.x - this.lookX) * jump;
      this.lookY += (to.y - this.lookY) * jump;
    }
    this.look[0] = this.lookX;
    this.look[1] = this.lookY;
    this.look[2]! += ((f.lookAt ? (f.look ?? 1) : Math.min(0.85, this.startled * 1.5)) - this.look[2]!) * k;
    this.look[3] = Math.min(this.quality, care.crowd);
    this.lean += (Math.max(-0.35, Math.min(0.35, -(f.ax ?? 0) / 5000)) - this.lean) * k;
    this.shade[0] = (floor.hi - floor.lo) * 0.075;
    this.shade[1] = this.form;
    this.shade[2] = this.lean;
    this.uniforms.update();
    const { x0, y0, x1, y1 } = floor.box;
    this.view.area.set(x0, y0, x1, y1);
  }

  /** The picture of giants: which one, how far the next one has come. Painted a little in every frame, or at once if it is wanted now. */
  private hang(n: number, door: 'left' | 'right', dt: number): void {
    const { floor } = this.net;
    const { show, shown } = this;
    this.door = door;
    showFor(n, show);
    const wide = Math.log((floor.hi - floor.lo) ** 2 / floor.area / SHAPE) / STEP;
    if (!this.sheet || Math.abs(wide - this.step) > 0.65) {
      this.step = Math.round(wide);
      const before = this.coming;
      this.coming = sheetFor(this.step);
      leave(before);
    }
    const { coming } = this;
    if (coming) {
      const wanted = !this.sheet && show.share > 0;
      const till = wanted && !care.patient ? Infinity : performance.now() + (wanted ? HURRY : PAINT);
      CrowdView.busy = wanted;
      while (coming.work && performance.now() < till) if (coming.work.next().done) coming.work = null;
      // Another picture under their very noses would be a jump: they lower the old one first, one after the other.
      if (!coming.work && (this.sheet === coming || show.share * this.lift <= 0 || !this.sheet)) {
        if (this.sheet !== coming) {
          coming.source.update();
          this.view.shader!.resources.uGiants = coming.source;
        }
        // The first one comes up softly, if somebody has seen them without.
        if (wanted && dt > 0 && care.patient) this.lift = 0;
        leave(this.sheet);
        this.sheet = coming;
        this.coming = null;
        CrowdView.busy = false;
      }
    }
    const down = this.coming && !this.coming.work;
    this.lift = Math.max(0, Math.min(1, this.lift + (down ? -dt : dt) / 0.7));
    show.share *= this.lift;
    shown[0] = show.which;
    shown[1] = show.next;
    shown[2] = this.sheet ? show.share : 0;
    shown[3] = door === 'left' ? 1 : 0;
  }

  private changed(outline: ArrayLike<number>): boolean {
    const { last } = this;
    let same = last.length === outline.length;
    for (let i = 0; same && i < last.length; i++) same = last[i] === outline[i];
    if (same) return false;
    last.length = outline.length;
    for (let i = 0; i < last.length; i++) last[i] = outline[i]!;
    return true;
  }

  /** What is felt where: pressure, relief beside a bubble, and the wave of the stadium. By node, and as a map for the faces. */
  private sense(strain: number, breath: number, f: CrowdFrame, dt: number): void {
    const { feel, feelMap, net } = this;
    const { rx, ry, x, lo, hi } = net.floor;
    const { tight } = this.flesh;
    const base = 0.14 + 0.66 * strain + 0.06 * breath * (0.4 + strain);
    // It hits them at once, and they need a moment to get over it.
    const relax = 1 - Math.pow(2, -dt / 0.17);
    const wave = f.wave && f.wave.high > 0 ? f.wave : null;
    for (let o = 0, q = 0; o < NODES; o++, q += 4) {
      const press = Math.max(0, Math.min(1, base + 2.4 * tight[o]!));
      feel[q] = press > feel[q]! || dt <= 0 ? press : feel[q]! + (press - feel[q]!) * relax;
      feel[q + 1] = 0;
      feel[q + 2] = wave ? wave.high * smooth(0.075, 0.02, Math.abs((x[o % NC]! - lo) / (hi - lo) - wave.at)) : 0;
    }
    for (const b of this.bubbles) {
      if (!(b.r > 0.5)) continue;
      const far = b.r * 2.1;
      for (let o = 0; o < NODES; o++) {
        const dx = rx[o]! - b.x;
        const dy = ry[o]! - b.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < far * far) feel[o * 4 + 1] = Math.max(feel[o * 4 + 1]!, smooth(far, b.r * 1.15, Math.sqrt(d2)));
      }
    }
    // The map is by person, and runs evenly in s and t: look up where such people are now.
    const row = (NR >> 1) * NC;
    const { t, gaps } = net;
    const up = net.s[row + COLS]! > net.s[row]!;
    const label = { s: 0, t: 0 };
    let c = up ? 1 : COLS - 1;
    for (let i = 0; i < FX; i++) {
      gaps.aside((i + 0.5) / FX, 0.5, label);
      const v = label.s;
      if (up) while (c < COLS - 2 && net.s[row + c + 1]! < v) c++;
      else while (c > 2 && net.s[row + c - 1]! < v) c--;
      const a = up ? c : c - 1;
      const k = Math.max(0, Math.min(1, (v - net.s[row + a]!) / (net.s[row + a + 1]! - net.s[row + a]!)));
      for (let j = 0, r = 0; j < FY; j++) {
        gaps.aside((i + 0.5) / FX, (j + 0.5) / FY, label);
        const h = label.t;
        while (r < ROWS - 1 && t[(r + 1) * NC + a]! < h) r++;
        const m = Math.max(0, Math.min(1, (h - t[r * NC + a]!) / (t[(r + 1) * NC + a]! - t[r * NC + a]!)));
        const o = (r * NC + a) * 4;
        const q = (j * FX + i) * 4;
        for (let g = 0; g < 3; g++) {
          const x0 = feel[o + g]! + (feel[o + 4 + g]! - feel[o + g]!) * k;
          const x1 = feel[o + NC * 4 + g]! + (feel[o + NC * 4 + 4 + g]! - feel[o + NC * 4 + g]!) * k;
          feelMap[q + g] = 255 * (x0 + (x1 - x0) * m);
        }
      }
    }
  }

  // ----------------------------------------------------------------------------------------------------------------- questions

  /** The sheet of giants as it is painted now, RGBA: for the lab. */
  picture(): Uint8Array {
    return this.sheet?.px ?? new Uint8Array(4);
  }

  /** People in the picture now, whoever is just squeezing in included. A cell for each number below this, and no others: see `Net.census`. */
  countDrawn(): number {
    return this.aboard > 0 ? Math.ceil(this.aboard - 1e-9) : 0;
  }

  private readonly hit: Hit = { id: -1, dx: 0, dy: 0, edge: 0, size: 0 };
  /** Who is seen at (x, y)? id = -1: nobody. A live object. */
  at(x: number, y: number): Hit {
    if (!this.net.out[STRIDE + 4]) this.net.write(this.feel);
    return this.net.at(x, y, this.hit);
  }

  /** Where is person `id`, and how large are they there? */
  place(id: number): { x: number; y: number; size: number } {
    return this.net.place(id, { x: 0, y: 0, size: 0 });
  }

  /** How they look: the same person as a bean, in the hat they hold up now. */
  lookOf(id: number): Look {
    const look = looks()[rowOf(id)]!;
    const c = this.sheet && look.hat && this.shown[2]! > 0 ? shownBy(this.sheet.px, id, this.net.n, this.door, this.show) : -1;
    return c < 0 ? look : { ...look, hat: { cell: look.hat!.cell, a: c, b: mix(c, PAPER, 0.4) } };
  }

  /** The pressure that a person at (s, t) feels, 0..1. */
  private pressAt(s: number, t: number): number {
    const i = Math.min(FX - 1, Math.floor(s * FX));
    const j = Math.min(FY - 1, Math.floor(t * FY));
    return this.feelMap[(j * FX + i) * 4]! / 255;
  }

  /** Person `id` as a pose for `PeopleView`: a bean of exactly this shape can take over from the cell, or the cell from it. */
  pose(id: number, out: BeanPose): BeanPose {
    const p = this.place(id);
    const { hit, net } = this;
    const near = { s: Math.min(1, (id + 0.5) / net.n), t: heightOf(id) };
    out.x = p.x;
    out.y = p.y;
    out.rest = p.size * 0.545;
    const press = this.pressAt(near.s, near.t);
    const line = p.size * 0.018;
    for (let i = 0; i < RAYS; i++) {
      const a = (i / RAYS) * Math.PI * 2;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      let r = p.size * 0.1;
      // Walk outwards by as much as is certainly still theirs.
      for (let k = 0; k < 7; k++) {
        const h = net.at(p.x + c * r, p.y + s * r, hit, press);
        if (h.id !== id) {
          r *= 0.9;
          break;
        }
        const go = Math.min(h.edge, p.size * 0.4);
        r += go;
        if (go < p.size * 0.015) break;
      }
      out.ray[i] = Math.min(r, p.size * 0.95) - line;
    }
    return out;
  }
}
