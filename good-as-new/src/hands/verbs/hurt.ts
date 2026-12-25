/**
 * What it costs to be careless: a fright, a second, and sometimes a plaster. Never more. The hand is back
 * before one has finished laughing about it.
 */
import { Vector3 } from 'three';
import type { Goal, Job } from '../job.ts';
import type { Side } from '../limb.ts';
import type { PlasterName } from '../living.ts';
import type { Finger } from '../pose.ts';
import { AHEAD, RIGHT, STAND } from '../stand.ts';
import type { Work } from '../work.ts';
import { OPEN } from '../holds.ts';

/** Where a hand burns that has to let go at once, in °C, and from where on it only doesn't like it. */
export const HOT = { burns: 80, bites: 60, warm: 42 } as const;

export type Harm = 'burnt' | 'cut' | 'rapped';

/** Seconds: thrown back, shaken where one sees it, and away for a plaster. */
const TIMES = { back: 0.16, shakes: 0.62, away: 0.42 } as const;
/** Where one looks at one's own hand: to its side, below the eye and in front of it, in metres. */
const LOOKS = [0.11, -0.13, 0.44] as const;
/** Where nobody sees it. */
const POCKET = [0.3, -0.5, 0.3] as const;

const UP = new Vector3(0, 1, 0);
const place = ([right, up, ahead]: readonly [number, number, number], side: Side, into: Vector3): Vector3 =>
  into.set(...STAND.at).addScaledVector(RIGHT, side === 'right' ? right : -right).addScaledVector(UP, up).addScaledVector(AHEAD, ahead);

export class Hurt implements Job {
  readonly side: Side;
  readonly #work: Work;
  readonly #how: Harm;
  readonly #finger: Finger;
  #time = 0;
  #shook = false;
  #dressed = false;

  /** `from`: the way out of there. The hand is thrown along it before anybody has thought about it. */
  constructor(work: Work, side: Side, how: Harm, from: Vector3, finger: Finger = 'index') {
    [this.#work, this.side, this.#how, this.#finger] = [work, side, how, finger];
    const { hand, seen } = work.limbs[side];
    hand.flinch(from, how === 'burnt' ? ['index', 'middle', 'ring'] : [finger]);
    if (how !== 'burnt') hand.wear.hot[finger] = 0.45;
    const at = seen.wrist.toArray();
    // Air through the teeth, and what it was.
    work.foley.air.breath(0.9, false, STAND.at);
    if (how === 'burnt') work.foley.air.hiss(0.35, 1.2, at);
    else work.foley.knock(how === 'rapped' ? 'rubber' : 'steel', 0.55, at);
    work.jolt(how === 'rapped' ? 0.5 : 0.3);
    work.note(how, finger);
  }

  /** A cut wants a plaster, and so does a finger that a belt has had. A burn only wants cold air. */
  get #wants(): PlasterName | null {
    return this.#how === 'burnt' ? null : `plaster_${this.#finger}`;
  }

  #dress(): void {
    const name = this.#wants;
    if (this.#dressed || name === null) return;
    this.#dressed = true;
    const { hand } = this.#work.limbs[this.side];
    if (hand.plasters.has(name)) return;
    hand.plasters.add(name);
    hand.dress();
    this.#work.foley.tape.press(hand.palm.elements.slice(12, 15) as [number, number, number]);
    this.#work.note('plaster', this.#finger);
  }

  /** Whoever wants something else at once gets it, with the plaster on. */
  leave(): void {
    this.#dress();
  }

  step(dt: number, into: Goal): boolean {
    this.#time += dt;
    const { hand } = this.#work.limbs[this.side];
    const inward = RIGHT.clone().multiplyScalar(this.side === 'right' ? -1 : 1);
    place(LOOKS, this.side, into.at);
    // Up in front of one's face, the palm turned to it.
    into.out.copy(AHEAD).addScaledVector(inward, -0.35).addScaledVector(UP, 0.2).normalize();
    into.along.copy(into.out).cross(UP).normalize().multiplyScalar(this.side === 'right' ? -1 : 1);
    into.along.addScaledVector(into.out, -into.along.dot(into.out)).normalize();
    into.lean.set(0, 0, 0);
    Object.assign(into, { hold: OPEN, closed: 0.35, elbow: 10, where: 'hurts' });
    if (this.#time < TIMES.back) return true;
    if (!this.#shook) {
      this.#shook = true;
      hand.shake();
    }
    if (this.#time < TIMES.back + TIMES.shakes) return true;
    this.#work.foley.air.breath(0.35, true, STAND.at);
    if (this.#wants === null || hand.plasters.has(this.#wants)) return false;
    place(POCKET, this.side, into.at);
    into.where = 'pocket hurts';
    if (this.#time < TIMES.back + TIMES.shakes + TIMES.away) return true;
    this.#dress();
    return false;
  }
}

/** How hot something may be and a hand still stays on it, and for how many seconds. `Infinity` is for good. */
export function bears(degrees: number): number {
  if (degrees < HOT.bites) return Infinity;
  if (degrees >= HOT.burns) return 0;
  return 0.18 + 1.3 * ((HOT.burns - degrees) / (HOT.burns - HOT.bites)) ** 1.4;
}
