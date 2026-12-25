/**
 * Somebody's own notes about their car, in a small book on the wing. They say once that it is there, and then they
 * look the other way. Nobody hands it to you: it lies there, and one can take it, turn it to the light, and put it back.
 */
import { Box3, Vector3 } from 'three';
import { page } from '../../../../content/words/notes.ts';
import { notes } from '../../../../sim/people/notes.ts';
import type { Visit } from '../../../../sim/index.ts';
import type { Cast } from '../../cast.ts';
import type { Shop } from '../../shop.ts';
import type { Papers } from './papers.ts';

/** Metres: it is small, and nobody has to hit it with a needle. */
const SIZE = new Vector3(0.2, 0.1, 0.2);

export class Book {
  readonly #shop: Shop;
  readonly #papers: Papers;
  readonly #box = new Box3();
  readonly #takeDown: () => void;

  /** `takes`: you have it in your hand. */
  constructor(shop: Shop, papers: Papers, takes: () => void) {
    [this.#shop, this.#papers] = [shop, papers];
    this.#takeDown = shop.things.add({ name: 'notebook', box: this.#box, ready: () => !this.#box.isEmpty(), use: takes });
  }

  /** It is wherever they have put it down. */
  step(visit: Visit | null): void {
    const cast = this.#shop.part('cast') as Cast | undefined;
    const things = visit === null ? undefined : cast?.troupe.all.get(visit.who)?.person.things;
    const at = things?.where('notebook') === 'left' ? things.at('notebook') : null;
    if (at === null || at === undefined) this.#box.makeEmpty();
    else this.#box.setFromCenterAndSize(at, SIZE);
  }

  /** What stands in it, or null if they have never written anything down. */
  open({ id, who }: Visit): { readonly back: Promise<void>; close(): void } | null {
    const lines = page(notes(this.#shop.game.state, id), who);
    return lines.length === 0 ? null : this.#papers.theirs({ lines });
  }

  stop(): void {
    this.#takeDown();
  }
}
