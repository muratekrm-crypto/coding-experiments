/**
 * Two fingers on a cable where it comes out of its sleeve. The choke stays where it is left, the accelerator has
 * a spring and wants to go home. The engine hears of every millimetre while the hand is still on it.
 */
import { Vector3 } from 'three';
import type { PullReport } from '../../../input/gestures/types.ts';
import type { SlotId } from '../../../sim/index.ts';
import { clamp, soft } from '../../ease.ts';
import { PINCH } from '../../holds.ts';
import type { Goal } from '../../job.ts';
import type { Side } from '../../limb.ts';
import { AHEAD } from '../../stand.ts';
import type { Work } from '../../work.ts';
import { Arm } from './arm.ts';
import { Held } from './held.ts';
import { over } from './hose.ts';
import type { Line } from './hose.ts';
import { PIPE } from './poses.ts';
import { strains } from './strains.ts';

/** Metres the inner cable travels from one end to the other, and metres of mouse for that. */
export const TRAVELS = 0.013;
const MOUSE = 0.045;
/** Share of a pull that goes the way of the cable, as long as it is one at the cable. */
const ALONG = 0.6;
/** Seconds of a tug that nobody has steered, how long it lasts at its best, and how far it goes. */
const TUG = { takes: 0.22, lasts: 0.55, far: 0.42 } as const;
/** How fast fingers follow a mouse, in shares of the way a second. */
const FOLLOWS = 7;
const WAITS = 0.03;

export interface Pulls {
  readonly slot: SlotId;
  /** How far out it is before the hand comes, and what it does to the engine. */
  readonly from: number;
  readonly set: (share: number) => void;
  /** It goes back by itself as soon as nobody holds it. */
  readonly springs: boolean;
  /** The hand has let go. */
  readonly done: (share: number) => void;
}

/** The way one draws at it: towards oneself. */
export function outOf(line: Line, near: Vector3): Vector3 {
  const { way } = line.at(near);
  return way.dot(AHEAD) > 0 ? way.negate() : way;
}

export class OnCable extends Held {
  readonly side: Side;
  readonly #what: Pulls;
  readonly #at: Vector3;
  readonly #way: Vector3;
  readonly #arm: Arm;
  #wants: number | null = null;
  #share: number;
  #told: number;
  #clicked = 0;
  #over = false;

  constructor(work: Work, line: Line, near: Vector3, what: Pulls) {
    super(work);
    this.#what = what;
    this.#at = line.at(near).at;
    this.#way = outOf(line, near);
    this.#arm = Arm.either(work, this.#at, PINCH, over(this.#way), this.#way);
    this.side = this.#arm.side;
    this.#share = this.#told = what.from;
  }

  override pulled({ moved }: PullReport): void {
    if (moved === null) return;
    const far = moved.dot(this.#way);
    if (moved.length() > 0.003) this.#wants = clamp(this.#what.from + far / MOUSE, 0, 1);
  }

  /** Whoever pulls it out of its way doesn't draw at it any more. */
  stays({ moved }: PullReport): boolean {
    return moved === null || moved.dot(this.#way) > ALONG * moved.length();
  }

  #put(into: Goal, away: number, closed: number, where: string): void {
    const at = this.#at.clone().addScaledVector(this.#arm.back, away).addScaledVector(this.#way, TRAVELS * this.#share);
    this.#arm.put(into, at, { hold: PIPE, closed, where });
  }

  waits(into: Goal): void {
    this.#put(into, WAITS, 0.2, `cable ${this.#what.slot}`);
  }

  protected near(into: Goal, back: boolean): void {
    this.#put(into, back ? WAITS : 0, back ? 0.1 : 0.5, back ? 'leaves cable' : 'hold cable');
  }

  protected feel(dt: number, into: Goal): boolean {
    const { work } = this;
    const { set, springs, from } = this.#what;
    const spot = this.#at.toArray();
    if (this.on <= dt) work.foley.knock('steel', 0.07, spot);
    const tug = from + (from > 0.5 && !springs ? -1 : 1) * TUG.far * soft(this.on / TUG.takes);
    const wants = this.#wants ?? clamp(tug, 0, 1);
    this.#share += clamp(wants - this.#share, -FOLLOWS * dt, FOLLOWS * dt);
    if (Math.abs(this.#share - this.#told) > 0.004) {
      work.foley.scrape(clamp(Math.abs(this.#share - this.#told) / dt * 0.05, 0, 0.35), 0.15, spot);
      this.#told = this.#share;
      set(this.#share);
    }
    // At either end there is a stop, and one hears it.
    const end = this.#share <= 0.001 ? -1 : this.#share >= 0.999 ? 1 : 0;
    if (end !== 0 && end !== this.#clicked) work.foley.knock('steel', 0.16, spot);
    this.#clicked = end;
    if (springs) strains(work, this.side, 0.55 * this.#share);
    this.#put(into, 0, 1, 'hold cable');
    return this.#wants !== null || this.on > TUG.lasts;
  }

  override leave(): void {
    if (this.#over || this.on === 0) return;
    this.#over = true;
    if (this.#what.springs && this.#share > 0.05) this.work.foley.knock('steel', 0.12 + 0.2 * this.#share, this.#at.toArray());
    this.#what.done(this.#share);
  }
}
