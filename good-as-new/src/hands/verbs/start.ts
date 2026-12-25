/** Making an engine work: two fingers on the accelerator cable, right beside what one listens to. What wakes it is in `seat.ts`. */
import type { Vector3 } from 'three';
import type { SlotId } from '../../sim/index.ts';
import { OnCable } from './feel/cable.ts';
import { Setting } from './tune.ts';
import type { Sets } from './tune.ts';

/** How much of the pedal two fingers give at most: nobody lets an engine scream beside their own ear. */
const FINGERS = 0.45;

export class Revving extends Setting {
  readonly id = 'rev';

  protected job(slot: SlotId, at: Vector3): Sets | null {
    const { work, rules } = this.verbs;
    if (slot !== this.ask.run.spec.engine.throttle) return null;
    const { wheel } = rules.car.live;
    let was: typeof wheel.wish | null = null;
    return new OnCable(work, this.lines.of(slot), at, {
      slot, from: 0, springs: true,
      set: (share) => {
        was ??= wheel.wish;
        // The foot in the car goes off the pedal: now it is the hand's turn.
        this.ask.controls({ throttle: FINGERS * share ** 1.4 });
      },
      done: () => {
        this.ask.controls({ throttle: 0 });
        if (was === 'idle') this.ask.wish('idle');
        work.note('revved', slot);
      },
    });
  }

  override recall(): void {
    super.recall();
    const { wheel, controls, road } = this.verbs.rules.car.live;
    if (road === null && wheel.wish === 'nothing' && controls.throttle > 0) this.ask.controls({ throttle: 0 });
  }
}
