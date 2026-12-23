/** What a player could buy or take on this evening, at what price, and whether it would be of use. */
import { lightWords } from '../../src/data/attention';
import { economy } from '../../src/data/economy';
import { furniture, lines, products, rooms } from '../../src/data/index';
import { darkestCorner } from '../../src/sim/look/report';
import { shelvesOf } from '../../src/sim/look/shelves';
import { statsOf } from '../../src/sim/state/stats';
import { priceOfFurniture, whyNotThisRoom } from '../../src/sim/systems/shop';
import type { World } from './body';

export interface Offer {
  what: string;
  /** Cents. */
  cents: number;
  /** What it is good for now, or null: it can be bought, and nothing would be better for it. */
  use: string | null;
  /** In so many days; 0 is now. */
  days: number;
}

/** Slots for each product: with fewer, goods have no place of their own. */
const SLOTS_LEAST = 1.6;
/** People in a day from which on 48 square metres are too few: docs/balance.md. */
export const CROWDED = 38;
/** Cartons on the floor that are in the way, and flat ones a day that are worth a cage. */
const LYING = 6;
export const FLAT = 5;
/** The design looks this many days ahead. */
export const AHEAD = 2;

/**
 * Everything on sale, one entry for each line, each room and each kind of furniture. Of use is: a line, for its goods; a
 * shelf, if the goods have fewer places than they need (counted once, however many kinds of shelves there are); a rack
 * if cartons lie about; a cage if many are flattened; a lamp for a dark corner; a sales room if the shop is crowded,
 * once as well, the cheapest.
 */
export function offersOf(world: World): Offer[] {
  const { state } = world;
  const { day } = state.clock;
  const all = shelvesOf(world).all.filter(({ kind }) => furniture.get(kind).storage === 'shelf');
  const ours = products.all.filter(({ line, storage }) => storage === 'shelf' && state.orders.open.includes(line));
  const lying = Object.values(state.shop.cartons).filter(({ at }) => at.where === 'floor').length;
  const visitors = statsOf(state, day)?.visitors ?? 0;
  const corner = darkestCorner(world);
  const owned = new Set<string>(Object.values(state.shop.furniture).map(({ kind }) => kind));

  const uses = {
    shelf: all.length < ours.length * SLOTS_LEAST ? `${ours.length} products on ${all.length} places` : null,
    rack: lying > LYING ? `${lying} cartons lie on the floor` : null,
    cage: ![...owned].some((kind) => furniture.get(kind as never).cards) && Object.values(state.orders.last).reduce((sum, cartons) => sum + cartons, 0) >= FLAT ? 'saves the way to the kerb' : null,
    lamp: corner && corner.light < lightWords.dark ? 'a dark corner' : null,
  };

  const taken = lines.all.filter(({ id }) => !state.orders.open.includes(id));
  const offers: Offer[] = taken.flatMap(({ id, name, fee, from }) => {
    const days = state.orders.offered.includes(id) ? 0 : from === null ? Infinity : from - day;
    const goods = products.all.filter(({ line }) => line === id).length;
    return days <= AHEAD ? [{ what: name, cents: fee, use: goods > 0 ? `${goods} new products` : null, days: Math.max(0, days) }] : [];
  });
  const open = rooms.all.flatMap(({ id, name, use }) => { const cents = economy.roomCents[id]; return cents && whyNotThisRoom(state, id) === null ? [{ name, use, cents }] : []; });
  const [next] = open.filter(({ use }) => use === 'sales').toSorted((a, b) => a.cents - b.cents);
  for (const room of open) offers.push({ what: room.name, cents: room.cents, use: room === next && visitors >= CROWDED ? `${visitors} people in a day` : null, days: 0 });
  const isUsed = new Set<string>();
  // The end of an aisle is no shelf of its own.
  const kinds = furniture.all.filter(({ id }) => id !== 'aisle_end').flatMap((spec) => { const cents = priceOfFurniture(spec.id); return cents === null ? [] : [{ spec, cents }]; });
  for (const { spec, cents } of kinds.toSorted((a, b) => a.cents - b.cents)) {
    const role = spec.lamp ? 'lamp' : spec.cards ? 'cage' : spec.levels?.some(({ cartons }) => cartons) ? 'rack' : spec.storage === 'shelf' ? 'shelf' : null;
    // The cheapest one that helps: three kinds of shelves are not three things to look forward to.
    const use = role && !isUsed.has(role) ? uses[role] : null;
    if (role) isUsed.add(role);
    offers.push({ what: spec.name, cents, use, days: 0 });
  }
  return offers;
}
