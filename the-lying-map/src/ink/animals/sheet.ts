// Animals are painted once into sheets, like trees, but with a few drawings to a movement.
import type { Pt } from '../curve.ts';
import { Paints, penOf, plainCanvas, type MakeCanvas, type Pen2D, type Sheet2D } from '../paints.ts';
import { Quill } from '../people/lay.ts';
import { seedOf } from '../random.ts';
import { pack } from '../sheet.ts';
import { Hand, type Animal } from './hand.ts';
import { animals, type AnimalName } from './all.ts';

export interface AnimalWanted {
  name: AnimalName;
  /** Which of its individuals, by number; all of them if left out. */
  kinds?: readonly number[];
  /** Which movements; all of them if left out. */
  moves?: readonly string[];
}

/** One movement of one individual, looking one way. Its first fields are those of `Sprite`. */
export interface Clip {
  name: AnimalName;
  /** number of the sheet it lies on */
  sheet: number;
  /** size of one drawing in pixels of the sheet */
  width: number;
  height: number;
  /** the upper left corner of each drawing in turn, in pixels of the sheet */
  frames: readonly { x: number; y: number }[];
  /** size in map cells */
  wide: number;
  high: number;
  /** where it stands, floats or, for what flies, where its middle is: as a share of its width from the left and its height from the top */
  anchor: { x: number; y: number };
  spots: Readonly<Record<string, Pt>>;

  kind: number;
  move: string;
  /** 1 looks right, -1 left */
  side: 1 | -1;
  /** drawings a second */
  fps: number;
  loop: boolean;
  seconds: number;
  /** Cells a second it has to move, the way it looks, for its feet to hold. 0: it stays. */
  speed: number;
  /** what usually follows a movement that does not go round */
  next: string | undefined;
}

export interface AnimalSheetOptions {
  /** pixels to a map cell */
  scale: number;
  wanted?: readonly AnimalWanted[];
  gutter?: number;
  /** widest a sheet may be */
  size?: number;
  canvas?: MakeCanvas;
}

export const animalNames = Object.keys(animals) as AnimalName[];
const definition = (name: AnimalName) => animals[name] as unknown as Animal<unknown>;

/** Draws one drawing of a movement straight onto a canvas: what the sheets do, for whoever wants a single picture. */
export function drawAnimal(ctx: Pen2D, paints: Paints, { name, kind = 0, move, frame, side = 1, scale, x, y }: { name: AnimalName; kind?: number; move: string; frame: number; side?: 1 | -1; scale: number; x: number; y: number }): Quill {
  const { kinds, moves } = definition(name);
  const { draw, frames, loop } = moves[move];
  const seed = (seedOf(name) ^ Math.imul(kind + 1, 0x9e3779b1)) >>> 0;
  const pen = new Quill(ctx, paints, { scale, seed, frame, x, y });
  draw(new Hand(pen, side), loop ? frame / frames : frame / Math.max(1, frames - 1), kinds[kind]);
  pen.lift();
  return pen;
}

/** Room for a movement, as [left, top, right, bottom] in units, looking to the given side. */
export function boxOf(name: AnimalName, move: string, side: 1 | -1): readonly [number, number, number, number] {
  const { box, moves } = definition(name);
  const [l, t, r, b] = moves[move].box ?? box;
  return side > 0 ? [l, t, r, b] : [-r, t, -l, b];
}

/** Used like `SpriteSheets`: all places are known at once, the painting is done in slices by `next`. */
export class AnimalSheets {
  readonly sheets: readonly Sheet2D[];
  readonly clips: readonly Clip[];
  /** milliseconds spent painting so far */
  spent = 0;

  #byKey = new Map<string, Clip>();
  #jobs: (() => void)[] = [];
  #done = 0;

  constructor({ scale, wanted = animalNames.map((name) => ({ name })), gutter = 8, size = 2048, canvas = plainCanvas }: AnimalSheetOptions) {
    const snug = (n: number) => Math.ceil(n / gutter) * gutter;
    const plans = wanted.flatMap(({ name, kinds, moves }: AnimalWanted) => {
      const what = definition(name);
      return (kinds ?? what.kinds.map((_, i) => i)).flatMap((kind) => (moves ?? Object.keys(what.moves)).flatMap((move) => ([1, -1] as const).map((side) => {
        const motion = what.moves[move];
        if (!motion || kind >= what.kinds.length) throw new Error(`No ${name} ${kind} that can ${move}`);
        const [left, top, right, bottom] = boxOf(name, move, side).map((v) => (v * scale) / 100);
        const ax = Math.ceil(-left) + 1;
        const ay = Math.ceil(-top) + 1;
        const width = ax + Math.ceil(right) + 1;
        const height = ay + Math.ceil(bottom) + 1;
        const step = { x: snug(width + gutter), y: snug(height + gutter) };
        const across = Math.max(1, Math.min(motion.frames, Math.floor(size / step.x)));
        return { name, kind, move, side, motion, ax, ay, width, height, step, across, room: { width: step.x * across, height: step.y * Math.ceil(motion.frames / across) } };
      })));
    });
    const packing = pack(plans.map((p) => p.room), size);
    const paints = new Paints(canvas);
    const pens: Pen2D[] = [];
    this.clips = plans.map((p, i) => {
      const { sheet, x, y } = packing.places[i];
      const { fps, loop, speed = 0, next, frames } = p.motion;
      const clip: Clip = {
        name: p.name, kind: p.kind, move: p.move, side: p.side, sheet, width: p.width, height: p.height,
        frames: Array.from({ length: frames }, (_, f) => ({ x: x + gutter / 2 + (f % p.across) * p.step.x, y: y + gutter / 2 + Math.floor(f / p.across) * p.step.y })),
        wide: p.width / scale, high: p.height / scale, anchor: { x: p.ax / p.width, y: p.ay / p.height }, spots: {},
        fps, loop, seconds: frames / fps, speed: speed / 100, next,
      };
      this.#byKey.set(`${p.name} ${p.kind} ${p.move} ${p.side}`, clip);
      clip.frames.forEach((at, frame) => this.#jobs.push(() => {
        const ctx = pens[sheet];
        ctx.save();
        ctx.beginPath();
        ctx.rect(at.x, at.y, p.width, p.height);
        ctx.clip();
        drawAnimal(ctx, paints, { name: p.name, kind: p.kind, move: p.move, frame, side: p.side, scale, x: at.x + p.ax, y: at.y + p.ay });
        ctx.restore();
        // Makes the browser draw now, not when the sheet is first used.
        ctx.getImageData(at.x, at.y, 1, 1);
      }));
      return clip;
    });
    this.sheets = packing.sheets.map(({ width, height }) => canvas(width, height));
    pens.push(...this.sheets.map(penOf));
  }

  /** `kind` may be any whole number: it goes round the individuals there are. */
  get(name: AnimalName, kind: number, move: string, side: 1 | -1 = 1): Clip {
    const n = definition(name).kinds.length;
    const clip = this.#byKey.get(`${name} ${((kind % n) + n) % n} ${move} ${side}`);
    if (!clip) throw new Error(`No ${name} that can ${move} was asked for`);
    return clip;
  }

  get progress(): number {
    return this.#jobs.length ? this.#done / this.#jobs.length : 1;
  }

  get bytes(): number {
    return this.sheets.reduce((sum, s) => sum + s.width * s.height * 4, 0);
  }

  /** Paints for about `budget` milliseconds, at least one drawing. True when all is painted. */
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

  finish(): this {
    while (!this.next(Infinity));
    return this;
  }
}

/** Which drawing of a clip shows after `t` seconds. */
export function frameAt(clip: Clip, t: number): number {
  const i = Math.floor(Math.max(0, t) * clip.fps);
  return clip.loop ? i % clip.frames.length : Math.min(clip.frames.length - 1, i);
}
