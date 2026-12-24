/**
 * Somebody feels for a bolt that sits behind something, and their head goes after the finger: it leans
 * over, shoulders and all, until the eye sees what the hand has found. There it stays for whoever wants
 * to undo that bolt, and goes back when the hands have something else to do.
 */
import type { Rig } from '../world/camera/rig.ts';
import type { Bolt } from './bolts.ts';
import { clamp, soft } from './ease.ts';
import { CRANES } from './feel.ts';
import type { Work } from './work.ts';

export class Craning {
  readonly #work: Work;
  readonly #rig: Rig;
  #bolt: Bolt | null = null;
  /** Seconds it still stays there. */
  #left = 0;
  /** Share of the way. */
  #way = 0;

  constructor(work: Work, rig: Rig) {
    [this.#work, this.#rig] = [work, rig];
  }

  /** A finger goes to this one. Whether one sees it from here is said by `CRANES.to`. */
  after(bolt: Bolt): void {
    if (CRANES.to[bolt.spot.id] === undefined) return;
    this.#bolt = bolt;
    this.#left = CRANES.stays;
  }

  /** `still`: somebody wants a picture that doesn't move by itself. */
  step(dt: number, still: boolean): void {
    const { crane } = this.#rig;
    const bolt = this.#bolt;
    if (bolt === null) return;
    const { here, task } = this.#work;
    if (still || !here || (task !== null && task.bolt !== bolt.spot.id)) this.#left = 0;
    else if (task === null) this.#left -= dt;
    else this.#left = CRANES.stays;
    this.#way = clamp(this.#way + (this.#left > 0 ? dt : -dt) / CRANES.seconds, 0, 1);
    crane.to.copy(bolt.at);
    crane.by.set(...CRANES.to[bolt.spot.id]!).multiplyScalar(soft(this.#way));
    for (const { aside } of Object.values(this.#work.limbs)) aside.copy(crane.by);
    if (this.#way === 0 && this.#left <= 0) this.#bolt = null;
  }
}
