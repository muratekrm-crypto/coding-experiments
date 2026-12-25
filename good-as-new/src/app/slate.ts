/**
 * When Sabri holds up his slate. Nobody is told what is wrong with the car or where to look, only
 * how a hand gets there, and only somebody who has stood still for a good while.
 */
import type { Bindings } from '../input/bindings.ts';
import type { Ui } from '../ui/index.ts';
import type { Scene } from './scene.ts';

/** Seconds before each of them. The first is for somebody who is still looking round. */
const PATIENCE = { lean: 12, walk: 9, leave: 30, pull: 1.6 } as const;

export class Slate {
  readonly #hints: Ui['hints'];
  readonly #bindings: Bindings;
  /** Seconds at this place without having done anything. */
  #idle = 0;
  #at: string | null = null;
  /** Metres walked, when somebody last looked and in all. */
  #walked = 0;
  #way = 0;

  constructor(hints: Ui['hints'], bindings: Bindings) {
    this.#hints = hints;
    this.#bindings = bindings;
  }

  /** Once a frame while somebody plays. */
  step(dt: number, { player, pull }: Scene): void {
    const { rig, gestures } = player;
    const at = rig.dock?.id ?? null;
    const hints = this.#hints;
    if (at !== this.#at) {
      if (at !== null) hints.did('lean');
      else if (this.#at !== null) hints.did('leave');
      hints.never('leave');
      this.#at = at;
      this.#idle = 0;
    }
    this.#idle = gestures.busy || rig.way !== null ? 0 : this.#idle + dt;
    if (at === null) this.#stands(player);
    else if (this.#idle > PATIENCE.leave) hints.wait({ name: 'leave', keys: [...this.#bindings.keys('dock.leave')].slice(0, 1) }, 0.1);

    // The ring sits on a bolt, the button is down, and nothing is pulled.
    if (pull === 'pulls') hints.did('pull');
    else if (pull === 'waits') hints.wait({ name: 'pull', keys: [...this.#bindings.keys('act')], gesture: 'pull' }, PATIENCE.pull);
    else hints.never('pull');
  }

  /** On one's feet: there is something to lean over, or one has to go there first. */
  #stands({ docks, rig: { walker: { walked } } }: Scene['player']): void {
    if (walked !== this.#walked) this.#idle = 0;
    this.#way += Math.max(0, walked - this.#walked);
    this.#walked = walked;
    if (this.#way > 1) this.#hints.did('walk');
    if (docks.length > 0) this.#hints.wait({ name: 'lean', keys: [...this.#bindings.keys('act')] }, PATIENCE.lean);
    else if (this.#idle > PATIENCE.walk) this.#hints.wait({ name: 'walk', keys: [...this.#bindings.keys('walk.forward')].slice(0, 1) }, 0.1);
  }
}
