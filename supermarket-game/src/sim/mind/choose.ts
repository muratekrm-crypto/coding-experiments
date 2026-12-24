/** Which one? Compares what stands within a step or two: taste, quality, price, and what caught the eye first. */
import { kinds } from '../../data/kinds';
import { choice } from '../../data/minds';
import { products } from '../../data/index';
import type { GroupId, ProductId } from '../../data/types';
import * as exact from '../../shared/exact';
import { inSightFrom } from '../look/look';
import type { World } from '../look/heights';
import { faceOf, type Shelf } from '../look/shelves';
import type { Body } from '../state/people';
import { fairPriceOf, priceOf } from '../state/prices';
import type { Shopper } from '../state/shoppers';
import { luckOf } from './luck';

export interface Offer {
  product: ProductId;
  /** The slot they would take it from. */
  shelf: Shelf;
  /** Cents on the tag, and the same compared with the fair price. */
  price: number;
  ratio: number;
  /** The higher, the better they like it. */
  liking: number;
}

const QUALITY = { basic: -1, standard: 0, fine: 1 };

/** Height at which one takes things without stretching or bending. */
const HAND = 1.1;

/** What somebody has in mind: the first thing of it that caught their eye, and where; null for no such thing. */
export interface First {
  product: ProductId;
  slot: string;
}

/** Everything of a group that somebody can compare from where they stand, what they like best first. */
export function offersNear(world: World, shopper: Shopper, body: Body, group: GroupId, only: ProductId | null, first: First | null): Offer[] {
  const nearest = new Map<ProductId, { shelf: Shelf; metres: number }>();
  for (const { shelves } of inSightFrom(world, body, body.eye)) {
    for (const shelf of shelves) {
      if (exact.length(shelf.x - body.x, shelf.z - body.z) > choice.within) continue;
      const product = faceOf(world, shelf)?.product;
      if (product === undefined || products.get(product).group !== group || (only !== null && product !== only)) continue;
      // They take it from where they saw it, or from where it is easiest to get at.
      const metres = shelf.place.id === first?.slot ? 0 : exact.length3(shelf.x - body.x, shelf.y - HAND, shelf.z - body.z);
      const known = nearest.get(product);
      if (!known || metres < known.metres) nearest.set(product, { shelf, metres });
    }
  }
  const { state } = world;
  const prices = [...nearest.keys()].map((product) => priceOf(state, product));
  const cheapest = Math.min(...prices);
  const offers = [...nearest].map(([product, { shelf }]): Offer => {
    const price = priceOf(state, product);
    const ratio = price / fairPriceOf(state, product);
    const quality = QUALITY[products.get(product).tier] * -shopper.thrift * choice.quality;
    const saving = Math.max(0, shopper.thrift) * (price / cheapest - 1) * choice.quality;
    const liking =
      choice.taste * luckOf(shopper, `likes ${product}`) + quality - saving - choice.price * 10 * (ratio - 1) + (product === first?.product ? choice.first : 0);
    return { product, shelf, price, ratio, liking };
  });
  return offers.toSorted((a, b) => b.liking - a.liking || (a.product < b.product ? -1 : 1));
}

/** The height at which this body sees best. */
export function bestHeightOf(shopper: Shopper, body: Body): number {
  return body.eye - kinds.get(shopper.kind).looksDown;
}
