/** The two number plates of whichever car is in. They come from the press anew with every car. */
import { Mesh } from 'three';
import type { BufferGeometry, Matrix4 } from 'three';
import type { Model } from '../../../hands/model.ts';
import { plateParts } from '../../car/plate.ts';
import { mergeStill } from '../../render/merge.ts';
import type { Stage } from '../../render/stage.ts';

/** Where they sit on a body, which has plates without a word on them there. */
export const PLATE_NODES = ['slot:plate_front', 'slot:plate_rear'] as const;

export class Plates {
  readonly #stage: Stage;
  readonly #press: Model;
  readonly #spots: readonly Matrix4[];
  readonly #mesh: Mesh<BufferGeometry>;
  #words = '';

  /** `body` is posed as it stands in the shop. */
  constructor(stage: Stage, press: Model, body: Model) {
    this.#stage = stage;
    this.#press = press;
    this.#spots = PLATE_NODES.map((name) => body.node(name).matrixWorld.clone());
    this.#mesh = new Mesh<BufferGeometry>(this.#set('91 KL 407'), stage.materials.set({ still: true }));
    this.#mesh.name = 'plates';
    stage.join(this.#mesh, { still: true, mirrored: true });
  }

  #set(words: string): BufferGeometry {
    this.#words = words;
    return mergeStill(this.#spots.flatMap((at) => plateParts((name) => this.#press.geometry(name), words, at)), this.#stage.book);
  }

  get words(): string {
    return this.#words;
  }

  set words(words: string) {
    if (words === this.#words) return;
    this.#mesh.geometry.dispose();
    this.#mesh.geometry = this.#set(words);
  }
}
