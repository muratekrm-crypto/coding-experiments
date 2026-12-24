/**
 * What throws a shadow in the place of something finer. A shadow map can't show more than its own
 * pixels, so an engine of 160,000 triangles may send a copy of 25,000 to the lamp and nobody sees it.
 */
import { BufferGeometry, Mesh } from 'three';
import type { Material } from 'three';
import type { QualityName } from './quality.ts';

/** Metres a copy may be off and still throw the shadow: about a pixel of the lamp's map at arm's length. */
const OFF: Readonly<Record<QualityName, number>> = { low: 0.006, medium: 0.004, high: 0.003 };

/** Hangs on the mesh it stands in for. `Stage.join` gives it the casting layers, and only those. */
export class Thrower extends Mesh {
  /** The coarsest shape that is no more than that many metres off. */
  readonly #shape: (off: number) => BufferGeometry;
  #off = 0;
  /** Since the stage last looked. */
  changed = false;

  constructor(shape: (off: number) => BufferGeometry, material: Material) {
    super(shape(0), material);
    this.#shape = shape;
    this.layers.mask = 0;
    this.raycast = () => {}; // It isn't there. The mesh it hangs on is.
  }

  /** Takes what will do at this quality. */
  suit(quality: QualityName): void {
    if (this.#off === OFF[quality]) return;
    this.#off = OFF[quality];
    this.renew();
  }

  /** After something was taken away from what it stands in for. */
  renew(): void {
    this.geometry = this.#shape(this.#off);
    this.changed = true;
  }
}
