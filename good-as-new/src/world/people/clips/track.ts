/**
 * How something gets from here to there: first a little the other way, then too far, then back. It
 * is the oldest trick of animators, and the reason why a puppet seems to have weight.
 *
 * Time is counted in poses, twelve to the second. A track can be sent somewhere else at any moment
 * and starts from wherever it is.
 */

/** Share of the way that it goes back first, share that it goes too far, and how slowly it sets off (1 at once, 2 like something heavy). */
type Feel = readonly [wind: number, past: number, slow: number];

export const HOWS = {
  /** In and out, and a hair too far. */
  soft: [0, 0.05, 1],
  /** There at once. */
  quick: [0, 0.14, 0.7],
  /** Fingers, lids, a head that is thrown round. */
  flick: [0, 0.3, 0.55],
  /** Somebody means it: he winds up first. */
  wind: [0.18, 0.12, 1],
  /** Something heavy, or somebody. */
  heavy: [0.08, 0.09, 1.7],
  /** Lets go: faster and faster, and it gives a little when it lands. */
  drop: [0, 0.16, 2.3],
  /** Nobody notices that it moves. */
  drift: [0, 0, 1],
} as const satisfies Readonly<Record<string, Feel>>;
export type How = keyof typeof HOWS;

/** What a body does with any movement. It is part of a `Manner`. */
export interface Swing {
  /** How much further people like him go too far, and wind up: 1 as written, 0 stiff. */
  readonly past: number;
  readonly wind: number;
}
const AS_WRITTEN: Swing = { past: 1, wind: 1 };

const ease = (t: number): number => t * t * (3 - 2 * t);

/** Poses until something that went too far is back. */
const settles = (over: number): number => 1.5 + over * 0.45;

/** 0 to 1, by way of below nought and above one. `t` and `over` are poses; it arrives at `over` and settles after that. */
export function travel(t: number, over: number, how: How, { past: more, wind: windier }: Swing = AS_WRITTEN): number {
  if (t <= 0) return 0;
  const [wind, past, slow] = HOWS[how];
  const [back, far] = [wind * windier, past * more];
  // Below four poses nobody sees anybody wind up.
  const sets = back > 0 && over >= 4 ? Math.min(3, Math.max(1, over * 0.3)) : 0;
  if (t < sets) return -back * Math.sin(((Math.PI / 2) * t) / sets);
  if (t < over) return -(sets > 0 ? back : 0) + (1 + far + (sets > 0 ? back : 0)) * ease(((t - sets) / (over - sets)) ** slow);
  if (far === 0) return 1;
  const left = (t - over) / settles(over);
  return left >= 1 ? 1 : 1 + far * (1 - ease(left));
}

export class Track {
  /** Where it is now. Read it after `at`. */
  readonly now: number[];
  readonly #from: number[];
  readonly #to: number[];
  #start = 0;
  #over = 1;
  #how: How = 'soft';
  #rests = true;

  constructor(size: number) {
    this.now = Array.from({ length: size }, () => 0);
    this.#from = [...this.now];
    this.#to = [...this.now];
  }

  /** Where it is on its way to. */
  get goal(): readonly number[] {
    return this.#to;
  }

  /** Sets off at `start`, and is there `over` poses later. */
  go(to: readonly number[], start: number, over: number, how: How = 'soft'): void {
    for (let i = 0; i < this.now.length; i++) {
      this.#from[i] = this.now[i] as number;
      this.#to[i] = to[i] ?? 0;
    }
    this.#start = start;
    this.#over = Math.max(over, 1e-3);
    this.#how = how;
    this.#rests = false;
  }

  /** There at once. */
  set(to: readonly number[]): void {
    for (let i = 0; i < this.now.length; i++) this.now[i] = this.#from[i] = this.#to[i] = to[i] ?? 0;
    this.#rests = true;
  }

  at(clock: number, swing?: Swing): readonly number[] {
    if (this.#rests) return this.now;
    const t = clock - this.#start;
    const share = travel(t, this.#over, this.#how, swing);
    for (let i = 0; i < this.now.length; i++) this.now[i] = (this.#from[i] as number) + ((this.#to[i] as number) - (this.#from[i] as number)) * share;
    this.#rests = t > this.#over + settles(this.#over);
    return this.now;
  }

  /** It has nowhere to go and is nowhere: nobody has to work it out. */
  get idle(): boolean {
    return this.#rests && this.now.every((x) => x === 0);
  }
}
