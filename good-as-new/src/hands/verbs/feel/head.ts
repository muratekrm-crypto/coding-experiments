/**
 * Where the head goes while the hands find something out: a little closer to what they feel, and with one ear
 * all the way down to the end of a rod. What one looks at keeps its place in the picture, so the pointer does, too.
 */
import { Ray, Vector2, Vector3 } from 'three';
import type { Player } from '../../../world/camera/player.ts';
import type { Stage } from '../../../world/render/stage.ts';
import { gazed } from '../../craning.ts';
import { Wobble } from '../../ease.ts';
import type { Work } from '../../work.ts';
import type { Verb } from '../verb.ts';

/** Metres somebody bends down who feels something, and the nearest they come. */
const CLOSER = 0.3;
const NEAREST = 0.5;
/** Seconds a wish lasts: hands think 60 times a second, pictures come as they like. */
const FRESH = 0.05;
/** Seconds until they do: whoever only taps stays where they are. And how long they stay down for the next one. */
const PATIENCE = 0.12;
const LINGERS = 0.35;
/** Swings a second of a head: down in a third of a second, and never past it. */
const PACE = 1.5;
/** Whoever pours wants to see it land: no higher in the picture than this share of it, and so far a neck goes back for it. */
const LANDS = 0.36;
const NODS = 0.32;
/** Share of the way down that the shoulders come along. */
const SHOULDERS = 0.6;

export interface Wish {
  /** What is looked at. */
  readonly to: Vector3;
  /** Where the eye would like to be. */
  readonly eye: Vector3;
  /** Radians the head is tilted to its right. */
  readonly tilt?: number;
  /** Whether it is brought down from the upper edge of the picture. The pointer is then no longer over it, see `ray`. */
  readonly nods?: boolean;
}

export class Head implements Verb {
  readonly id = 'head';
  readonly #player: Player;
  readonly #stage: Stage;
  readonly #work: Work;
  readonly #by = [new Wobble(), new Wobble(), new Wobble()] as const;
  readonly #tilt = new Wobble();
  readonly #nod = new Wobble();
  readonly #to = new Vector3();
  /** Where the eye is when nobody bends. */
  readonly #base = new Vector3();
  #wish: Wish | null = null;
  /** The wish it has given in to. */
  #goes: Wish | null = null;
  /** Seconds until nobody wishes it any more. */
  #fresh = 0;
  #waits = 0;
  #stays = 0;
  /** Whether it is this that moves the crane. A head may also lean over for a bolt that hides, and that is somebody else's. */
  #mine = false;

  constructor(player: Player, stage: Stage, work: Work) {
    [this.#player, this.#stage, this.#work] = [player, stage, work];
  }

  /** Nothing is done with a head. */
  grab(): null {
    return null;
  }

  /** Up at once: there is nothing left down there. The crane has let go of it already. */
  leaves(): void {
    this.#wish = this.#goes = null;
    this.#fresh = this.#waits = this.#stays = 0;
    this.#mine = false;
    for (const each of [...this.#by, this.#nod, this.#tilt]) each.value = each.velocity = 0;
  }

  recall(): void {
    this.leaves();
  }

  /** Asked for anew all the time, by whoever has the hands on something. Nobody has to say when it is over. */
  wish(wish: Wish): void {
    this.#wish = wish;
    this.#fresh = FRESH;
  }

  /** The wish of somebody who feels something there. Whoever has a bottle in between wants it no nearer than that. */
  closer(to: Vector3, nearest = NEAREST): Wish {
    const way = to.clone().sub(this.#base);
    return { to, eye: this.#base.clone().addScaledVector(way.clone().normalize(), Math.max(0, Math.min(CLOSER, way.length() - nearest))) };
  }

  /** Radians it is tilted just now. */
  get tilt(): number {
    return this.#tilt.value;
  }

  /** What the pointer is over, as if the head had neither been tilted nor gone back. */
  ray(): Ray {
    const { pointer } = this.#player;
    const middle = pointer.size.clone().multiplyScalar(0.5);
    const at = new Vector2(pointer.at.x, pointer.at.y).sub(middle).rotateAround(new Vector2(), -this.#tilt.value).add(middle);
    const ray = pointer.rayAt(at.x, at.y);
    ray.direction.applyAxisAngle(new Vector3(1, 0, 0).transformDirection(this.#stage.camera.matrixWorld), -this.#nod.value);
    return ray;
  }

  /** Radians the head has to go back until a place is as low as it should be. */
  #over(place: Vector3): number {
    const { camera } = this.#stage;
    const { x, y, z } = place.clone().applyMatrix4(camera.matrixWorldInverse);
    const highest = Math.atan((1 - 2 * LANDS) * Math.tan((camera.fov * Math.PI) / 360));
    return Math.max(0, Math.min(NODS, Math.atan2(y, Math.hypot(x, z)) - highest));
  }

  /** After the verbs that wish something. */
  frame(dt: number): void {
    const { rig } = this.#player;
    const { crane, eye } = rig;
    this.#fresh -= dt;
    if (this.#fresh <= 0) this.#wish = null;
    this.#base.copy(eye).sub(crane.by);
    // Whoever wants no camera moves keeps the head up. The hand shows the same from there.
    const wish = this.#work.here && !rig.settings.cuts ? this.#wish : null;
    this.#waits = wish === null ? 0 : this.#waits + dt;
    // Nobody stays down there with a rod that is no longer at their ear.
    this.#stays = wish !== null && this.#waits > PATIENCE ? (wish.tilt === undefined ? LINGERS : 0) : this.#stays - dt;
    if (wish !== null && this.#waits > PATIENCE) this.#goes = wish;
    else if (this.#stays <= 0) this.#goes = null;
    const by = this.#goes === null ? new Vector3() : this.#goes.eye.clone().sub(this.#base);
    const down = crane.by.lengthSq() > 1e-8;
    if (this.#goes !== null) {
      if (!this.#mine) (['x', 'y', 'z'] as const).forEach((axis, i) => Object.assign(this.#by[i]!, { value: crane.by[axis], velocity: 0 }));
      this.#mine = true;
      if (down) this.#to.lerp(this.#goes.to, 1 - Math.exp(-dt / 0.12));
      else this.#to.copy(this.#goes.to);
    }
    if (this.#mine) {
      (['x', 'y', 'z'] as const).forEach((axis, i) => {
        crane.by[axis] = this.#by[i]!.step(dt, by[axis], PACE, 0.95);
      });
      if (this.#goes === null && crane.by.length() < 4e-4) {
        crane.by.set(0, 0, 0);
        this.#mine = false;
      }
      crane.to.copy(this.#to);
      const turned = gazed(crane.by, crane.to);
      for (const { aside, gaze } of Object.values(this.#work.limbs)) {
        aside.copy(crane.by).multiplyScalar(SHOULDERS);
        gaze.copy(turned);
      }
    }
    this.#nod.step(dt, this.#goes?.nods === true ? this.#over(this.#to) : 0, PACE, 0.95);
    if (Math.abs(this.#nod.value) > 1e-4) {
      this.#stage.camera.rotateX(this.#nod.value);
      this.#stage.camera.updateMatrixWorld();
    }
    this.#tilt.step(dt, this.#goes?.tilt ?? 0, PACE, 0.95);
    if (Math.abs(this.#tilt.value) > 1e-4) {
      this.#stage.camera.rotateZ(-this.#tilt.value);
      this.#stage.camera.updateMatrixWorld();
    }
  }
}
