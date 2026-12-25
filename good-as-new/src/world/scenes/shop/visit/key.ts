/**
 * The last thing there is to see: a key that has been in a trouser pocket for fifty years. Whoever pulls the shutter
 * down has their face to a chain, so one's eyes go along with him from the moment he sets out.
 */
import type { ActId } from '../../../../content/story/acts.ts';
import type { Shop } from '../../shop.ts';
import type { Other } from './other.ts';

const KEY: ReadonlySet<ActId> = new Set(['sabri.gives key', 'sabri.hangs key', 'sabri.takes down key']);

export class Key {
  readonly #shop: Shop;
  readonly #other: Other;
  #seen = false;

  constructor(shop: Shop, other: Other) {
    [this.#shop, this.#other] = [shop, other];
  }

  step(): void {
    const does = this.#other.does('sabri');
    if (does === null || !KEY.has(does)) this.#seen = false;
    // Nobody has their head turned while they hang on a chain.
    else if (!this.#seen && !this.#shop.chain.held) {
      this.#seen = true;
      this.#other.glance.brings(this.#other.face('sabri'));
    }
  }
}
