/**
 * Faces. Lids, brows and the skin round the eyes do half of the acting, the mouth is swapped like in
 * a puppet film. An expression lets them disagree on purpose: somebody who smiles with the mouth and
 * not with the eyes is lying, and everybody sees it.
 *
 * A face is never still for longer than four seconds: it blinks, the eyes go somewhere and come
 * back, a brow has a thought of its own.
 */
import type { Mouth } from './puppet-mesh.ts';
import { chance } from './puppet-rig.ts';

type Pair = readonly [his_right: number, his_left: number];

export interface Expression {
  mouth: Mouth;
  /** How high the brows are, -1 to 1. */
  brows: Pair;
  /** Inner ends down (above zero: anger) or up (below zero: grief), -1 to 1. */
  knit: Pair;
  /** How far the upper lids are open: 1 as this face has them, 0 shut, 1.4 torn open, the same on everybody. */
  lids: Pair;
  /** How far the lower lids are pushed up: 0 as always, 1 to the middle of the eye. */
  under: Pair;
  /** How far the cheeks are pulled up. */
  cheeks: Pair;
  /** Degrees that the jaw hangs. */
  jaw?: number;
  /** Where the eyes would rather be than on you: degrees to his left and up; and how much of the time, 0 to 1. */
  avoids?: readonly [left: number, up: number, share: number];
  /** Degrees on top of where the head looks: up, to his left, leaning to his left. */
  head?: readonly [number, number, number];
  /** Shoulders, cm up. */
  shoulders?: number;
  /** Centimetres that the head comes nearer. */
  near?: number;
  /** How much the eyes jump about: 1 as usual, 0.3 fixed on you. */
  restless?: number;
  /** Blinks more often (2) or hardly ever (0.4). */
  blinks?: number;
  /** Ears, of those who can move them: 1 pricked and forward, -1 laid back. */
  ears?: Pair;
  /** Poses that mouth and cheeks come after the eyes: a smile that has to be fetched from somewhere. */
  late?: number;
  /** Mouth and cheeks tremble from pose to pose: 1 is just before tears. */
  tremble?: number;
}

export const EXPRESSIONS = {
  calm: { mouth: 'closed', brows: [0, 0], knit: [0, 0], lids: [1, 1], under: [0, 0], cheeks: [0, 0] },
  listening: { mouth: 'tucked', brows: [0.45, 0.6], knit: [-0.1, -0.1], lids: [1.27, 1.3], under: [0, 0], cheeks: [0, 0.2], head: [0, 0, 11], near: 9, restless: 0.3, blinks: 0.5 },
  doubting: { mouth: 'pressed', brows: [-0.75, 0.95], knit: [0.6, 0], lids: [0.62, 1.12], under: [0.5, 0.1], cheeks: [0.35, 0], head: [-3, 11, -5] },
  amused: { mouth: 'smile', brows: [0.45, 0.3], knit: [-0.25, -0.2], lids: [0.72, 0.68], under: [0.7, 0.75], cheeks: [0.9, 1], head: [3, 0, -5] },
  hurt: { mouth: 'closed', brows: [0.25, 0.1], knit: [-1, -0.9], lids: [0.72, 0.66], under: [0.25, 0.3], cheeks: [-0.2, -0.2], avoids: [14, -16, 0.6], head: [-9, -5, 4], shoulders: -1, blinks: 1.5 },
  furious: { mouth: 'teeth', brows: [-1, -0.9], knit: [1, 1], lids: [1.12, 1.2], under: [0.45, 0.4], cheeks: [0.5, 0.4], jaw: 2, head: [-7, 0, 0], shoulders: 2, blinks: 0.4 },
  lying: { mouth: 'half', brows: [1, 0.8], knit: [-0.35, -0.2], lids: [1.2, 1.15], under: [0, 0], cheeks: [0, 0.35], avoids: [-27, 4, 0.8], head: [2, 9, 4], shoulders: 1, blinks: 2.4 },
  relieved: { mouth: 'open', brows: [0.6, 0.65], knit: [-0.7, -0.65], lids: [0.26, 0.3], under: [0.3, 0.3], cheeks: [0.45, 0.4], jaw: 2, head: [9, 0, 3], shoulders: -2 },
  tired: { mouth: 'closed', brows: [-0.1, -0.25], knit: [-0.3, -0.2], lids: [0.55, 0.46], under: [0.1, 0.15], cheeks: [-0.1, -0.1], head: [-6, 0, 3], shoulders: -1.5 },
  /** *Cıyk*: the noise with which this street says no, and what the face does with it. */
  no: { mouth: 'ciyk', brows: [0.95, 1], knit: [0, 0], lids: [0.55, 0.5], under: [0, 0], cheeks: [0.2, 0.5], head: [10, 0, -2] },
  astonished: { mouth: 'round', brows: [1, 0.9], knit: [-0.2, -0.2], lids: [1.4, 1.4], under: [0, 0], cheeks: [-0.1, -0.1], jaw: 3, head: [3, 0, 0], blinks: 0.4 },
  /** What you get for the truth. */
  trusting: { mouth: 'half', brows: [0.3, 0.4], knit: [-0.45, -0.4], lids: [1, 0.96], under: [0.4, 0.45], cheeks: [0.55, 0.65], head: [-4, 0, 6], shoulders: -1.2, near: 3, restless: 0.4, blinks: 0.8, late: 3 },
  /** He has noticed, and says nothing. Whoever has just lied has to stand this. */
  seeing: { mouth: 'closed', brows: [-0.35, 0.15], knit: [0.2, -0.1], lids: [0.86, 0.94], under: [0.35, 0.25], cheeks: [0, 0], head: [-5, 0, -2], near: 4, restless: 0.12, blinks: 0.25 },
  polite: { mouth: 'half', brows: [0.2, 0.3], knit: [0, 0], lids: [0.95, 0.92], under: [0.25, 0.3], cheeks: [0.2, 0.6], head: [-3, 0, 3] },
} as const satisfies Record<string, Expression>;
export type Feeling = keyof typeof EXPRESSIONS;

/** What years have left in a face: it is there when nothing happens, and still shines through when something does. */
export type Temper = Partial<Pick<Expression, 'mouth' | 'brows' | 'knit' | 'lids' | 'under' | 'cheeks' | 'head' | 'shoulders'>>;
/** How much of it is left once somebody feels something. */
const SHINES_THROUGH = 0.35;

/** The shapes a mouth goes through while it talks, with what the jaw does. Nobody reads lips on a puppet, but the rhythm has to be that of speech. */
const TALK: readonly (readonly [Mouth, jaw: number])[] = [['small', 0], ['open', 2], ['small', 0], ['wide', 1], ['closed', 0], ['round', 1], ['open', 3], ['closed', 0], ['wide', 2], ['small', 0]];

/** Everything about a face that is a number, so that one can go over into another. */
export interface FaceNow {
  mouth: Mouth;
  jaw: number;
  brows: [number, number];
  knit: [number, number];
  lids: [number, number];
  under: [number, number];
  cheeks: [number, number];
  head: [number, number, number];
  shoulders: number;
  near: number;
  ears: [number, number];
  /** Degrees that the eyes are beside what they look at. */
  stray: [left: number, up: number];
}

/** Poses without a blink after a new feeling: never in the first second, and hardly before the third. */
const FIRST_SECOND = 13;
const CALM_EYES = 34;

const PAIRS = ['brows', 'knit', 'lids', 'under', 'cheeks'] as const;

export class Face {
  readonly now: FaceNow = {
    mouth: 'closed', jaw: 0, brows: [0, 0], knit: [0, 0], lids: [1, 1], under: [0, 0], cheeks: [0, 0], head: [0, 0, 0], shoulders: 0, near: 0, ears: [0, 0], stray: [0, 0],
  };
  talking = false;
  readonly #luck: () => number;
  readonly #temper: Temper;
  #feeling: Expression = EXPRESSIONS.calm;
  /** What somebody asked for by hand, on top of the expression. */
  #own: { mouth?: Mouth; brows?: Pair; lids?: number } = {};
  /** 0 to 1 on the way to the new expression, in poses. */
  #since = 99;
  #over = 5;
  #from: FaceNow;
  #blink = 12;
  #blinking = -1;
  #gaze = 8;
  #small: [number, number] = [0, 0];
  #away = false;
  #thought = 20;
  #lift: [number, number] = [0, 0];
  #lifted: [number, number] = [0, 0];
  /** Something was to be heard, once: ears still go there before anything else does. */
  #pricked = 0;
  #word = 0;
  #pause = 0;

  constructor(seed: number, temper: Temper = {}) {
    this.#temper = temper;
    this.#luck = chance(seed * 7 + 3);
    this.#blink = CALM_EYES + this.#luck() * 30;
    this.#from = copy(this.now);
  }

  /** Goes over to an expression: in `over` poses, mouth and lids first, brows last. */
  feel(what: Feeling | Expression, over = 5): void {
    this.#feeling = typeof what === 'string' ? EXPRESSIONS[what] : what;
    this.#from = copy(this.now);
    this.#since = 0;
    this.#over = Math.max(over, 1);
    this.#own = {};
    // What somebody feels has to be read in his eyes first.
    this.#blinking = -1;
    this.#blink = Math.max(this.#blink, CALM_EYES);
  }

  /** Only the mouth, until the next expression. `null` gives it back. */
  mouth(shape: Mouth | null): void {
    if (shape === null) delete this.#own.mouth;
    else this.#own.mouth = shape;
  }

  brows(right: number, left: number): void {
    this.#own.brows = [right, left];
  }

  lids(open: number): void {
    this.#own.lids = open;
  }

  /** `turned` tells that the head has just been turned a good deal: that is when eyes blink. */
  advance(poses: number, turned: boolean): void {
    const { now } = this;
    const goal = this.#feeling;
    this.#since += poses;
    const t = Math.min(1, this.#since / this.#over);
    const late = Math.min(1, Math.max(0, (this.#since - 1) / this.#over));
    const s = t * t * (3 - 2 * t);
    const slow = late * late * (3 - 2 * late);
    const wait = goal.late ?? 0;
    const later = Math.min(1, Math.max(0, (this.#since - wait) / this.#over));
    const fetched = later * later * (3 - 2 * later);
    const mix = (a: number, b: number, k: number) => a + (b - a) * k;
    const temper = this.#temper;
    const quiet = goal === EXPRESSIONS.calm;
    const left = quiet ? 1 : SHINES_THROUGH;
    for (const name of PAIRS) {
      const usual = name === 'lids' ? 1 : 0;
      for (const i of [0, 1] as const) {
        const own = name === 'brows' ? this.#own.brows : undefined;
        const to = own?.[i] ?? goal[name][i] + ((temper[name]?.[i] ?? usual) - usual) * left;
        now[name][i] = mix(this.#from[name][i], to, name === 'brows' || name === 'knit' ? slow : name === 'cheeks' ? fetched : s);
      }
    }
    if (this.#own.lids !== undefined) now.lids = [this.#own.lids, this.#own.lids];
    for (const i of [0, 1, 2] as const) now.head[i] = mix(this.#from.head[i], (goal.head?.[i] ?? 0) + (temper.head?.[i] ?? 0) * left, s);
    now.shoulders = mix(this.#from.shoulders, (goal.shoulders ?? 0) + (temper.shoulders ?? 0), s);
    this.#pricked *= 0.8 ** poses;
    for (const i of [0, 1] as const) now.ears[i] = mix(this.#from.ears[i], goal.ears?.[i] ?? 0, Math.min(1, s * 1.6)) + this.#pricked;
    now.near = mix(this.#from.near, goal.near ?? 0, s);
    now.jaw = mix(this.#from.jaw, goal.jaw ?? 0, s);
    now.mouth = this.#own.mouth ?? (t < 0.4 || later < 0.4 ? this.#from.mouth : quiet ? temper.mouth ?? goal.mouth : goal.mouth);
    if (goal.tremble !== undefined && poses > 0) {
      const shaken = () => (this.#luck() - 0.5) * (goal.tremble as number) * s;
      now.jaw += shaken() * 2.4;
      now.cheeks = [now.cheeks[0] + shaken() * 0.4, now.cheeks[1] + shaken() * 0.4];
    }
    this.#speak(poses);
    this.#look(poses);
    this.#think(poses);
    this.#wink(poses, turned);
  }

  #speak(poses: number): void {
    if (!this.talking) {
      this.#word = this.#pause = 0;
      return;
    }
    this.#pause -= poses;
    if (this.#pause <= 0) {
      this.#word = Math.floor(this.#luck() * TALK.length);
      // A shape stays for one or two poses, and now and then one has to breathe.
      this.#pause = this.#luck() > 0.92 ? 5 : this.#luck() > 0.55 ? 2 : 1;
      if (this.#pause === 5) this.#word = 4;
    }
    const [shape, jaw] = TALK[this.#word] as (typeof TALK)[number];
    this.now.mouth = shape;
    this.now.jaw += jaw;
  }

  /** Eyes jump, they never glide: small jumps round what they look at, or away from it. */
  #look(poses: number): void {
    const { avoids, restless = 1 } = this.#feeling;
    this.#gaze -= poses;
    if (this.#gaze <= 0) {
      this.#away = avoids !== undefined && this.#luck() < avoids[2];
      this.#small = [(this.#luck() - 0.5) * 5 * restless, (this.#luck() - 0.5) * 3 * restless];
      this.#gaze = 7 + this.#luck() * 26;
      if (this.#luck() > 0.6) this.#pricked = 0.5;
    }
    this.now.stray = this.#away && avoids !== undefined ? [avoids[0] + this.#small[0], avoids[1] + this.#small[1]] : [...this.#small];
  }

  #think(poses: number): void {
    this.#thought -= poses;
    if (this.#thought <= 0) {
      this.#lift = [(this.#luck() - 0.4) * 0.22, (this.#luck() - 0.4) * 0.28];
      this.#thought = 14 + this.#luck() * 30;
    }
    for (const i of [0, 1] as const) {
      this.#lifted[i] += (this.#lift[i] - this.#lifted[i]) * (1 - 0.6 ** poses);
      this.now.brows[i] += this.#lifted[i];
      this.now.under[i] += this.#lifted[i] * 0.3;
    }
  }

  /** Shut for one pose, and in the next the lids are on their way up. Now and then twice. */
  #wink(poses: number, turned: boolean): void {
    this.#blink -= poses * (this.#feeling.blinks ?? 1);
    if ((this.#blink <= 0 || (turned && this.#blink > 2)) && this.#blinking < 0 && this.#since > FIRST_SECOND) {
      this.#blinking = 0;
      this.#blink = this.#luck() > 0.85 ? 5 : 28 + this.#luck() * 30;
    }
    if (this.#blinking < 0) return;
    const shut = this.#blinking < 0.9 ? 1 : 0.3;
    this.now.lids = [this.now.lids[0] * (1 - shut), this.now.lids[1] * (1 - shut)];
    this.#blinking += poses;
    if (this.#blinking >= 1.9) this.#blinking = -1;
  }
}

const copy = (face: FaceNow): FaceNow => ({
  ...face, brows: [...face.brows], knit: [...face.knit], lids: [...face.lids], under: [...face.under], cheeks: [...face.cheeks], head: [...face.head], ears: [...face.ears], stray: [...face.stray],
});
