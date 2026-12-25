/**
 * The chain that the shutter goes up on. A hand takes hold of it and pulls down, again and again, and
 * three metres of tin go up by a bit more than the hand has come down. Pushed the other way it lets it
 * down again. A click is one good pull.
 */
import { Vector3 } from 'three';
import type { Object3D } from 'three';
import type { Foley } from '../../audio/foley.ts';
import type { Gestures } from '../../input/gestures/gestures.ts';
import { Spring, clamp } from '../camera/motion.ts';
import type { Press } from '../../input/gestures/types.ts';
import type { Room } from './room.ts';
import { boxOf } from './things.ts';

/** Share of the whole way for each metre of the hand, and for a click. */
const GEAR = 0.52;
const CLICK = 0.24;
/** As far up as anybody pulls it: the last slats stay in the guides. */
export const UP = 0.96;
/** From one link to the next. */
const LINK = 0.06;
const DOWN = new Vector3(0, -1, 0);
/** Where the noise comes from. */
const DRUM = [-0.2, 2.6, 4.9] as const;

export class Chain {
  /** Somebody has hold of it. */
  held = false;
  readonly #room: Room;
  readonly #foley: Foley;
  readonly #links: Object3D;
  readonly #hangs: number;
  /** Where it hangs. The model turns round the middle of the shop, like the shutter it belongs to. */
  readonly #at: Vector3;
  /** The tin is heavy: it follows the hand and runs on a little. */
  readonly #share = new Spring(0, 0.55);
  #goal = 0;
  #way = 1;

  constructor(room: Room, foley: Foley) {
    this.#room = room;
    this.#foley = foley;
    this.#links = room.building.find('shutter-chain');
    this.#hangs = this.#links.position.y;
    this.#at = boxOf(this.#links).getCenter(new Vector3());
  }

  /** `under`: whether a press is meant for it. */
  listen(gestures: Gestures, under: (press: Press) => boolean): void {
    let before = 0;
    const hold = (on: boolean) => (): void => {
      this.held = on;
      before = 0;
    };
    gestures.on('pull', {
      grab: (press) => (under(press) ? { at: this.#at.clone().setY(press.ray.origin.y), axis: DOWN } : null),
      begin: hold(true),
      move: ({ along }) => {
        this.pull((along - before) * GEAR);
        before = along;
      },
      end: hold(false), cancel: hold(false),
    });
    gestures.on('click', { grab: (press) => (under(press) ? {} : null), end: () => this.once() });
  }

  /** One good pull, up as long as there is something left of the way, and then down again. */
  once(): void {
    if (this.#goal >= UP) this.#way = -1;
    else if (this.#goal <= 0) this.#way = 1;
    this.pull(this.#way * CLICK);
  }

  pull(share: number): void {
    this.#goal = clamp(this.#goal + share, 0, UP);
  }

  /** Where it is going, 0 to `UP`. */
  get goal(): number {
    return this.#goal;
  }

  /** As it was when the game was saved. */
  set(share: number): void {
    this.#goal = clamp(share, 0, UP);
    this.#share.set(this.#goal);
    this.#room.open = this.#goal;
  }

  step(dt: number): void {
    const { shutter } = this.#foley;
    const before = this.#share.value;
    if (before === this.#goal && this.#share.velocity === 0) return;
    this.#share.step(dt, this.#goal);
    const speed = Math.abs(this.#share.velocity);
    if (Math.abs(this.#share.value - this.#goal) < 0.002 && speed < 0.02) {
      this.#share.set(this.#goal);
      if (this.#goal === 0) shutter.land(0.3, [DRUM[0], 0.05, DRUM[2]]);
      else if (this.#goal === UP) shutter.stop(0.3, DRUM);
    } else shutter.move(this.#share.value, DRUM);
    this.#room.open = this.#share.value;
    const run = (this.#share.value / GEAR) / LINK;
    this.#links.position.y = this.#hangs - (run - Math.floor(run)) * LINK;
  }
}
