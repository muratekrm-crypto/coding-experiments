/**
 * Where a finger meets somebody: a box that leans the way he does. One that stands square in the room, from his
 * shoes to the head he bends over an engine, holds half the bonnet as well, and whoever means that gets him.
 */
import { Box3, Object3D, Vector3 } from 'three';

const UP = new Vector3(0, 1, 0);
/** Metres to each side of the line from his feet to his face, and over that. */
const WIDE = 0.17;
const OVER = 0.2;
/** Metres above the floor. Nobody is spoken to by his shoes. */
const SHOES = 0.3;

export class Outline {
  readonly box = new Box3();
  readonly on = new Object3D();
  readonly #along = new Vector3();

  follow(feet: Vector3, face: Vector3): void {
    const { box, on } = this;
    on.position.set(feet.x, 0, feet.z);
    const along = this.#along.copy(face).sub(on.position);
    const tall = along.length();
    on.quaternion.setFromUnitVectors(UP, along.divideScalar(tall));
    on.updateMatrixWorld();
    box.min.set(-WIDE, SHOES, -WIDE);
    box.max.set(WIDE, tall + OVER, WIDE);
  }
}
