/**
 * The letters on the two number plates of a car, pressed anew when another one gets its body.
 *
 * The model of a Keklik brings its plates with a number on them, the same one for everybody. So nobody sees
 * two, `bare` lays a sheet without a word on it in their place before any car is made.
 */
import { Mesh } from 'three';
import type { BufferGeometry } from 'three';
import { plateParts } from '../../car/plate.ts';
import type { CarView } from '../../car/view.ts';
import { mergeStill } from '../../render/merge.ts';
import type { Mould } from '../../render/model.ts';
import type { Pack } from '../../render/pack.ts';
import type { Stage } from '../../render/stage.ts';

const WHERE = ['plate_front', 'plate_rear'] as const;
const NODES: ReadonlySet<string> = new Set(WHERE.map((slot) => `slot:${slot}`));

/** The same body, and nothing is written on its plates. */
export function bare(body: Pack, press: Pack): Pack {
  const sheet = press.meshes[press.nodes.find(({ name }) => name === 'sheet')!.mesh!]!;
  return {
    ...body, meshes: [...body.meshes, sheet],
    nodes: body.nodes.map((node) => (NODES.has(node.name) ? { ...node, mesh: body.meshes.length } : node)),
  };
}

export class Plates {
  readonly #stage: Stage;
  readonly #press: Mould;
  readonly #meshes: readonly Mesh<BufferGeometry>[];
  #words = '';

  constructor(stage: Stage, press: Mould, view: CarView) {
    this.#stage = stage;
    this.#press = press;
    const material = stage.materials.set();
    this.#meshes = WHERE.map((slot) => {
      const mesh = new Mesh<BufferGeometry>(undefined, material);
      mesh.name = `letters:${slot}`;
      view.part(slot)?.add(mesh);
      return mesh;
    });
  }

  set words(words: string) {
    if (words === this.#words) return;
    this.#words = words;
    const shape = (name: string): BufferGeometry => this.#press.geometry(this.#press.pack.nodes.find((one) => one.name === name)!.mesh!);
    // The sheet is there already, and gets as dirty as the rest of the body.
    const [, ...letters] = plateParts(shape, words);
    const geometry = mergeStill(letters, this.#stage.book);
    for (const mesh of this.#meshes) {
      mesh.geometry.dispose();
      mesh.geometry = geometry;
    }
  }
}
