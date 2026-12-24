/**
 * When Sabri holds up his slate. Nobody is told what is wrong with the car or where to look, only
 * how a hand gets there, and only somebody who has stood still for a good while.
 */
import type { Bindings } from '../input/bindings.ts';
import type { Ui } from '../ui/index.ts';
import type { OneBolt } from '../world/scenes/onebolt.ts';

/** Seconds before each of them. The first is for somebody who is still looking round. */
const PATIENCE = { lean: 12, leave: 30, pull: 1.6 } as const;

export class Slate {
  readonly #hints: Ui['hints'];
  readonly #bindings: Bindings;
  /** Seconds at this place without having done anything. */
  #idle = 0;
  #at: string | null = null;

  constructor(hints: Ui['hints'], bindings: Bindings) {
    this.#hints = hints;
    this.#bindings = bindings;
  }

  /** Once a frame while somebody plays. */
  step(dt: number, { player, hands }: OneBolt): void {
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
    if (at === null) hints.wait({ name: 'lean', keys: [...this.#bindings.keys('act')] }, PATIENCE.lean);
    else if (this.#idle > PATIENCE.leave) hints.wait({ name: 'leave', keys: [...this.#bindings.keys('dock.leave')].slice(0, 1) }, 0.1);

    // The ring sits on a bolt, the button is down, and nothing is pulled.
    const { task, load } = hands.work;
    if (task?.phase === 'swing') hints.did('pull');
    else if (task?.phase === 'on' && gestures.busy && Math.abs(load) < 0.25) hints.wait({ name: 'pull', keys: [...this.#bindings.keys('act')], gesture: 'pull' }, PATIENCE.pull);
    else hints.never('pull');
  }
}
