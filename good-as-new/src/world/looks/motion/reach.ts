/** An arm that goes somewhere: what a hand holds ends up at a place, and the elbow follows. */
import { Quaternion, Vector3 } from 'three';
import type { Object3D } from 'three';
import type { Model } from '../../render/model.ts';

const place = (object: Object3D) => object.getWorldPosition(new Vector3());
const turned = (object: Object3D) => object.getWorldQuaternion(new Quaternion());

/** Turns a bone so that its world rotation becomes `turn`, whatever it hangs on. */
function face(bone: Object3D, turn: Quaternion): void {
  bone.quaternion.copy(turned(bone.parent as Object3D).invert().multiply(turn));
  bone.updateWorldMatrix(false, true);
}

export class Reach {
  readonly #bones: readonly [Object3D, Object3D, Object3D];
  readonly #held: Object3D;
  readonly #home: Object3D;
  readonly #model: Model;
  readonly #rest: Quaternion[] = [];
  /** Where the thing sits in the hand, and how it is turned there. */
  readonly #at: Vector3;
  readonly #turn: Quaternion;
  /** World position for the thing in the hand. */
  readonly goal = new Vector3();

  /** `held` hangs on the hand of `side`. */
  constructor(model: Model, side: 'l' | 'r', held: string) {
    this.#model = model;
    this.#bones = [model.find(`bone:arm_${side}`), model.find(`bone:fore_${side}`), model.find(`bone:hand_${side}`)];
    this.#held = model.find(held);
    this.#home = this.#held.parent as Object3D;
    this.#at = this.#held.position.clone();
    this.#turn = this.#held.quaternion.clone();
  }

  /** Takes back what `bend` did, so that the poses start from a clean arm. */
  relax(): void {
    this.#rest.splice(0).forEach((turn, i) => (this.#bones[i] as Object3D).quaternion.copy(turn));
  }

  /** `much` 0 leaves the arm where the poses put it, 1 brings the held thing to the goal. */
  bend(much: number): void {
    if (much <= 0) return;
    const [arm, fore, hand] = this.#bones;
    this.#rest.push(...this.#bones.map(({ quaternion }) => quaternion.clone()));
    this.#model.updateWorldMatrix(true, true);
    const upright = turned(hand);
    const [shoulder, elbow, wrist] = [place(arm), place(fore), place(hand)];
    // The hand keeps the turn it has, so what it holds doesn't spill. On its way it is lifted a little.
    const grip = this.#at.clone().applyQuaternion(upright);
    const target = this.goal.clone().sub(grip).sub(wrist).multiplyScalar(much).add(wrist);
    target.y += 0.07 * Math.sin(Math.PI * much);

    const [upper, lower] = [elbow.distanceTo(shoulder), wrist.distanceTo(elbow)];
    const way = target.clone().sub(shoulder);
    const far = Math.min(way.length(), (upper + lower) * 0.995);
    way.normalize();
    const along = (upper * upper - lower * lower + far * far) / (2 * far);
    const out = elbow.clone().sub(shoulder);
    out.addScaledVector(way, -out.dot(way)).normalize();
    const bent = shoulder.clone().addScaledVector(way, along).addScaledVector(out, Math.sqrt(Math.max(0, upper * upper - along * along)));

    const swing = (bone: Object3D, from: Vector3, to: Vector3) =>
      face(bone, new Quaternion().setFromUnitVectors(from.normalize(), to.normalize()).multiply(turned(bone)));
    swing(arm, elbow.sub(shoulder), bent.clone().sub(shoulder));
    swing(fore, place(hand).sub(place(fore)), target.sub(bent));
    face(hand, upright);
  }

  /** Lets go of the thing: it stays where it is while the hand goes on. */
  release(): void {
    this.#model.attach(this.#held);
  }

  /** Has it in hand again, as before. */
  take(): void {
    this.#home.add(this.#held);
    this.#held.position.copy(this.#at);
    this.#held.quaternion.copy(this.#turn);
  }
}
