/**
 * What an old man does when somebody stands about in his shop and doesn't know what to do: he looks
 * at the car, looks at them, and turns a key in the air. No pose of the pack can do that, so the
 * hand is brought up by its bones, on top of whatever the poses do.
 */
import { Quaternion, Vector3 } from 'three';
import type { Object3D } from 'three';
import { Reach } from '../../looks/motion/reach.ts';
import type { Model } from '../../render/model.ts';

/** Where the first knuckle comes to: out towards the car, beside him, where the back of the shop sees it against the tiles. */
const AIR = [1.45, 1.0, 0.35] as const;
const ALONG = new Vector3(0, 1, 0);
const ACROSS = new Vector3(1, 0, 0);
/** Radians each finger is bent more than it is on the knee: a fist round something flat, with the thumb on it. */
const FINGERS: readonly (readonly [name: string, bent: number])[] = [
  ['index1', 1.05], ['index2', 1.1], ['index3', 0.5], ['middle1', 1.2], ['middle2', 1.2], ['middle3', 0.6],
  ['ring1', 1.3], ['ring2', 1.2], ['ring3', 0.6], ['little1', 1.3], ['little2', 1.2], ['little3', 0.6],
];

type Part = 'hand' | 'key' | 'head' | 'nod';

export class Sign {
  readonly #reach: Reach;
  readonly #hand: Object3D;
  readonly #head: Object3D;
  readonly #fingers: readonly (readonly [Object3D, number])[];
  /** `hand` 0 on the knee and 1 in the air, `key`, `head` (towards the car) and `nod` (down) in radians. */
  readonly #going: Record<Part, { from: number; to: number; since: number; over: number; now: number }>;
  readonly #before = new Map<Object3D, Quaternion>();
  #step = 0;

  constructor(model: Model) {
    this.#reach = new Reach(model, 'l', 'bone:index1_l');
    this.#reach.goal.set(...AIR);
    [this.#hand, this.#head] = [model.find('bone:hand_l'), model.find('bone:head')];
    this.#fingers = FINGERS.map(([name, bent]) => [model.find(`bone:${name}_l`), bent]);
    const still = () => ({ from: 0, to: 0, since: 0, over: 1, now: 0 });
    this.#going = { hand: still(), key: still(), head: still(), nod: still() };
  }

  cue(part: Part, to: number, over: number): void {
    const way = this.#going[part];
    Object.assign(way, { from: way.now, to, since: this.#step, over });
  }

  /** Before the poses: they start from bones that nobody has touched. */
  relax(): void {
    for (const [bone, turn] of this.#before) bone.quaternion.copy(turn);
    this.#before.clear();
    this.#reach.relax();
  }

  /** After the poses, once for every new one. */
  pose(step: number): void {
    this.#step = step;
    for (const way of Object.values(this.#going)) {
      const t = Math.min(1, (step - way.since) / way.over);
      way.now = way.from + (way.to - way.from) * t * t * (3 - 2 * t);
    }
    const { hand, key, head, nod } = this.#going;
    if (hand.now > 0.001) {
      this.#reach.bend(hand.now);
      for (const [bone, bent] of this.#fingers) this.#turn(bone, ACROSS, bent * Math.min(1, hand.now * 1.6));
      this.#turn(this.#hand, ALONG, key.now);
    }
    if (Math.abs(head.now) > 0.001) this.#turn(this.#head, ALONG, head.now);
    if (Math.abs(nod.now) > 0.001) this.#turn(this.#head, ACROSS, nod.now);
  }

  #turn(bone: Object3D, axis: Vector3, angle: number): void {
    if (!this.#before.has(bone)) this.#before.set(bone, bone.quaternion.clone());
    bone.quaternion.multiply(new Quaternion().setFromAxisAngle(axis, angle));
  }
}
