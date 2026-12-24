/** The customer's side of the counter: goods onto the belt, money onto the tray, and patience. */
import { economy } from '../../data/economy';
import { packages, products } from '../../data/index';
import { tillRules } from '../../data/tills';
import type { ProductId } from '../../data/types';
import { choosePayment, fillPurse, payExactly, smallestChange, sorted, spareCoin, without, worthOf, type Piece as Money } from '../../shared/coins';
import * as exact from '../../shared/exact';
import { chance, int, range } from '../../shared/rng';
import type { Body, GestureKind } from '../state/people';
import type { Unit } from '../state/goods';
import type { Piece } from '../state/shop';
import {
  hasRoomAt, inHandsOfCustomer, leftToRing, missingChange, nextAt, patienceOf, placeAtTill, placeOnBelt, pointOnBelt, secondsToBag, servedAt, sizeOnBelt, standAt,
  tillSpecOf, totalOf, visitOf, type BeltPlace, type Mistake, type Payer, type Place3, type Rung, type TillState, type Visit,
} from '../state/tills';
import type { ReasonCode, SimContext } from '../types';
import { putEverythingDown } from '../systems/cartons';
import { earn, sellGoods, spend } from '../systems/money';
import { roomOnBelt } from './belt';

const { customer: manners, patience: patienceRules, oddities, tips } = tillRules;

export const ticks = (seconds: number) => Math.round(seconds * 10);
const TICK = 0.1;

/** Why a visit is over. */
export type Outcome =
  | 'paid'
  /** Did not want, or could not pay, a single thing. */
  | 'nothing'
  | 'impatient'
  /** Other plans. */
  | 'quit'
  /** The body is no longer there. */
  | 'gone';

const isAt = (body: Body | undefined, piece: Piece, point: 'customer' | 'queue', reach: number = tillRules.reach.customer) => {
  if (!body) return false;
  const { x, z } = standAt(piece, point);
  return exact.length(body.x - x, body.z - z) <= reach;
};

const reachesTray = (body: Body, piece: Piece) =>
  isAt(body, piece, 'customer', body.speed <= tillRules.reach.still ? tillRules.reach.customer : tillRules.reach.lastStep);

const isWhole = (cents: unknown) => Number.isInteger(cents) && (cents as number) >= 0;
const isPart = (part: unknown) => typeof part === 'number' && part >= 0 && part <= 1;
const isPositive = (value: unknown) => typeof value === 'number' && value > 0 && Number.isFinite(value);

function isPayer(payer: Partial<Payer>): boolean {
  const { way = 'round', honest = true, patience = 1, generous = 0, secondsPerUnit = 1, account = 0 } = payer;
  return (
    ['round', 'exact', 'small', 'card'].includes(way) && typeof honest === 'boolean' && isPositive(patience) && isPart(generous) &&
    isPositive(secondsPerUnit) && isWhole(account)
  );
}

/** Somebody with goods has come to the counter. */
export function joinTill(c: SimContext, piece: Piece, till: TillState, customer: number, wishes: Partial<Payer>): ReasonCode | { place: number } {
  const body = c.state.bodies[customer];
  if (!body) return 'not_found';
  if (!isPayer(wishes)) return 'bad_value';
  if (visitOf(c.state, customer)) return 'nothing_to_do';
  if (inHandsOfCustomer(c.state, customer).length === 0) return 'nothing_in_hands';
  // The head of the queue is a place for those who have somebody before them.
  if (!isAt(body, piece, 'customer') && !(till.visits.length > 0 && isAt(body, piece, 'queue'))) return 'out_of_reach';
  if (!hasRoomAt(till)) return 'till_taken';

  const dice = c.rng();
  const payer: Payer = {
    way: 'round',
    honest: true,
    patience: Math.round(range(dice, ...patienceRules.seconds)),
    generous: 0.5,
    secondsPerUnit: manners.secondsPerUnit,
    account: economy.prices.highestTagCents,
    ...wishes,
  };
  body.purse ??= fillPurse(dice, int(dice, manners.purseCents[0] / 5, manners.purseCents[1] / 5) * 5, payer.way === 'card' ? 'round' : payer.way);
  const units = inHandsOfCustomer(c.state, customer).length;
  const { tick } = c.state;
  till.visits.push({
    customer, stage: 'goods', payer, since: tick, busy: tick, patience: payer.patience, signs: 0, rung: [], tendered: [], given: [], mostGiven: 0,
    hasBag: false, record: { units: 0, total: 0, streak: 0, mistakes: [], neat: null, tip: 0, declined: 0 },
  });
  const place = nextAt(till) === null ? 0 : 1;
  c.emit('till.joined', { till: till.id, customer, place, units });
  return { place };
}

/** What a customer does by themselves in one tick. */
export function takeTurn(c: SimContext, piece: Piece, till: TillState, visit: Visit): void {
  const { tick } = c.state;
  const body = c.state.bodies[visit.customer];
  if (!body) return endVisit(c, piece, till, visit, 'gone');
  if (visit.stage === 'goodbye') return sayGoodbye(c, piece, till, visit);

  const isServed = servedAt(till) === visit;
  if (visit.stage === 'goods') {
    layDown(c, piece, till, visit, body);
    if (isServed) {
      haveSecondThoughts(c, piece, till, visit);
      askForTotal(c, piece, till, visit);
    }
  }
  if (visit.stage === 'purse' && reachesTray(body, piece)) {
    if (body.gesture?.kind !== 'pay') reachForTray(c, piece, visit, body);
    else if (tick >= visit.busy) tender(c, piece, till, visit, body);
  }
  if (visit.stage === 'signing' && tick >= visit.busy && reachesTray(body, piece)) {
    visit.stage = 'signed';
    c.emit('till.signed', { till: till.id, customer: visit.customer });
  }
  offerHand(c, piece, visit, body);
  wait(c, piece, till, visit, body, isServed);
}

/** The hand is held out for as long as there is something for it: enough change in the hand of whoever serves, or the slip. */
function offerHand(c: SimContext, piece: Piece, visit: Visit, body: Body): void {
  const { gesture } = body;
  const isOut = gesture?.kind === 'receive' && gesture.duration === null;
  const isWanted = isAt(body, piece, 'customer') && (visit.stage === 'signed' || (visit.stage === 'cash' && missingChange(visit) <= 0));
  if (isOut && !isWanted) body.gesture = null;
  if (!isOut && isWanted && !isMoving(body, c.state.tick)) body.gesture = { kind: 'receive', start: c.state.tick, duration: null, target: placeAtTill(piece, 'hands') };
}

/* ------------------------------------------------------------------ goods */

/** The hand goes to the belt with one, two or three things. They lie there when it is down, and `busy` ends when it is back. */
function layDown(c: SimContext, piece: Piece, till: TillState, visit: Visit, body: Body): void {
  const { tick, bodies } = c.state;
  const { customer, payer } = visit;
  const units = inHandsOfCustomer(c.state, customer);
  if (units.length === 0) return;
  const { gesture } = body;
  if (tick < visit.busy) {
    if (gesture?.kind !== 'put' || !gesture.target || tick !== gesture.start + (gesture.duration ?? 0)) return;
    for (const [i, point] of [gesture.target, ...(gesture.others ?? [])].entries()) putDown(c, piece, till, visit, body, point, i);
    return;
  }
  // On the way from the second place to the first nobody lays anything down.
  if (body.speed > tillRules.reach.still) return;
  const isFirst = isAt(body, piece, 'customer');
  if (!isFirst && !isAt(body, piece, 'queue')) return;
  // Who came before has the belt until the last thing is out of their basket.
  const before = till.visits.slice(0, till.visits.indexOf(visit));
  if (before.some((other) => inHandsOfCustomer({ bodies }, other.customer).length > 0)) return;
  const places = roomForHandful(piece, till, customer, units, isFirst ? tillRules.belt.laidAt : placeOnBelt(piece, body).at - tillRules.belt.nextAhead);
  const [target, ...others] = places.map((place) => pointOnBelt(piece, place));
  if (!target) return;
  const seconds = manners.handful.lasts * payer.secondsPerUnit;
  visit.busy = tick + ticks(seconds);
  makeGesture(c, body, 'put', seconds * manners.handful.down, target);
  if (others.length > 0 && body.gesture) body.gesture.others = others;
}

/** As many of the next things as one hand takes. */
function handful(units: readonly Unit[]): Unit[] {
  const { small, usual } = manners.handful;
  let most = Infinity;
  const taken: Unit[] = [];
  for (const unit of units) {
    const { w, d, h } = packages.get(products.get(unit.product).package);
    const litres = w * d * h * 1000;
    const isSmall = h <= small.height && litres <= small.litres;
    most = Math.min(most, w > usual.width || litres > usual.litres ? 1 : isSmall ? small.most : usual.most);
    // Nobody goes twice for one small thing more.
    const comesAlong = isSmall && taken.length === usual.most && units.length === taken.length + 1;
    if (taken.length >= most && !comesAlong) break;
    taken.push(unit);
  }
  return taken;
}

/** Places for a handful: side by side in one lane, with the middle of them `wanted` metres from the scanner if there is room. */
function roomForHandful(piece: Piece, till: TillState, customer: number, units: readonly Unit[], wanted: number): BeltPlace[] {
  const spec = tillSpecOf(piece);
  if (!spec) return [];
  const taken = handful(units);
  const widths = taken.map(({ product }) => sizeOnBelt(product).w);
  const long = widths.reduce((sum, w) => sum + w, (taken.length - 1) * tillRules.belt.gap);
  const belt = [...till.belt];
  let { divider } = till;
  const places: BeltPlace[] = [];
  for (const [i, unit] of taken.entries()) {
    const room = roomOnBelt({ ...till, belt, divider }, spec, customer, unit.product, i === 0 ? wanted - long / 2 + (widths[0] as number) / 2 : 0, places[0]?.side);
    if (!room) break;
    places.push(room.place);
    belt.push({ id: 0, customer, unit, ...room.place, torn: false, unwanted: false, doubts: null });
    ({ divider } = room);
  }
  return places;
}

function putDown(c: SimContext, piece: Piece, till: TillState, visit: Visit, body: Body, target: Place3, i: number): void {
  const { tick } = c.state;
  const { customer } = visit;
  const [unit] = inHandsOfCustomer(c.state, customer);
  const spec = tillSpecOf(piece);
  if (!unit || !spec) return;
  // Since the hand set out things have only gone away from this place.
  const wanted = placeOnBelt(piece, target);
  const room = roomOnBelt(till, spec, customer, unit.product, wanted.at, wanted.side);
  if (!room) return;

  const { hands } = body;
  if (hands.right?.kind === 'product') hands.right = null;
  else if (hands.left?.kind === 'basket') hands.left.goods.shift();
  const dice = c.rng();
  const isTorn = chance(dice, oddities.torn) && !products.get(unit.product).loose;
  const doubts = chance(dice, oddities.secondThoughts) ? tick + ticks(range(dice, ...oddities.secondThoughtsAfter)) : null;
  if (room.divider !== till.divider) {
    till.divider = room.divider;
    if (room.divider !== null) c.emit('till.divided', { till: till.id, customer, point: pointOnBelt(piece, { at: room.divider, side: 0 }) });
  }
  const thing = { id: c.newId(), customer, unit: { ...unit }, ...room.place, torn: isTorn, unwanted: false, doubts };
  till.belt.push(thing);
  const point = pointOnBelt(piece, thing);
  const left = inHandsOfCustomer(c.state, customer).length;
  c.emit('till.laid', { till: till.id, customer, unit: thing.id, product: unit.product, place: room.place, point, torn: isTorn, left, after: i * manners.handful.apart });
}

/** "Actually, not the jam." */
function haveSecondThoughts(c: SimContext, piece: Piece, till: TillState, visit: Visit): void {
  const { tick } = c.state;
  const own = till.belt.filter(({ customer }) => customer === visit.customer);
  for (const thing of [...own, ...visit.rung]) {
    if (thing.doubts === null || tick < thing.doubts) continue;
    thing.doubts = null;
    const wanted = [...own, ...visit.rung].filter(({ unwanted }) => !unwanted).length + inHandsOfCustomer(c.state, visit.customer).length;
    if (!thing.unwanted && wanted > 1) decline(c, piece, till, visit, thing, 'second_thoughts');
  }
}

function decline(c: SimContext, piece: Piece, till: TillState, visit: Visit, thing: Rung | TillState['belt'][number], why: 'second_thoughts' | 'too_dear'): void {
  thing.unwanted = true;
  visit.record.declined++;
  const isOnBelt = 'at' in thing;
  const point = isOnBelt ? pointOnBelt(piece, thing) : placeAtTill(piece, 'bag');
  const body = c.state.bodies[visit.customer];
  if (body && !isLaying(body, c.state.tick)) makeGesture(c, body, 'point', manners.secondsToPoint, point);
  c.emit('till.declined', { till: till.id, customer: visit.customer, unit: thing.id, product: thing.unit.product, from: isOnBelt ? 'belt' : 'bag', point, why });
}

/** Once the last thing is in the bag: the sum, and whether there is enough money for it. */
export function askForTotal(c: SimContext, piece: Piece, till: TillState, visit: Visit): void {
  const { rung, payer, customer, record } = visit;
  const body = c.state.bodies[customer];
  if (visit.stage !== 'goods' || !body || leftToRing(c.state, till, customer) > 0 || rung.some(({ unwanted }) => unwanted)) return;
  if (rung.length === 0) return leaveWithNothing(c, visit, body);

  const total = totalOf(visit);
  const limit = payer.way === 'card' ? payer.account : worthOf(body.purse ?? []);
  if (total > limit) {
    for (let above = total - limit; above > 0; ) {
      const wanted = rung.filter(({ unwanted }) => !unwanted).toSorted((a, b) => a.price - b.price);
      const thing = (wanted.find(({ price }) => price >= above) ?? wanted.at(-1)) as Rung;
      above -= thing.price;
      decline(c, piece, till, visit, thing, 'too_dear');
    }
    return;
  }
  Object.assign(record, { units: rung.length, total });
  visit.stage = 'purse';
  visit.busy = c.state.tick + ticks(manners.secondsToPay[payer.way]);
  findMoney(c, visit, body);
  // The next one in line may be served before they have stepped up: then the hand waits until they are in front of the tray.
  if (reachesTray(body, piece)) reachForTray(c, piece, visit, body);
  else if (body.gesture?.kind === 'pay') body.gesture = null;
  c.emit('till.totalled', { till: till.id, customer, units: rung.length, total, way: payer.way });
}

/** Whoever pays has the hand over the tray after this part of the movement. */
const PAID = 0.72;

function reachForTray(c: SimContext, piece: Piece, visit: Visit, body: Body): void {
  const { tick } = c.state;
  const seconds = Math.max(manners.secondsToLay, (visit.busy - tick) * TICK);
  visit.busy = tick + ticks(seconds);
  makeGesture(c, body, 'pay', seconds / PAID, placeAtTill(piece, 'tray'));
}

function findMoney(c: SimContext, visit: Visit, body: Body): void {
  const { way } = visit.payer;
  if (way === 'card' || visit.tendered.length > 0) return;
  const purse = body.purse ?? [];
  visit.tendered = choosePayment(purse, totalOf(visit), way, way === 'round' && chance(c.rng(), manners.easesChange)) ?? [];
  body.purse = without(purse, visit.tendered) ?? purse;
}

function leaveWithNothing({ state }: SimContext, visit: Visit, body: Body): void {
  if (body.hands.left?.kind === 'basket') body.hands.left = null;
  visit.stage = 'goodbye';
  visit.hasBag = true;
  visit.busy = state.tick + ticks(manners.secondsToGo.alone);
}

/* ------------------------------------------------------------------ money */

function tender(c: SimContext, piece: Piece, till: TillState, visit: Visit, body: Body): void {
  // In shops that were saved before the money was looked for this early it is not there yet.
  findMoney(c, visit, body);
  const { payer, customer, tendered } = visit;
  const total = totalOf(visit);
  const isCard = payer.way === 'card';
  visit.stage = isCard ? 'card' : 'cash';
  if (till.clerk) till.clerk.slip = null;
  const sum = worthOf(tendered);
  c.emit('till.tendered', {
    till: till.id, customer, way: payer.way, pieces: [...tendered], sum, total, change: isCard ? 0 : sum - total, point: placeAtTill(piece, 'tray'),
  });
}

/** Somebody has asked them something. */
export function answer(c: SimContext, { customer }: Visit): void {
  const body = c.state.bodies[customer];
  if (body && !isLaying(body, c.state.tick)) makeGesture(c, body, 'talk', manners.secondsToAnswer, null);
}

/** The operator hands over what is in the hand. Too little is noticed at once, too much is given back by honest people. */
export function takeChange(c: SimContext, piece: Piece, till: TillState, visit: Visit, by: number): { verdict: 'right' | 'neat' | Mistake; cents: number } {
  const body = c.state.bodies[visit.customer] as Body;
  const { given, tendered, payer } = visit;
  const due = worthOf(tendered) - totalOf(visit);
  const over = worthOf(given) - due;
  if (over < 0) {
    makeMistake(c, till, visit, 'short', { cents: -over, by });
    return { verdict: 'short', cents: -over };
  }
  const { purse = [] } = body;
  body.purse = sorted([...purse, ...given]);
  let [returned, instead]: [Money[], Money[]] = [[], []];
  if (over > 0 && payer.honest) {
    const counted = payExactly(body.purse, over);
    // Without the right pieces they give all of it back and get what they should have got.
    returned = counted ?? [...given];
    if (!counted) instead = smallestChange(due);
    body.purse = sorted([...(without(body.purse, returned) as Money[]), ...instead]);
  }
  if (over > 0) makeMistake(c, till, visit, payer.honest ? 'over' : 'over_kept', { cents: over, by });
  const isNeat = over === 0 && given.length === smallestChange(due).length;
  visit.record.neat = due > 0 ? isNeat : null;
  pay(c, piece, till, visit, body, { by, change: [...given], returned, instead, over, kept: payer.honest ? 0 : over });
  return over > 0 ? { verdict: payer.honest ? 'over' : 'over_kept', cents: over } : { verdict: due > 0 && isNeat ? 'neat' : 'right', cents: 0 };
}

export interface Settlement {
  by: number;
  /** As it was handed over. */
  change: Money[];
  /** What an honest customer gave back of it, and what they got in its place if that was all of it. */
  returned: Money[];
  instead: Money[];
  over: number;
  /** Cents too many that somebody left with. */
  kept: number;
}

/** It is settled: the goods are theirs now. */
export function pay(c: SimContext, piece: Piece, till: TillState, visit: Visit, body: Body, { by, change, returned, instead, over, kept }: Settlement): void {
  const { customer, payer, rung, tendered, record } = visit;
  visit.stage = 'goodbye';
  if (record.neat) feel(body, 'neat');
  if (isPleased(visit)) feel(body, 'pleased');
  const seconds = secondsToBag(payer, isPleased(visit));
  visit.busy = c.state.tick + ticks(seconds);
  makeGesture(c, body, 'receive', seconds, placeAtTill(piece, 'hands'));
  const extra = leaveGoods(c, till, customer).map(({ product }) => product);
  c.emit('till.paid', {
    till: till.id, customer, by, way: payer.way, units: rung.length, total: record.total, tendered: [...tendered], change, neat: record.neat, over, returned, instead, kept,
    streak: record.streak, bag: placeAtTill(piece, 'bag'), service: serviceOf(visit, 'paid'),
  });
  if (extra.length > 0) c.emit('till.leftBehind', { till: till.id, customer, products: extra, point: placeAtTill(piece, 'bag') });
  sellGoods(c, rung.map(({ unit, price }) => ({ unit, price })), { buyer: customer, by });
  if (kept > 0) spend(c, kept, { category: 'till_differences' }, { anyway: true });

  const care = (record.mistakes.length === 0 ? 1 : 0.3) * (record.neat === false ? 0.4 : 1) * patienceOf(visit);
  const isGenerous = chance(c.rng(), tips.chance * payer.generous * care);
  const most = Math.min(tips.mostCents, Math.max(tips.leastCents, record.total * tips.part));
  const coin = isGenerous ? spareCoin(body.purse ?? [], most) : null;
  if (coin === null) return;
  body.purse = without(body.purse ?? [], [coin]) ?? [];
  record.tip = coin;
  earn(c, coin, { category: 'tips' });
  c.emit('till.tipped', { till: till.id, customer, by, pieces: [coin], cents: coin });
}

/* ------------------------------------------------------------------ mistakes and patience */

/** It shows in the face, and nowhere else. */
function feel(body: Body | undefined, what: keyof typeof manners.moods): void {
  if (body) body.mood = round(Math.min(1, Math.max(-1, body.mood + manners.moods[what])));
}

export function makeMistake(
  c: SimContext, till: TillState, visit: Visit, mistake: Mistake,
  { cents = 0, product = null, as = null, by }: { cents?: number; product?: ProductId | null; as?: ProductId | null; by: number },
): void {
  visit.record.mistakes.push(mistake);
  // Who keeps what is too much says nothing, and is not annoyed either.
  if (mistake !== 'over_kept') {
    visit.patience = Math.max(TICK, round(visit.patience - patienceRules.mistakeSeconds));
    till.streak.count = 0;
  }
  const body = c.state.bodies[visit.customer];
  // Too much is said when it is given back, and nobody minds that.
  if (mistake !== 'over' && mistake !== 'over_kept') {
    feel(body, 'mistake');
    if (body && !isLaying(body, c.state.tick)) makeGesture(c, body, 'shake', manners.secondsToShake, null);
  }
  c.emit('till.mistaken', { till: till.id, customer: visit.customer, by, mistake, cents, product, as });
}

const round = (seconds: number) => Math.round(seconds * 100) / 100;

function wait(c: SimContext, piece: Piece, till: TillState, visit: Visit, body: Body, isServed: boolean): void {
  if (visit.stage === 'goodbye') return;
  const { tick } = c.state;
  const isCalm = tick - till.served < ticks(patienceRules.calmSeconds);
  // Nobody is cross with others while it is their own hands that take so long.
  const hasOwnWork =
    isServed && isAt(body, piece, 'customer') &&
    (visit.stage === 'purse' || visit.stage === 'signing' ||
      (visit.stage === 'goods' && inHandsOfCustomer(c.state, visit.customer).length > 0 && !till.belt.some(({ customer }) => customer === visit.customer)));
  if (hasOwnWork || (isServed && isCalm)) return;
  visit.patience = round(visit.patience - TICK * (isCalm ? patienceRules.nextPart : 1));

  const left = patienceOf(visit);
  if (left <= 0) return endVisit(c, piece, till, visit, 'impatient');
  const sign = patienceRules.signs.findLastIndex((part) => left <= part) + 1;
  if (sign <= visit.signs) return;
  visit.signs = sign;
  feel(body, 'waits');
  makeGesture(c, body, sign === 2 ? 'sigh' : 'look', 1.5, null);
  c.emit('till.waited', { till: till.id, customer: visit.customer, sign, left, seconds: visit.patience });
}

/* ------------------------------------------------------------------ the end */

function sayGoodbye(c: SimContext, piece: Piece, till: TillState, visit: Visit): void {
  if (c.state.tick < visit.busy) return;
  if (visit.hasBag) return endVisit(c, piece, till, visit, visit.rung.length > 0 ? 'paid' : 'nothing');
  takeBag(c, piece, till, visit);
  const { mistakes } = visit.record;
  const givesBack = mistakes.includes('over');
  const seconds = manners.secondsToGo[till.visits.length > 1 ? 'inLine' : 'alone'];
  visit.busy = c.state.tick + ticks(seconds + (givesBack ? manners.secondsToGiveBack : 0));
  const body = c.state.bodies[visit.customer];
  if (!body) return;
  if (givesBack) makeGesture(c, body, 'pay', manners.secondsToGiveBack / PAID, placeAtTill(piece, 'tray'));
  else if (isPleased(visit)) makeGesture(c, body, 'nod', manners.secondsToGo.alone, null);
}

/** What was paid for goes into the customer's hand, if it is not there yet. */
export function takeBag(c: SimContext, piece: Piece, till: TillState, visit: Visit): void {
  const hands = c.state.bodies[visit.customer]?.hands;
  if (visit.hasBag || !hands) return;
  visit.hasBag = true;
  // A bag needs a hand: a carton picked up in the meantime has to stay here.
  putEverythingDown(c, visit.customer);
  // Whoever has something else in that hand by now takes it into the other one.
  hands[hands.left ? 'right' : 'left'] ??= { kind: 'bag', goods: visit.rung.map(({ unit }) => ({ ...unit })) };
  c.emit('till.bagTaken', { till: till.id, customer: visit.customer, point: placeAtTill(piece, 'bag') });
}

/** Puts everything down on the counter and goes, without ever having been served. For minds that have waited long enough. */
export function giveUpInLine(c: SimContext, piece: Piece, till: TillState, customer: number): void {
  const goods = leaveGoods(c, till, customer).map(({ product }) => product);
  if (goods.length > 0) c.emit('till.leftBehind', { till: till.id, customer, products: goods, point: placeAtTill(piece, 'bag') });
}

/** What somebody still holds that is not paid for stays on the counter, and so does their basket. */
function leaveGoods(c: SimContext, till: TillState, customer: number): Unit[] {
  const units = inHandsOfCustomer(c.state, customer).map((unit) => ({ ...unit }));
  const hands = c.state.bodies[customer]?.hands;
  if (hands?.left?.kind === 'basket') hands.left = null;
  if (hands?.right?.kind === 'product') hands.right = null;
  till.returns.push(...units);
  return units;
}

/** Lets go of a customer. What is not paid for stays on the counter, in the basket. */
export function endVisit(c: SimContext, piece: Piece, till: TillState, visit: Visit, outcome: Outcome): void {
  const { customer, record, since, rung, tendered } = visit;
  const body = c.state.bodies[customer] as Body | undefined;
  const isOpen = visit.stage !== 'goodbye';
  if (body?.gesture?.duration === null) body.gesture = null;
  if (outcome === 'impatient') feel(body, 'gone');
  if (isOpen) {
    const left: { unit: Unit; id: number | null; from: 'belt' | 'bag' | 'basket'; point: Place3 | null }[] = [
      ...rung.map(({ unit, id }) => ({ unit, id, from: 'bag' as const, point: placeAtTill(piece, 'bag') })),
      ...till.belt.filter((thing) => thing.customer === customer).map((thing) => ({ unit: thing.unit, id: thing.id, from: 'belt' as const, point: pointOnBelt(piece, thing) })),
    ];
    till.belt = till.belt.filter((thing) => thing.customer !== customer);
    till.returns.push(...left.map(({ unit }) => unit));
    left.push(...leaveGoods(c, till, customer).map((unit) => ({ unit, id: null, from: 'basket' as const, point: null })));
    if (body) body.purse = sorted([...(body.purse ?? []), ...tendered]);
    Object.assign(record, { units: 0, total: 0, neat: null });
    c.emit('till.abandoned', {
      till: till.id, customer, why: outcome, units: left.map(({ unit, id, from, point }) => ({ unit: id, product: unit.product, from, point })),
      pieces: visit.stage === 'cash' ? [...tendered] : [], inReturns: till.returns.length,
    });
  }
  till.visits = till.visits.filter((other) => other !== visit);
  const seconds = (c.state.tick - since) / 10;
  c.emit('till.done', { till: till.id, customer, outcome, record: { ...record, mistakes: [...record.mistakes] }, seconds, patience: patienceOf(visit), service: serviceOf(visit, outcome) });
  if (hasRoomAt(till)) c.emit('till.called', { till: till.id, place: servedAt(till) ? 1 : 0 });
}

/** How it was, from 0 to 1: waiting counts most, then mistakes, then a neat hand. */
export function serviceOf(visit: Visit, outcome: Outcome): number {
  if (outcome === 'impatient') return 0;
  const { mistakes, neat, streak } = visit.record;
  const annoyed = mistakes.filter((mistake) => mistake !== 'over_kept').length;
  const score = 0.75 * patienceOf(visit) + (neat ? 0.1 : 0.05) + Math.min(0.15, streak * 0.025) + 0.05 - 0.12 * annoyed;
  return Math.round(Math.min(1, Math.max(0, score)) * 100) / 100;
}

/** They will remember this visit. */
const isPleased = (visit: Visit): boolean => serviceOf(visit, 'paid') >= manners.pleasedFrom;

const isMoving = ({ gesture }: Body, tick: number): boolean => gesture !== null && gesture.duration !== null && tick < gesture.start + gesture.duration;
/** Has goods in the hand that belong onto the belt first. */
const isLaying = (body: Body, tick: number): boolean => body.gesture?.kind === 'put' && isMoving(body, tick);

export function makeGesture(c: SimContext, body: Body, kind: GestureKind, seconds: number, target: Place3 | null): void {
  body.gesture = { kind, start: c.state.tick, duration: Math.max(1, ticks(seconds)), target };
}
