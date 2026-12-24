/** The two number plates of whichever car is in, and the number on the tin plate under its bonnet. They come from the press anew with every car. */
import { Mesh } from 'three';
import type { BufferGeometry, Matrix4 } from 'three';
import type { Model } from '../../../hands/model.ts';
import { numberParts, plateParts } from '../../car/plate.ts';
import { mergeStill } from '../../render/merge.ts';
import type { Stage } from '../../render/stage.ts';

/** Where they sit on a body, which has plates without a word on them there. */
export const PLATE_NODES = ['slot:plate_front', 'slot:plate_rear'] as const;
const NUMBER = 'type_plate_number';

export interface Words {
  readonly plate: string;
  /** Six digits. */
  readonly number: string;
}

export class Plates {
  readonly #stage: Stage;
  readonly #press: Model;
  readonly #spots: readonly Matrix4[];
  readonly #tin: Matrix4;
  readonly #mesh: Mesh<BufferGeometry>;
  #words: Words;

  /** `body` and `bay` are posed as they stand in the shop. */
  constructor(stage: Stage, press: Model, body: Model, bay: Model, words: Words) {
    this.#stage = stage;
    this.#press = press;
    this.#spots = PLATE_NODES.map((name) => body.node(name).matrixWorld.clone());
    this.#tin = bay.node(NUMBER).matrixWorld.clone();
    this.#words = words;
    this.#mesh = new Mesh<BufferGeometry>(this.#set(), stage.materials.set({ still: true }));
    this.#mesh.name = 'plates';
    stage.join(this.#mesh, { still: true, mirrored: true });
  }

  #set(): BufferGeometry {
    const { plate, number } = this.#words;
    const shape = (name: string): BufferGeometry => this.#press.geometry(name);
    return mergeStill([...this.#spots.flatMap((at) => plateParts(shape, plate, at)), ...numberParts(shape, number, this.#tin)], this.#stage.book);
  }

  get words(): Words {
    return this.#words;
  }

  set words(words: Words) {
    if (words.plate === this.#words.plate && words.number === this.#words.number) return;
    this.#words = words;
    this.#mesh.geometry.dispose();
    this.#mesh.geometry = this.#set();
  }
}
