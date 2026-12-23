/** Goods on shelves: pouring, taking, tidying, and the price tags in front of them. */
import { slotPacking } from '../../data/fitting';
import { products } from '../../data/index';
import type { PackageId, ProductId } from '../../data/types';
import { findSlot, frontOf, type ShopState } from '../../sim/state/shop';
import type { Hit, SoundMap } from '../rules';
import { spotOfBody } from '../places';
import type { Spot } from '../space';
import { rangeOf } from '../takes';

/** How a package sounds when it touches a board. */
export type Touch = 'tin' | 'glass' | 'card' | 'bag';

const TOUCH: Readonly<Record<PackageId, Touch>> = {
  tin: 'tin', flat_tin: 'tin', tall_tin: 'tin', lidded_tin_box: 'tin', canister: 'tin',
  small_jar: 'glass', large_jar: 'glass', glass_bottle: 'glass', soda_bottle: 'glass',
  milk_carton: 'card', small_box: 'card', medium_box: 'card', tall_box: 'card', bar: 'card', egg_box: 'card', card_pack: 'card', cheese_wedge: 'card', wrapped_block: 'card', pot: 'card', tub: 'card', tube: 'card',
  paper_bag: 'bag', pillow_bag: 'bag', sweet_jar_bag: 'bag', squeeze_bottle: 'bag', roll_pack: 'bag',
};

export const touchOf = (product: ProductId): Touch => TOUCH[products.get(product).package];

/** Units that leave the hands each second: quick enough to be a stream, slow enough to count. */
export const POUR_PER_SECOND = 12;
/** A hand that takes several does not make as many sounds. */
const MOST_TAKES = 3;
/** The wheel of a price tag turns once for each step; after a few it is only longer and not richer. */
const MOST_CLICKS = 4;

export function slotSpot(shop: ShopState, slot: string | null): Spot | null {
  const found = slot === null ? null : findSlot(shop, slot);
  if (!found) return null;
  const { x, y, z } = frontOf(found.piece, found.level, found.index);
  return { x, y: y + 0.08, z };
}

const pourRange = (touch: Touch) => rangeOf(`pour_${touch}`);

export const stock: SoundMap = {
  events: {
    'slot.poured'({ slot, product, count, total }, { sim }, ears) {
      const at = slotSpot(sim.state.shop, slot);
      const found = findSlot(sim.state.shop, slot);
      const touch = touchOf(product);
      const sound = `pour_${touch}` as const;
      const isFull = found !== null && total >= slotPacking(found.piece.kind, found.level, product).capacity;
      // One by one, while the key is held, it is a melody that finds its way; all at once it is a run that knows its end.
      const notes = count > 1 ? ears.run(pourRange(touch), count) : [ears.next(`pour ${touch}`, pourRange(touch), isFull)];
      const hits: Hit[] = notes.map((note, i) => ({ sound, at, note, delay: i / POUR_PER_SECOND, gap: 0, db: i % 2 === 0 ? 0 : -1.5 }));
      if (isFull) hits.push({ sound: 'row_full', at, delay: notes.length / POUR_PER_SECOND - 0.03, caption: 'A row is full', weight: 1 });
      return hits;
    },

    'slot.swept': ({ slot, product }, { sim }) => ({ sound: `sweep_${touchOf(product)}`, at: slotSpot(sim.state.shop, slot) }),

    // Those of others are softer, and fall into baskets: people.ts.
    'slot.taken'({ slot, product, count, by }, { sim }) {
      if (by !== 0) return null;
      const at = slotSpot(sim.state.shop, slot);
      return Array.from({ length: Math.min(count, MOST_TAKES) }, (_, i) => ({ sound: `take_${touchOf(product)}` as const, at, delay: i * 0.14, db: -2 * i }));
    },

    'slot.returned'({ slot, product, by }, { sim }, ears) {
      if (by !== 0) return null;
      const touch = touchOf(product);
      return { sound: `pour_${touch}`, at: slotSpot(sim.state.shop, slot), note: ears.next(`return ${touch}`, pourRange(touch)), db: -1 };
    },

    // When the row is pushed from behind while pouring, the pouring is heard already.
    'slot.faced': ({ slot, product, isFull }, { sim }) => (isFull ? null : { sound: `sweep_${touchOf(product)}`, at: slotSpot(sim.state.shop, slot), pitch: 1.5, db: -1.5 }),

    'slots.swapped': ({ a, b }, { sim }) =>
      [a, b].flatMap(({ slot, product }, i) => (product ? [{ sound: `sweep_${touchOf(product)}` as const, at: slotSpot(sim.state.shop, slot), delay: i * 0.22, gap: 0 }] : [])),

    'goods.discarded': ({ by }, { sim }) => ({ sound: 'throw', ...(by !== 0 && { at: spotOfBody(sim.state, by) }) }),

    'price.changed'({ from, to, slot, cause }, { sim }) {
      // At the desk the page itself clicks.
      if (cause !== 'hand' || slot === null) return null;
      const steps = Math.max(1, Math.min(MOST_CLICKS, Math.round(Math.abs(to - from) / 5)));
      return Array.from({ length: steps }, (_, i) => ({ sound: to > from ? ('tag_up' as const) : ('tag_down' as const), at: slotSpot(sim.state.shop, slot), delay: i * 0.055, gap: 0, pitch: (to > from ? 0.7 : -0.7) * i, db: i < steps - 1 ? -4 : 0 }));
    },
  },

  silent: {
    'slot.reserved': 'a note on the plan, no more',
    'slot.filled': 'goods out of nowhere, for tests',
    'price.ruled': 'the desk clicks',
    'costs.changed': 'a letter that lies on the desk',
  },
};
