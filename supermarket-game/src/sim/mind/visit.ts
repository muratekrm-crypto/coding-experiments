/** Coming in and going out: the door, the basket, and what is left of a visit afterwards. */
import { arrivals, score as scoreRules } from '../../data/minds';
import * as exact from '../../shared/exact';
import type { WorldState } from '../types';
import type { Body } from '../state/people';
import type { DayOfVisits } from '../state/looks';
import type { Shopper } from '../state/shoppers';
import type { Exit } from '../state/walking';
import { isOpenBetween, waysFor } from '../nav/floor';
import { nodeAt, type Door } from '../nav/grid';
import { wallOf } from '../nav/mover';
import { countVisitor } from '../systems/stats';
import { walkTo } from '../systems/movement';
import type { SimContext } from '../types';
import { turnToDoing } from './buy';
import { isInTheStreet, metresTo, nearestDoor, quickestDoor, type Place } from './doors';
import { luckOf } from './luck';
import { mark } from './say';
import { scoreOf } from './score';

/** Metres from the stack of baskets at which one takes one in passing. */
const BASKET_REACH = 3;

/** Through the door: from now on somebody who shops. */
export function comeIn(c: SimContext, shopper: Shopper, body: Body): void {
  if (shopper.record.entered > 0) return turnToDoing(c, shopper, 'thinks', 0.1);
  body.role = 'shopper';
  shopper.record.entered = c.state.tick;
  countVisitor(c);
  c.emit('shopper.entered', { id: shopper.id, kind: shopper.kind, party: shopper.party });
  const stack = stackNear(c.state, body);
  if (stack !== null && body.hands.left === null && body.hands.right === null && wantsBasket(shopper)) {
    body.hands.left = { kind: 'basket', goods: [] };
    c.emit('basket.taken', { id: shopper.id, piece: stack });
  }
  turnToDoing(c, shopper, 'thinks', 0.1);
}

function wantsBasket({ needs, treats }: Shopper): boolean {
  return needs.reduce((sum, { units }) => sum + units, 0) > 1 || treats > 300;
}

function stackNear({ shop }: WorldState, { x, z }: Body): number | null {
  const stack = Object.values(shop.furniture).find((piece) => piece.kind === 'basket_stack' && exact.length(piece.x - x, piece.z - z) < BASKET_REACH);
  return stack?.id ?? null;
}

/** To the door through which one is out soonest. What is still in the hands and not paid for has been put down before. */
export function leaveShop(c: SimContext, shopper: Shopper, body: Body): void {
  if (shopper.needs.length > 0 && shopper.needs.every(({ end }) => end === 'got') && shopper.record.waiting > 0.5) mark(c, shopper, 'delighted');
  turnToDoing(c, shopper, 'leaves');
  walkOut(c, shopper, quickestDoor(c, body));
}

/** Has made way for somebody, and goes on. */
export function goOnLeaving(c: SimContext, shopper: Shopper, body: Body): void {
  walkOut(c, shopper, quickestDoor(c, body));
}

/**
 * There was no getting through to a door. Two who stand before each other, with prams above all, would do so until the
 * evening: whoever has room behind goes back a little first and lets the other one past. Whoever is almost there keeps at
 * it: people who turn round in front of a door and want to the other one are in the way of all the others, and then nobody
 * gets out. From further off there may be a better way. And whoever is outside already is out, whatever stands on the step.
 */
export function leaveOtherwise(c: SimContext, shopper: Shopper, body: Body, tried: string): void {
  if (isInTheStreet(c, body)) return goOut(c, shopper, body);
  const { folds, onFoot, squeezes, sideways } = arrivals.makesWay;
  // Three prams in one corner never get away from each other. By now somebody folds theirs up and carries it.
  if (shopper.blocked >= folds) body.radius = Math.min(body.radius, onFoot);
  // And if the player stands in the only door and does not hear them, the day has to end all the same.
  if (shopper.blocked >= squeezes) body.radius = Math.min(body.radius, sideways);
  const back = roomBehind(c, body);
  if (back) {
    walkTo(c, shopper.id, { to: 'point', ...back });
    return;
  }
  const nearest = nearestDoor(c, body);
  const isAlmostThere = nearest !== null && metresTo(nearest, body) < arrivals.keepsAt;
  walkOut(c, shopper, isAlmostThere ? nearest : quickestDoor(c, body, { not: tried }));
}

/** A free place a step or two away from whoever stands right in the way. Null if nobody does, or if there is none. */
function roomBehind({ state, derived }: SimContext, body: Body): Place | null {
  const others = Object.values(state.bodies).filter(({ id }) => id !== body.id);
  const isClose = (other: Body) => metresTo(other, body) < body.radius + other.radius + arrivals.makesWay.close;
  const inTheWay = others.filter(isClose);
  if (inTheWay.length === 0) return null;
  const { cost } = waysFor(derived.walkFloor, body);
  let best: Place | null = null;
  let most = 0;
  for (let i = 0; i < 16; i++) {
    const angle = (i * Math.PI) / 8;
    const place = { x: body.x + exact.sin(angle) * arrivals.makesWay.metres, z: body.z + exact.cos(angle) * arrivals.makesWay.metres };
    // Not into a corner from which there is no way back, and not to the other side of a shelf.
    if (!cost[nodeAt(place.x, place.z)] || !isOpenBetween(derived.walkFloor, body, place, wallOf(body.radius))) continue;
    const free = Math.min(...others.map((other) => metresTo(other, place) - other.radius - body.radius));
    if (free > most) [best, most] = [place, free];
  }
  return best;
}

function walkOut(c: SimContext, shopper: Shopper, door: Door | null): void {
  if (door) walkTo(c, shopper.id, { to: 'door', door: door.id, side: 'out' });
}

/** Out on the pavement: the visit is over. */
export function goOut(c: SimContext, shopper: Shopper, body: Body): void {
  body.role = 'pedestrian';
  if (body.hands.left?.kind === 'basket' && body.hands.left.goods.length === 0) {
    body.hands.left = null;
    const stack = stackNear(c.state, body);
    if (stack !== null) c.emit('basket.returned', { id: shopper.id, piece: stack });
  }
  body.gesture = null;
  if (shopper.record.entered > 0) closeVisit(c, shopper);
  goAway(c, shopper);
}

/** Along the street, on to where they wanted to go anyway, or back. */
export function goAway(c: SimContext, shopper: Shopper): void {
  const ways: Exit[] = shopper.from === 'left' ? ['left', 'right'] : [shopper.from, 'left'];
  turnToDoing(c, shopper, 'away');
  walkTo(c, shopper.id, { to: 'away', way: ways[luckOf(shopper, 'goes on') < 0.5 ? 0 : 1] as Exit });
}

/** Into the books: what they thought of it, and what they did not get. */
function closeVisit(c: SimContext, shopper: Shopper): void {
  const { state } = c;
  const { needs, record } = shopper;
  const score = scoreOf(shopper);
  const { visits, lists } = state.looks.today;
  const without = needs.flatMap(({ group, end }) => (end === 'got' ? [] : [{ group, why: end ?? 'closed' }]));
  const sums: (keyof DayOfVisits & keyof typeof score)[] = ['found', 'price', 'waiting', 'service', 'shop'];
  visits.count++;
  visits.score += score.total;
  for (const part of sums) visits[part] = Math.round((visits[part] + score[part]) * 10) / 10;
  if (score.total >= scoreRules.good) visits.good++;
  if (score.total < scoreRules.bad) visits.bad++;
  if (without.length > 0) visits.without++;
  if (record.units === 0) visits.empty++;
  for (const { group, end } of needs) {
    const row = (lists[group] ??= {});
    row[end ?? 'closed'] = (row[end ?? 'closed'] ?? 0) + 1;
  }
  c.emit('shopper.left', {
    id: shopper.id, kind: shopper.kind, party: shopper.party, score, bought: record.units, cents: record.cents, whims: record.units > 0 ? record.whims : 0, needs: needs.length,
    without, causes: [...record.causes],
    seconds: (state.tick - record.entered) / 10,
  });
}
