/** Nobody puts a finger on anything that runs. The hand sets out for it, thinks better of it, and is back. */
import { Vector3 } from 'three';
import type { Hands } from '../../../hands/hands.ts';
import type { Goal, Job } from '../../../hands/job.ts';
import type { Player } from '../../camera/player.ts';

export class Wary implements Job {
  readonly #hands: Hands;
  readonly #from: () => Vector3;
  #time = 0;
  #back = false;

  /** `from`: where it is that the hand stays away from. */
  constructor(hands: Hands, from: () => Vector3) {
    [this.#hands, this.#from] = [hands, from];
  }

  leave(): void {}

  step(dt: number, into: Goal): boolean {
    const { belting, work } = this.#hands;
    this.#time += dt;
    const at = this.#from().add(new Vector3(0, 0.045, -0.01));
    if (!this.#back && (work.there(0.02) || this.#time > 0.3)) {
      this.#back = true;
      this.#time = 0;
    }
    if (this.#back) at.add(new Vector3(-0.05, 0.075, -0.07));
    belting.touch(at, into);
    into.where = this.#back ? 'back off' : 'near';
    into.pointing = this.#back ? 0.2 : 0.9;
    into.closed = this.#back ? 0.75 : 1;
    return !this.#back || this.#time < 0.32;
  }
}

/** Before anybody else is asked about the belt. `runs`: it does. `tut`: what an old man says to that. */
export function beWary(hands: Hands, player: Player, runs: () => boolean, tut: () => void): void {
  const { belting } = hands;
  const { free } = belting;
  const near = (press: Parameters<typeof free>[0]): boolean => runs() && belting.on && belting.meant(press) === 'belt' && free(press);
  belting.free = (press) => !near(press) && free(press);
  player.gestures.on('pull', {
    grab: (press) => {
      if (press.mode !== 'hand' || !near(press)) return null;
      hands.work.start(new Wary(hands, () => belting.spot));
      tut();
      return { at: belting.spot };
    },
  });
}
