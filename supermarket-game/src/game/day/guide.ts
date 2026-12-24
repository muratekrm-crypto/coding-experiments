/**
 * The first days show the way without a word: what is next glows for a moment every few seconds, until it is done. Dot
 * has left a note about it for those who read.
 */
import type { notes } from '../../data/text/dot.slice';
import { servedAt } from '../../sim/state/tills';
import { carriedBy } from '../../sim/systems/cartons';
import type { WorldState } from '../../sim/types';

export type NoteName = keyof typeof notes;

export interface Next {
  /** Glows. */
  thing: { carton: number } | { slot: string } | { door: 'shop_door' | 'stairs_door' } | { piece: number } | null;
  note: NoteName | null;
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
}

export function whatIsNext(state: WorldState, seen: Seen, emptySlot: () => string | null): Next {
  const { clock: { day, phase }, shop, orders, tills } = state;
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
    return alone ? { thing: { piece: alone.id }, note: 'serve' } : NOTHING;
  }
  if (phase !== 'evening' || seen.sheet === 'none') return NOTHING;
  if (seen.sheet === 'ready') return { thing: seen.till === null ? null : { piece: seen.till }, note: 'till' };
  if (orders.underway.length === 0) return { thing: { door: 'stairs_door' }, note: 'order' };
  return { thing: { door: 'stairs_door' }, note: 'bed' };
}

const heightOf = (at: { y?: number } | object): number => ('y' in at ? (at.y ?? 0) : 0);

/** Seconds of glow, and from one to the next. */
const GLOWS = 0.55;
const ROUND = 2.2;
/** Only a while after the last thing that was done: who knows what to do is left in peace. */
const WAITS = 1.6;
export const isGlowing = (seconds: number): boolean => seconds > WAITS && (seconds - WAITS) % ROUND < GLOWS;
