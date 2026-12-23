import type { Pt } from './curve.ts';
import { Paints, penOf, plainCanvas, type MakeCanvas, type Pen2D, type Sheet2D } from './paints.ts';
import { Pen } from './pen.ts';
import type { Picture } from './picture.ts';
import { pictures, type PictureName } from './pictures/index.ts';
import { seedOf } from './random.ts';

export interface Wanted {
  name: PictureName;
  /** Different numbers give different trees. Two entries of one name are two variants. */
  seed?: number;
  /** Paints this one finer or coarser than the rest: 2 is twice as many pixels to a cell. */
  finer?: number;
}

export interface Sprite {
  name: PictureName;
  /** number of the sheet it lies on */
  sheet: number;
  /** size of one frame in pixels of the sheet */
  width: number;
  height: number;
  /** the upper left corner of each redrawing, in pixels of the sheet */
  frames: readonly { x: number; y: number }[];
  /** size in map cells */
  wide: number;
  high: number;
  /** where it touches the ground, as a share of its width from the left and of its height from the top */
  anchor: { x: number; y: number };
  /** the picture's other spots, in cells from the anchor, y down */
  spots: Readonly<Record<string, Pt>>;
}

export interface SheetOptions {
  /** pixels to a map cell */
  scale: number;
  wanted?: readonly Wanted[];
  /** how many redrawings of each */
  frames?: number;
  /** Empty pixels round every frame. Mipmaps stay clean down to one part in this many. */
  gutter?: number;
  /** widest a sheet may be */
  size?: number;
  canvas?: MakeCanvas;
}

/** What the first chapter needs: everything once, and of what stands about in numbers a second kind. */
export function firstSet(): Wanted[] {
  const twice: PictureName[] = ['oak', 'poplar', 'spreading', 'orchard', 'willow', 'spruce', 'pine', 'larch', 'bush', 'hedge', 'stones'];
  const set: Wanted[] = (Object.keys(pictures) as PictureName[]).map((name) => ({ name, seed: 1 }));
  return set.concat(twice.map((name) => ({ name, seed: 2 })));
}

export interface Place {
  sheet: number;
  x: number;
  y: number;
}

export interface Packing {
  places: Place[];
  /** how much of each sheet is used */
  sheets: { width: number; height: number }[];
}

/**
 * Lays rectangles onto as few sheets as it can: tallest first, each as high up as it fits on the outline of what lies
 * there already. Plain, and good to about nine tenths of the area.
 */
export function pack(sizes: readonly { width: number; height: number }[], size: number): Packing {
  const order = sizes.map((_, i) => i).sort((a, b) => sizes[b].height - sizes[a].height || sizes[b].width - sizes[a].width || a - b);
  const places: Place[] = new Array(sizes.length);
  const outlines: { x: number; y: number; w: number }[][] = [];
  const sheets: Packing['sheets'] = [];
  for (const i of order) {
    const { width, height } = sizes[i];
    if (width > size || height > size) throw new Error(`A picture of ${width} by ${height} pixels does not fit on a sheet of ${size}`);
    for (let s = 0; ; s++) {
      if (s === outlines.length) {
        outlines.push([{ x: 0, y: 0, w: size }]);
        sheets.push({ width: 0, height: 0 });
      }
      const spot = lowest(outlines[s], width, height, size);
      if (!spot) continue;
      places[i] = { sheet: s, x: spot.x, y: spot.y };
      raise(outlines[s], spot.x, spot.y + height, width);
      sheets[s].width = Math.max(sheets[s].width, spot.x + width);
      sheets[s].height = Math.max(sheets[s].height, spot.y + height);
      break;
    }
  }
  return { places, sheets };
}

function lowest(outline: readonly { x: number; y: number; w: number }[], width: number, height: number, size: number): { x: number; y: number } | undefined {
  let best: { x: number; y: number } | undefined;
  for (let i = 0; i < outline.length; i++) {
    const { x } = outline[i];
    if (x + width > size) break;
    let y = 0;
    for (let j = i, left = width; left > 0; left -= outline[j++].w) y = Math.max(y, outline[j].y);
    if (y + height <= size && (!best || y < best.y)) best = { x, y };
  }
  return best;
}

function raise(outline: { x: number; y: number; w: number }[], x: number, y: number, width: number): void {
  const at = outline.findIndex((o) => o.x === x);
  let left = width;
  while (left > 0) {
    const o = outline[at];
    if (o.w <= left) {
      left -= o.w;
      outline.splice(at, 1);
    } else {
      o.x += left;
      o.w -= left;
      left = 0;
    }
  }
  outline.splice(at, 0, { x, y, w: width });
  for (let i = outline.length - 1; i > 0; i--) {
    if (outline[i].y !== outline[i - 1].y) continue;
    outline[i - 1].w += outline[i].w;
    outline.splice(i, 1);
  }
}

interface Job {
  picture: Picture;
  sprite: Sprite;
  seed: number;
  frame: number;
  scale: number;
}

/**
 * Pictures painted once, side by side on a few large canvases, each several times with another tremble.
 *
 * Everything is known at once: sizes and places come from the constructor. The painting itself is done in slices,
 * so that the title can move meanwhile: call `next(ms)` once a frame until it returns true. The first drawing of every
 * picture is done before any second one, so after a third of the work everything can be shown, only not trembling yet.
 *
 * For three.js: `new CanvasTexture(sheet)` with `premultiplyAlpha = true`, `colorSpace = SRGBColorSpace`, mipmaps on, and a
 * material that blends `OneFactor, OneMinusSrcAlphaFactor`. A canvas holds premultiplied colour already; kept that way,
 * edges take on the ground behind them and never show a rim.
 */
export class SpriteSheets {
  readonly sheets: readonly Sheet2D[];
  readonly sprites: readonly Sprite[];
  /** milliseconds spent painting so far */
  spent = 0;

  #byName = new Map<PictureName, Sprite[]>();
  #jobs: (() => void)[] = [];
  #done = 0;
  #pens: Pen2D[];
  #paints: Paints;

  constructor({ scale, wanted = firstSet(), frames = 3, gutter = 8, size = 2048, canvas = plainCanvas }: SheetOptions) {
    // Whole units of the gutter, so that no pixel of a small mipmap is shared by two pictures.
    const snug = (n: number) => Math.ceil(n / gutter) * gutter;
    const plans = wanted.map(({ name, seed = 1, finer = 1 }) => {
      const picture: Picture = pictures[name];
      const own = scale * finer;
      const [left, top, right, bottom] = picture.box.map((v) => (v * own) / 100);
      const ax = Math.ceil(-left) + 1;
      const ay = Math.ceil(-top) + 1;
      const width = ax + Math.ceil(right) + 1;
      const height = ay + Math.ceil(bottom) + 1;
      const step = { x: snug(width + gutter), y: snug(height + gutter) };
      const across = Math.max(1, Math.min(frames, Math.floor(size / step.x)));
      return { name, seed, picture, own, ax, ay, width, height, step, across, room: { width: step.x * across, height: step.y * Math.ceil(frames / across) } };
    });
    const packing = pack(plans.map((p) => p.room), size);
    const jobs: Job[] = [];
    this.sprites = plans.map((p, i) => {
      const { sheet, x, y } = packing.places[i];
      const sprite: Sprite = {
        name: p.name, sheet, width: p.width, height: p.height,
        frames: Array.from({ length: frames }, (_, f) => ({ x: x + gutter / 2 + (f % p.across) * p.step.x, y: y + gutter / 2 + Math.floor(f / p.across) * p.step.y })),
        wide: p.width / p.own, high: p.height / p.own,
        anchor: { x: p.ax / p.width, y: p.ay / p.height },
        spots: Object.fromEntries(Object.entries(p.picture.spots ?? {}).map(([k, [sx, sy]]) => [k, [sx / 100, sy / 100]])),
      };
      const same = this.#byName.get(p.name);
      if (same) same.push(sprite);
      else this.#byName.set(p.name, [sprite]);
      for (let frame = 0; frame < frames; frame++) jobs.push({ picture: p.picture, sprite, seed: (seedOf(p.name) ^ Math.imul(p.seed, 0x9e3779b1)) >>> 0, frame, scale: p.own });
      return sprite;
    });
    this.sheets = packing.sheets.map(({ width, height }) => canvas(width, height));
    this.#pens = this.sheets.map(penOf);
    const paints = (this.#paints = new Paints(canvas));
    // Small ones first: by the time the great trees come the browser has learned the way.
    const area = ({ sprite }: Job) => sprite.width * sprite.height;
    jobs.sort((a, b) => a.frame - b.frame || area(a) - area(b));
    this.#jobs = [...(['wash', 'ink', 'pencil'] as const).map((medium) => () => void paints.grain(medium)), ...jobs.map((job) => () => this.#paint(job))];
  }

  /** The picture of this name. `variant` may be any whole number: it goes round the variants there are. */
  get(name: PictureName, variant = 0): Sprite {
    const list = this.#byName.get(name);
    if (!list) throw new Error(`No picture named ${name} was asked for`);
    return list[((variant % list.length) + list.length) % list.length];
  }

  variants(name: PictureName): number {
    return this.#byName.get(name)?.length ?? 0;
  }

  /** 0 to 1 */
  get progress(): number {
    return this.#jobs.length ? this.#done / this.#jobs.length : 1;
  }

  /** what the sheets take in memory, in bytes, without mipmaps */
  get bytes(): number {
    return this.sheets.reduce((sum, s) => sum + s.width * s.height * 4, 0);
  }

  /** Paints for about `budget` milliseconds, at least one picture. True when all is painted. */
  next(budget = 8): boolean {
    const start = performance.now();
    let now = start;
    while (this.#done < this.#jobs.length) {
      this.#jobs[this.#done++]();
      now = performance.now();
      if (now - start >= budget) break;
    }
    this.spent += now - start;
    return this.#done === this.#jobs.length;
  }

  /** Paints the rest in one go. */
  finish(): this {
    while (!this.next(Infinity));
    return this;
  }

  #paint({ picture, sprite, seed, frame, scale }: Job): void {
    const ctx = this.#pens[sprite.sheet];
    const { x, y } = sprite.frames[frame];
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, sprite.width, sprite.height);
    ctx.clip();
    const pen = new Pen(ctx, this.#paints, { scale, seed, frame, x: x + sprite.anchor.x * sprite.width, y: y + sprite.anchor.y * sprite.height });
    picture.draw(pen);
    pen.lift();
    ctx.restore();
    // Browsers only note down what is drawn and do it later, all at once. Reading a pixel makes them do it now,
    // or a slice would look cheap and the first use of the sheet would stand still for a second.
    ctx.getImageData(x, y, 1, 1);
  }
}
