/**
 * A hand that is on something for as long as the button is down, and no shorter than it takes to feel it.
 * It goes there, it is on it, it comes back; whatever is felt happens in the middle.
 */
import type { Vector3 } from 'three';
import type { PullReport } from '../../../input/gestures/types.ts';
import type { Goal, Job } from '../../job.ts';
import type { Side } from '../../limb.ts';
import type { Work } from '../../work.ts';

/** Metres before its place where a hand is as good as there, and seconds after which nobody waits any longer. */
const THERE = 0.006;
const LATE = 0.5;
/** Seconds for the way back. */
const BACK = 0.2;

export abstract class Held implements Job {
  abstract readonly side: Side;
  protected readonly work: Work;
  /** The button is still down. */
  down = true;
  /** Seconds on it. */
  protected on = 0;
  protected phase: 'near' | 'on' | 'back' = 'near';
  #time = 0;

  constructor(work: Work) {
    this.work = work;
  }

  /** The mouse goes on while the hand is there. */
  pulled(_report: PullReport): void {}

  /** Where the hand waits before it is on it, and where it goes afterwards. */
  protected abstract near(into: Goal, back: boolean): void;
  /** It is on it. `true` once there is nothing more to feel, so it may go when the button is up. */
  protected abstract feel(dt: number, into: Goal): boolean;
  /** For good, however it ends: let go of everything. */
  leave(): void {}

  protected get touches(): boolean {
    return this.phase === 'on';
  }

  /** It has had enough, whatever the button says. */
  protected draw(): void {
    if (this.phase === 'back') return;
    this.phase = 'back';
    this.#time = 0;
    this.leave();
  }

  step(dt: number, into: Goal): boolean {
    this.#time += dt;
    if (this.phase === 'near') {
      this.near(into, false);
      if (!this.work.there(THERE) && this.#time < LATE) return true;
      this.phase = 'on';
    }
    if (this.phase === 'on') {
      this.on += dt;
      const felt = this.feel(dt, into);
      if (this.phase === 'on' && felt && !this.down) this.draw();
      return true;
    }
    this.near(into, true);
    return this.#time < BACK;
  }
}

/** Metres of a pull that goes this way. */
export const alongPull = ({ moved }: PullReport, way: Vector3): number => (moved === null ? 0 : moved.dot(way));
