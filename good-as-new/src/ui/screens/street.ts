/**
 * What there is to be heard while a car drives home, drawn in chalk by whoever stands behind the
 * shutter: the car leaves the shop, and the noise it makes stays behind it as a line. Quiet is a
 * straight one. The street does with it what streets do: birds, a dog and a window have their own
 * opinion, and they only have one when there is something to be heard.
 */
import type { Desk } from '../desk.ts';
import { contrast, hex, ink, mix } from '../look/colours.ts';
import { between, dice } from '../look/dice.ts';
import { angular, ChalkBoard, chalkLine, ring } from '../look/chalk.ts';
import type { Chalk } from '../look/chalk.ts';
import type { Point } from '../look/strokes.ts';

export interface Going {
  readonly way: 'sits' | 'starts' | 'backs' | 'drives' | 'stands';
  /** Metres backwards out of the shop, and then metres along the street. */
  readonly back: number;
  readonly far: number;
  readonly runs: boolean;
  /** How loud the belt screams and sings, 0 to 1. */
  readonly squeal: number;
  readonly whine: number;
  /** The red one on the dashboard. */
  readonly lamp: boolean;
  /** Two short ones on the horn. */
  readonly toots: boolean;
}

const [WIDTH, HEIGHT] = [1000, 222];
/** So much larger than life, which is a street a thousand units long. */
const LARGE = 1.2;
const GROUND = 163;
/** Seconds between two pictures. */
const PICTURE = 1 / 9;
/** Units a metre, and where it stands in the door, and where it is once it is out of it. */
const METRE = 25.4;
const [DOOR, OUT] = [106, 236];
/** Louder than that, and somebody wakes up. */
const WAKES = 0.1;
/** So far to both sides of the car they hear it best. */
const NEAR = 105;

/** A Keklik from the side, nose to the right, traced from the model: pixels of a picture in which it stands on 466. */
const F = 0.206;
const P = (...pixels: number[]): Point[] => Array.from({ length: pixels.length / 2 }, (_, i): Point => [(pixels[i * 2]! - 487) * F, (pixels[i * 2 + 1]! - 466) * F]);
const LONG = 78;
const BODY = P(190, 412, 142, 411, 114, 400, 108, 350, 112, 304, 122, 290, 180, 281, 268, 279, 272, 276, 296, 232, 316, 194, 342, 182, 420, 178, 500, 180, 546, 187, 582, 234, 612, 276, 618, 279, 760, 285, 846, 296, 862, 312, 867, 350, 862, 398, 850, 411, 805, 415);
/** `paint`: with a piece of chalk in its colour. */
const CAR: readonly { readonly line: readonly Point[]; readonly chalk?: Chalk; readonly paint?: true }[] = [
  { line: BODY, chalk: { width: 3.4 }, paint: true },
  { paint: true, line: P(190, 412, 197, 374, 224, 350, 263, 342, 304, 352, 327, 384, 334, 417, 500, 420, 674, 417, 682, 380, 706, 352, 742, 343, 778, 352, 800, 382, 806, 414), chalk: { width: 2.8 } },
  { line: P(330, 277, 338, 218, 352, 201, 446, 197, 447, 276, 330, 277), chalk: { width: 2 } },
  { line: P(461, 277, 461, 197, 528, 199, 556, 236, 588, 278, 461, 277), chalk: { width: 2 } },
  { line: P(453, 286, 452, 350, 453, 412), chalk: { width: 1.5, light: 0.7 }, paint: true },
  { line: P(120, 326, 300, 329, 600, 320, 850, 332), chalk: { width: 1.4, light: 0.6 }, paint: true },
  { line: P(100, 384, 130, 385, 162, 384), chalk: { width: 3.6 } },
  { line: P(832, 382, 856, 383, 880, 381), chalk: { width: 3.6 } },
];
/** Whoever drives: a head, and a shoulder. */
const DRIVER = P(478, 277, 484, 258, 500, 252, 494, 238, 497, 218, 514, 212, 529, 220, 531, 238, 520, 251, 536, 262, 541, 277);
const WHEELS = [[262, 407], [740, 407]] as const;
const TYRE = 58 * F;

const WALL: Chalk = { width: 2.1, light: 0.55 };
const FAINT: Chalk = { width: 1.6, light: 0.38 };
/** Seven on the wire, in the company they keep. */
const BIRDS = [346, 364, 378, 452, 468, 622, 781] as const;
const WINDOW = 484;
/** On this side of the street, where the car passes behind it. */
const [DOG, HERE] = [330, 210];

/** Two poles, and the wire between them: it hangs. */
const POLES = [290, 702] as const;
const wire = (x: number): number => (x < 290 ? 26 + 6 * Math.sin((x / 290) * Math.PI) : x < 702 ? 26 + 15 * Math.sin(((x - 290) / 412) * Math.PI) : 26 + 10 * Math.sin(((x - 702) / 360) * Math.PI));
const span = (from: number, to: number): Point[] => Array.from({ length: 9 }, (_, i): Point => {
  const x = from + ((to - from) * i) / 8;
  return [x, wire(x)];
});

type Drawn = { line: Point[]; chalk?: Chalk };
/** Draws a line on this one picture. `smears`: it moves, so there is dust where it has been. */
type Puts = (points: readonly Point[], chalk?: Chalk, much?: number, smears?: boolean) => void;
type Written = { text: string; x: number; y: number; size: number; turn: number } | Drawn;

/** All that is there before the car moves, in the order somebody draws it. */
function backdrop(seed: number): Drawn[] {
  const roll = dice(seed * 13 + 5);
  const g = GROUND;
  const tree = 638 + between(roll, -9, 9);
  const board = (x: number): Drawn => ({ line: angular([x, 82], [x + 13, 82], [x + 13, 118], [x, 118], [x, 82]), chalk: WALL });
  const lobes = Math.round(between(roll, 7, 10));
  const crown: Point[] = Array.from({ length: lobes * 5 + 1 }, (_, i): Point => {
    const a = 2 + (i / (lobes * 5)) * Math.PI * 2;
    const r = 0.86 + 0.2 * Math.abs(Math.sin((a - 2) * lobes * 0.5));
    return [tree + Math.cos(a) * 41 * r, 77 + Math.sin(a) * 30 * r];
  });
  const pole = (x: number): Drawn[] => [{ line: [[x, g], [x - 1, 90], [x, 18]], chalk: WALL }, { line: [[x - 11, 26], [x, 25], [x + 11, 26]], chalk: WALL }];
  return [
    { line: [[4, g + 1], [200, g - 0.5], [430, g + 1], [700, g], [996, g + 1]], chalk: { width: 2.6, light: 0.85 } },
    // The shop, with the shutter up, and its name over it.
    { line: angular([16, g], [15, 39], [197, 37], [199, g]), chalk: { width: 2.8, light: 0.8 } },
    { line: [[18, 48], [108, 46], [196, 47]], chalk: WALL },
    { line: [[18, 56], [108, 54], [196, 55]], chalk: WALL },
    { line: angular([30, 34], [29, 9], [184, 7], [186, 33], [30, 34]), chalk: WALL },
    // A stool, and what stands on it.
    { line: angular([213, g], [216, g - 21], [235, g - 21], [238, g]), chalk: WALL },
    { line: [[221, g - 23], [220, g - 32], [223, g - 28], [222, g - 24], [229, g - 24], [228, g - 28], [231, g - 32], [230, g - 23]], chalk: { width: 1.7, light: 0.7 } },
    ...POLES.flatMap(pole),
    { line: span(200, 290), chalk: FAINT }, { line: span(290, 702), chalk: { width: 1.6, light: 0.5 } }, { line: span(702, 998), chalk: FAINT },
    // Somebody lives here.
    { line: angular([406, g], [406, 71]), chalk: WALL }, { line: angular([566, g], [565, 71]), chalk: WALL },
    { line: angular([392, 74], [484, 45], [579, 73], [392, 74]), chalk: WALL },
    { line: angular([461, 82], [507, 81], [507, 118], [461, 118], [461, 82]), chalk: WALL },
    { line: [[455, 122], [484, 121], [513, 122]], chalk: WALL },
    { line: angular([423, g], [423, 104], [442, 104], [442, g]), chalk: FAINT },
    { line: angular([530, 57], [530, 41], [541, 41], [541, 61]), chalk: FAINT },
    board(447), board(508),
    { line: [[tree - 5, g], [tree - 3, 134], [tree - 6, 104]], chalk: WALL },
    { line: [[tree + 6, g], [tree + 3, 134], [tree + 5, 104]], chalk: WALL },
    { line: crown, chalk: WALL },
    { line: [[tree - 18, 74], [tree - 7, 82], [tree + 5, 76], [tree + 17, 83]], chalk: FAINT },
    // The lamp at the corner, and the kerb on this side.
    { line: [[952, g], [952, 77], [951, 42], [937, 33], [924, 38]], chalk: WALL },
    { line: [[916, 42], [924, 36], [932, 42], [916, 42]], chalk: WALL },
    { line: [[4, g + 10], [120, g + 9], [214, g + 10]], chalk: FAINT }, { line: [[402, g + 10], [560, g + 9], [690, g + 10]], chalk: FAINT }, { line: [[734, g + 10], [860, g + 9], [996, g + 10]], chalk: FAINT },
  ];
}

const DOG_LIES: readonly Point[] = [[-24, 0], [-27, -8], [-18, -15], [-2, -16], [10, -13], [15, -17], [22, -17], [25, -12], [33, -8], [32, -4], [18, -3], [14, 0], [-24, 0]];
/** All in one line, from the root of its tail round to where the tail is again. Its mouth is open or shut. */
const DOG_STANDS = (open: boolean): readonly (readonly Point[])[] => [
  [
    [-20, -22], [-2, -24], [8, -28], [11, -37], [9, -44], [16, -40], [22, -39], [33, -35], [33, -33], open ? [23, -31] : [32, -31], open ? [31, -25] : [30, -29], [20, -26],
    [17, -17], [16, -6], [20, -1], [11, -1], [10, -11], [-6, -11], [-10, -7], [-6, -1], [-15, -1], [-18, -8], [-23, -14], [-20, -22],
  ],
  [[-20, -21], [-27, -28], [-29, -37], [-25, -42]],
];

interface Bird {
  readonly at: number;
  readonly small: number;
  /** Pictures since it flew up, or null as long as it sits. */
  flown: number | null;
}

export class ChalkStreet {
  readonly #desk: Desk;
  readonly #board = new ChalkBoard(WIDTH, HEIGHT);
  readonly #backdrop: readonly Drawn[];
  readonly #birds: Bird[];
  readonly #seed: number;
  readonly #paint: string;
  #going: Going = { way: 'sits', back: 0, far: 0, runs: false, squeal: 0, whine: 0, lamp: false, toots: false };
  /** What stays of the noise: where the car's tail was, and what it sounded like there. */
  #trail: { x: number; squeal: number; whine: number }[] = [];
  /** So much of each of those is on the board: strokes, metres of noise, and what somebody has written. */
  #done = { strokes: 0, trail: 0 };
  #puffs: { x: number; y: number; r: number; age: number }[] = [];
  #written: Written[] = [];
  #time = 0;
  #picture = 0;
  /** Pictures since the wheels turned round, since the dog got up and since the window opened. */
  #turned = 0;
  #awake: number | null = null;
  #open: number | null = null;
  #pushed = 0;
  #tooted = false;
  /** Where the car was when somebody wiped it away last. */
  #wiped = DOOR;

  /** `paint`: the colour of the car. */
  constructor(desk: Desk, seed: number, paint: string) {
    this.#desk = desk;
    // There is no dark chalk: as much white in it as it takes to be seen on blue steel.
    let white = 0.25;
    while (white < 0.8 && contrast(mix(paint, ink('chalk'), white), mix(hex('sanayi_blue'), hex('soot'), 0.5)) < 4) white += 0.05;
    this.#paint = mix(paint, ink('chalk'), white);
    this.#seed = seed;
    this.#backdrop = backdrop(seed);
    const roll = dice(seed + 77);
    this.#birds = BIRDS.map((at) => ({ at: at + between(roll, -9, 9), small: between(roll, 0.85, 1.15), flown: null }));
  }

  get element(): HTMLCanvasElement {
    return this.#board.canvas;
  }

  /** After the window has changed, everything is drawn again. */
  draw(): void {
    if (!this.#board.fit(this.#desk.unitOf(this.#desk.screens) * LARGE)) return;
    const { strokes } = this.#done;
    this.#done = { strokes: 0, trail: 0 };
    this.#still(strokes);
    for (const one of this.#written) this.#write(one);
    this.#show();
  }

  /** The car goes on by a step. Called for every one of them, or the noise it made has gaps. */
  moves(going: Going): void {
    const before = this.#going;
    this.#going = going;
    if (going.way !== 'drives') return;
    if (before.way !== 'drives') this.#trail.push({ x: OUT - LONG, squeal: going.squeal, whine: going.whine });
    const last = this.#trail.at(-1)!;
    const x = Math.min(WIDTH + 20, this.#x - LONG - 7);
    if (x > last.x + 0.5) this.#trail.push({ x, squeal: going.squeal, whine: going.whine });
    this.#street();
    if (going.toots && !this.#tooted) {
      this.#tooted = true;
      const nose = Math.min(790, this.#x + 14);
      this.#add({ text: 'toot toot', x: nose, y: 97, size: 34, turn: -0.09 });
      this.#add({ line: chalkLine([[nose - 9, 103], [nose - 15, 96], [nose - 14, 86]], 5), chalk: { width: 2.4 } });
      this.#add({ line: chalkLine([[nose - 17, 109], [nose - 26, 97], [nose - 24, 80]], 6), chalk: { width: 2.4 } });
      this.#desk.sound('chalk.draw', this.element, 0.35);
    }
  }

  /** What has stayed here lies in the dish beside the stool. */
  stayed(): void {
    const [x, g] = [252, GROUND];
    this.#add({ line: chalkLine([[x - 15, g - 9], [x - 11, g - 1], [x + 11, g - 1], [x + 15, g - 9]], 3) });
    this.#add({ line: chalkLine([[x - 15, g - 9], [x, g - 6], [x + 15, g - 9], [x, g - 12], [x - 15, g - 9]], 4), chalk: { width: 2 } });
    this.#add({ line: chalkLine(angular([x - 6, g - 13], [x - 3, g - 20], [x + 5, g - 20], [x + 7, g - 13]), 8), chalk: { width: 2.6 } });
    this.#add({ line: chalkLine([[x, g - 21], [x + 2, g - 32]], 9), chalk: { width: 4 } });
    for (const [a, b] of [[-14, -31], [15, -32]] as const) this.#add({ line: chalkLine([[x + a, g + b], [x + a * 1.6, g + b - 8]], a + 40), chalk: { width: 2 } });
  }

  /** From wherever it got to back to the door, on this side of the street and behind the dog. */
  returns(): void {
    const y = GROUND + 24;
    const from = Math.min(984, this.#x + LONG);
    const line = (seed: number, ...points: Point[]): void => this.#add({ line: chalkLine(points, seed, 1.4), chalk: { width: 3.4 } });
    if (from > DOG + 200) line(21, [from, y - 13], [from - 9, y - 1], [from - 54, y + 4], [(from + DOG) / 2, y + 1], [DOG + 130, y + 4], [DOG + 58, y + 2]);
    if (from > DOG + 200) line(23, [DOG - 46, y + 3], [258, y + 4], [226, y + 1]);
    else line(23, [from - 24, y - 12], [from - 28, y - 2], [from - 44, y + 3], [240, y + 4], [206, y + 1]);
    const tip = from > DOG + 200 ? 223 : 203;
    line(22, [tip + 23, y - 10], [tip, y + 1], [tip + 27, y + 13]);
    this.#desk.sound('chalk.draw', this.element, 0.6);
  }

  frame(dt: number): void {
    this.#time += dt;
    const long = this.#desk.motion.calm ? PICTURE * 3 : PICTURE;
    if (this.#time < long) return;
    this.#time = Math.min(this.#time - long, long);
    this.#picture++;
    const { way } = this.#going;
    if (way === 'drives') this.#turned++;
    if (way === 'stands' && this.#pushed < 26) this.#pushed++;
    if (this.#awake !== null) this.#awake++;
    if (this.#open !== null) this.#open++;
    for (const bird of this.#birds) if (bird.flown !== null) bird.flown++;
    this.#puff();
    this.#still(this.#desk.motion.calm ? Infinity : this.#done.strokes + 3);
    this.#show();
  }

  // ---- What stays ------------------------------------------------------------------------------------

  #add(one: Written): void {
    this.#written.push(one);
    if (this.#board.canvas.width > 0) this.#write(one);
  }

  #write(one: Written): void {
    if ('text' in one) this.#board.letters(one.text, one.x, one.y, one.size, {}, one.turn);
    else this.#board.stay(one.line, one.chalk);
  }

  #still(strokes: number): void {
    const done = this.#done;
    const to = Math.min(this.#backdrop.length, strokes);
    if (done.strokes === 0 && to > 0) this.#desk.sound('chalk.draw', this.element, 0.4);
    for (; done.strokes < to; done.strokes++) {
      const { line, chalk } = this.#backdrop[done.strokes]!;
      this.#board.stay(chalkLine(line, this.#seed * 31 + done.strokes, 1), chalk);
      // The sign painter's work, as somebody remembers it who sees it every day.
      if (done.strokes === 4) this.#board.letters('GOOD AS NEW', 40, 27, 19.5, { light: 0.66 }, -0.014);
    }
    this.#noise();
  }

  /** The line behind the car. It goes up and down as far as it is loud, and as fast as it is high. */
  #noise(): void {
    const trail = this.#trail;
    const end = trail.at(-1)?.x ?? 0;
    const start = trail[0]?.x ?? 0;
    const line: Point[] = [];
    let i = 1;
    const level = GROUND - 23;
    const roll = dice(this.#seed + 400);
    let up = 1;
    // Always from the start, so that it is the same line however it is cut; what is there already is left out.
    for (let x = start; x < end;) {
      while (i < trail.length - 1 && trail[i]!.x < x) i++;
      const { squeal, whine } = trail[i] ?? trail[0]!;
      const loud = Math.min(1, squeal * 1.5);
      const [step, high] = squeal > 0.04 ? [between(roll, 4.4, 6), 2.5 + 13 * loud ** 0.7] : whine > 0.04 ? [2.7, 1.6 + 3.4 * Math.min(1, whine * 1.6)] : [between(roll, 9, 13), 0.7];
      const [last, next] = [x, x + step];
      const point: Point = [next, level + up * high * between(roll, 0.72, 1.1)];
      up = -up;
      x = next;
      if (next <= this.#done.trail && last < this.#done.trail) line.length = 0;
      if (next <= end) line.push(point);
    }
    if (line.length < 2) return;
    this.#board.stay(line, { width: 3.1 });
    this.#done.trail = line.at(-1)![0];
  }

  // ---- What moves ------------------------------------------------------------------------------------

  get #x(): number {
    const { way, back, far } = this.#going;
    if (way === 'drives') return OUT + far * METRE;
    if (way === 'stands') return DOOR + this.#pushed * 5.4;
    return DOOR + Math.min(1, back / 10.5) * (OUT - DOOR);
  }

  /** Who hears it go past. */
  #street(): void {
    const { squeal, whine } = this.#going;
    if (Math.max(squeal, whine * 0.4) < WAKES) return;
    const x = this.#x;
    for (const bird of this.#birds) if (Math.abs(bird.at - x) < NEAR) bird.flown ??= 0;
    if (Math.abs(DOG + 20 - x) < NEAR) this.#awake ??= 0;
    if (Math.abs(WINDOW - x) < NEAR) this.#open ??= 0;
  }

  #puff(): void {
    const { runs, way } = this.#going;
    for (const puff of this.#puffs) {
      puff.age++;
      puff.r += 0.7;
      puff.y -= 0.9;
    }
    this.#puffs = this.#puffs.filter(({ age }) => age < 9);
    if (!runs || this.#picture % 3 !== 0 || way === 'drives') return;
    this.#puffs.push({ x: this.#x + LONG + 8, y: GROUND - 14, r: 3, age: 0 });
  }

  #show(): void {
    const all: { line: Point[]; chalk?: Chalk; smears?: boolean }[] = [];
    const n = this.#picture;
    const put: Puts = (points, chalk, much = 0.7, smears = false) => {
      all.push({ line: chalkLine(points, n * 17 + all.length, much), smears, ...(chalk === undefined ? {} : { chalk }) });
    };
    this.#car(put);
    for (const { x, y, r, age } of this.#puffs) put(ring(x, y, r, age), { width: 1.8, light: 0.7 * (1 - age / 9) });
    for (const bird of this.#birds) this.#bird(put, bird);
    this.#dog(put);
    this.#window(put);
    this.#board.picture(all);
  }

  #car(put: Puts): void {
    const { way, runs, squeal, whine, lamp, back, far } = this.#going;
    const x = this.#x;
    if (x - LONG > WIDTH + 10) return;
    // It comes out backwards, and in four pictures it has turned its nose the other way.
    const across = way === 'drives' ? ([-0.55, 0.25, 0.75][this.#turned] ?? 1) : -1;
    const shakes = runs ? (this.#picture % 2 === 0 ? -0.9 : 0.4) : 0;
    const on = ([px, py]: Point): Point => [x + px * across, GROUND + py + (py < -20 ? shakes : shakes * 0.4)];
    const rolls = (way === 'drives' ? far * METRE : -back * METRE) / TYRE;
    // Standing still it leaves no dust, or there would be more dust than car.
    const moved = Math.abs(x - this.#wiped) > 6;
    if (moved) this.#wiped = x;
    for (const { line, chalk, paint } of CAR) put(line.map(on), { ...chalk, ...(paint === true ? { colour: this.#paint } : {}) }, 0.55, moved);
    if (way !== 'sits') put(DRIVER.map(on), { width: 2, light: 0.9 }, 0.4);
    for (const [px, py] of WHEELS) {
      const [wx, wy] = [x + (px - 487) * F * across, GROUND + (py - 466) * F];
      put(ring(0, 0, TYRE, rolls).map(([a, b]): Point => [wx + a * Math.abs(across), wy + b]), { width: 3.6 }, 0.4);
      put([[wx - Math.cos(rolls) * 5 * Math.abs(across), wy - Math.sin(rolls) * 5], [wx + Math.cos(rolls) * 5 * Math.abs(across), wy + Math.sin(rolls) * 5]], { width: 2.6 }, 0.2);
    }
    if (way === 'stands') this.#pushers(put, x - LONG);
    // Before it moves there is no line behind it, so the noise stands over the bonnet.
    const loud = Math.max(squeal, whine * 0.6);
    if (way !== 'drives' && loud > 0.04) {
      const high = squeal > 0.04 ? 2.5 + 4 * Math.min(1, squeal * 1.5) : 1.6;
      for (const [a, long] of [[-2.35, 0.85], [-1.75, 1], [-1.15, 0.8]] as const) {
        const [cos, sin] = [Math.cos(a), Math.sin(a)];
        const far = long * (14 + 26 * Math.min(1, loud * 1.6));
        put(angular(...Array.from({ length: 8 }, (_, i): Point => {
          const [along, off] = [9 + (far * i) / 7, (i % 2 === 0 ? 1 : -1) * high];
          return [x - 50 + cos * along - sin * off, GROUND - 40 + sin * along + cos * off];
        })), { width: 2.4 }, 0.4);
      }
    }
    if (!lamp) return;
    const [lx, ly] = [x + 20 * across, GROUND - 47];
    const red = hex('tomato');
    put(ring(lx, ly, 2.6), { width: 5, colour: red }, 0.2);
    if (this.#picture % 4 < 2) for (let a = -2.7; a < 0; a += 0.6) put([[lx + Math.cos(a) * 9, ly + Math.sin(a) * 9], [lx + Math.cos(a) * 15, ly + Math.sin(a) * 15]], { width: 2.4, colour: red }, 0.3);
  }

  /** Three men, because two are never enough and a fourth has advice. */
  #pushers(put: Puts, tail: number): void {
    const g = GROUND;
    for (const i of [0, 1, 2]) {
      const [x, steps] = [tail - 3 - i * 15, this.#pushed < 26 && (this.#picture + i) % 2 === 0];
      const chalk: Chalk = { width: 2.6, light: 1 - i * 0.14 };
      put(ring(x - 13, g - 51 - i, 5.4), chalk);
      put([[x - 16, g - 45], [x - 22, g - 33], [x - 26, g - 23]], chalk);
      put([[x - 16, g - 42], [x - 7, g - 38], [x + 3 - i * 2, g - 37]], chalk);
      put([[x - 26, g - 23], [x - 21 + (steps ? 5 : 0), g - 12], [x - 25 + (steps ? 8 : 0), g]], chalk);
      put([[x - 26, g - 23], [x - 33 + (steps ? 0 : 5), g - 12], [x - 41 + (steps ? 0 : 9), g]], chalk);
    }
  }

  #bird(put: Puts, { at, small: s, flown }: Bird): void {
    const chalk: Chalk = { width: 2.6, light: 0.9 };
    const y = wire(at);
    if (flown === null) {
      // It looks about now and then, each at its own time.
      const way = Math.floor(this.#picture / 7 + at) % 5 === 0 ? -1 : 1;
      return put(([[-8, 3], [-3, -2], [0, -7], [4, -8], [6, -4], [3, 0], [-3, -1]] as Point[]).map(([a, b]): Point => [at + a * s * way, y + b * s]), chalk, 0.3);
    }
    const [x, up] = [at + flown * (7 + s * 3), y - flown * 5 * s - 4];
    if (up < -8) return;
    const beats = (flown + Math.round(at)) % 2 === 0 ? -7 : 4;
    // Whoever flies away wipes the air a little.
    put(([[-9, beats], [-4, beats * 0.4 - 1], [0, 0], [4, beats * 0.4 - 1], [9, beats]] as Point[]).map(([a, b]): Point => [x + a * s, up + b * s]), chalk, 0.4);
  }

  #dog(put: Puts): void {
    const chalk: Chalk = { width: 2.6, light: 0.85 };
    const on = ([a, b]: Point): Point => [DOG + a * 1.15, HERE + b * 1.15];
    const awake = this.#awake;
    if (awake === null || awake < 2) {
      put(DOG_LIES.map(on), chalk, 0.4);
      put([[-26, -3], [-34, -4], [-33, -9]].map((p) => on(p as unknown as Point)), chalk, 0.4);
      // It breathes. That is all it does.
      const z = Math.floor(this.#picture / 6) % 3;
      for (let i = 0; i <= z; i++) put(angular(...([[0, 0], [7 + i * 2, -1], [0, 8 + i * 2], [8 + i * 2, 8 + i * 2]] as Point[]).map(([a, b]) => on([36 + i * 12 + a, -24 - i * 9 + b]))), { width: 2 }, 0.2);
      return;
    }
    const barks = awake % 4 < 2;
    for (const line of DOG_STANDS(barks)) put(line.map(([a, b]) => on([a, b + (barks && b < -20 ? -2 : 0)])), chalk, 0.3);
    if (!barks) return;
    for (const [a, b, c, d] of [[40, -40, 49, -46], [43, -32, 54, -32], [40, -24, 49, -18]] as const) put([on([a, b]), on([c, d])], { width: 2.4 }, 0.3);
  }

  /** Somebody wants to know who that is. */
  #window(put: Puts): void {
    if (this.#open === null || this.#open < 2) return;
    const leans = Math.min(1, (this.#open - 2) / 3);
    const [x, y] = [WINDOW, 119 - 17 * leans];
    const chalk: Chalk = { width: 2.4, light: 0.95 };
    put(ring(x, y - 3, 7.5), chalk, 0.4);
    // A headscarf, with a knot.
    put([[x - 7, y + 4], [x - 11, y - 4], [x - 6, y - 13], [x + 4, y - 14], [x + 11, y - 5], [x + 7, y + 4]], chalk, 0.4);
    if (leans < 1) return;
    put([[x - 7, y + 4], [x - 15, y + 12], [x - 16, y + 18]], chalk, 0.4);
    put([[x + 7, y + 4], [x + 14, y + 11], [x + 15, y + 18]], chalk, 0.4);
    // One arm says it all.
    const waves = this.#open % 4 < 2 ? 0 : 5;
    put([[x + 12, y + 9], [x + 24, y - 2 + waves], [x + 29, y - 12 + waves]], chalk, 0.4);
  }
}
