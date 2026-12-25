/** Every hose, pipe and cable of a car: where it runs, found when somebody first reaches for it. */
import { Matrix4 } from 'three';
import type { SlotId } from '../../../sim/index.ts';
import type { CarModels } from '../../../world/car/view.ts';
import { placesOf } from '../metal.ts';
import type { Verbs } from '../verbs.ts';
import { Line } from './hose.ts';

export class Lines {
  readonly #known = new Map<SlotId, Line>();
  readonly #verbs: Verbs;
  /** What the car was made of and where it stood when they were found. */
  #models: CarModels | null = null;
  readonly #root = new Matrix4();
  #places: readonly Matrix4[] = [];

  constructor(verbs: Verbs) {
    this.#verbs = verbs;
  }

  of(slot: SlotId): Line {
    const { models, view: { root: { matrixWorld: root } } } = this.#verbs;
    const { bay } = models;
    if (this.#models !== models) this.#places = placesOf(bay);
    if (this.#models !== models || !this.#root.equals(root)) {
      this.#models = models;
      this.#root.copy(root);
      this.#known.clear();
    }
    let line = this.#known.get(slot);
    if (line === undefined) {
      const i = bay.pack.nodes.findIndex(({ name, mesh }) => name === `slot:${slot}` && mesh !== null);
      if (i < 0) throw new Error(`The part '${slot}' has no shape of its own`);
      line = new Line(bay.geometry(bay.pack.nodes[i]!.mesh!), new Matrix4().multiplyMatrices(this.#root, this.#places[i]!));
      this.#known.set(slot, line);
    }
    return line;
  }
}
