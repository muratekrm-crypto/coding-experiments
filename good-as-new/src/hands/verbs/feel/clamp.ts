/** A fist round a battery clamp, and a try at turning it. One that sits stands like a rock. One that doesn't goes round on its pole, and what was between the two trickles out. */
import { Vector3 } from 'three';
import type { PullReport } from '../../../input/gestures/types.ts';
import type { SlotId } from '../../../sim/index.ts';
import { Wobble, clamp } from '../../ease.ts';
import { PINCH } from '../../holds.ts';
import type { Goal } from '../../job.ts';
import type { Side } from '../../limb.ts';
import { AHEAD } from '../../stand.ts';
import type { Work } from '../../work.ts';
import { Arm } from './arm.ts';
import type { Ask } from './ask.ts';
import { Held } from './held.ts';
import type { OnTop } from './on-top.ts';
import { PIPE } from './poses.ts';
import { strains } from './strains.ts';

const UP = new Vector3(0, 1, 0);
/** Radians it turns at most, either way, and metres of mouse for that. */
const MOST = 0.3;
const FULL = 0.03;
const WAITS = 0.03;
/** Seconds of a try that nobody has steered. */
const TRIES = 0.55;
/** Radians between two crumbs of what has grown there. */
const CRUMBS = 0.05;

export class OnClamp extends Held {
  readonly side: Side;
  readonly #ask: Ask;
  readonly #top: OnTop;
  readonly #slot: SlotId;
  readonly #at: Vector3;
  readonly #arm: Arm;
  readonly #way: Vector3;
  readonly #angle = new Wobble();
  #moves: boolean | null = null;
  #pulled: number | null = null;
  #went = 0;
  #far = 0;
  #done = false;

  constructor(work: Work, ask: Ask, top: OnTop, slot: SlotId, at: Vector3) {
    super(work);
    [this.#ask, this.#top, this.#slot, this.#at] = [ask, top, slot, at.clone()];
    this.#arm = Arm.either(work, at, PINCH, UP.clone().addScaledVector(AHEAD, -0.6).normalize());
    this.side = this.#arm.side;
    this.#way = this.#arm.fore.clone().setY(0).normalize().cross(UP);
  }

  override pulled({ moved }: PullReport): void {
    if (moved !== null && moved.length() > 0.004) this.#pulled = clamp(moved.dot(this.#way) / FULL, -1, 1);
  }

  #put(into: Goal, angle: number, away: number, closed: number, where: string): void {
    const turn = (way: Vector3) => way.clone().applyAxisAngle(UP, angle);
    this.#arm.put(into, this.#at.clone().addScaledVector(UP, away), { hold: PIPE, closed, where }, turn(this.#arm.back), turn(this.#arm.fore));
  }

  waits(into: Goal): void {
    this.#put(into, 0, WAITS, 0.2, `clamp ${this.#slot}`);
  }

  protected near(into: Goal, back: boolean): void {
    this.#put(into, 0, back ? WAITS : 0, back ? 0.1 : 0.4, back ? 'leaves clamp' : 'hold clamp');
  }

  protected feel(dt: number, into: Goal): boolean {
    const { work } = this;
    const at = this.#at.toArray();
    if (this.#moves === null) {
      this.#moves = this.#ask.turnsBy(this.#slot);
      work.foley.knock('brass', 0.14, at);
    }
    const force = this.#pulled ?? Math.sin(Math.min(1, this.on / TRIES) * Math.PI * 2);
    const before = this.#angle.value;
    // Lead that sits gives as much as the fingers themselves do.
    this.#angle.step(dt, force * (this.#moves ? MOST : 0.012), this.#moves ? 6 : 12, 0.85);
    const angle = this.#angle.value;
    const speed = Math.abs(angle - before) / Math.max(dt, 1e-6);
    if (this.#moves) {
      if (speed > 0.15) work.foley.scrape(clamp(speed * 0.22, 0, 0.8), 0.4, at);
      this.#went += Math.abs(angle - before);
      while (this.#went > CRUMBS) {
        this.#went -= CRUMBS;
        work.crumbs(this.#at.clone().addScaledVector(UP, -0.012), 1, 0.8);
      }
    } else {
      strains(work, this.side, Math.abs(force));
      work.strain(this.#way.clone().multiplyScalar(0.12 * force));
    }
    this.#far = Math.max(this.#far, Math.abs(force));
    this.#top.move(this.#slot, null, { through: this.#at, axis: UP, angle: -angle });
    this.#put(into, -angle, 0, 1, 'hold clamp');
    const t = work.time * Math.PI * 2;
    if (!this.#moves) into.at.addScaledVector(this.#way, 0.0008 * Math.abs(force) * Math.sin(t * 10.1));
    return this.on > TRIES;
  }

  override leave(): void {
    this.#top.move(this.#slot, null);
    if (this.#done || this.#moves === null || this.#far < 0.5) return;
    this.#done = true;
    this.#ask.did({ kind: 'twist', slot: this.#slot });
    this.work.note('twisted', this.#slot);
  }
}
