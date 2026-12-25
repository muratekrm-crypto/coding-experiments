/**
 * A hand on the body of the distributor. It turns in its seat as soon as its clamp lets it, and then the engine
 * changes under the hand. As long as the clamp holds, only the knuckles change.
 */
import { Vector3 } from 'three';
import type { PullReport } from '../../../input/gestures/types.ts';
import { clamp } from '../../ease.ts';
import { PINCH } from '../../holds.ts';
import type { Goal } from '../../job.ts';
import type { Side } from '../../limb.ts';
import { AHEAD } from '../../stand.ts';
import type { Work } from '../../work.ts';
import { Arm } from './arm.ts';
import { Held } from './held.ts';
import { PIPE } from './poses.ts';
import { strains } from './strains.ts';

const UP = new Vector3(0, 1, 0);
const WAITS = 0.03;
/** Metres of mouse for a degree of the crankshaft: slow enough to listen while one does it. */
const DEGREE = 0.0016;
/** Degrees a second it goes at most, it sits in its hole with a ring of old oil. */
const FOLLOWS = 38;
/** Degrees that fingers go astray when nothing moves. */
const SLIPS = 1.6;
/** Seconds a hand stays that has only been put there. */
const STAYS = 0.4;

export interface Turns {
  /** A point on its axis, and the axis: up, out of the engine. */
  readonly through: Vector3;
  readonly axis: Vector3;
  /** Degrees of the crankshaft at which it stands. */
  readonly from: number;
  /** Turns it to there, as far as it goes. Says where it is then. */
  readonly to: (degrees: number) => number;
  readonly done: () => void;
  /** Whether it can only be turned. If not, whoever pulls hard has it in the hand. */
  readonly sits: () => boolean;
}

/** Radians that it goes round for so many degrees late: it turns half as fast as the crank, the same way as the rotor. */
export const roundBy = (degrees: number): number => (degrees / 2) * (Math.PI / 180);

export class OnBody extends Held {
  readonly side: Side;
  readonly #what: Turns;
  readonly #at: Vector3;
  readonly #arm: Arm;
  readonly #way: Vector3;
  #wants = 0;
  #is: number;
  #over = false;

  constructor(work: Work, at: Vector3, what: Turns) {
    super(work);
    [this.#what, this.#at, this.#is] = [what, at.clone(), what.from];
    this.#arm = Arm.either(work, at, PINCH, UP.clone().addScaledVector(AHEAD, -0.6).normalize());
    this.side = this.#arm.side;
    this.#way = what.axis.clone().cross(at.clone().sub(what.through)).normalize();
  }

  override pulled({ moved }: PullReport): void {
    if (moved !== null) this.#wants = moved.dot(this.#way) / DEGREE;
  }

  stays(): boolean {
    return this.#what.sits();
  }

  #put(into: Goal, late: number, away: number, closed: number, where: string): void {
    const { axis, through, from } = this.#what;
    const angle = roundBy(late - from);
    const turn = (way: Vector3): Vector3 => way.clone().applyAxisAngle(axis, angle);
    const at = turn(this.#at.clone().sub(through)).add(through).addScaledVector(this.#arm.back, away);
    this.#arm.put(into, at, { hold: PIPE, closed, where }, turn(this.#arm.back), turn(this.#arm.fore));
  }

  waits(into: Goal): void {
    this.#put(into, this.#what.from, WAITS, 0.2, 'body');
  }

  protected near(into: Goal, back: boolean): void {
    this.#put(into, this.#is, back ? WAITS : 0, back ? 0.1 : 0.4, back ? 'leaves body' : 'hold body');
  }

  protected feel(dt: number, into: Goal): boolean {
    const { work } = this;
    const spot = this.#at.toArray();
    if (this.on <= dt) work.foley.knock('aluminium', 0.1, spot);
    const { from, to } = this.#what;
    const goal = from + this.#wants;
    const step = clamp(goal - this.#is, -FOLLOWS * dt, FOLLOWS * dt);
    const was = this.#is;
    if (Math.abs(step) > 1e-4) this.#is = to(was + step);
    const went = Math.abs(this.#is - was);
    if (went > 1e-4) work.foley.scrape(clamp((went / dt / FOLLOWS) * 0.4, 0.04, 0.4), 0.5, spot);
    // What the hand wants and doesn't get stays in the hand.
    const left = clamp((goal - this.#is) / 9, -1, 1);
    const stuck = went > 1e-4 ? 0 : left;
    strains(work, this.side, Math.abs(stuck));
    if (stuck !== 0) work.strain(this.#way.clone().multiplyScalar(0.1 * stuck));
    this.#put(into, this.#is + SLIPS * stuck, 0, 1, 'hold body');
    if (stuck !== 0) into.at.addScaledVector(this.#way, 0.0008 * Math.abs(stuck) * Math.sin(work.time * Math.PI * 2 * 10.1));
    return this.on > STAYS;
  }

  override leave(): void {
    if (this.#over || this.on === 0) return;
    this.#over = true;
    this.#what.done();
  }
}
