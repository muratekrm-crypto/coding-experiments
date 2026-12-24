/**
 * Somebody feels for a bolt that sits behind something, and their head goes after the finger: it leans
 * over, shoulders and all, until the eye sees what the hand has found. There it stays for whoever wants
 * to undo that bolt, and goes back when the hands have something else to do.
 */
import { Vector3 } from 'three';
import type { Rig } from '../world/camera/rig.ts';
import type { Bolt } from './bolts.ts';
import { clamp, soft } from './ease.ts';
import { CRANES } from './feel.ts';
import type { Work } from './work.ts';

/** Metres a head goes for a bolt, or null for one that needs no looking for. Nought is for one that nobody sees from anywhere: that is only felt. */
type Leans = (bolt: Bolt) => Vector3 | null;

const listed: Leans = ({ spot: { id } }) => {
  const by = CRANES.to[id];
  return by === undefined ? null : new Vector3(...by);
};

export class Craning {
  readonly #work: Work;
  readonly #rig: Rig;
  readonly #leans: Leans;
  #bolt: Bolt | null = null;
  /** Seconds it still stays there. */
  #left = 0;
  /** Share of the way from where the head was to where it goes, and what it looks at meanwhile. */
  #way = 1;
  readonly #from = { by: new Vector3(), to: new Vector3() };
  readonly #goal = { by: new Vector3(), to: new Vector3() };

  constructor(work: Work, rig: Rig, leans = listed) {
    [this.#work, this.#rig, this.#leans] = [work, rig, leans];
  }

  /** The hidden one a finger has just been on: now one knows where it is. */
  get found(): Bolt | null {
    return this.#left > 0 ? this.#bolt : null;
  }

  /** A finger goes to this one, or a tool. The head goes along if one doesn't see it as one stands. */
  after(bolt: Bolt): void {
    if (bolt !== this.#bolt) {
      const by = this.#leans(bolt);
      if (by === null) {
        this.#left = 0;
        return;
      }
      this.#bolt = bolt;
      this.#go(by, bolt.at);
    }
    this.#left = CRANES.stays;
  }

  #go(by: Vector3, to: Vector3): void {
    const { crane } = this.#rig;
    this.#from.by.copy(crane.by);
    this.#from.to.copy(crane.by.lengthSq() > 0 ? crane.to : to);
    this.#goal.by.copy(by);
    this.#goal.to.copy(to);
    this.#way = 0;
  }

  /** Back at once: somebody stands somewhere else, or in another game. */
  stop(): void {
    this.#bolt = null;
    [this.#left, this.#way] = [0, 1];
    this.#goal.by.set(0, 0, 0);
    this.#show(this.#goal);
  }

  /** `still`: somebody wants a picture that doesn't move by itself. */
  step(dt: number, still: boolean): void {
    const bolt = this.#bolt;
    if (bolt === null && this.#way >= 1) return;
    const { here, task } = this.#work;
    if (bolt !== null) {
      if (!here || (task !== null && task.bolt !== bolt.spot.id)) this.#left = 0;
      else if (task === null) this.#left -= dt;
      else this.#left = CRANES.stays;
      if (this.#left <= 0) {
        this.#bolt = null;
        this.#go(new Vector3(), this.#goal.to);
      } else this.#goal.to.copy(bolt.at);
    }
    this.#way = still ? 1 : clamp(this.#way + dt / CRANES.seconds, 0, 1);
    const share = soft(this.#way);
    this.#show({ by: this.#from.by.clone().lerp(this.#goal.by, still ? 0 : share), to: this.#from.to.clone().lerp(this.#goal.to, share) });
  }

  #show({ by, to }: { readonly by: Vector3; readonly to: Vector3 }): void {
    const { crane } = this.#rig;
    crane.to.copy(to);
    crane.by.copy(by);
    for (const { aside } of Object.values(this.#work.limbs)) aside.copy(by);
  }
}
