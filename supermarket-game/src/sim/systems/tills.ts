/**
 * Tills: every move of whoever serves is a command, and the same for the player, for staff and for scripts. What the
 * customer does by themselves is in src/sim/till/customer.ts, an operator who needs no commands in clerk.ts.
 */
import { economy } from '../../data/economy';
import { products } from '../../data/index';
import { tillRules, type Clerk } from '../../data/tills';
import type { ProductId } from '../../data/types';
import { isPiece, worthOf, type Piece as Money } from '../../shared/coins';
import * as exact from '../../shared/exact';
import { priceAtTill } from '../state/prices';
import type { Piece } from '../state/shop';
import {
  gramsOf, leftToRing, missingChange, operatedBy, placeAtTill, pointOnBelt, rememberedPrice, servedAt, standAt, tillSpecOf, totalOf, visitOf, weighedWith,
  type BeltPlace, type Mistake, type OnBelt, type Payer, type Place3, type ServiceRecord, type Stage, type TillState, type Visit,
} from '../state/tills';
import { isDividerDone, runBelt } from '../till/belt';
import { serve } from '../till/clerk';
import { answer, askForTotal, endVisit, joinTill, makeGesture, makeMistake, pay, takeBag, takeChange, takeTurn, ticks, type Outcome } from '../till/customer';
import { DONE, refuse, type Nothing, type ReasonCode, type SimContext, type SimSystem, type WorldState } from '../types';
import { areHandsFree } from './cartons';
import { canReach, handsOf } from './player';

type Way = Payer['way'];

declare module '../types' {
  interface WorldState {
    /** By the number of the piece of furniture. */
    tills: Record<number, TillState>;
  }
  interface CommandMap {
    /** The customer (`by`) stands at the counter with goods: at `customer`, or at `queue` behind somebody who is served. */
    'till.join': { till: number; payer?: Partial<Payer> };
    /** The customer (`by`) has other plans. What is not paid for stays on the counter. */
    'till.quit': Nothing;

    /** Steps behind the counter, with free hands. With `clerk` everything else happens by itself, at that pace. */
    'till.enter': { till: number; clerk?: Clerk };
    /** Steps out. Everything stays as it is. */
    'till.leave': Nothing;
    /** Takes one thing from the belt over the scanner into the bag. */
    'till.scan': { unit: number };
    /** Puts loose goods on the scale, with everything of that kind that lies there, and presses the key with this picture. */
    'till.weigh': { unit: number; as: ProductId };
    /** Types the price of something whose bars are torn. */
    'till.type': { unit: number; price: number };
    /** Asks the customer what something with torn bars costs. */
    'till.ask': { unit: number };
    /** Puts away what the customer does not want any more, from the belt or out of the bag. */
    'till.putAside': { unit: number };
    /** One coin or note from the drawer into the hand, or back. */
    'till.give': { piece: Money };
    'till.takeBack': { piece: Money };
    /** The change, or a nod if there is none. Too little is noticed. */
    'till.handOver': Nothing;
    /** The three moves with a card. Between the second and the third one the customer signs. */
    'till.layCard': Nothing;
    'till.pullLever': Nothing;
    'till.tearSlip': Nothing;

    /** Takes the basket with goods that have to go back to their shelves into the left hand; for `slot.putBack`. */
    'till.collect': { till: number };
    /** Puts such a basket onto a counter again. */
    'till.deposit': { till: number };
  }
  interface ResultMap {
    /** 0: is served, 1: is next. */
    'till.join': { place: number };
    'till.scan': Rang;
    /** Not `accepted`: the customer has put the mistake right, and nothing was rung up. */
    'till.weigh': Rang & { accepted: boolean };
    'till.type': Rang & { accepted: boolean };
    'till.ask': { price: number };
    'till.give': { missing: number };
    'till.takeBack': { missing: number };
    /** `cents` too little or too much. After `short` the customer is still waiting, after everything else it is paid. */
    'till.handOver': { verdict: 'right' | 'neat' | Mistake; cents: number };
    'till.collect': { count: number };
    'till.deposit': { count: number };
  }
  interface ReasonMap {
    /** Somebody else serves here; for a customer: two are at the counter already. */
    till_taken: true;
    /** Whoever gives the command stands behind no till; for a customer: is not at one. */
    not_at_till: true;
    /** It belongs to the next customer, behind the divider. */
    not_their_turn: true;
    /** The customer does not want it any more. */
    not_wanted: true;
    /** The customer does want it. */
    still_wanted: true;
    /** Loose goods have no bars. */
    needs_weighing: true;
    /** Its bars are torn: the price has to be typed. */
    label_torn: true;
    /** This move is for another moment. */
    wrong_step: true;
    /** No more coins in this hand. */
    hand_full: true;
  }
  interface EventMap {
    'till.entered': { till: number; by: number; isClerk: boolean };
    /** away: walked off. relieved: the player took over. */
    'till.left': { till: number; by: number; why: 'left' | 'away' | 'relieved' };

    /** Stands at the counter with so many things. Place 1 is next. */
    'till.joined': { till: number; customer: number; place: number; units: number };
    /** One thing from the basket onto the belt. `left` are still in the basket. A hand lays up to three of them in the same tick, and each is heard `after` so many seconds. */
    'till.laid': { till: number; customer: number; unit: number; product: ProductId; place: BeltPlace; point: Place3; torn: boolean; left: number; after: number };
    /** The wooden bar was put behind the goods of who is served, by the next customer; and taken away at the scanner. */
    'till.divided': { till: number; customer: number; point: Place3 };
    'till.undivided': { till: number; point: Place3 };
    /** Something was rung up. Beep. */
    'till.rung': RungUp;
    /** "Actually, not that one." It has to be put aside. */
    'till.declined': {
      till: number; customer: number; unit: number; product: ProductId; from: 'belt' | 'bag'; point: Place3; why: 'second_thoughts' | 'too_dear';
    };
    /** `total` is the sum without it. */
    'till.setAside': { till: number; customer: number; by: number; unit: number; product: ProductId; from: 'belt' | 'bag'; point: Place3; total: number };
    /** The last thing is in the bag. */
    'till.totalled': { till: number; customer: number; units: number; total: number; way: Way };
    /** Money or a card lies on the tray. The drawer springs open for money. `change` is due. */
    'till.tendered': { till: number; customer: number; way: Way; pieces: Money[]; sum: number; total: number; change: number; point: Place3 };
    /** `inHand` with this piece, or without it; `missing` is below 0 if it is too much. */
    'till.given': ChangeInHand;
    'till.takenBack': ChangeInHand;
    'till.cardLaid': { till: number; customer: number; by: number };
    'till.leverPulled': { till: number; customer: number; by: number };
    'till.signed': { till: number; customer: number };
    'till.slipTorn': { till: number; customer: number; by: number };
    /**
     * It is paid, the receipt comes. `change` as it was handed over. If it was `over` cents too much, an honest customer
     * has `returned` some of it, or all of it and got other pieces `instead`; somebody else has `kept` those cents.
     * `neat` is null if there was no change, `service` is how it went so far, 0 to 1.
     */
    'till.paid': {
      till: number; customer: number; by: number; way: Way; units: number; total: number; tendered: Money[]; change: Money[]; neat: boolean | null;
      over: number; returned: Money[]; instead: Money[]; kept: number; streak: number; bag: Place3; service: number;
    };
    'till.tipped': { till: number; customer: number; by: number; pieces: Money[]; cents: number };
    /** What somebody took after everything was added up. It is not paid for, and stays in the basket on the counter. */
    'till.leftBehind': { till: number; customer: number; products: ProductId[]; point: Place3 };
    'till.bagTaken': { till: number; customer: number; point: Place3 };
    /** The customer says so, except for `over_kept`. `cents` too much or too little; `product` what it is, and `as` the wrong picture of it. */
    'till.mistaken': { till: number; customer: number; by: number; mistake: Mistake; cents: number; product: ProductId | null; as: ProductId | null };
    /** They say what it costs. Honest people know what stood on the shelf, others remember it a little cheaper. */
    'till.asked': { till: number; customer: number; by: number; unit: number; product: ProductId; point: Place3; price: number };
    /** Signs of impatience: 1 shifts weight, 2 sighs, 3 looks at the door. `left` 1 to 0, and the seconds that are left. */
    'till.waited': { till: number; customer: number; sign: number; left: number; seconds: number };
    /** Left without paying. The goods are in a basket on the counter; `pieces` went back from the tray into the purse. */
    'till.abandoned': {
      till: number; customer: number; why: Outcome; pieces: Money[]; inReturns: number;
      units: { unit: number | null; product: ProductId; from: 'belt' | 'bag' | 'basket'; point: Place3 | null }[];
    };
    /** The customer turns to leave. `seconds` at the counter, `patience` 1 to 0 that was left, `service` 0 to 1. */
    'till.done': { till: number; customer: number; outcome: Outcome; record: ServiceRecord; seconds: number; patience: number; service: number };
    /** Next one, please: there is room for one more, at `customer` (0) or at the head of the queue (1). */
    'till.called': { till: number; place: number };

    'till.collected': { till: number; by: number; products: ProductId[]; point: Place3 };
    'till.deposited': { till: number; by: number; products: ProductId[]; point: Place3 };
    /** The last thing out of such a basket is back on its shelf or thrown away, and the basket is gone. */
    'basket.emptied': { by: number };
  }
}

interface Rang {
  /** Cents for it. */
  price: number;
  /** Cents for everything that was rung up. */
  total: number;
}

export interface RungUp {
  till: number;
  customer: number;
  by: number;
  how: 'scan' | 'weigh' | 'type';
  product: ProductId;
  /** One, or everything that went on the scale together: where it lay, and its place in the bag, counted from 0. */
  units: { unit: number; place: BeltPlace; point: Place3; inBag: number }[];
  /** What the scale shows; null if it was not used. */
  grams: number | null;
  price: number;
  /** All of it so far. */
  total: number;
  count: number;
  /** Still on the belt and in the basket. The one with 0 is the last. */
  left: number;
  /** How many in a row without a pause, this one included. */
  streak: number;
}

interface ChangeInHand {
  till: number;
  customer: number;
  by: number;
  piece: Money;
  inHand: Money[];
  sum: number;
  change: number;
  missing: number;
}

/* ------------------------------------------------------------------ tills come and go with their counters */

export function createTill(id: number): TillState {
  return {
    id, operator: null, clerk: null, belt: [], divider: null, run: 0, visits: [], streak: { count: 0, tick: 0 }, served: -1000, returns: [],
  };
}

function addTill(c: SimContext, piece: Piece | undefined): void {
  if (piece && tillSpecOf(piece)) c.state.tills[piece.id] ??= createTill(piece.id);
}

interface Counter {
  till: TillState;
  piece: Piece;
}

function findTill(state: WorldState, id: number): Counter | null {
  const [till, piece] = [state.tills[id], state.shop.furniture[id]];
  return till && piece ? { till, piece } : null;
}

/* ------------------------------------------------------------------ operators */

/** Metres between whoever acts and the place behind the counter. A script that plays without walking is always there. */
function metresFromPost(state: WorldState, piece: Piece, by: number): number {
  if (by === 0 && state.player.bot) return 0;
  const body = by === 0 ? state.player : state.bodies[by];
  const post = standAt(piece, 'operator');
  return body ? exact.length(body.x - post.x, body.z - post.z) : Infinity;
}

function stepOut(c: SimContext, till: TillState, why: 'left' | 'away' | 'relieved'): void {
  const by = till.operator as number;
  till.operator = null;
  till.clerk = null;
  till.streak.count = 0;
  c.emit('till.left', { till: till.id, by, why });
}

/** The till somebody serves at with free hands, and whose turn it is. */
function serving(state: WorldState, by = 0): (Counter & { visit: Visit; by: number }) | ReasonCode {
  const found = findTill(state, operatedBy(state, by)?.id ?? 0);
  if (!found) return 'not_at_till';
  const hands = handsOf(state, by);
  if (!hands || !areHandsFree(hands)) return 'hands_full';
  const visit = servedAt(found.till);
  if (!visit || !state.bodies[visit.customer]) return 'wrong_step';
  return { ...found, visit, by };
}

/** The same if the customer is at one of these steps. */
function servingAt(state: WorldState, by: number | undefined, stage: Stage): Exclude<ReturnType<typeof serving>, string> | ReasonCode {
  const at = serving(state, by);
  return typeof at === 'string' || at.visit.stage === stage ? at : 'wrong_step';
}

/** Something on the belt that can be rung up now. */
function findOnBelt(state: WorldState, by: number | undefined, unit: number): (Exclude<ReturnType<typeof serving>, string> & { thing: OnBelt }) | ReasonCode {
  const at = serving(state, by);
  if (typeof at === 'string') return at === 'wrong_step' ? 'not_found' : at;
  const thing = at.till.belt.find(({ id }) => id === unit);
  if (!thing) return 'not_found';
  if (thing.customer !== at.visit.customer) return 'not_their_turn';
  return thing.unwanted ? 'not_wanted' : { ...at, thing };
}

type Serving = Exclude<ReturnType<typeof serving>, string>;

function ringUp(c: SimContext, { till, piece, visit, by }: Serving, things: OnBelt[], prices: number[], how: RungUp['how'], grams: number | null): Rang {
  const { tick } = c.state;
  const { streak } = till;
  streak.count = tick - streak.tick <= ticks(tillRules.streakSeconds) ? streak.count + 1 : 1;
  streak.tick = tick;
  till.served = tick;
  visit.record.streak = Math.max(visit.record.streak, streak.count);
  till.belt = till.belt.filter((thing) => !things.includes(thing));
  const units = things.map((thing, i) => {
    const { id, unit, doubts, at, side } = thing;
    visit.rung.push({ id, unit, price: prices[i] as number, unwanted: false, doubts });
    return { unit: id, place: { at, side }, point: pointOnBelt(piece, thing), inBag: visit.rung.length - 1 };
  });
  const price = prices.reduce((sum, cents) => sum + cents, 0);
  const total = totalOf(visit);
  const { customer } = visit;
  const left = leftToRing(c.state, till, customer);
  const { product } = (things[0] as OnBelt).unit;
  c.emit('till.rung', { till: till.id, customer, by, how, product, units, grams, price, total, count: visit.rung.length, left, streak: streak.count });
  askForTotal(c, piece, till, visit);
  return { price, total };
}

function changeInHand({ till, visit, by }: Serving, piece: Money): ChangeInHand {
  const sum = worthOf(visit.given);
  const missing = missingChange(visit);
  return { till: till.id, customer: visit.customer, by, piece, inHand: [...visit.given], sum, change: sum + missing, missing };
}

/** Clerks with a chance of 0.3 and a second for each thing, not with words. */
function isClerk({ secondsPerUnit, secondsPerPiece, mistakes, neat }: Clerk): boolean {
  return [secondsPerUnit, secondsPerPiece].every((seconds) => seconds > 0 && seconds <= 60) && [mistakes, neat].every((part) => part >= 0 && part <= 1);
}

export const tills: SimSystem = {
  id: 'tills',
  part: 'tills',

  init(c) {
    c.state.tills = {};
    for (const piece of Object.values(c.state.shop.furniture)) addTill(c, piece);
  },

  on: {
    'furniture.bought'(c, { piece }) {
      addTill(c, c.state.shop.furniture[piece]);
    },
    'furniture.sold'(c, { piece }) {
      delete c.state.tills[piece];
    },
    // A basket from the counter is of no use once it is empty. Shoppers keep theirs.
    'slot.returned'(c, { from, by }) {
      if (from === 'basket') dropEmptyBasket(c, by);
    },
    'basket.discarded': (c, { by }) => dropEmptyBasket(c, by),
  },

  tick(c) {
    for (const till of Object.values(c.state.tills)) {
      const piece = c.state.shop.furniture[till.id];
      const spec = piece && tillSpecOf(piece);
      if (!piece || !spec) continue;
      if (till.operator !== null && metresFromPost(c.state, piece, till.operator) > tillRules.reach.stepsOut) stepOut(c, till, 'away');
      runBelt(till, spec);
      if (isDividerDone(till)) {
        const point = pointOnBelt(piece, { at: till.divider as number, side: 0 });
        till.divider = null;
        c.emit('till.undivided', { till: till.id, point });
      }
      for (const visit of till.visits) takeTurn(c, piece, till, visit);
      serve(c, till);
    }
  },

  commands: {
    'till.join'(c, { till: id, payer = {}, by = 0 }) {
      const found = findTill(c.state, id);
      if (!found) return refuse('not_found');
      const joined = joinTill(c, found.piece, found.till, by, payer);
      return typeof joined === 'string' ? refuse(joined) : { ok: true, ...joined };
    },

    'till.quit'(c, { by = 0 }) {
      const found = visitOf(c.state, by);
      const counter = found && findTill(c.state, found.till.id);
      if (!found || !counter) return refuse('not_at_till');
      // Who has paid is as good as gone.
      const { visit } = found;
      if (visit.stage === 'goodbye') takeBag(c, counter.piece, counter.till, visit);
      endVisit(c, counter.piece, counter.till, visit, visit.stage !== 'goodbye' ? 'quit' : visit.rung.length > 0 ? 'paid' : 'nothing');
      return DONE;
    },

    'till.enter'(c, { till: id, clerk, by = 0 }) {
      const found = findTill(c.state, id);
      const hands = handsOf(c.state, by);
      if (!found || !hands) return refuse('not_found');
      if (clerk && !isClerk(clerk)) return refuse('bad_value');
      const { till, piece } = found;
      if (till.operator === by) return refuse('nothing_to_do');
      // Staff make room for the player, and for nobody else.
      if (till.operator !== null && by !== 0) return refuse('till_taken');
      if (metresFromPost(c.state, piece, by) > tillRules.reach.stepsIn) return refuse('out_of_reach');
      if (!areHandsFree(hands)) return refuse('hands_full');
      const other = operatedBy(c.state, by);
      if (other) stepOut(c, other, 'left');
      if (till.operator !== null) stepOut(c, till, 'relieved');
      till.operator = by;
      if (clerk) {
        const { secondsPerUnit, secondsPerPiece, mistakes, neat } = clerk;
        till.clerk = { secondsPerUnit, secondsPerPiece, mistakes, neat, ready: c.state.tick + ticks(secondsPerPiece), slip: null };
      }
      c.emit('till.entered', { till: id, by, isClerk: clerk !== undefined });
      return DONE;
    },

    'till.leave'(c, { by = 0 }) {
      const till = operatedBy(c.state, by);
      if (!till) return refuse('not_at_till');
      stepOut(c, till, 'left');
      return DONE;
    },

    'till.scan'(c, { unit, by }) {
      const found = findOnBelt(c.state, by, unit);
      if (typeof found === 'string') return refuse(found);
      const { thing } = found;
      if (products.get(thing.unit.product).loose) return refuse('needs_weighing');
      if (thing.torn) return refuse('label_torn');
      return { ok: true, ...ringUp(c, found, [thing], [priceAtTill(c.state, thing.unit)], 'scan', null) };
    },

    'till.weigh'(c, { unit, as, by }) {
      const found = findOnBelt(c.state, by, unit);
      if (typeof found === 'string') return refuse(found);
      const { till, visit, thing } = found;
      const { product } = thing.unit;
      if (!products.has(as)) return refuse('not_found');
      if (!products.get(as).loose || !products.get(product).loose) return refuse('bad_value');
      if (as !== product) {
        makeMistake(c, till, visit, 'wrong_key', { product, as, by: found.by });
        return { ok: true, accepted: false, price: 0, total: totalOf(visit) };
      }
      const things = weighedWith(till, thing);
      return { ok: true, accepted: true, ...ringUp(c, found, things, things.map((one) => priceAtTill(c.state, one.unit)), 'weigh', gramsOf(things)) };
    },

    'till.type'(c, { unit, price, by }) {
      const found = findOnBelt(c.state, by, unit);
      if (typeof found === 'string') return refuse(found);
      const { till, visit, thing } = found;
      if (!Number.isInteger(price) || price < 5 || price > economy.prices.highestTagCents || price % 5 !== 0) return refuse('bad_value');
      if (!thing.torn) return refuse('nothing_to_do');
      const right = priceAtTill(c.state, thing.unit);
      if (price > right || (price < right && visit.payer.honest)) {
        makeMistake(c, till, visit, price > right ? 'price_high' : 'price_low', { cents: Math.abs(price - right), product: thing.unit.product, by: found.by });
        return { ok: true, accepted: false, price: 0, total: totalOf(visit) };
      }
      return { ok: true, accepted: true, ...ringUp(c, found, [thing], [price], 'type', null) };
    },

    'till.ask'(c, { unit, by }) {
      const found = findOnBelt(c.state, by, unit);
      if (typeof found === 'string') return refuse(found);
      const { till, visit, thing } = found;
      if (!thing.torn) return refuse('nothing_to_do');
      const price = rememberedPrice(c.state, visit, thing);
      answer(c, visit);
      c.emit('till.asked', { till: till.id, customer: visit.customer, by: found.by, unit, product: thing.unit.product, point: pointOnBelt(found.piece, thing), price });
      return { ok: true, price };
    },

    'till.putAside'(c, { unit, by }) {
      const at = serving(c.state, by);
      if (typeof at === 'string') return refuse(at === 'wrong_step' ? 'not_found' : at);
      const { till, piece, visit } = at;
      const onBelt = till.belt.find(({ id }) => id === unit);
      const thing = onBelt ?? visit.rung.find(({ id }) => id === unit);
      if (!thing) return refuse('not_found');
      if (onBelt && onBelt.customer !== visit.customer) return refuse('not_their_turn');
      if (!thing.unwanted) return refuse('still_wanted');
      const point = onBelt ? pointOnBelt(piece, onBelt) : placeAtTill(piece, 'bag');
      till.belt = till.belt.filter(({ id }) => id !== unit);
      visit.rung = visit.rung.filter(({ id }) => id !== unit);
      till.returns.push(thing.unit);
      till.served = c.state.tick;
      const { product } = thing.unit;
      c.emit('till.setAside', { till: till.id, customer: visit.customer, by: at.by, unit, product, from: onBelt ? 'belt' : 'bag', point, total: totalOf(visit) });
      askForTotal(c, piece, till, visit);
      return DONE;
    },

    'till.give'(c, { piece, by }) {
      if (!isPiece(piece)) return refuse('bad_value');
      const at = servingAt(c.state, by, 'cash');
      if (typeof at === 'string') return refuse(at);
      const { visit, till } = at;
      if (visit.given.length >= tillRules.mostPieces) return refuse('hand_full');
      visit.given.push(piece);
      // Giving and taking back all day does not calm anybody.
      if (visit.given.length > visit.mostGiven) {
        visit.mostGiven = visit.given.length;
        till.served = c.state.tick;
      }
      const change = changeInHand(at, piece);
      c.emit('till.given', change);
      return { ok: true, missing: change.missing };
    },

    'till.takeBack'(c, { piece, by }) {
      if (!isPiece(piece)) return refuse('bad_value');
      const at = servingAt(c.state, by, 'cash');
      if (typeof at === 'string') return refuse(at);
      const place = at.visit.given.lastIndexOf(piece);
      if (place < 0) return refuse('nothing_in_hands');
      at.visit.given.splice(place, 1);
      const change = changeInHand(at, piece);
      c.emit('till.takenBack', change);
      return { ok: true, missing: change.missing };
    },

    'till.handOver'(c, { by }) {
      const at = servingAt(c.state, by, 'cash');
      if (typeof at === 'string') return refuse(at);
      const { till, piece, visit } = at;
      const taken = takeChange(c, piece, till, visit, at.by);
      if (taken.verdict !== 'short') till.served = c.state.tick;
      return { ok: true, ...taken };
    },

    'till.layCard': (c, { by }) => moveCard(c, by, 'card', 'laid', 'till.cardLaid'),
    'till.pullLever': (c, { by }) => moveCard(c, by, 'laid', 'signing', 'till.leverPulled'),
    'till.tearSlip': (c, { by }) => moveCard(c, by, 'signed', 'goodbye', 'till.slipTorn'),

    'till.collect'(c, { till: id, by = 0 }) {
      const found = findTill(c.state, id);
      const hands = handsOf(c.state, by);
      if (!found || !hands) return refuse('not_found');
      const { till, piece } = found;
      const point = placeAtTill(piece, 'bag');
      if (!canReach(c.state, by, point)) return refuse('out_of_reach');
      if (till.returns.length === 0) return refuse('nothing_to_do');
      if (hands.left || hands.right?.kind === 'carton') return refuse('hands_full');
      const goods = till.returns;
      hands.left = { kind: 'basket', goods };
      till.returns = [];
      c.emit('till.collected', { till: id, by, products: goods.map(({ product }) => product), point });
      return { ok: true, count: goods.length };
    },

    'till.deposit'(c, { till: id, by = 0 }) {
      const found = findTill(c.state, id);
      const hands = handsOf(c.state, by);
      if (!found || !hands) return refuse('not_found');
      const point = placeAtTill(found.piece, 'bag');
      if (!canReach(c.state, by, point)) return refuse('out_of_reach');
      // Somebody who shops has to join, not to drop their basket.
      if (hands.left?.kind !== 'basket' || c.state.bodies[by]?.role === 'shopper') return refuse('nothing_in_hands');
      const { goods } = hands.left;
      found.till.returns.push(...goods);
      hands.left = null;
      c.emit('till.deposited', { till: id, by, products: goods.map(({ product }) => product), point });
      return { ok: true, count: goods.length };
    },
  },
};

function dropEmptyBasket(c: SimContext, by: number): void {
  const hands = handsOf(c.state, by);
  if (hands?.left?.kind !== 'basket' || hands.left.goods.length > 0 || c.state.bodies[by]?.role === 'shopper') return;
  hands.left = null;
  c.emit('basket.emptied', { by });
}

function moveCard(c: SimContext, by: number | undefined, from: Stage, to: Stage, event: 'till.cardLaid' | 'till.leverPulled' | 'till.slipTorn') {
  const at = servingAt(c.state, by, from);
  if (typeof at === 'string') return refuse(at);
  const { till, piece, visit } = at;
  visit.stage = to;
  till.served = c.state.tick;
  const body = c.state.bodies[visit.customer];
  if (to === 'signing' && body) {
    const seconds = tillRules.customer.secondsToSign;
    visit.busy = c.state.tick + ticks(seconds);
    const { signsAfter } = tillRules.customer;
    makeGesture(c, body, 'sign', seconds - signsAfter, placeAtTill(piece, 'sign'));
    if (body.gesture) body.gesture.start += ticks(signsAfter);
  }
  c.emit(event, { till: till.id, customer: visit.customer, by: at.by });
  if (to === 'goodbye' && body) pay(c, piece, till, visit, body, { by: at.by, change: [], returned: [], instead: [], over: 0, kept: 0 });
  return DONE;
}
