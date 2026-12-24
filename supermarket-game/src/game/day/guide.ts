/**
 * The first days show the way without a word: what is next glows for a moment every few seconds, until it is done. Dot
 * has left a note about it for those who read.
 */
import { products } from '../../data/index';
import type { ProductId } from '../../data/types';
import { called, notes } from '../../data/text/dot.slice';
import { servedAt } from '../../sim/state/tills';
import { wasLastGuest } from '../../sim/systems/arrivals';
import { areHandsFree, carriedBy } from '../../sim/systems/cartons';
import type { WorldState } from '../../sim/types';

export type NoteName = keyof typeof notes;

export interface Next {
  /** Glows. */
  thing: { carton: number } | { slot: string } | { door: 'shop_door' | 'stairs_door' } | { piece: number } | { glasses: true } | null;
  note: NoteName | null;
  /** The goods the note is about. */
  about?: ProductId;
}

/** The note in words. */
export function wordsOf({ note, about }: Next): string | null {
  return note && notes[note].replace('{goods}', about === undefined ? '' : (called[about] ?? products.get(about).name));
}

const NOTHING: Next = { thing: null, note: null };
/** Days for which Dot leaves notes. */
export const TAUGHT = 2;

export interface Seen {
  /** A first carton was poured out onto a shelf this morning, to the last of it. */
  hasEmptied: boolean;
  /** Somebody has paid here before. */
  hasServed: boolean;
  /** Where the sheet is: the till has not printed yet, it hangs there, or it was read. */
  sheet: 'none' | 'ready' | 'torn';
  /** The till that prints. */
  till: number | null;
  /** Somebody has looked through the opera glasses, in this shop or in another one. */
  knowsGlasses: boolean;
  /** They have come down again for the first time, a moment ago. */
  hasJustLooked: boolean;
}

export function whatIsNext(state: WorldState, seen: Seen, emptySlot: () => string | null): Next {
  const { clock: { day, phase }, shop, orders, tills } = state;
  if (day > TAUGHT && phase === 'open') return whatWasSeen(state, seen);
  if (day > TAUGHT) return phase === 'evening' && seen.sheet === 'ready' && seen.till !== null ? { thing: { piece: seen.till }, note: null } : NOTHING;
  if (phase === 'morning') {
    if (day > 1) return NOTHING;
    if (seen.hasEmptied) return { thing: { door: 'shop_door' }, note: 'sign' };
    if (carriedBy(state, 0)) {
      const slot = emptySlot();
      return { thing: slot === null ? null : { slot }, note: 'shelf' };
    }
    const outside = Object.values(shop.cartons).filter(({ at }) => at.where === 'pavement');
    const highest = outside.toSorted((a, b) => heightOf(b.at) - heightOf(a.at) || b.id - a.id)[0];
    // Somebody has taken all of them in and not opened one: then it is the sign.
    return highest ? { thing: { carton: highest.id }, note: 'cartons' } : { thing: { door: 'shop_door' }, note: 'sign' };
  }
  if (phase === 'open' && day === 1 && !seen.hasServed) {
    // The very first one waits, and nobody has said where one stands for that.
    const alone = Object.values(tills).find((till) => till.operator === null && servedAt(till));
    if (alone) return { thing: { piece: alone.id }, note: 'serve' };
  }
  if (phase === 'open') {
    if (wasLastGuest(state)) return { thing: { door: 'shop_door' }, note: 'last' };
    return !seen.knowsGlasses && isTimeToLook(state) ? { thing: { glasses: true }, note: 'glasses' } : whatWasSeen(state, seen);
  }
  if (phase !== 'evening' || seen.sheet === 'none') return NOTHING;
  if (seen.sheet === 'ready') return { thing: seen.till === null ? null : { piece: seen.till }, note: 'till' };
  if (orders.underway.length === 0) return { thing: { door: 'stairs_door' }, note: 'order' };
  return { thing: { door: 'stairs_door' }, note: 'bed' };
}

/** What the first look through the glasses has shown, if there is something to say about it. */
function whatWasSeen(state: WorldState, { hasJustLooked }: Seen): Next {
  const about = hasJustLooked ? whatNobodySaw(state) : null;
  return about === null ? NOTHING : { thing: null, note: 'unseen', about };
}

/** Sales after which one may look up from the counter. */
const SALES = 2;

/** A quiet moment: nobody wants anything, the hands are free, and somebody is among the shelves whom one can watch. */
function isTimeToLook({ stats, tills, player: { hands }, shoppers, bodies }: WorldState): boolean {
  const buyers = stats.days.reduce((sum, day) => sum + day.buyers, stats.today.buyers);
  if (buyers < SALES || !areHandsFree(hands) || Object.values(tills).some(({ visits }) => visits.length > 0)) return false;
  const inside = Object.values(shoppers).filter(({ id }) => bodies[id]?.role === 'shopper');
  return inside.some(({ doing }) => doing !== 'leaves') && !inside.some(({ doing }) => doing === 'queues' || doing === 'pays');
}

/** People who must have been here before one may say that nobody looks at something. */
const ENOUGH = 3;

/** Goods that stand on a shelf and that nobody has looked at today, however many have been here: the lowest ones first. */
function whatNobodySaw({ shop, stats: { today } }: WorldState): ProductId | null {
  if (today.visitors < ENOUGH) return null;
  for (let level = 0; level < 8; level++) {
    for (const { slots } of Object.values(shop.furniture)) {
      const unseen = slots[level]?.find(({ product, count }) => product !== null && count > 0 && !today.products[product]?.looks);
      if (unseen) return unseen.product;
    }
  }
  return null;
}

const heightOf = (at: { y?: number } | object): number => ('y' in at ? (at.y ?? 0) : 0);

/** Seconds of glow, and from one to the next. */
const GLOWS = 0.55;
const ROUND = 2.2;
/** Only a while after the last thing that was done: who knows what to do is left in peace. */
const WAITS = 1.6;
export const isGlowing = (seconds: number): boolean => seconds > WAITS && (seconds - WAITS) % ROUND < GLOWS;
