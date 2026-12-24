/**
 * A bolt as a thing with a life of its own: in its hole, spinning out, on the ring of the spanner,
 * in the air, in the dish, and back. What it has begun it finishes alone, so the hand may already
 * be somewhere else.
 */
import { Matrix4, Quaternion, Vector3 } from 'three';
import type { BoltPart, Spot } from './bay.ts';
import { Loose, ballsOf } from './dish.ts';
import type { Dish } from './dish.ts';
import { GRAVITY, HAND, SPIN, TURN } from './feel.ts';
import { clamp, soft } from './ease.ts';
import { Thread } from './thread.ts';

export type Where = 'hole' | 'rising' | 'ring' | 'loose' | 'entering';

const UP = new Vector3(0, 1, 0);
const one = new Vector3(1, 1, 1);

export class Bolt {
  readonly part: BoltPart;
  readonly thread: Thread;
  where: Where = 'hole';
  /** Radians it has turned in its hole, positive outwards, and metres it stands out. */
  angle = 0;
  drawn = 0;
  readonly loose: Loose;
  /** The dish has heard it once. */
  rang = false;
  #time = 0;
  #lasts = 1;
  #from = 0;
  /** What is left between where it was picked up and where the ring holds it. */
  readonly #grab = { at: new Vector3(), turned: new Quaternion(), left: 0 };

  constructor(part: BoltPart) {
    this.part = part;
    this.thread = new Thread({ size: part.spot.size, seized: part.spot.seized ?? false, tired: part.spot.tired ?? false }, TURN.right);
    this.loose = new Loose(ballsOf(part.wide * 0.93, part.head, part.long, part.thick));
  }

  get spot(): Spot {
    return this.part.spot;
  }

  /** How tight it will be when it has run in: finger tight, or more if a line runs it down. */
  seats: number = TURN.seated;

  /** In its hole or on its way in. */
  get in(): boolean {
    return this.where === 'hole' || this.where === 'entering';
  }

  /** Metres it has to come out before it is free. */
  get travel(): number {
    return Math.max(0.011, this.part.long + 0.002);
  }

  get at(): Vector3 {
    return this.part.object.position;
  }

  /** The way out of the hole, in the world. */
  out(into = new Vector3()): Vector3 {
    this.part.hole.updateWorldMatrix(true, false);
    return into.copy(UP).transformDirection(this.part.hole.matrixWorld);
  }

  /** Middle of the ring when the spanner sits on it, `drawn` metres out. */
  ring(drawn: number, into = new Vector3()): Vector3 {
    const { hole, head, spot } = this.part;
    hole.updateWorldMatrix(true, false);
    // The ring is thicker than most heads and stands on what the head stands on.
    return into.set(0, Math.max(head / 2, (0.0066 * spot.size) / 13 + 0.0004) + drawn, 0).applyMatrix4(hole.matrixWorld);
  }

  rise(seconds: number): void {
    this.where = 'rising';
    this.#time = 0;
    this.#lasts = seconds;
    this.#from = this.angle;
  }

  enter(seconds: number): void {
    this.where = 'entering';
    this.seats = TURN.seated;
    this.#leave();
    this.#time = 0;
    this.#lasts = seconds;
    this.#from = this.angle;
    this.drawn = this.travel;
  }

  /** The ring has it. */
  take(dish: Dish): void {
    dish.things.delete(this.loose);
    this.where = 'ring';
    this.#leave();
  }

  /** From where it is seen now it goes over to where it belongs, in a few frames. */
  #leave(): void {
    const { object } = this.part;
    this.#grab.at.copy(object.position);
    this.#grab.turned.copy(object.quaternion);
    this.#grab.left = 1;
  }

  /** Off it goes, in an arc of plain gravity that ends at `to`. */
  toss(dish: Dish, base: Vector3, to: Vector3, over: number, spin: Vector3): number {
    const { object } = this.part;
    const { loose } = this;
    this.where = 'loose';
    this.rang = false;
    loose.put(object.position.clone().sub(base), object.quaternion);
    const from = loose.at;
    const top = Math.max(from.y, to.y) + over;
    const up = Math.sqrt(2 * GRAVITY * (top - from.y));
    const time = up / GRAVITY + Math.sqrt((2 * (top - to.y)) / GRAVITY);
    loose.velocity.set((to.x - from.x) / time, up, (to.z - from.z) / time);
    loose.spin.copy(spin);
    dish.things.add(loose);
    return time;
  }

  /** One frame of what it does alone. Says when it is all the way out or in. */
  step(dt: number): 'out' | 'seated' | null {
    if (this.where !== 'rising' && this.where !== 'entering') return null;
    this.#time += dt;
    const t = clamp(this.#time / this.#lasts, 0, 1);
    const turns = SPIN.turns * Math.PI * 2;
    if (this.where === 'rising') {
      // Stiff at first, then the thread is clean and it flies.
      const far = 0.45 * t + 0.55 * t * t;
      this.angle = this.#from + turns * far;
      this.drawn = this.travel * far;
      if (t < 1) return null;
      return 'out';
    }
    const far = 1 - (1 - t) ** 1.5;
    this.angle = this.#from - turns * far;
    this.drawn = this.travel * (1 - far);
    if (t < 1) return null;
    this.where = 'hole';
    this.drawn = 0;
    this.thread.turn = this.seats;
    this.thread.stripped = false;
    this.thread.load = 0;
    return 'seated';
  }

  /** How far the hand goes along with it. */
  get rides(): number {
    return Math.min(this.drawn, HAND.rides);
  }

  /** To and fro, once for every turn it makes on its way in or out. From -1 to 1. */
  get waggle(): number {
    return Math.sin((this.drawn / this.travel) * SPIN.turns * Math.PI * 2);
  }

  /** How fast it leaves its hole, in metres a second, at the end of `rise`. */
  get pop(): number {
    return (this.travel * 1.55) / this.#lasts;
  }

  /** Puts what one sees where it is. `ring` is the frame of the spanner's ring, +y out. */
  place(dt: number, ring: { at: Vector3; turned: Quaternion }, base: Vector3): void {
    const { object, hole, head } = this.part;
    if (this.where === 'loose') {
      this.loose.matrix(new Matrix4()).decompose(object.position, object.quaternion, new Vector3());
      object.position.add(base);
      return;
    }
    if (this.where === 'ring') {
      object.quaternion.copy(ring.turned);
      object.position.set(0, -head / 2, 0).applyQuaternion(ring.turned).add(ring.at);
      this.#arrive(dt);
      return;
    }
    hole.updateWorldMatrix(true, false);
    new Matrix4().compose(new Vector3(0, this.drawn, 0), new Quaternion().setFromAxisAngle(UP, this.angle), one)
      .premultiply(hole.matrixWorld).decompose(object.position, object.quaternion, new Vector3());
    if (this.where === 'entering') this.#arrive(dt);
  }

  #arrive(dt: number): void {
    const { object } = this.part;
    const grab = this.#grab;
    if (grab.left <= 0) return;
    grab.left = Math.max(0, grab.left - dt / (this.travel > HAND.rides ? 0.13 : 0.09));
    const share = soft(grab.left);
    object.position.lerp(grab.at, share);
    object.quaternion.slerp(grab.turned, share);
  }
}
