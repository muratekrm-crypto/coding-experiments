/** The trolley with the cloth on it. It stands beside whoever works, and gets there while nobody looks. */
import { Box3, Frustum, Matrix4, Object3D, Sphere, Vector3 } from 'three';
import type { Camera } from 'three';
import type { Ground } from './ground.ts';
import type { Room } from './room.ts';
import { boxIn } from './things.ts';

/** Metres from the floor to the cloth on it. */
const HIGH = 0.792;
/** Metres from its middle, half way up, to everything of it and on it. */
const ROUND = 0.75;

export class Trolley {
  readonly #object: Object3D;
  readonly #box: Box3;
  readonly #ground: Ground;
  readonly #camera: Camera;
  readonly #now = new Matrix4();

  constructor(room: Room, ground: Ground, camera: Camera) {
    this.#object = room.small.find('trolley');
    [this.#ground, this.#camera] = [ground, camera];
    room.moves(this.#object);
    this.#box = boxIn(this.#object);
    this.#object.updateMatrix();
    this.#put(this.#object.matrix.clone());
  }

  /** Something that stands on it, seen from the middle of its top. */
  onTop(at: Vector3): Vector3 {
    return at.setY(at.y + HIGH).applyMatrix4(this.#now);
  }

  /** On the floor there, as soon as nobody sees it go or come. `atOnce` for what was like that before anybody looked. */
  at(place: Matrix4, atOnce = false): void {
    if (place.equals(this.#now) || !(atOnce || (this.#hidden(this.#now) && this.#hidden(place)))) return;
    this.#put(place);
  }

  #hidden(place: Matrix4): boolean {
    const { projectionMatrix, matrixWorldInverse } = this.#camera;
    const seen = new Frustum().setFromProjectionMatrix(projectionMatrix.clone().multiply(matrixWorldInverse));
    return !seen.intersectsSphere(new Sphere(new Vector3(0, 0.5, 0).applyMatrix4(place), ROUND));
  }

  #put(place: Matrix4): void {
    this.#now.copy(place);
    place.decompose(this.#object.position, this.#object.quaternion, this.#object.scale);
    this.#object.updateMatrixWorld(true);
    const { min, max } = this.#box;
    const middle = new Vector3((min.x + max.x) / 2, 0, (min.z + max.z) / 2).applyMatrix4(place);
    const { elements: m } = place;
    this.#ground.gate('trolley', { solids: [{ kind: 'box', at: [middle.x, middle.z], size: [max.x - min.x, max.z - min.z], turn: Math.atan2(m[8]!, m[0]!), from: 0, to: max.y }] });
  }
}
