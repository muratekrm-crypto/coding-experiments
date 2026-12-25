/** Goods on shelves: pouring, taking, tidying, and the price tags in front of them. */
import { slotPacking } from '../../data/fitting';
import { products } from '../../data/index';
import type { PackageId, ProductId } from '../../data/types';
import { notchesOf } from '../../render/goods/notches';
import { LANDS, POURS, REACHES, SWAP, SWEEP, TAKE, TAKE_APART } from '../../render/goods/pace';
import { sizeOf, wholeAt } from '../../render/goods/rows';
import { createStream } from '../../render/goods/stream';
import { isAimedAt } from '../../game/player';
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

/** A hand that takes several does not make as many sounds. */
const MOST_TAKES = 3;

export function slotSpot(shop: ShopState, slot: string | null): Spot | null {
  const found = slot === null ? null : findSlot(shop, slot);
  if (!found) return null;
  const { x, y, z } = frontOf(found.piece, found.level, found.index);
  return { x, y: y + 0.08, z };
}

/** Of a tray that is tipped one hears so many units; the rest is one rush. */
const MOST_NOTES = 14;
/** Seconds after its last unit until a row is felt to be full. */
const THUMPS = 0.015;

const stream = createStream();
/** Counts the units of the player's streams, there and back. After a pause a new one begins, and with every carton. */
function createCounter(): (event: { tick: number; carton: number }) => number {
  const last = { tick: -10, carton: -1, count: 0 };
  return ({ tick, carton }) => {
    const goesOn = carton === last.carton && tick >= last.tick && tick - last.tick <= 3;
    Object.assign(last, { tick, carton, count: goesOn ? last.count + 1 : 0 });
    return last.count;
  };
}
const there = createCounter();
const back = createCounter();
/** Going back the melody falls, over so many notes. */
const FALLS = 12;

const pourRange = (touch: Touch) => rangeOf(`pour_${touch}`);

export const stock: SoundMap = {
  events: {
    // Each tin clicks when it is seen to touch the board: src/render/goods/pace.ts.
    'slot.poured'(event, { sim }, ears) {
      const { slot, product, count, places, total, by } = event;
      const startOf = stream.poured(event);
      const at = slotSpot(sim.state.shop, slot);
      const found = findSlot(sim.state.shop, slot);
      const packing = found && slotPacking(found.piece.kind, found.level, product);
      if (!packing) return null;
      const touch = touchOf(product);
      const sound = `pour_${touch}` as const;
      const hits: Hit[] = [];
      // What lay in the carton is touched when the button goes down; after that the stream speaks for itself.
      if (by === 0 && there(event) === 0) hits.push({ sound: `take_${touch}`, at, db: -5 });
      const whole = places.map((_, i) => wholeAt(packing, places, total, i));
      const isFull = whole.at(-1) === 'slot';
      // One by one, while the key is held, it is a melody that finds its way; all at once it is a run that knows its end.
      const heard = Math.min(count, MOST_NOTES);
      const notes = count > 1 ? ears.run(pourRange(touch), heard) : [ears.next(`pour ${touch}`, pourRange(touch), isFull)];
      notes.forEach((note, k) => {
        const i = heard === count ? k : Math.round((k * (count - 1)) / (heard - 1));
        hits.push({ sound, at, note, delay: POURS + startOf(i), gap: 0, db: k % 2 === 0 ? 0 : -1.5 });
      });
      const size = sizeOf(packing);
      whole.forEach((what, i) => {
        if (what === null || (count > 1 && what === 'row' && i < places.length - 1)) return;
        const isSlot = what === 'slot';
        hits.push({
          sound: 'row_full', at, delay: POURS + startOf(i) + THUMPS, pitch: isSlot ? -4 : 2 - 2 * size, db: isSlot ? 1 : -5 + 3 * size, gap: 0,
          // Whoever poured has felt it, and sees the shelf.
          ...(isSlot && by !== 0 && { caption: 'The place is full', weight: 1 }),
        });
      });
      return hits;
    },

    'slot.swept'(event, { sim }, ears) {
      const { slot, product, count, total, by } = event;
      if (total === 0) stream.cleared(event);
      const touch = touchOf(product);
      const at = slotSpot(sim.state.shop, slot);
      const lands = REACHES + TAKE;
      if (count > 1) {
        // All of it slides off the board, and the tray gets heavy.
        return [{ sound: `take_${touch}`, at, db: -3 }, { sound: `sweep_${touch}`, at, delay: REACHES }, { sound: 'carton_put', delay: REACHES + SWEEP + TAKE - 0.05, pitch: 4, db: -7 }];
      }
      const n = by === 0 ? back(event) : 0;
      const note = ears.run(pourRange(touch), FALLS)[FALLS - 1 - (n % FALLS)];
      const hits: Hit[] = [{ sound: `pour_${touch}`, delay: lands, note, gap: 0, db: n % 2 === 0 ? -2 : -3.5 }];
      if (n === 0) hits.push({ sound: `take_${touch}`, at, db: -3 });
      return hits;
    },

    // Those of others are softer, and fall into baskets: people.ts.
    'slot.taken'({ slot, product, count, by }, { sim }) {
      if (by !== 0) return null;
      const at = slotSpot(sim.state.shop, slot);
      const touch = touchOf(product);
      // The fingers are heard before what they take.
      return [{ sound: `touch_${touch}`, at, db: -9 }, ...Array.from({ length: Math.min(count, MOST_TAKES) }, (_, i) => ({ sound: `take_${touch}` as const, at, delay: REACHES + i * TAKE_APART, db: -2 * i }))];
    },

    'slot.returned'({ slot, product, by }, { sim }, ears) {
      if (by !== 0) return null;
      const touch = touchOf(product);
      const at = slotSpot(sim.state.shop, slot);
      return [{ sound: `touch_${touch}`, at, db: -9 }, { sound: `pour_${touch}`, at, note: ears.next(`return ${touch}`, pourRange(touch)), delay: LANDS, db: -1 }];
    },

    // When the row is pushed from behind while pouring, the pouring is heard already.
    'slot.faced'(event, { sim }) {
      stream.faced(event);
      const { slot, product, isFull } = event;
      return isFull ? null : { sound: `sweep_${touchOf(product)}`, at: slotSpot(sim.state.shop, slot), pitch: 1.5, db: -1.5 };
    },

    // What stood in the first slot leaves first, and is in the second one now.
    'slots.swapped': ({ a, b, tick }, { sim }) => {
      stream.cleared({ slot: b.slot, tick });
      return [b, a].flatMap(({ slot, product }) => (product ? [{ product, at: slotSpot(sim.state.shop, slot) }] : []))
        .map(({ product, at }, i) => ({ sound: `sweep_${touchOf(product)}` as const, at, delay: i * SWAP, gap: 0 }));
    },

    // A card is put up, or taken away.
    'slot.reserved': ({ slot }, ctx) => (isAimedAt(ctx, slot) ? { sound: 'touch_card', at: slotSpot(ctx.sim.state.shop, slot), db: -3 } : null),

    'goods.discarded': ({ by }, { sim }) => ({ sound: 'throw', ...(by !== 0 && { at: spotOfBody(sim.state, by) }) }),

    'price.changed'({ from, to, slot, cause }, { sim }) {
      // At the desk the page itself clicks.
      if (cause !== 'hand' || slot === null) return null;
      const { count, isQuarter } = notchesOf(from, to);
      const [sound, way] = to > from ? (['tag_up', 1] as const) : (['tag_down', -1] as const);
      const at = slotSpot(sim.state.shop, slot);
      // A quarter is a heavier leaf. Each tag that falls is heard, the last one best.
      return Array.from({ length: count }, (_, i) => ({ sound, at, delay: i * 0.055, gap: 0, pitch: (isQuarter ? -3 : 0) + 0.7 * way * i, db: (isQuarter ? 1.5 : 0) + (i < count - 1 ? -4 : 0) }));
    },
  },

  silent: {
    'slot.filled': 'goods out of nowhere, for tests',
    'price.ruled': 'the desk clicks',
    'costs.changed': 'a letter that lies on the desk',
  },
};
