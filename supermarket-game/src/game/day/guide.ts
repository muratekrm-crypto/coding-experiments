/**
 * The first days show the way without a word: what is next glows for a moment every few seconds, until it is done. Dot
 * has left a note about it for those who read.
 */
import { products } from '../../data/index';
import type { ProductId } from '../../data/types';
import { called, notes } from '../../data/text/dot.slice';
import { daySheet } from '../../sim/state/daysheet';
import { bookOf, weeklyRent } from '../../sim/state/money';
import { costOf } from '../../sim/state/prices';
import { stockFigures } from '../../sim/state/stats';
import { servedAt } from '../../sim/state/tills';
import { wasLastGuest } from '../../sim/systems/arrivals';
import { areHandsFree, carriedBy } from '../../sim/systems/cartons';
import type { WorldState } from '../../sim/types';
import { florins } from '../../ui/money';
import type { ActionId } from '../input/actions';

export type NoteName = keyof typeof notes;

export interface Next {
  /** Glows. */
  thing: { carton: number } | { slot: string } | { door: 'shop_door' | 'stairs_door' } | { piece: number } | { glasses: true } | { post: true } | null;
  note: NoteName | null;
  /** The goods the note is about, or the sum in cents. */
  about?: ProductId;
  cents?: number;
  /** Its key stands below the note. */
  key?: ActionId;
}

/** The note in words. */
export function wordsOf({ note, about, cents }: Next): string | null {
  return note && notes[note].replace('{goods}', about === undefined ? '' : (called[about] ?? products.get(about).name.toLowerCase())).replace('{rent}', cents === undefined ? '' : florins(cents));
}

const NOTHING: Next = { thing: null, note: null };
/** Days for which Dot leaves notes. */
export const TAUGHT = 2;
/** Days on which she still says that something is gone: hardly anything is on the first two. */
const WATCHED = 7;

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
  /** Somebody has opened the clipboard with its key, or was told of it today for as long as one reads. */
  knowsClipboard: boolean;
  /** A coupon lies on the mat. */
  hasPost: boolean;
}

export function whatIsNext(state: WorldState, seen: Seen, emptySlot: () => string | null): Next {
  const { clock: { day, phase }, shop, orders, tills } = state;
  if (phase === 'morning' && day > 1) return { ...whatToKnow(state), thing: seen.hasPost ? { post: true } : null };
  if (day > TAUGHT && phase === 'open') return whatIsGone(state, seen) ?? whatWasSeen(state, seen);
  if (day > TAUGHT) return phase === 'evening' && seen.sheet === 'ready' && seen.till !== null ? { thing: { piece: seen.till }, note: null } : NOTHING;
  if (phase === 'morning') {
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
    return !seen.knowsGlasses && isTimeToLook(state) ? { thing: { glasses: true }, note: 'glasses' } : (whatIsGone(state, seen) ?? whatWasSeen(state, seen));
  }
  if (phase !== 'evening' || seen.sheet === 'none') return NOTHING;
  if (seen.sheet === 'ready') return { thing: seen.till === null ? null : { piece: seen.till }, note: 'till' };
  if (orders.underway.length === 0) return { thing: { door: 'stairs_door' }, note: 'order' };
  return { thing: { door: 'stairs_door' }, note: 'bed' };
}

/** What she has written before one comes down: the rent, and once where all the money is. */
function whatToKnow(state: WorldState): Next {
  if (state.clock.day === 2) return { thing: null, note: 'rent', cents: weeklyRent(state) };
  const { day } = state.clock;
  let known = leanMornings.get(state);
  // Asked in every picture, and answered once a morning: what is unpacked meanwhile changes nothing about last evening.
  if (known?.day !== day) leanMornings.set(state, (known = { day, is: isOnShelves(state) }));
  return known.is ? { thing: null, note: 'shelves' } : NOTHING;
}
const leanMornings = new WeakMap<WorldState, { day: number; is: boolean }>();

/** Whether last evening was the first with less in the till than on the first morning, although there was a profit: it went into goods. */
function isOnShelves(state: WorldState): boolean {
  const last = state.clock.day - 1;
  const first = bookOf(state, 1);
  // After the second week the first book is gone, and nobody asks any more.
  if (!first || state.money.cash >= first.before) return false;
  let [profit, goods, invested] = [0, 0, 0];
  for (let day = 1; day <= last; day++) {
    const sheet = daySheet(state, day);
    if (!sheet) return false;
    profit += sheet.profit;
    invested += sheet.invested;
    goods += sheet.spentOnGoods - sheet.lost.worth - sheet.sold.reduce((sum, { takings, profit: earned }) => sum + takings - earned, 0);
    const isLean = sheet.cashAfter < first.before && profit > 0 && goods > invested;
    // On the second morning it is the rent that she writes about.
    if (day > 1 && isLean !== (day === last)) return false;
  }
  // "On the shelves" is not in cartons.
  const worth = { onShelves: 0, inCartons: 0 };
  for (const [product, { onShelves, inCartons }] of Object.entries(stockFigures(state))) {
    const cost = onShelves + inCartons > 0 ? costOf(state, product) : 0;
    worth.onShelves += onShelves * cost;
    worth.inCartons += inCartons * cost;
  }
  return worth.onShelves > worth.inCartons;
}

/** Something is gone from shelves and cartons, and nobody has written it down. */
function whatIsGone(state: WorldState, { knowsClipboard }: Seen): Next | null {
  const { clock, orders, shop, stats } = state;
  if (knowsClipboard || clock.day > WATCHED) return null;
  const there = new Set<ProductId | null>();
  for (const { slots } of Object.values(shop.furniture)) for (const level of slots) for (const { product, count } of level) if (count > 0) there.add(product);
  for (const { product, count } of Object.values(shop.cartons)) if (count > 0) there.add(product);
  for (const order of orders.underway) for (const { product } of order.lines) there.add(product);
  const gone = products.all.find(({ id, line }) => !there.has(id) && (stats.ever[id]?.arrived ?? 0) > 0 && orders.open.includes(line) && !orders.form[id]);
  return gone ? { thing: null, note: 'gone', about: gone.id, key: 'clipboard' } : null;
}

/** What the first look through the glasses has shown, if there is something to say about it. */
function whatWasSeen(state: WorldState, { hasJustLooked }: Seen): Next {
  const about = hasJustLooked ? whatNobodySaw(state) : null;
  return about === null ? NOTHING : { thing: null, note: 'unseen', about };
}

/** Sales after which one may look up from the counter. */
const SALES = 2;

/** A quiet moment: nobody wants anything, and somebody is among the shelves whom one can watch. On the first day the hands are free, too. */
function isTimeToLook({ clock: { day }, stats, tills, player: { hands }, shoppers, bodies }: WorldState): boolean {
  const buyers = stats.days.reduce((sum, one) => sum + one.buyers, stats.today.buyers);
  // Some people never have their hands free.
  if (buyers < SALES || (day === 1 && !areHandsFree(hands)) || Object.values(tills).some(({ visits }) => visits.length > 0)) return false;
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
