/** A cloth under a hand that rubs on it: it goes along where the hand is, stays where it isn't, and in between it throws folds. */
import { Vector3 } from 'three';
import type { BufferAttribute, Mesh } from 'three';
import { soft } from './ease.ts';

/** Metres round the hand that go along, the middle of which goes all the way. */
const [REACH, PALM] = [0.125, 0.025];
/** Metres from one fold to the next. */
const WAVE = 0.03;

interface Pulled {
  readonly index: number;
  readonly at: Vector3;
  readonly normal: Vector3;
  /** Off the hand, along the cloth. */
  readonly off: Vector3;
  /** Share of the way it goes along, and by how much less a metre further out. */
  readonly much: number;
  readonly less: number;
}

export class Rag {
  readonly #position: BufferAttribute;
  readonly #normal: BufferAttribute;
  readonly #pulled: Pulled[] = [];
  readonly #cloth: Mesh;

  /** `hand` is where it is taken hold of, in the world. */
  constructor(cloth: Mesh, hand: Vector3) {
    this.#cloth = cloth;
    [this.#position, this.#normal] = ['position', 'normal'].map((name) => cloth.geometry.getAttribute(name) as BufferAttribute) as [BufferAttribute, BufferAttribute];
    const middle = cloth.worldToLocal(hand.clone());
    for (let index = 0; index < this.#position.count; index++) {
      const at = new Vector3().fromBufferAttribute(this.#position, index);
      const off = at.clone().sub(middle).setY(0);
      const far = off.length();
      if (far >= REACH) continue;
      const out = Math.max(0, (far - PALM) / (REACH - PALM));
      this.#pulled.push({ index, at, normal: new Vector3().fromBufferAttribute(this.#normal, index), off: off.normalize(), much: 1 - soft(out), less: (6 * out * (1 - out)) / (REACH - PALM) });
    }
  }

  /** From where it lay the hand has gone `along`, in the world, and `up`. */
  drag(along: Vector3, up: number): void {
    const local = along.clone().setY(0).applyQuaternion(this.#cloth.quaternion.clone().invert());
    const far = local.length();
    const way = far > 0 ? local.clone().divideScalar(far) : local;
    const [at, normal] = [new Vector3(), new Vector3()];
    for (const one of this.#pulled) {
      // What is pushed together has to go somewhere: up, in folds across the way it is pushed.
      const tight = Math.max(0, far * one.less * one.off.dot(way));
      const high = (WAVE / Math.PI) * Math.sqrt(tight) * 0.6;
      const turn = (one.at.dot(way) * Math.PI * 2) / WAVE;
      at.copy(one.at).addScaledVector(local, one.much);
      at.y += up * one.much + high * (0.5 + 0.5 * Math.sin(turn));
      normal.copy(one.normal).addScaledVector(way, -high * Math.PI * Math.cos(turn) / WAVE).normalize();
      this.#position.setXYZ(one.index, at.x, at.y, at.z);
      this.#normal.setXYZ(one.index, normal.x, normal.y, normal.z);
    }
    this.#position.needsUpdate = this.#normal.needsUpdate = true;
  }

  /** As it lay before. */
  rest(): void {
    for (const { index, at, normal } of this.#pulled) {
      this.#position.setXYZ(index, at.x, at.y, at.z);
      this.#normal.setXYZ(index, normal.x, normal.y, normal.z);
    }
    this.#position.needsUpdate = this.#normal.needsUpdate = true;
  }
}
