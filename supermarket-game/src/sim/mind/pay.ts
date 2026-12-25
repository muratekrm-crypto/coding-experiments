/** From the shelves to the counter: which till, standing in line, and what happens when it takes too long. */
import { kinds } from '../../data/kinds';
import { lines } from '../../data/minds';
import * as exact from '../../shared/exact';
import type { Payer } from '../state/tills';
import { hasRoomAt } from '../state/tills';
import type { Body } from '../state/people';
import type { Shopper } from '../state/shoppers';
import { hasArrived, lineOf, standsAt } from '../nav/ask';
import { giveUpInLine } from '../till/customer';
import { walkTo } from '../systems/movement';
import type { SimContext, WorldState } from '../types';
import { gesture, turnToDoing } from './buy';
import { between, luckOf } from './luck';
import { mark } from './say';
import { leaveShop } from './visit';

const TICK = 0.1;

export function hasGoods({ hands }: Body): boolean {
  return hands.right?.kind === 'product' || (hands.left?.kind === 'basket' && hands.left.goods.length > 0);
}

/** The till at which it will be over soonest, as far as one can see: with those in line, and those who are on their way there and will be first. */
export function goToPay(c: SimContext, shopper: Shopper, body: Body): void {
  const { state } = c;
  let best: number | null = null;
  let least = Infinity;
  for (const till of Object.values(state.tills)) {
    const piece = state.shop.furniture[till.id];
    if (!piece) continue;
    const line = lineOf(c, till.id);
    const metres = exact.length(piece.x - body.x, piece.z - body.z);
    const isFirst = (other: Shopper) => {
      const at = other.doing === 'queues' && other.id !== shopper.id && tillOf(state, other) === till.id && !line.includes(other.id) ? state.bodies[other.id] : undefined;
      return at !== undefined && exact.length(piece.x - at.x, piece.z - at.z) < metres;
    };
    const ahead = line.length + Object.values(state.shoppers).filter(isFirst).length;
    const seconds = (ahead + (till.operator === null ? 2 : 0)) * lines.perPerson + metres / body.pace;
    if (seconds < least) [best, least] = [till.id, seconds];
  }
  if (best === null) return leaveShop(c, shopper, body);
  turnToDoing(c, shopper, 'queues');
  walkTo(c, shopper.id, { to: 'queue', piece: best });
}

/** The till somebody walks to or stands at. */
function tillOf({ walking }: WorldState, { id }: Shopper): number | null {
  const goal = walking.walks[id]?.goal;
  return goal?.to === 'queue' ? goal.piece : null;
}

/** Closes up, puts the goods on the belt when it is their turn, and grows impatient before that. */
export function standInLine(c: SimContext, shopper: Shopper, body: Body): void {
  const { state } = c;
  const number = tillOf(state, shopper);
  const till = number === null ? undefined : state.tills[number];
  const piece = number === null ? undefined : state.shop.furniture[number];
  if (!till || !piece) return goToPay(c, shopper, body);
  const isInLine = lineOf(c, till.id).includes(shopper.id);
  // Came to where the line ended when it set out. The others have moved up since.
  if (!isInLine && state.walking.walks[shopper.id]?.there) walkTo(c, shopper.id, { to: 'queue', piece: till.id });

  const isStanding = isInLine && state.tick - till.served > lines.stands * 10;
  const before = shopper.patience;
  shopper.patience = Math.round((before - TICK * (isStanding ? 1 : lines.moving)) * 1000) / 1000;
  const first = patienceAtFirst(shopper);
  const sign = lines.signs.find(({ left }) => before > left * first && shopper.patience <= left * first);
  if (sign) gesture(c, body, sign.gesture, sign.seconds, null);
  if (shopper.patience <= 0) return leaveUnpaid(c, shopper, body, till.id, 'waited');
  if (!isInLine || state.tick % 2 !== 0 || !hasRoomAt(till)) return;
  if (standsAt(c, till.id, 0) !== shopper.id && standsAt(c, till.id, 1) !== shopper.id) return;
  const joined = c.do({ type: 'till.join', till: till.id, by: shopper.id, payer: payerOf(shopper) });
  if (joined.ok) turnToDoing(c, shopper, 'pays');
  else if (joined.reason === 'nothing_in_hands') leaveShop(c, shopper, body);
  // First in line, and nothing moves any more: something stands where a customer should.
  else if (joined.reason === 'out_of_reach' && hasArrived(c, shopper.id) && standsAt(c, till.id, 0) === shopper.id) leaveUnpaid(c, shopper, body, till.id, 'narrow');
}

/** Has had enough of the line, or does not get to the counter at all. What it has found stays behind there. */
export function leaveUnpaid(c: SimContext, shopper: Shopper, body: Body, number: number, why: 'waited' | 'narrow'): void {
  const { shop, tills } = c.state;
  const [piece, till] = [shop.furniture[number], tills[number]];
  body.mood = Math.max(-1, body.mood - 0.6);
  goesWithout(c, shopper, why);
  if (piece && till) giveUpInLine(c, piece, till, shopper.id);
  leaveShop(c, shopper, body);
}

/** How this person pays. */
function payerOf(shopper: Shopper): Payer {
  const kind = kinds.get(shopper.kind);
  return {
    way: wayOf(shopper),
    honest: luckOf(shopper, 'honest') < kind.honest,
    patience: Math.max(10, Math.round(shopper.patience)),
    generous: Math.round(between(shopper, 'generous', kind.generous) * 100) / 100,
    secondsPerUnit: kind.lays,
    account: shopper.money,
  };
}

export function wayOf(shopper: Pick<Shopper, 'kind' | 'luck'>): Payer['way'] {
  const { pays } = kinds.get(shopper.kind);
  const ways = Object.entries(pays) as [Payer['way'], number][];
  let rest = luckOf(shopper, 'pays') * ways.reduce((sum, [, weight]) => sum + weight, 0);
  for (const [way, weight] of ways) {
    rest -= weight;
    if (rest < 0) return way;
  }
  return 'round';
}

/** It is over at the counter, one way or the other. */
export function hasPaid(c: SimContext, shopper: Shopper, body: Body, { outcome, patience, service }: { outcome: string; patience: number; service: number }): void {
  const { record } = shopper;
  record.waiting = Math.round(patience * (shopper.patience / Math.max(1, patienceAtFirst(shopper))) * 100) / 100;
  record.service = service;
  if (outcome === 'impatient') goesWithout(c, shopper, 'waited');
  leaveShop(c, shopper, body);
}

/** Whatever it had found stays on the counter. It goes home without any of it, and that is how it will remember the visit. */
function goesWithout(c: SimContext, shopper: Shopper, why: 'waited' | 'narrow'): void {
  mark(c, shopper, why === 'waited' ? 'waiting' : 'narrow');
  shopper.record.waiting = 0;
  for (const need of shopper.needs) if (need.end === 'got') need.end = why;
}

export function patienceAtFirst(shopper: Shopper): number {
  return Math.round(between(shopper, 'patience', kinds.get(shopper.kind).patience));
}
