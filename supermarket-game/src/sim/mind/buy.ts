/** At the shelf: comparing, reaching, a look at the price, and into the basket. */
import { points } from '../../data/attention';
import { slotPacking } from '../../data/fitting';
import { products } from '../../data/index';
import { arms, choice, lists, name, seconds } from '../../data/minds';
import type { GroupId, ProductId } from '../../data/types';
import * as exact from '../../shared/exact';
import type { Point } from '../../shared/grid';
import { headingTo, turnBetween } from '../../shared/heading';
import { shelvesOf, type Shelf } from '../look/shelves';
import type { Body, GestureKind } from '../state/people';
import { departmentOf, faceOf as tagFace, priceOf } from '../state/prices';
import { findSlot, frontOf, unitAt } from '../state/shop';
import { spentBy, type Aim, type Need, type Shopper } from '../state/shoppers';
import { goesAcross } from '../nav/mover';
import { slotAt } from '../state/displays';
import { count } from '../systems/stats';
import { stopWalking, turnTo, walkTo } from '../systems/movement';
import type { SimContext } from '../types';
import { offersNear, type Offer } from './choose';
import { luckOf } from './luck';
import { limitOf } from './price';
import { mark, say } from './say';

export const ticks = (time: number) => Math.max(1, Math.round(time * 10));

/** Metres before and beside a slot from which one gets at it without a step. */
const NEAR = { closest: 0.15, furthest: 0.7, aside: 0.7 };
/** Metres from the middle of somebody to a slot over which an arm goes at all, and before a slot to where one stands. */
const ARM = 1;
const STANDS = 0.45;

/**
 * An arm goes out to what is at most so many radians beside the nose, of somebody no faster than so many metres a second.
 * Otherwise they stop and turn first: seconds until the feet stand, seconds until a turn has begun, and radians a second.
 */
const TURN = { beside: 0.8, walks: 0.25, stops: 0.3, begins: 0.2, speed: 2.6 };

/** `target` may be anything with a place. Only the place goes into the state. */
export function gesture(c: SimContext, body: Body, kind: GestureKind, time: number, target: { x: number; y: number; z: number } | null): void {
  body.gesture = { kind, start: c.state.tick, duration: ticks(time), target: target && { x: target.x, y: target.y, z: target.z } };
}

/** The next thing this person does begins now and is over after so many seconds; 0 if something has to happen first. */
export function turnToDoing(c: SimContext, shopper: Shopper, doing: Shopper['doing'], time = 0): void {
  shopper.doing = doing;
  shopper.blocked = 0;
  shopper.until = time === 0 ? 0 : c.state.tick + ticks(time);
}

function isNear({ x, z }: Body, shelf: Shelf): boolean {
  const [dx, dz] = [x - shelf.x, z - shelf.z];
  const before = dx * shelf.outX + dz * shelf.outZ;
  return before > NEAR.closest && before < NEAR.furthest && Math.abs(dx * shelf.outZ - dz * shelf.outX) < NEAR.aside;
}

const isInReach = ({ x, z }: Body, shelf: Shelf) => exact.length(x - shelf.x, z - shelf.z) < ARM;

/** Somebody else stands there already. */
function isTaken({ state }: SimContext, { id }: Body, { x, z, outX, outZ }: Shelf): boolean {
  return Object.values(state.bodies).some((other) => other.id !== id && exact.length(other.x - x - outX * STANDS, other.z - z - outZ * STANDS) < other.radius + STANDS / 2);
}

/** An arm would have to go past somebody who stands before the shelf, and perhaps there is a better place for it. Whoever has walked up to it already has the best there is. */
function isBehind({ state }: SimContext, body: Body, shelf: Shelf): boolean {
  const walk = state.walking.walks[body.id];
  if (walk?.there && walk.goal?.to === 'slot' && walk.goal.slot === shelf.place.id) return false;
  return Object.values(state.bodies).some((other) => other !== body && other.speed < 0.1 && goesAcross(body, shelf, other));
}

/** Goes up to a slot, for something on the list (`need`) or not (−1). */
export function goFor(c: SimContext, shopper: Shopper, body: Body, { slot, product, need, because }: Omit<Aim, 'units'>): void {
  const wanted = shopper.needs[need];
  shopper.aim = { slot, product, need, because, units: wanted ? wanted.units - wanted.got : 1 };
  const shelf = shelvesOf(c).byId.get(slot);
  if (!shelf || !isNear(body, shelf)) return walkUp(c, shopper);
  shopper.turn++;
  compareSoon(c, shopper, body);
}

/** To what they have in mind. There they compare. */
function walkUp(c: SimContext, shopper: Shopper): void {
  shopper.turn++;
  turnToDoing(c, shopper, 'goes');
  if (shopper.aim) walkTo(c, shopper.id, { to: 'slot', slot: shopper.aim.slot });
}

/** The hand goes out, or else the feet: what is out of reach takes a step or two, and there another look. */
function getHold(c: SimContext, shopper: Shopper, body: Body, { shelf }: Offer): void {
  if (isInReach(body, shelf) && !isBehind(c, body, shelf)) reach(c, shopper, body, 'reaches');
  else walkUp(c, shopper);
}

/**
 * Stands still with the chest towards it: nobody reaches behind their own back, or in passing. Seconds until they stand
 * like that, 0 if they do.
 */
function face(c: SimContext, { id }: Shopper, body: Body, at: Point): number {
  if (c.state.walking.walks[id]?.there === false) stopWalking(c, id);
  const heading = headingTo(body, at);
  const beside = Math.abs(turnBetween(body.heading, heading));
  if (beside > TURN.beside) turnTo(c, id, heading);
  return Math.max(beside > TURN.beside ? TURN.begins + beside / TURN.speed : 0, body.speed > TURN.walks ? TURN.stops : 0);
}

/** Stands in front of it now. */
export function compareSoon(c: SimContext, shopper: Shopper, body: Body): void {
  const shelf = shopper.aim && shelvesOf(c).byId.get(shopper.aim.slot);
  if (!shelf) return turnToDoing(c, shopper, 'thinks', 0.1);
  // One looks while one turns.
  const time = Math.max(seconds.compare, face(c, shopper, body, shelf));
  gesture(c, body, 'look', time, shelf);
  turnToDoing(c, shopper, 'compares', time);
}

/** Has had a look: which one, and at this price? */
export function compare(c: SimContext, shopper: Shopper, body: Body): void {
  const { aim } = shopper;
  if (!aim) return turnToDoing(c, shopper, 'thinks', 0.1);
  const need = shopper.needs[aim.need];
  const group = need?.group ?? products.get(aim.product).group;
  const offers = offersNear(c, shopper, body, group, need?.product ?? null, aim);
  const [first] = offers;
  if (!first) return findEmpty(c, shopper, need ?? null, aim.slot, aim.product);

  for (const { ratio, product } of offers.slice(0, 2)) readPrice(c, shopper, product, ratio);
  const { limit, purse } = meansOf(c, shopper, aim, group);
  const possible = offers.filter(({ ratio, price }) => ratio <= limit && price <= purse);
  const [best] = possible;
  // Nobody pushes in for the best one if another one that will do is at hand.
  const isAway = best && !isInReach(body, best.shelf) && isTaken(c, body, best.shelf);
  const chosen = (isAway && possible.find(({ shelf }) => isInReach(body, shelf))) || best;
  const isDear = first.ratio > Math.max(1, limit);
  if (first !== best && isDear) {
    // What they would have liked is too dear. Nobody says so of a fair price.
    if (body.hands.right === null && isInReach(body, first.shelf) && luckOf(shopper, `weighs ${first.product}`) < choice.weighs) {
      shopper.aim = { ...aim, slot: first.shelf.place.id, product: first.product };
      return reach(c, shopper, body, 'weighs');
    }
    mark(c, shopper, 'dear', { product: first.product, group, slot: first.shelf.place.id });
  }
  if (!chosen) return letGo(c, shopper, body, need ?? null, group, offers, isDear);
  const isHere = isInReach(body, chosen.shelf);
  const stocksUp = isHere && need !== undefined && need.got === 0 && tagFace(c.state, chosen.product) === 'bargain' && luckOf(shopper, `stocks up ${group}`) < lists.stocksUp;
  shopper.aim = { ...aim, slot: chosen.shelf.place.id, product: chosen.product, units: aim.units + (stocksUp ? 1 : 0) };
  getHold(c, shopper, body, chosen);
}

/** What they would give for this: a price compared with the fair one, and the cents they have for it. */
function meansOf(c: SimContext, shopper: Shopper, { need, because }: Aim, group: GroupId): { limit: number; purse: number } {
  const money = shopper.money - spentBy(c.state, shopper);
  if (shopper.needs[need]) return { limit: limitOf(shopper, group, 'list'), purse: money };
  return { limit: limitOf(shopper, group, because === null ? 'whim' : 'company'), purse: Math.min(money, shopper.treats - shopper.record.whims) };
}

/** Whoever reads a price remembers it, and tells others what the shop is like. */
function readPrice(c: SimContext, { record }: Shopper, product: ProductId, ratio: number): void {
  record.prices = Math.round((record.prices + ratio) * 1e3) / 1e3;
  record.priced++;
  const { prices } = c.state.town;
  const department = departmentOf(product);
  const known = prices[department] ?? 1;
  prices[department] = Math.round((known + (ratio - known) * name.prices) * 1e4) / 1e4;
}

/** Nothing of the kind stands here, or not any more. */
function findEmpty(c: SimContext, shopper: Shopper, need: Need | null, slot: string, expected: ProductId): void {
  const place = shelvesOf(c).byId.get(slot)?.place;
  const now = place ? slotAt(c.state.shop, place) : null;
  const isSoldOut = now?.product === expected && now.count === 0;
  if (!need) {
    shopper.passed.push(expected);
  } else {
    if (isSoldOut) need.gone = expected;
    else if (need.known === slot) mark(c, shopper, 'moved', { product: expected, group: need.group, slot });
    Object.assign(need, { known: null, sure: false });
    shopper.turn++;
  }
  turnToDoing(c, shopper, 'thinks', 0.4);
}

/** Leaves it standing. */
function letGo(c: SimContext, shopper: Shopper, body: Body, need: Need | null, group: string, offers: readonly Offer[], isDear: boolean): void {
  if (need) {
    need.end = isDear ? 'dear' : 'purse';
    if (!isDear) mark(c, shopper, 'dear', { product: offers[0]?.product ?? null, group, reason: 'purse' });
  }
  for (const { product } of offers) if (!shopper.passed.includes(product)) shopper.passed.push(product);
  shopper.turn++;
  gesture(c, body, 'shrug', seconds.shrug, null);
  turnToDoing(c, shopper, 'thinks', seconds.shrug);
}

const isLow = (y: number) => y < arms.low;

/** Seconds until a hand is on something at this height. */
function timeToReach(y: number): number {
  return isLow(y) ? seconds.kneel : y > arms.high ? seconds.stretch : seconds.reach;
}

/** Stretches an arm out to the unit that stands in front. */
function reach(c: SimContext, shopper: Shopper, body: Body, doing: 'reaches' | 'weighs'): void {
  const { aim } = shopper;
  const found = aim && findSlot(c.state.shop, aim.slot);
  if (!aim || !found || found.slot.count === 0 || found.slot.product !== aim.product) return turnToDoing(c, shopper, 'compares', 0.1);
  const { piece, level, index, slot } = found;
  const packing = slotPacking(piece.kind, level, aim.product);
  const front = frontOf(piece, level, index);
  const place = packing.places[Math.min(slot.pulled, packing.places.length - 1)];
  const target = place ? unitAt(front, place) : front;
  // Once: whoever finds no room to turn, with a pram for instance, reaches as they stand.
  const turn = shopper.doing === doing ? 0 : face(c, shopper, body, target);
  if (turn > 0) {
    // `take` or `weigh` sends them here again.
    gesture(c, body, 'look', turn, target);
    return turnToDoing(c, shopper, doing, turn);
  }
  const time = timeToReach(target.y);
  gesture(c, body, 'reach', time, target);
  turnToDoing(c, shopper, doing, time);
}

/** The hand has closed around it. */
export function take(c: SimContext, shopper: Shopper, body: Body): void {
  const { aim, id } = shopper;
  if (!aim) return turnToDoing(c, shopper, 'thinks', 0.1);
  // Has only turned round to it until now.
  if (body.gesture?.kind !== 'reach') return reach(c, shopper, body, 'reaches');
  const { hands } = body;
  // The first thing stays in the hand if there is no basket. For the second one there is a net in every coat pocket.
  if (hands.left === null && hands.right?.kind === 'product') {
    const { kind: _, ...unit } = hands.right;
    hands.left = { kind: 'basket', goods: [unit] };
    hands.right = null;
  }
  notice(c, shopper, aim.slot, aim.product, aim.need >= 0);
  const taken = c.do({ type: 'slot.take', slot: aim.slot, into: hands.left?.kind === 'basket' ? 'basket' : 'hand', by: id });
  // Somebody was faster.
  if (!taken.ok) return turnToDoing(c, shopper, 'compares', 0.3);
  const [unit] = taken.units;
  const need = shopper.needs[aim.need];
  shopper.turn++;
  if (need) need.got++;
  else shopper.record.whims += unit?.sticker ?? unit?.seen ?? 0;
  const canPay = priceOf(c.state, aim.product) <= shopper.money - spentBy(c.state, shopper);
  aim.units = canPay ? aim.units - 1 : 0;
  if (!hasMore(c, aim)) isDone(c, shopper, body, need ?? null);
  stow(c, shopper, body, need && need.got > 1 ? seconds.another : isLow(body.gesture?.target?.y ?? arms.low) ? seconds.rise : seconds.stow);
}

/** Into the basket with it, or under the arm. Nobody walks on before that. */
function stow(c: SimContext, shopper: Shopper, body: Body, time: number): void {
  gesture(c, body, 'put', time, null);
  turnToDoing(c, shopper, 'stows', time);
}

function hasMore(c: SimContext, { units, slot, product }: Aim): boolean {
  const now = findSlot(c.state.shop, slot)?.slot;
  return units > 0 && now?.product === product && now.count > 0;
}

/** It is in the basket: another one of the same, or on to something else. */
export function goOn(c: SimContext, shopper: Shopper, body: Body): void {
  const { aim } = shopper;
  body.gesture = null;
  if (aim && hasMore(c, aim)) return reach(c, shopper, body, 'reaches');
  const need = aim && shopper.needs[aim.need];
  // Somebody else was faster with the last one of them.
  if (need && need.end === null) isDone(c, shopper, body, need);
  turnToDoing(c, shopper, 'thinks', 0.1);
}

/** Has all it wanted of this, or all there is. */
function isDone(c: SimContext, shopper: Shopper, body: Body, need: Need | null): void {
  if (need) need.end = 'got';
  shopper.turn++;
  please(c, shopper, body, need);
}

/** It was cheap, or a find, or a surprise. */
function please(c: SimContext, shopper: Shopper, body: Body, need: Need | null): void {
  const { aim } = shopper;
  if (!aim) return;
  const about = { product: aim.product, group: products.get(aim.product).group, slot: aim.slot };
  body.mood = Math.min(1, body.mood + 0.15);
  if (!need && aim.because) {
    const point = { x: body.x, y: body.eye, z: body.z };
    c.emit('shopper.paired', { id: shopper.id, product: aim.product, group: about.group, with: aim.because, slot: aim.slot, point });
  }
  if (tagFace(c.state, aim.product) === 'bargain') mark(c, shopper, 'cheap', about);
  else if (!need) mark(c, shopper, 'surprise', about);
  else if (shopper.round.length >= 3 && need.known === null) say(c, shopper, 'found', about);
}

/** Has taken it into the hand and turned the tag round. */
export function weigh(c: SimContext, shopper: Shopper, body: Body): void {
  const { aim, id } = shopper;
  if (!aim) return turnToDoing(c, shopper, 'thinks', 0.1);
  if (body.hands.right === null) {
    if (body.gesture?.kind !== 'reach') return reach(c, shopper, body, 'weighs');
    notice(c, shopper, aim.slot, aim.product, aim.need >= 0);
    const taken = c.do({ type: 'slot.take', slot: aim.slot, into: 'hand', by: id });
    if (!taken.ok) return turnToDoing(c, shopper, 'compares', 0.3);
    shopper.turn++;
    gesture(c, body, 'look', seconds.weigh, { x: body.x, y: body.eye - 0.45, z: body.z });
    return turnToDoing(c, shopper, 'weighs', seconds.weigh);
  }
  mark(c, shopper, 'dear', { product: aim.product, group: products.get(aim.product).group, slot: aim.slot });
  body.mood = Math.max(-1, body.mood - 0.2);
  const shelf = shelvesOf(c).byId.get(aim.slot);
  const time = timeToReach(shelf?.y ?? arms.low);
  gesture(c, body, 'put', time, shelf ?? null);
  turnToDoing(c, shopper, 'returns', time);
}

/** Puts it back, and looks what else there is. */
export function putBack(c: SimContext, shopper: Shopper, body: Body): void {
  const { aim, id } = shopper;
  if (aim && body.hands.right?.kind === 'product') {
    const done = c.do({ type: 'slot.putBack', slot: aim.slot, by: id });
    // The slot is gone or full: then they do buy it.
    if (!done.ok) return keepIt(c, shopper, body);
    shopper.turn++;
  }
  if (aim) {
    const need = shopper.needs[aim.need];
    const group = products.get(aim.product).group;
    if (!shopper.passed.includes(aim.product)) shopper.passed.push(aim.product);
    const { limit, purse } = meansOf(c, shopper, aim, group);
    const other = offersNear(c, shopper, body, group, need?.product ?? null, null).find(({ ratio, price, product }) => ratio <= limit && price <= purse && product !== aim.product);
    if (other) {
      shopper.aim = { ...aim, slot: other.shelf.place.id, product: other.product };
      return getHold(c, shopper, body, other);
    }
    if (need) need.end = 'dear';
    shopper.turn++;
  }
  turnToDoing(c, shopper, 'thinks', 0.2);
}

function keepIt(c: SimContext, shopper: Shopper, body: Body): void {
  const { right } = body.hands;
  if (right?.kind === 'product' && body.hands.left?.kind === 'basket') {
    const { kind: _, ...unit } = right;
    body.hands.left.goods.push(unit);
    body.hands.right = null;
  }
  const need = shopper.aim && shopper.needs[shopper.aim.need];
  if (need) Object.assign(need, { got: need.got + 1, end: 'got' });
  if (shopper.aim) shopper.aim.units = 0;
  shopper.turn++;
  stow(c, shopper, body, seconds.stow);
}

/** It is in their eye now, and in the statistics: nobody buys what they never noticed. */
export function notice(c: SimContext, shopper: Shopper, slot: string, product: ProductId, isOnList: boolean, child = false): void {
  if ((shopper.seen[product] ?? 0) >= points.notice) return;
  if ((shopper.seen[product] ?? 0) < points.look) count(c, 'looks', product, slot);
  shopper.seen[product] = points.notice;
  count(c, 'noticed', product, slot);
  const shelf = shelvesOf(c).byId.get(slot);
  if (!shelf) return;
  c.emit('shopper.noticed', { id: shopper.id, product, slot, isWanted: isOnList, child, point: { x: shelf.x, y: shelf.y, z: shelf.z } });
}

