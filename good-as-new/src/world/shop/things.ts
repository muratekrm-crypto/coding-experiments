/**
 * What one can point at in here and use with a click: lamps, doors, drawers, the radio, and whatever
 * anybody else hangs up. Who builds a telephone writes `things.add({ name: 'telephone', … })`.
 */
import { Box3, Vector3 } from 'three';
import type { Object3D, Ray } from 'three';

export interface Thing {
  readonly name: string;
  /** Where it is, in the world. Whoever moves it moves this. */
  readonly box: Box3;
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

export class Things {
  readonly #all = new Map<string, Thing>();
  readonly #at = new Vector3();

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

  get names(): readonly string[] {
    return [...this.#all.keys()];
  }

  /** What a ray meets first, if one can reach it. */
  under(ray: Ray): Thing | null {
    let [best, near]: [Thing | null, number] = [null, Infinity];
    for (const thing of this.#all.values()) {
      const { box, reach = REACH } = thing;
      const far = box.containsPoint(ray.origin) ? 0 : ray.intersectBox(box, this.#at)?.distanceTo(ray.origin);
      if (far === undefined || far > reach || far >= near || thing.ready?.() === false) continue;
      [best, near] = [thing, far];
    }
    return best;
  }
}
