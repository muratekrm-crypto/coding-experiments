/**
 * The printing press. A label is printed on paper with at most three inks, and here that is not a rule but a fact:
 * the picture is drawn as its separation, in which red, green and blue are not colours but the plates of the first,
 * second and third ink, and black is bare paper. Whatever is drawn pushes away what lies below, on every plate.
 * proof.ts turns the separation into what one sees.
 *
 * Units are millimetres of the label; move() changes them for a while.
 */
import type { Ink } from '../data/types';
import type { Area, Box } from './area';
import { polygon, type Dot } from './shape';
import { EM, measure, setFace, type Context, type Face } from './type';

const PLATES = ['#f00', '#0f0', '#00f'] as const;
const BARE = '#000';

export interface Placed {
  x?: number;
  y?: number;
  /** One number for both directions, or two: [-1, 1] mirrors. */
  scale?: number | readonly [number, number];
  /** Radians, clockwise. */
  turn?: number;
}

/** What a line is for. The name of the product must be large and stand out, the rest of it ("in oil") only stand out. */
export type Role = 'name' | 'more' | 'brand' | 'small';

export interface Lettering {
  face: Face;
  /** Millimetres of the em; or let the line grow until its ink is `width` wide or `height` high, whichever comes first. */
  size?: number;
  width?: number;
  height?: number;
  /** Where the ink of the line begins, ends or has its middle, and the baseline. */
  x: number;
  y: number;
  align?: 'left' | 'middle' | 'right';
  /** Extra space between letters, as a share of the size. */
  track?: number;
  turn?: number;
  /** Pulls the letters until they are exactly `width` wide and `height` high. For letters that are bent into a shape afterwards. */
  stretch?: boolean;
  /** Prints a border of this many millimetres around the letters instead of filling them. */
  stroke?: number;
  role?: Role;
}

export interface Screen {
  /** Distance of the dots or lines in millimetres of the label, however large the drawing is. */
  pitch: number;
  /** Radians. */
  turn?: number;
  /** Lines swell instead of dots growing. */
  lines?: boolean;
}

/** One line of type as it was printed, for the checks. */
export interface Printed {
  text: string;
  role: Role;
  face: Face;
  ink: Ink;
  /** Height of the letters in millimetres of the label, without tails. */
  height: number;
  /** Size of the em in millimetres of the label. */
  size: number;
  /** On the label, after all moving and turning. */
  box: Box;
}

/** Things without words that must be on every label, for the checks. */
export interface Marked {
  what: 'bars' | 'crate';
  box: Box;
}

export interface Watch {
  before(press: Press): void;
  after(press: Press, line: Printed): void;
}

export class Press {
  readonly ctx: Context;
  readonly area: Area;
  /** One to three, in the order of the plates. */
  readonly inks: readonly Ink[];
  readonly paper: Ink;
  readonly printed: Printed[] = [];
  readonly marked: Marked[] = [];
  /** Told about every line of type: for the checks, which look at the ground below the letters. */
  watch: Watch | null = null;
  /** Inside bend(), where one line is printed in many strips and counts once. */
  #strips = false;
  readonly #base: DOMMatrix;

  /** `ctx` covers the whole label with `width` × `height` samples. */
  constructor(ctx: Context, width: number, height: number, area: Area, inks: readonly Ink[], paper: Ink = 'paper') {
    if (inks.length < 1 || inks.length > 3) throw new Error(`A label is printed with one to three inks, not ${inks.length}`);
    if (new Set([...inks, paper]).size !== inks.length + 1) throw new Error(`Inks and paper must differ: ${[...inks, paper].join(', ')}`);
    this.ctx = ctx;
    this.area = area;
    this.inks = [...inks];
    this.paper = paper;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = BARE;
    ctx.fillRect(0, 0, width, height);
    ctx.setTransform(width / area.w, 0, 0, height / area.h, 0, 0);
    this.#base = ctx.getTransform().inverse();
  }

  /** Every shape is printed in one of the label's inks, or left out of all of them: then it shows the paper. */
  #plate(ink: Ink): string {
    if (ink === this.paper) return BARE;
    const plate = PLATES[this.inks.indexOf(ink)];
    if (!plate) throw new Error(`This label has no ${ink}, only ${[...this.inks, this.paper].join(', ')}`);
    return plate;
  }

  /** Prints the whole label, or the whole of what inside() has cut out. */
  flood(ink: Ink): void {
    this.ctx.fillStyle = this.#plate(ink);
    this.ctx.save();
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.fillRect(0, 0, this.ctx.canvas.width, this.ctx.canvas.height);
    this.ctx.restore();
  }

  fill(ink: Ink, shape: Path2D, rule: CanvasFillRule = 'nonzero'): void {
    this.ctx.fillStyle = this.#plate(ink);
    this.ctx.fill(shape, rule);
  }

  stroke(ink: Ink, shape: Path2D, width: number, cap: CanvasLineCap = 'round', join: CanvasLineJoin = 'round'): void {
    const { ctx } = this;
    ctx.strokeStyle = this.#plate(ink);
    ctx.lineWidth = width;
    ctx.lineCap = cap;
    ctx.lineJoin = join;
    ctx.miterLimit = 10;
    ctx.stroke(shape);
  }

  /** Whatever `draw` prints only shows inside the shape. */
  inside(shape: Path2D, draw: () => void, rule: CanvasFillRule = 'nonzero'): void {
    this.ctx.save();
    this.ctx.clip(shape, rule);
    draw();
    this.ctx.restore();
  }

  /** Other origin, size and direction for `draw`. */
  move({ x = 0, y = 0, scale = 1, turn = 0 }: Placed, draw: () => void): void {
    this.ctx.save();
    this.ctx.translate(x, y);
    this.ctx.rotate(turn);
    if (typeof scale === 'number') this.ctx.scale(scale, scale);
    else this.ctx.scale(scale[0], scale[1]);
    draw();
    this.ctx.restore();
  }

  /**
   * Halftone inside a shape: solid ink in dots or lines so fine that they read as a lighter tone.
   * `tone` from 0 to 1 is the share of ink at a point, `over` the box around the shape.
   */
  tone(ink: Ink, shape: Path2D, over: Box, screen: Screen, tone: number | ((x: number, y: number) => number)): void {
    const fine = { ...screen, pitch: screen.pitch / this.#growth() };
    this.inside(shape, () => {
      this.ctx.fillStyle = this.#plate(ink);
      this.ctx.fill(screen.lines ? lineScreen(over, fine, tone) : dotScreen(over, fine, tone));
    });
  }

  /** Prints one line of type and returns the box around its ink, in the units in use. */
  text(ink: Ink, text: string, lettering: Lettering): Box {
    const { ctx } = this;
    const { face, x, y, align = 'left', track = 0, turn = 0, stroke = 0, stretch = false, role = 'small' } = lettering;
    const extent = measure(ctx, text, face, track);
    const wide = extent.right - extent.left;
    const [byWidth, byHeight] = [(lettering.width ?? Infinity) / wide, (lettering.height ?? Infinity) / extent.up];
    const size = Math.min(lettering.size ?? Infinity, byWidth, byHeight);
    if (!(size > 0 && size < Infinity)) throw new Error(`"${text}" needs a size, a width or a height`);
    const start = -extent.left * size - (align === 'left' ? 0 : wide * size * (align === 'middle' ? 0.5 : 1));
    const place: Box = { x: start + extent.left * size, y: -extent.up * size, w: wide * size, h: (extent.up + extent.down) * size };

    this.#log(stroke === 0, () => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(turn);
      if (stretch) ctx.scale(byWidth / size, byHeight / size);
      const line = this.#onLabel({ text, role, face, ink, height: this.#letterHeight(face) * size, size, box: place });
      ctx.translate(start, 0);
      this.#letters(ink, text, face, size, extent.stops, track, stroke);
      ctx.restore();
      return line;
    });
    return { ...place, x: place.x + x, y: place.y + y };
  }

  /** Type on a line that bends: `path(s)` gives place and direction after s millimetres. `x` and `align` say where on it. */
  along(ink: Ink, text: string, path: (s: number) => readonly [number, number, number], lettering: Omit<Lettering, 'y' | 'turn'> & { size: number }): void {
    const { ctx } = this;
    const { face, size, x, align = 'left', track = 0, role = 'small', stroke = 0 } = lettering;
    const { stops, up, down } = measure(ctx, text, face, track);
    const long = (stops.at(-1) ?? 0) * size;
    const start = x - (align === 'left' ? 0 : long * (align === 'middle' ? 0.5 : 1));
    const place = (letter: string, i: number): Printed => {
      const middle = (((stops[i] as number) + (stops[i + 1] as number)) / 2) * size;
      const [px, py, turn] = path(start + middle);
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(turn);
      const half = middle - (stops[i] as number) * size;
      ctx.translate(-half, 0);
      const line = this.#onLabel({ text, role, face, ink, height: this.#letterHeight(face) * size, size, box: { x: 0, y: -up * size, w: half * 2, h: (up + down) * size } });
      this.#letters(ink, letter, face, size, [0], 0, stroke);
      ctx.restore();
      return line;
    };
    this.#log(stroke === 0, () => {
      const lines = [...text].map(place);
      return { ...(lines[0] as Printed), box: around(lines.map(({ box }) => box)) };
    });
  }

  /**
   * Bends whatever `draw` prints: lines at y = 0 end up on `top`, lines at y = `height` on `bottom`, both functions of x.
   * This is how letters come to fill the space between two waves.
   */
  bend(over: Box, top: (x: number) => number, bottom: (x: number) => number, draw: () => void): void {
    const { ctx } = this;
    // Strips of half a millimetre on the label, each sheared to follow both lines.
    const step = 0.5 / this.#growth();
    const n = Math.ceil(over.w / step);
    const lines: Printed[] = [];
    const strip = (i: number) => {
      const [a, b] = [over.x + (over.w * i) / n, over.x + (over.w * (i + 1)) / n];
      const slope = (top(b) + bottom(b) - top(a) - bottom(a)) / 2 / (b - a);
      const middle = (a + b) / 2;
      const grow = (bottom(middle) - top(middle)) / over.h;
      ctx.save();
      const clip = new Path2D();
      // A little wider than its share, so that no light falls through between two strips.
      clip.rect(a - step * 0.08, -1000, (b - a) * 1.16, 2000);
      ctx.clip(clip);
      ctx.transform(1, slope, 0, grow, 0, top(middle) - slope * middle - over.y * grow);
      const count = this.printed.length;
      draw();
      lines.push(...this.printed.splice(count));
      ctx.restore();
    };
    const all = () => {
      this.#strips = true;
      for (let i = 0; i < n; i++) strip(i);
      this.#strips = false;
    };
    this.watch?.before(this);
    all();
    // The box of a bent line reaches from the lowest to the highest of its strips; its size is that of the average strip.
    const first = lines[0];
    if (!first) return;
    const mean = (value: (line: Printed) => number) => lines.reduce((sum, line) => sum + value(line), 0) / lines.length;
    const line: Printed = { ...first, height: mean(({ height }) => height), size: mean(({ size }) => size), box: around(lines.map(({ box }) => box)) };
    this.printed.push(line);
    this.watch?.after(this, line);
  }

  /** Says that something without words was printed here. */
  mark(what: Marked['what'], box: Box): void {
    this.marked.push({ what, box: this.#boxOnLabel(box) });
  }

  /** Writes down what `print` prints. Halos do not count: the same line follows. */
  #log(counts: boolean, print: () => Printed): void {
    const watch = counts && !this.#strips ? this.watch : null;
    watch?.before(this);
    const line = print();
    if (!counts) return;
    this.printed.push(line);
    watch?.after(this, line);
  }

  #letters(ink: Ink, text: string, face: Face, size: number, stops: readonly number[], track: number, stroke: number): void {
    const { ctx } = this;
    setFace(ctx, face);
    ctx.scale(size / EM, size / EM);
    const plate = this.#plate(ink);
    ctx.fillStyle = plate;
    ctx.strokeStyle = plate;
    ctx.lineJoin = 'round';
    ctx.lineWidth = (stroke * 2 * EM) / size;
    const put = (part: string, at: number) => (stroke > 0 ? ctx.strokeText(part, at, 0) : ctx.fillText(part, at, 0));
    // In one piece where possible: scripts join their letters.
    if (track === 0) put(text, 0);
    else [...text].forEach((letter, i) => put(letter, (stops[i] as number) * EM));
  }

  /** Height of a small x, a capital counts more: what the eye takes as the size of a face. */
  #letterHeight(face: Face): number {
    return measure(this.ctx, 'x', face).up;
  }

  /** How many millimetres of the label one unit is at the moment. */
  #growth(): number {
    const { a, b, c, d } = this.#base.multiply(this.ctx.getTransform());
    return Math.sqrt(Math.abs(a * d - b * c));
  }

  /** The same line in millimetres of the label. */
  #onLabel(line: Printed): Printed {
    const grown = this.#growth();
    return { ...line, height: line.height * grown, size: line.size * grown, box: this.#boxOnLabel(line.box) };
  }

  #boxOnLabel({ x, y, w, h }: Box): Box {
    const { a, b, c, d, e, f } = this.#base.multiply(this.ctx.getTransform());
    const corners = [[x, y], [x + w, y], [x, y + h], [x + w, y + h]] as const;
    return around(corners.map(([px, py]) => ({ x: a * px + c * py + e, y: b * px + d * py + f, w: 0, h: 0 })));
  }
}

/** The smallest box around all of them. */
function around(boxes: readonly Box[]): Box {
  const x = Math.min(...boxes.map((box) => box.x));
  const y = Math.min(...boxes.map((box) => box.y));
  return { x, y, w: Math.max(...boxes.map((box) => box.x + box.w)) - x, h: Math.max(...boxes.map((box) => box.y + box.h)) - y };
}

/** Rows of points `pitch` apart, turned around the middle of the box, that cover it. */
function* grid({ x, y, w, h }: Box, pitch: number, turn: number): Generator<[x: number, y: number]> {
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  const n = Math.ceil(Math.hypot(w, h) / 2 / pitch) + 1;
  const [cx, cy] = [x + w / 2, y + h / 2];
  for (let i = -n; i <= n; i++) {
    for (let j = -n; j <= n; j++) {
      const [px, py] = [cx + (i * cos - j * sin) * pitch, cy + (i * sin + j * cos) * pitch];
      if (px > x - pitch && px < x + w + pitch && py > y - pitch && py < y + h + pitch) yield [px, py];
    }
  }
}

const toneAt = (tone: number | ((x: number, y: number) => number), x: number, y: number) =>
  Math.min(1, Math.max(0, typeof tone === 'number' ? tone : tone(x, y)));

function dotScreen(over: Box, { pitch, turn = Math.PI / 4 }: Screen, tone: number | ((x: number, y: number) => number)): Path2D {
  const all = new Path2D();
  for (const [x, y] of grid(over, pitch, turn)) {
    // Dots grow until they touch and then on into the corners between them.
    const r = pitch * Math.sqrt(toneAt(tone, x, y) / Math.PI) * 1.05;
    if (r < pitch * 0.09) continue;
    all.moveTo(x + r, y);
    all.arc(x, y, r, 0, Math.PI * 2);
  }
  return all;
}

function lineScreen(over: Box, { pitch, turn = 0 }: Screen, tone: number | ((x: number, y: number) => number)): Path2D {
  const all = new Path2D();
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  const reach = Math.hypot(over.w, over.h) / 2;
  const [cx, cy] = [over.x + over.w / 2, over.y + over.h / 2];
  for (let j = -Math.ceil(reach / pitch); j <= Math.ceil(reach / pitch); j++) {
    const upper: Dot[] = [];
    const lower: Dot[] = [];
    for (let s = -reach; s <= reach; s += pitch / 2) {
      const [x, y] = [cx + s * cos - j * pitch * sin, cy + s * sin + j * pitch * cos];
      const half = (toneAt(tone, x, y) * pitch) / 2;
      upper.push([x + sin * half, y - cos * half]);
      lower.push([x - sin * half, y + cos * half]);
    }
    all.addPath(polygon([...upper, ...lower.toReversed()]));
  }
  return all;
}
