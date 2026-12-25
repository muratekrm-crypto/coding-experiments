/** A finger on the belt: how far it goes in is all there is to know, and the rubber swings on when it lets go. */
import type { PullReport } from '../../../input/gestures/types.ts';
import { Wobble, clamp, soft } from '../../ease.ts';
import { FINGER, TIP } from '../../holds.ts';
import type { Goal } from '../../job.ts';
import type { Side } from '../../limb.ts';
import { AHEAD, RIGHT } from '../../stand.ts';
import type { Work } from '../../work.ts';
import { Arm, sideFor } from './arm.ts';
import type { Ask } from './ask.ts';
import { Held, alongPull } from './held.ts';
import type { OnBelt, OnTop } from './on-top.ts';
import { strains } from './strains.ts';

/**
 * The way the back of the hand faces, as shares of the push, of the way to the other side, and of the way to the eye:
 * so that the finger comes down on the belt from its own side and hides nothing of how far that goes in.
 */
const BACK = [-0.63, 0.44, 0.65] as const;
/** Metres between the tip and the middle of the rubber, and in front of it while it waits. */
const HALF = 0.006;
const WAITS = 0.022;
/** Seconds until a finger that is meant to test something has its weight on it, and how long it stays at least. */
const LOADS = 0.17;
const STAYS = 0.34;
/** Share of the weight that a press has by itself. The rest comes with the mouse, over so many metres. */
const PLAIN = 0.82;
const MORE = 0.03;
/** Millimetres at which a belt is right: that is where it answers a finger. */
const RIGHT_ONE = 10;

/** Swings per second of a belt that has been let go: a slack one flops, a tight one hums. */
const beatOf = (mm: number): number => clamp(8.5 * Math.sqrt(RIGHT_ONE / Math.max(2, mm)), 3, 15);

/** The rubber after a finger. It goes on for a while when nobody is there any more. */
export class Strap {
  readonly #top: OnTop;
  readonly #deep = new Wobble();
  #on: OnBelt | null = null;
  #mm = RIGHT_ONE;

  constructor(top: OnTop) {
    this.#top = top;
  }

  /** Metres it is pushed in. */
  get deep(): number {
    return this.#deep.value;
  }

  press(on: OnBelt, deep: number, dt: number): void {
    this.#on = on;
    this.#deep.velocity = dt > 0 ? (deep - this.#deep.value) / dt : 0;
    this.#deep.value = deep;
    this.#top.dent(on, deep);
  }

  /** It springs back, and past where it was. */
  let(mm: number): void {
    this.#mm = mm;
    this.#deep.velocity = 0;
  }

  clear(): void {
    this.#on = null;
    this.#deep.value = this.#deep.velocity = 0;
    this.#top.dent(null);
  }

  /** While no finger is on it. */
  step(dt: number): void {
    if (this.#on === null) return;
    this.#deep.step(dt, 0, beatOf(this.#mm), 0.1);
    if (Math.abs(this.#deep.value) < 1e-4 && Math.abs(this.#deep.velocity) < 5e-3) this.clear();
    else this.#top.dent(this.#on, this.#deep.value);
  }
}

export class OnStrap extends Held {
  readonly side: Side;
  readonly #ask: Ask;
  readonly #strap: Strap;
  readonly #on: OnBelt;
  readonly #arm: Arm;
  #pulled = 0;
  #mm = 0;
  /** Metres it was pushed in a step ago. */
  #deep = 0;
  #load = 0;
  #landed = false;
  #bottom = false;
  #let = false;

  constructor(work: Work, ask: Ask, strap: Strap, on: OnBelt) {
    super(work);
    [this.#ask, this.#strap, this.#on] = [ask, strap, on];
    this.side = sideFor(on.at);
    const [push, over, near] = BACK;
    const back = on.push.clone().multiplyScalar(push).addScaledVector(RIGHT, this.side === 'right' ? -over : over).addScaledVector(AHEAD, -near);
    this.#arm = new Arm(work, on.at, TIP, back.normalize(), this.side);
  }

  override pulled(report: PullReport): void {
    this.#pulled = alongPull(report, this.#on.push);
  }

  #put(into: Goal, deep: number, where: string): void {
    const at = this.#on.at.clone().addScaledVector(this.#on.push, deep - HALF);
    this.#arm.put(into, at, { hold: FINGER, closed: 1, where });
  }

  /** Where a finger waits that may press there next. */
  waits(into: Goal): void {
    this.#put(into, -WAITS, 'belt');
  }

  protected near(into: Goal, back: boolean): void {
    this.#put(into, back ? -WAITS : 0, back ? 'leaves belt' : 'hold belt');
  }

  protected feel(dt: number, into: Goal): boolean {
    const { work } = this;
    const at = this.#on.at.toArray();
    if (!this.#landed) {
      this.#landed = true;
      this.#mm = this.#ask.belt().mm;
      work.foley.knock('rubber', 0.22, at);
    }
    const wants = PLAIN + clamp(this.#pulled / MORE, -0.5, 1 - PLAIN);
    this.#load += clamp(wants - this.#load, -dt / LOADS, dt / LOADS);
    // Stretched rubber answers more and more. What hangs goes in with the weight of a finger, and then all at once stops.
    const [mm, load] = [this.#mm, soft(this.#load)];
    const slack = clamp((mm - RIGHT_ONE) / 25, 0, 1);
    const deep = (mm / 1000) * (slack * Math.min(1, load * 1.35) + (1 - slack) * load ** 0.7);
    const speed = Math.abs(deep - this.#deep) / Math.max(dt, 1e-6);
    this.#deep = deep;
    this.#strap.press(this.#on, deep, dt);
    if (speed > 0.012) work.foley.belt(clamp(speed * 2.2, 0.05, 0.6), clamp(1.1 - mm / 30, 0.05, 1), at);
    // The harder the rubber, the more of the push is left over for the finger, and for whatever the belt hangs on.
    const hard = clamp(1.25 - mm / 16, 0, 1) * load;
    if (!this.#bottom && this.#load >= PLAIN - 0.02) {
      this.#bottom = true;
      // Taut rubber says so. The other says nothing.
      if (hard > 0.15) work.foley.knock('rubber', 0.2 + 0.35 * hard, at);
      this.#ask.did({ kind: 'press' });
      work.note('pressed', 'belt');
    }
    this.#put(into, deep, 'hold belt');
    const t = work.time * Math.PI * 2;
    into.at.addScaledVector(this.#on.along, 0.0011 * hard * (Math.sin(t * 9.3) + 0.6 * Math.sin(t * 13.1)));
    strains(work, this.side, hard);
    work.strain(this.#on.push.clone().multiplyScalar(0.5 * hard));
    return this.on > STAYS;
  }

  override leave(): void {
    if (this.#let || !this.#landed) return;
    this.#let = true;
    const { work } = this;
    this.#strap.let(this.#mm);
    // A belt that is as it should be answers with a note, a slack one flaps against nothing.
    if (this.#mm < 22) work.foley.knock('rubber', clamp(0.75 - this.#mm / 32, 0.12, 0.6), this.#on.at.toArray());
    else work.foley.cloth(0.25, this.#on.at.toArray());
  }
}
