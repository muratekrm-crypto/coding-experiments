/**
 * A bolt as a thing with a life of its own: in its hole, spinning out, on the ring of the spanner,
 * in the air, in the dish, and back. What it has begun it finishes alone, so the hand may already
 * be somewhere else.
 */
import { Matrix4, Quaternion, Vector3 } from 'three';
import type { BoltPart, Spot } from './bay.ts';
import { Loose, ballsOf } from './dish.ts';
import type { Dish } from './dish.ts';
import { GONE, GRAVITY, HAND, LAST, SPIN, TURN } from './feel.ts';
import { Wobble, clamp, soft } from './ease.ts';
import type { Side } from './limb.ts';
import { Thread } from './thread.ts';

export type Where = 'hole' | 'rising' | 'ring' | 'loose' | 'entering';

const UP = new Vector3(0, 1, 0);
/** From here on a bolt sits on its seat, and nobody sees whether it is tight. */
const SITS = 0.85;
const one = new Vector3(1, 1, 1);

export class Bolt {
  readonly part: BoltPart;
  readonly thread: Thread;
  where: Where = 'hole';
  /** Radians it has turned in its hole, positive outwards, and metres it stands out. */
  angle = 0;
  drawn = 0;
  readonly loose: Loose;
  /** Degrees its head gives way to somebody who leans on what it holds. */
  gives = 0;
  readonly #twitch = new Wobble();
  /** From 0 to 1: how crooked it hangs in a thread that has gone. */
  readonly #hangs = new Wobble();
  /** From 0 to 1: how far it has run out on its last threads. */
  #last = 0;
  /** How tight it looks. What a hand has just done to it shows a moment later. */
  #looks = 1;
  /** The dish has heard it once. */
  rang = false;
  /** Seconds a hand has something to do with it yet. After that it is a bolt like any other, and whoever draws the car may draw it. */
  awake = 0;
  /** Nobody knows where it is. The next one comes out of a tin. */
  lost = false;
  /** It has missed the dish and is somewhere in the car. */
  astray = false;
  /** Degrees by which the handle has to stand otherwise than over the dish, to get at it there. */
  aside = 0;
  /** The hand that gets down to it there, or null while it doesn't matter which. */
  fetches: Side | null = null;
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

  /** Whether it is where the hands have put it, or has something about it that only they know. */
  get ours(): boolean {
    return (!this.lost || this.astray) && (this.where !== 'hole' || this.awake > 0 || this.gives !== 0 || this.thread.stripped);
  }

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

  /** Middle of a ring that lies on the bare hole, `above` metres over it. */
  rim(above: number, into = new Vector3()): Vector3 {
    return this.ring(above - Math.max(0, this.#sits - this.#thick), into);
  }

  /** How high the ring is when it sits. It is thicker than most heads. */
  get #sits(): number {
    return this.part.sits ?? Math.max(this.part.head / 2, this.#thick);
  }

  /** Half of how thick the ring of its spanner is. It stands on what the head stands on. */
  get #thick(): number {
    return (0.0066 * this.spot.size) / 13 + 0.0004;
  }

  /** Metres it stands off what it holds because it is on its last threads. */
  get #stands(): number {
    if (!this.in && this.where !== 'rising') return 0;
    return this.part.comes === undefined ? LAST.out * this.#last : this.part.comes * this.#out;
  }

  /** The share of its way out it has behind it, by how tight it looks. */
  get #out(): number {
    return clamp(1 - this.#looks / SITS, 0, 1);
  }

  /** Turns it has made on the way there. */
  get #unscrewed(): number {
    return this.part.comes === undefined ? this.#last * LAST.turns : this.#out * (this.part.winds ?? LAST.shown);
  }

  /** Only on its last threads by now: the next pull takes it off. */
  get hangs(): boolean {
    return this.where === 'hole' && !this.thread.stripped && this.thread.turn > 0 && this.thread.turn <= TURN.hangs;
  }

  /** Middle of the ring when the spanner sits on it, `drawn` metres out. */
  ring(drawn: number, into = new Vector3()): Vector3 {
    const { hole } = this.part;
    hole.updateWorldMatrix(true, false);
    return into.set(0, this.#sits + Math.max(drawn, this.#stands), 0).applyMatrix4(hole.matrixWorld);
  }

  rise(seconds: number): void {
    this.where = 'rising';
    this.#time = 0;
    this.#lasts = seconds;
    this.#from = this.angle;
  }

  /** On its way in it turns round and comes out again. Gives the seconds that takes. */
  turnBack(): number {
    const far = this.drawn / this.travel;
    // How long ago it would have set out from the bottom, to be there now.
    const t = (Math.sqrt(0.45 ** 2 + 4 * 0.55 * far) - 0.45) / (2 * 0.55);
    this.where = 'rising';
    this.#time = t * this.#lasts;
    this.#from = this.angle - SPIN.turns * Math.PI * 2 * far;
    this.#grab.left = 0;
    return (1 - t) * this.#lasts;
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
    this.astray = false;
    this.#lay();
    this.where = 'ring';
    this.#leave();
  }

  /** Wherever it lay, it lies there no more. */
  #lay(): void {
    this.aside = 0;
    this.fetches = null;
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

  /** As it was found: in its hole, however tight, or in the dish at `at`. */
  recall(turn: number, stripped: boolean, dish: Dish, at: Vector3 | null): void {
    const { thread, loose } = this;
    dish.things.delete(loose);
    this.awake = 0;
    this.#lay();
    this.astray = false;
    this.lost = at === null;
    Object.assign(thread, { turn, stripped, load: 0 });
    this.seats = TURN.seated;
    [this.angle, this.drawn] = [0, 0];
    this.#grab.left = 0;
    [this.#hangs.value, this.#hangs.velocity] = [stripped ? 1 : 0, 0];
    this.where = turn > 0 ? 'hole' : 'loose';
    this.#last = this.hangs ? 1 : 0;
    this.#looks = turn;
    if (turn > 0 || at === null) return;
    this.lies(dish, at);
  }

  /** In the dish at `at`, seen from its middle, and as if it had lain there for long. */
  lies(dish: Dish, at: Vector3): void {
    const { loose } = this;
    this.lost = this.astray = false;
    this.#lay();
    loose.put(at, new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), Math.PI / 2));
    loose.velocity.set(0, 0, 0);
    loose.spin.set(0, 0, 0);
    this.rang = true;
    dish.things.add(loose);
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
    this.thread.turn = this.#looks = this.seats;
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
    const { object, hole } = this.part;
    this.awake = Math.max(0, this.awake - dt);
    // The car draws those that sit in it by itself.
    if ((this.lost && !this.astray) || (this.part.comes !== undefined && !this.ours)) return;
    if (!this.in) {
      this.part.curl.visible = false;
      [this.#hangs.value, this.#hangs.velocity] = [0, 0];
    }
    if (this.where === 'loose') {
      this.loose.matrix(new Matrix4()).decompose(object.position, object.quaternion, new Vector3());
      object.position.add(base);
      return;
    }
    if (this.where === 'ring') {
      object.quaternion.copy(ring.turned);
      object.position.set(0, -(this.part.sits ?? this.part.head / 2), 0).applyQuaternion(ring.turned).add(ring.at);
      this.#arrive(dt);
      return;
    }
    hole.updateWorldMatrix(true, false);
    const twitch = this.#twitch.step(dt, this.gives, 11, 0.2) * (Math.PI / 180);
    const gone = this.where === 'hole' && this.thread.stripped;
    const hangs = this.#hangs.step(dt, gone ? 1 : 0, 5, 0.45);
    // On its way out it goes on from there. In between it has turned by halves, which nobody sees on six sides.
    if (this.where !== 'rising') this.#last = clamp(this.#last + (this.hangs ? dt : -dt) / LAST.long, 0, 1);
    else if (this.drawn >= this.#stands) this.#last = 0;
    if (this.where === 'hole') this.#looks += (this.thread.turn - this.#looks) * (1 - Math.exp(-dt / LAST.shows));
    this.part.curl.visible = gone;
    this.part.curl.scale.setScalar(clamp(hangs, 0.01, 1));
    const turned = new Quaternion().setFromAxisAngle(UP, this.angle + twitch + this.#unscrewed * Math.PI * 2)
      .premultiply(new Quaternion().slerp(this.part.crooked, Math.max(hangs, this.#last * LAST.crooked)));
    new Matrix4().compose(new Vector3(0, Math.max(this.drawn, this.#stands) + GONE.out * hangs, 0), turned, one)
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
