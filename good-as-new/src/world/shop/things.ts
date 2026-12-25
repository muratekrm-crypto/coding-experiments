/**
 * What one can point at in here and use with a click: lamps, doors, drawers, the radio, and whatever
 * anybody else hangs up. Who builds a telephone writes `things.add({ name: 'telephone', … })`.
 */
import { Box3, Matrix4, Mesh, Ray, Vector3 } from 'three';
import type { BufferGeometry, Object3D } from 'three';

export interface Thing {
  readonly name: string;
  /** Where it is, in the world. Whoever moves it moves this. */
  readonly box: Box3;
  /** Then its box is seen from this, and goes and turns with it. */
  readonly on?: Object3D;
  /** As far as an arm and a step go, unless it says otherwise. */
  readonly reach?: number;
  use(ray: Ray): void;
  /** Not just now, or not from here. */
  ready?(): boolean;
}

const REACH = 2.1;
/** Nothing is harder to hit than something as big as a fist. */
const FIST = 0.07;

/** The box round an object as it is now, never smaller than a fist. */
export function boxOf(object: Object3D, into = new Box3()): Box3 {
  object.updateWorldMatrix(true, true);
  into.setFromObject(object);
  const size = into.getSize(new Vector3());
  return into.expandByVector(new Vector3(...size.toArray().map((one) => Math.max(0.008, (FIST - one) / 2)) as [number, number, number]));
}

/** The same as the object itself sees it, however it stands. */
export function boxIn(object: Object3D): Box3 {
  object.updateWorldMatrix(true, true);
  const [box, back, one] = [new Box3(), object.matrixWorld.clone().invert(), new Box3()];
  object.traverse((part) => {
    if (!(part instanceof Mesh)) return;
    const geometry = part.geometry as BufferGeometry;
    if (geometry.boundingBox === null) geometry.computeBoundingBox();
    box.union(one.copy(geometry.boundingBox!).applyMatrix4(part.matrixWorld).applyMatrix4(back));
  });
  return box;
}

export class Things {
  readonly #all = new Map<string, Thing>();
  readonly #at = new Vector3();
  readonly #back = new Matrix4();
  readonly #seen = new Ray();

  /** Returns the function that takes it away again. */
  add(thing: Thing): () => void {
    this.#all.set(thing.name, thing);
    return () => {
      if (this.#all.get(thing.name) === thing) this.#all.delete(thing.name);
    };
  }

  get(name: string): Thing | undefined {
    return this.#all.get(name);
  }

  /** An arm goes no farther, but a voice does. */
  reaches(name: string, metres: number): void {
    const thing = this.#all.get(name);
    if (thing !== undefined) Object.assign(thing, { reach: metres });
  }

  get names(): readonly string[] {
    return [...this.#all.keys()];
  }

  /** The middle of it, in the world. */
  middle(name: string): Vector3 | null {
    const thing = this.#all.get(name);
    if (thing === undefined) return null;
    const at = thing.box.getCenter(new Vector3());
    return thing.on === undefined ? at : at.applyMatrix4(thing.on.matrixWorld);
  }

  /** What a ray meets first, if one can reach it. */
  under(ray: Ray): Thing | null {
    let [best, near]: [Thing | null, number] = [null, Infinity];
    for (const thing of this.#all.values()) {
      const { box, on, reach = REACH } = thing;
      const seen = on === undefined ? ray : this.#seen.copy(ray).applyMatrix4(this.#back.copy(on.matrixWorld).invert());
      const far = box.containsPoint(seen.origin) ? 0 : seen.intersectBox(box, this.#at)?.distanceTo(seen.origin);
      if (far === undefined || far > reach || far >= near || thing.ready?.() === false) continue;
      [best, near] = [thing, far];
    }
    return best;
  }
}
