import { type Pt } from '../curve.ts';
import { Paints, type Pen2D } from '../paints.ts';
import { groundShadow } from '../pictures/plants.ts';
import { sway } from '../random.ts';
import { ANGLER_MOVES } from './angler.ts';
import { bones, type Bones } from './bones.ts';
import { drawFigure, spotsOf, type Loose, type Spots } from './figure.ts';
import { Quill } from './lay.ts';
import type { Look } from './look.ts';
import type { Move, Moves } from './move.ts';
import type { Pose } from './pose.ts';
import { CARRYING, everybody, gazing, POSTIE_MOVES, resting, strolling } from './postie.ts';
import { add, at, unit, type V3 } from './space.ts';

/** What this one can do */
export function movesOf(look: Look): Moves {
  if (look.satchel) return POSTIE_MOVES;
  if (look.angler) return ANGLER_MOVES;
  const base = resting(look.rest);
  return { ...everybody(base, false, look.spring), lookUp: gazing(base), stroll: strolling(look.spring) };
}

export interface Posing {
  /** For movements that are held: the moment they are to end. Until then they go on. */
  end?: number;
  /** what they carry besides: a lantern, a signpost */
  carrying?: 'lantern' | 'sign';
  /** snow that has settled on them, 0 to 1 */
  snow?: number;
  /** a candle on the hat */
  candle?: boolean;
}

export interface Drawing {
  /** where the anchor between the feet lies on the canvas, pixels */
  x: number;
  y: number;
  /** pixels to a map cell */
  scale: number;
  /** Which redrawing it is: another number, another tremble. Count it up with every picture. */
  frame?: number;
  /** the few strokes of shade on the ground; off on ice and water */
  shadow?: boolean;
  /** Where the Angler's line ends, in cells from the anchor. Without it, a little way before him. */
  float?: Pt;
}

/** All ink of a person stays inside, in cells from the anchor: left, top, right, bottom. */
export const PERSON_BOX = [-0.42, -1, 0.42, 0.18] as const;
/** The same for the Angler with rod and line, as long as nobody else says where the line ends */
export const ANGLER_BOX = [-0.86, -1.22, 0.86, 0.66] as const;

/**
 * Somebody. `pose` puts them into a moment of a movement, `draw` draws that moment. Nothing is kept between two calls but
 * the last pose: the same seed, movement and time always give the same drawing.
 */
export class Person {
  readonly look: Look;
  readonly seed: number;
  readonly moves: Moves;
  /** Spots for others to hang something on, in cells from the anchor, y down: hands, lantern, end of the rod, top of the umbrella. */
  spots: Readonly<Spots> = {};
  #bones: Bones | undefined;
  #loose: Loose | undefined;

  constructor(look: Look, seed = 1) {
    this.look = look;
    this.seed = seed;
    this.moves = movesOf(look);
  }

  move(name: string): Move {
    const move = this.moves[name];
    if (!move) throw new Error(`Nobody has shown them how to ${name}`);
    return move;
  }

  /** `heading`: 0 looks east, a quarter turn (in radians) south, towards us: as Math.atan2(dy, dx) on the map. */
  pose(name: string, t: number, heading: number, o: Posing = {}): this {
    const move = this.move(name);
    const who = { seed: this.seed, heading };
    return this.take((at) => move.pose(move.kind === 'loop' ? at : Math.max(0, at), o.end ?? Infinity, who), t, heading, o);
  }

  /** For poses that somebody else has worked out: `pose` as a function of time, since scarf and bag remember. */
  take(pose: (t: number) => Pose, t: number, heading: number, { carrying, snow = 0, candle = false }: Posing = {}): this {
    const full = carrying ? (at: number) => CARRYING[carrying](pose(at), at) : pose;
    const now = (this.#bones = bones(this.look, full(t), heading));
    this.#loose = { ...trailing(this.look, full, t, heading, now, this.seed), t, snow, candle };
    this.spots = Object.fromEntries(Object.entries(spotsOf(now, this.#loose)).map(([name, [x, y]]) => [name, [x / 100, y / 100]]));
    return this;
  }

  /** How fast they have to be moved, in cells a second, for the feet of this movement to stand still. A child is slower than a man. */
  speed(name: string): number {
    return ((this.move(name).speed ?? 0) * this.look.size) / 100;
  }

  /** the joints of the last pose, for whoever checks that feet stand still */
  get bones(): Bones {
    if (!this.#bones) throw new Error('No pose yet');
    return this.#bones;
  }

  draw(ctx: Pen2D, paints: Paints, { x, y, scale, frame = 0, shadow = true, float }: Drawing): Quill {
    const pen = new Quill(ctx, paints, { scale, seed: this.seed, frame, x, y });
    const { pose, k } = this.bones;
    // Whoever leaves the ground leaves a smaller shadow.
    if (shadow && pose.rise < 30) groundShadow(pen, 1, pose.stool > 0.5 ? 2 : 0, (pose.stool > 0.5 ? 34 : 24) * k * (1 - pose.rise * 0.02), 4.5 * k);
    drawFigure(pen, this.bones, this.#loose!, float && [float[0] * 100, float[1] * 100]);
    pen.lift();
    return pen;
  }
}

/** Cloth and bag remember where they were a moment ago. */
function trailing(look: Look, pose: (t: number) => Pose, t: number, heading: number, now: Bones, seed: number): Omit<Loose, 't' | 'snow' | 'candle'> {
  const k = look.size;
  const before = [0.08, 0.16, 0.26].map((d) => bones(look, pose(t - d), heading));
  const slip = (was: Bones, pick: (b: Bones) => V3, share: number, most: number): V3 => {
    const a = pick(was);
    const b = pick(now);
    const d: V3 = [(a[0] - b[0]) * share, (a[1] - b[1]) * share, (a[2] - b[2]) * share];
    const l = Math.hypot(...d);
    return l > most * k ? add([0, 0, 0], d, (most * k) / l) : d;
  };
  const hem = slip(before[0], (b) => b.hips.o, 0.9, 3);
  const bag = slip(before[1], (b) => (now.pose.lantern > 0 ? b.wrist[1] : b.hips.o), 0.9, 5);
  if (!look.scarf) return { hem, bag, tail: [] };
  const root = at(now.chest, -2.6 * k, -4.9 * look.girth * k, 13.4 * k);
  const tail: V3[] = [root];
  for (let i = 1; i < 6; i++) {
    const was = i < 2 ? now : before[Math.min(2, Math.floor((i - 1) / 2))];
    const { pace, wind } = was.pose;
    const lag = slip(before[Math.min(2, i >> 1)], (b) => b.chest.o, 3, 24);
    const speed = pace + Math.abs(wind);
    const wave = Math.sin(t * 8.6 - i * 1.15 + seed) * speed * 0.16 * (0.4 + i * 0.16) + 1.2 * sway(t * 0.7 + i * 0.4 + seed);
    const [fx, fy] = now.ground.f;
    // At rest it does not hang like a board: it bends over the bag and sways out at the end.
    const bend = Math.max(0, 1 - speed / 40) * 0.34 * Math.sin(i * 1.9 + 0.6 + 0.5 * Math.sin(t * 0.8 + seed));
    const [dx, dy, dz] = unit([-fx * pace * 0.62 + wind * 0.8 + lag[0] - fy * wave * 0.5, -fy * pace * 0.62 + lag[1] + fx * wave * 0.5, -26 + lag[2] + wave]);
    tail.push(add(tail[i - 1], [dx + bend, dy, dz], 3.3 * k));
  }
  return { hem, tail, bag };
}
