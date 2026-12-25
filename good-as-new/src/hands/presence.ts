/**
 * When there are hands to be seen at all. They belong to the eye: on its way in they come up from
 * below the picture once it is nearly there, and hang on it until it has arrived. On its way out
 * they sink before anybody could see that there is nobody behind them.
 */
import { Euler, Matrix4, Quaternion, Vector3 } from 'three';
import { aimAt } from '../world/camera/docks.ts';
import { nearAngle } from '../world/camera/motion.ts';
import type { Rig } from '../world/camera/rig.ts';
import { AHEAD, RIGHT, STAND, whereverIStand } from './stand.ts';
import { clamp } from './ease.ts';

/** Share of the way in on which there is nothing yet, and of the way out after which there is nothing any more. */
const LATE = 0.6;
export const EARLY = 0.2;
/** Seconds they take to come up. */
const RISES = 0.35;
/** Metres below their place where they begin, at rest, and where they go from wherever they were. */
const BELOW = 0.3;
export const SINKS = 0.8;
/** From this share of the way on they let go of the eye, and seconds in which they take hold of it or let go. */
const LANDS = 0.86;
const HOLDS = 0.12;

const [DOWN, HOME] = [new Vector3(), new Vector3()];
const LOOK = { yaw: 0, pitch: 0 };
const turned = (yaw: number, pitch: number) => new Quaternion().setFromEuler(new Euler(pitch, yaw, 0, 'YXZ'));
const ONE = new Vector3(1, 1, 1);
const BACK = new Quaternion();
whereverIStand(() => {
  DOWN.copy(AHEAD).cross(RIGHT).normalize();
  HOME.set(...STAND.at);
  Object.assign(LOOK, aimAt(STAND.at, STAND.to));
  BACK.copy(turned(LOOK.yaw, LOOK.pitch)).invert();
});

export class Presence {
  /** They are out of their pockets. */
  shown = false;
  /** What this does to everything that belongs to an arm. */
  readonly moved = new Matrix4();
  #here = false;
  /** Metres they are too low, where that began, and seconds since then. */
  #low = BELOW;
  #from = BELOW;
  #time = 0;
  /** How much they go with the eye instead of staying where the work is: 0 to 1. */
  #hangs = 1;

  /** Away at once, as for another game. */
  hide(): void {
    this.shown = false;
    this.#low = this.#from = BELOW;
    this.#time = 0;
    this.#hangs = 1;
  }

  /** Right after the eye. `here`: it is where these hands work, or on its way there. */
  frame(dt: number, rig: Rig, here: boolean): void {
    const { way } = rig;
    if (here !== this.#here) {
      this.#here = here;
      this.#from = this.#low;
      this.#time = 0;
    }
    if (here) {
      this.shown ||= way === null || way >= LATE;
      if (!this.shown) return;
      this.#time += dt;
      this.#low = this.#from * (1 - clamp(this.#time / RISES, 0, 1)) ** 3;
    } else {
      const gone = way === null ? 1 : clamp(way / EARLY, 0, 1);
      if (gone === 1) return this.hide();
      this.#low = this.#from + SINKS * gone ** 1.5;
    }
    const hangs = here && (way === null || way > LANDS) ? 0 : 1;
    this.#hangs += clamp(hangs - this.#hangs, -dt / HOLDS, dt / HOLDS);

    const share = this.#hangs;
    const at = HOME.clone().addScaledVector(rig.eye.clone().sub(HOME), share);
    const turn = turned(LOOK.yaw + nearAngle(rig.yaw - LOOK.yaw, 0) * share, LOOK.pitch + (rig.pitch - LOOK.pitch) * share).multiply(BACK);
    this.moved.compose(at, turn, ONE).multiply(new Matrix4().setPosition(DOWN.clone().multiplyScalar(this.#low).sub(HOME)));
  }
}
