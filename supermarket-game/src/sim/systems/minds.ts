/** Shoppers: from the pavement round the shop to the till and out again. What a mind does step by step is in src/sim/mind. */
import { groups, products } from '../../data/index';
import { kinds, type KindId } from '../../data/kinds';
import { blockedAtMost, name as nameRules, seconds } from '../../data/minds';
import type { RemarkKey } from '../../data/text/remarks.keys';
import type { GroupId, ProductId } from '../../data/types';
import { compare, compareSoon, goOn, putBack, take, ticks, turnToDoing, weigh } from '../mind/buy';
import { isInTheStreet, isLedOut, isStreetDoor } from '../mind/doors';
import { hasPaid, leaveUnpaid, standInLine } from '../mind/pay';
import { bringPerson, type PersonWish } from '../mind/person';
import { ask, comeCloser, finish, glance, hurry, listen, scan, think, turnBackFrom } from '../mind/plan';
import { feelPlace } from '../mind/places';
import { mark } from '../mind/say';
import type { Score } from '../mind/score';
import { decide } from '../mind/thought';
import { waitForSign } from '../mind/early';
import { comeUp, findNoWayIn, stepBack, turnAway, turnBack } from '../mind/outside';
import { comeIn, goAway, goOnLeaving, goOut, leaveOtherwise, leaveShop } from '../mind/visit';
import { shelvesOf } from '../look/shelves';
import { isWide } from '../nav/floor';
import { emptyDayOfLooks, type LooksState, type Miss, type TownState } from '../state/looks';
import type { Body } from '../state/people';
import { slotAt } from '../state/displays';
import type { Need, Shopper } from '../state/shoppers';
import { visitOf, type Place3 } from '../state/tills';
import type { Exit, Goal } from '../state/walking';
import { DONE, refuse, type SimContext, type SimSystem } from '../types';
import { removeBody } from './bodies';
import { walkTo } from './movement';

declare module '../types' {
  interface WorldState {
    /** Everybody who comes to shop, by the number of their body. */
    shoppers: Record<number, Shopper>;
    /** What people looked at, where they walked, and how their visits went. */
    looks: LooksState;
    /** What the town thinks of us. */
    town: TownState;
  }
  interface CommandMap {
    /** Brings somebody into the street, on their way to the shop. For tests, stages and pictures. Their money has to be a sum of coins. */
    'shopper.send': { kind: KindId; luck?: number; from?: Exit; needs?: (Pick<Need, 'group' | 'units'> & Partial<Need>)[]; money?: number };
  }
  interface ResultMap {
    'shopper.send': { id: number };
  }
  interface EventMap {
    /** Came through the door. `party` is the number of whoever of the same group came first. */
    'shopper.entered': { id: number; kind: KindId; party: number };
    /** Out of the door again. */
    'shopper.left': {
      id: number; kind: KindId; party: number; score: Score;
      /** Units and cents that were paid, and cents for what was not on the list. How many things were on it, and which of them they did not get. */
      bought: number; cents: number; whims: number; needs: number;
      without: { group: GroupId; why: Miss }[]; causes: RemarkKey[]; seconds: number;
    };
    /** Has looked in from the pavement, found the shop packed, waited a little, and walks on. */
    'shopper.turnedAway': { id: number; kind: KindId; party: number };
    /** Something has caught an eye: the head turns, the step slows. `isWanted`: it is on the list. `child`: the little one has pointed at it. */
    'shopper.noticed': { id: number; product: ProductId; slot: string; point: Place3; isWanted: boolean; child: boolean };
    /** Says something. The words belong to the key; what it is about and why stands beside it. */
    'shopper.remarked': {
      id: number; key: RemarkKey; product: ProductId | null; group: GroupId | null; slot: string | null; reason: Miss | null; point: Place3;
    };
    /** Has put something into the basket that was not on the list, because it goes with something they had, wanted or saw: `with` is that group. */
    'shopper.paired': { id: number; product: ProductId; group: GroupId; with: GroupId; slot: string; point: Place3 };
    /** Asks somebody of the shop where something is; 0 is the player. */
    'shopper.asked': { id: number; of: number; group: GroupId; product: ProductId | null };
    /** Has got an answer. `knows`: the shop has it, and they know now where. */
    'shopper.helped': { id: number; by: number; knows: boolean };
    /** Took a basket from the stack in passing, or put it back. */
    'basket.taken': { id: number; piece: number };
    'basket.returned': { id: number; piece: number };
  }
}

const exits: ReadonlySet<Exit> = new Set(['left', 'right', 'far_left', 'far_right', 'side']);
const isWhole = (value: unknown, least: number) => Number.isInteger(value) && (value as number) >= least;
const isNeed = ({ group, units, product = null }: Pick<Need, 'group' | 'units'> & Partial<Need>) =>
  groups.has(group) && isWhole(units, 1) && (product === null || (products.has(product) && products.get(product).group === group));

/** Ticks after which somebody who has lost their way starts again. */
const LOOKS_AFTER = 10;
/** Ticks from one look ahead to the next for those who walk along the shelves and search. */
const GLANCES = 10;

/* ------------------------------------------------------------------ step by step */

function act(c: SimContext, shopper: Shopper, body: Body): void {
  const { tick, clock } = c.state;
  if (shopper.thought && tick >= shopper.thought.until) decide(c, shopper, body);
  if (shopper.doing === 'queues') return standInLine(c, shopper, body);
  if (shopper.doing === 'comes' && clock.phase === 'open') {
    if (tick % 3 === 0) comeUp(c, shopper, body);
    return;
  }
  if (shopper.doing === 'comes' && clock.phase === 'morning') return waitForSign(c, shopper, body);
  if (shopper.doing === 'asks' && tick % 3 === 0) comeCloser(c, shopper, body);
  if (shopper.doing === 'searches' && (tick + shopper.id) % GLANCES === 0) glance(c, shopper, body);
  if (shopper.doing === 'goes' && isLedOut(c, shopper.id)) return findNoRoom(c, shopper);
  if (shopper.until === 0 || tick < shopper.until) {
    if (tick % LOOKS_AFTER === shopper.id % LOOKS_AFTER) lookAfter(c, shopper, body);
    return;
  }
  shopper.until = 0;
  switch (shopper.doing) {
    case 'thinks':
    case 'scans':
    // Whoever they went after was too quick for them.
    case 'asks':
      return think(c, shopper, body);
    case 'compares':
      return compare(c, shopper, body);
    case 'reaches':
      return take(c, shopper, body);
    case 'stows':
      return goOn(c, shopper, body);
    case 'weighs':
      return weigh(c, shopper, body);
    case 'returns':
      return putBack(c, shopper, body);
    case 'listens':
      return listen(c, shopper, body);
    case 'wonders':
      // There was no way in for them.
      if (shopper.record.entered === 0) return goAway(c, shopper);
      return finish(c, shopper, body);
    case 'lingers':
      return finish(c, shopper, body);
    default:
  }
}

const WALKS: Partial<Record<Shopper['doing'], Goal['to'][]>> = {
  comes: ['door'], goes: ['slot'], searches: ['point'], asks: ['body'], leaves: ['door', 'point'], away: ['away'],
};

/** Is where it wanted to be. */
function hasArrived(c: SimContext, shopper: Shopper, body: Body, goal: Goal): void {
  switch (shopper.doing) {
    case 'comes':
      // Stands before a door that was too narrow from afar, and tries it.
      if (goal.to === 'door' && goal.side === 'out') return void walkTo(c, shopper.id, { ...goal, side: 'in' });
      return comeIn(c, shopper, body);
    case 'goes':
      feelPlace(c, shopper, body, shopper.aim?.slot ?? null);
      return compareSoon(c, shopper, body);
    case 'searches':
      feelPlace(c, shopper, body, null);
      return scan(c, shopper, body);
    case 'asks':
      return ask(c, shopper, body);
    case 'leaves':
      // Or has only made way for somebody.
      return goal.to === 'door' ? goOut(c, shopper, body) : goOnLeaving(c, shopper, body);
    case 'away':
      forget(c, shopper.id);
      return removeBody(c, shopper.id);
    default:
  }
}

/**
 * Whoever was put somewhere else, or whose goal is gone, starts again from there. After closing time nobody comes any more,
 * and whoever is outside for a moment comes in only to pay.
 */
function lookAfter(c: SimContext, shopper: Shopper, body: Body): void {
  const { walking } = c.state;
  const { doing } = shopper;
  if (doing === 'comes') return shopper.record.entered > 0 ? finish(c, shopper, body) : turnAway(c, shopper);
  // The counter is not there any more.
  if (doing === 'pays' && !visitOf(c.state, shopper.id)) return finish(c, shopper, body);
  // Has just come in and stepped aside for others, out through the door again: from there one goes in like everybody else.
  if ((doing === 'searches' || doing === 'goes') && isInTheStreet(c, body)) return turnBack(c, shopper, body);
  const goals = WALKS[doing];
  const goal = walking.walks[shopper.id]?.goal;
  if (!goals || (goal && goals.includes(goal.to))) return;
  if (doing === 'leaves') leaveShop(c, shopper, body);
  else if (doing === 'away') goAway(c, shopper);
  else turnToDoing(c, shopper, 'thinks', 0.1);
}

export function sendPerson(c: SimContext, wish: PersonWish): Shopper {
  const shopper = bringPerson(c, wish);
  const body = c.state.bodies[shopper.id];
  if (body) comeUp(c, shopper, body);
  return shopper;
}

function forget(c: SimContext, id: number): void {
  delete c.state.shoppers[id];
}

const find = (c: SimContext, id: number): [Shopper, Body] | null => {
  const [shopper, body] = [c.state.shoppers[id], c.state.bodies[id]];
  return shopper && body ? [shopper, body] : null;
};

export const minds: SimSystem = {
  id: 'minds',
  part: 'minds',

  init(c) {
    c.state.shoppers = {};
    c.state.looks = { today: emptyDayOfLooks(c.state.clock.day), yesterday: null, places: {}, said: -1000, lately: {} };
    c.state.town = { reputation: nameRules.first, prices: {} };
  },

  tick(c) {
    for (const shopper of Object.values(c.state.shoppers)) {
      const body = c.state.bodies[shopper.id];
      if (body) act(c, shopper, body);
      else forget(c, shopper.id);
    }
  },

  on: {
    'door.passed'(c, { id, door, way }) {
      const found = isStreetDoor(door) ? find(c, id) : null;
      if (!found) return;
      const [shopper, body] = found;
      if (way === 'in' && shopper.doing === 'comes') comeIn(c, shopper, body);
      if (way === 'in' || shopper.doing === 'comes' || shopper.doing === 'away') return;
      if (shopper.doing === 'leaves') goOut(c, shopper, body);
      else turnBack(c, shopper, body);
    },
    'walk.arrived'(c, { id, goal }) {
      const found = find(c, id);
      if (!found || !WALKS[found[0].doing]?.includes(goal.to)) return;
      const [shopper, body] = found;
      hasArrived(c, shopper, body, goal);
    },
    'walk.blocked'(c, { id, reason, by }) {
      const found = find(c, id);
      if (!found) return;
      const [shopper] = found;
      if (reason === 'taken') return comeBackLater(c, shopper);
      if ((shopper.doing === 'comes' || shopper.doing === 'searches' || shopper.doing === 'goes') && stepBack(c, ...found, by)) return;
      // Out in the line that is waiting, not trying.
      if (shopper.doing === 'comes' || ++shopper.blocked < blockedAtMost) return;
      if (shopper.doing === 'goes') findNoRoom(c, shopper);
      else if (shopper.doing === 'searches' || shopper.doing === 'asks') {
        turnBackFrom(shopper);
        shopper.helper = null;
        turnToDoing(c, shopper, 'thinks', 0.1);
      }
    },
    'walk.failed'(c, { id, goal, reason }) {
      const found = find(c, id);
      if (!found) return;
      const [shopper, body] = found;
      if (shopper.doing === 'comes' && goal.to === 'door' && reason === 'unreachable') findNoWayIn(c, shopper, body, goal.door, goal.side);
      else if (shopper.doing === 'goes') cannotGetThere(c, shopper, reason === 'gone' ? null : reason === 'unreachable' ? 'narrow' : 'crowded');
      else if (shopper.doing === 'leaves' && goal.to === 'door') leaveOtherwise(c, shopper, body, goal.door);
      else if (shopper.doing === 'leaves' && goal.to === 'point') goOnLeaving(c, shopper, body);
      else if (shopper.doing === 'searches' || shopper.doing === 'asks') {
        // Cartons in the way: there is no sign of them in any plan of the shop, so one only learns it by going there.
        if (reason === 'unreachable' && isWide(body.radius)) mark(c, shopper, 'narrow');
        shopper.helper = null;
        turnToDoing(c, shopper, 'thinks', 0.1);
      } else if (shopper.doing === 'queues' && goal.to === 'queue') {
        // No room at the end of the line: tries again in a moment. Not so often if there is no way at all.
        const isShut = reason === 'unreachable';
        shopper.patience -= seconds.lingers * (isShut ? 3 : 1);
        if (reason === 'gone') return finish(c, shopper, body);
        if (shopper.patience <= 0) return leaveUnpaid(c, shopper, body, goal.piece, isShut ? 'narrow' : 'waited');
        turnToDoing(c, shopper, 'lingers', seconds.lingers);
      }
    },
    'goods.sold'(c, { units, total, buyer }) {
      const shopper = buyer === null ? undefined : c.state.shoppers[buyer];
      if (!shopper) return;
      shopper.record.units += units.length;
      shopper.record.cents += total;
    },
    'till.done'(c, { customer, outcome, patience, service }) {
      const found = find(c, customer);
      if (found && found[0].doing === 'pays') hasPaid(c, ...found, { outcome, patience, service });
    },
    'phase.changed'(c, { to }) {
      if (to !== 'closing') return;
      for (const shopper of Object.values(c.state.shoppers)) {
        const body = c.state.bodies[shopper.id];
        if (body) hurry(c, shopper, body);
      }
    },
    'day.closed'(c) {
      closeDay(c);
    },
    'day.began'(c, { day }) {
      c.state.looks.today.day = day;
    },
  },

  commands: {
    'shopper.send'(c, { kind, luck = 0, from = 'left', needs, money }) {
      const isKnown = kinds.has(kind) && exits.has(from) && (needs ?? []).every(isNeed);
      if (!isKnown || !Number.isInteger(luck) || (money !== undefined && !(isWhole(money, 0) && money % 5 === 0))) return refuse('bad_value');
      const wish: PersonWish = { kind, luck, from };
      if (needs) wish.needs = needs;
      if (money !== undefined) wish.money = money;
      const { id } = sendPerson(c, wish);
      return { ...DONE, id };
    },
  },
};

/** No way through to the shelf, or no place to wait beside it: once more later, and then not any more. */
function findNoRoom(c: SimContext, shopper: Shopper): void {
  const isSecond = (shopper.needs[shopper.aim?.need ?? -1]?.later ?? 0) > 0;
  if (isSecond) cannotGetThere(c, shopper, 'crowded');
  else comeBackLater(c, shopper);
}

/** Others stand there: something else first, and then again. */
function comeBackLater(c: SimContext, shopper: Shopper): void {
  if (shopper.doing !== 'goes' || !shopper.aim) return;
  const need = shopper.needs[shopper.aim.need];
  if (!need) {
    shopper.passed.push(shopper.aim.product);
    return turnToDoing(c, shopper, 'thinks', 0.1);
  }
  // The second time they wait until there is room, or until they have had enough.
  if (need.later > 0) return;
  need.known = shopper.aim.slot;
  need.later = c.state.tick + ticks(seconds.comeBack);
  turnToDoing(c, shopper, 'thinks', 0.1);
}

/** Goes without it, for this reason; or for none, if it is not there any more: then it may stand somewhere else. */
function cannotGetThere(c: SimContext, shopper: Shopper, reason: 'crowded' | 'narrow' | null): void {
  const { aim } = shopper;
  const need = aim ? shopper.needs[aim.need] : undefined;
  if (aim && !need) shopper.passed.push(aim.product);
  if (need && aim) {
    shopper.turn++;
    need.known = null;
    if (reason) {
      need.end = reason;
      mark(c, shopper, reason, { product: aim.product, group: need.group, slot: aim.slot, reason });
    }
  }
  turnToDoing(c, shopper, 'thinks', 0.1);
}

/** In the evening: what people will tell others, and where they will look for things tomorrow. */
function closeDay(c: SimContext): void {
  const { state } = c;
  // By tomorrow whoever is still on the pavement will be home.
  for (const { id } of Object.values(state.shoppers)) {
    forget(c, id);
    removeBody(c, id);
  }
  const { looks, town, stats } = state;
  const { visits } = looks.today;
  if (visits.count > 0) {
    const mean = visits.score / visits.count;
    const step = (mean - town.reputation) * nameRules.perDay * Math.min(1, visits.count / nameRules.visits);
    town.reputation = Math.round((town.reputation + step) * 100) / 100;
  }
  const yesterday = stats.days.at(-1);
  looks.places = {};
  const most: Record<GroupId, number> = {};
  for (const [slot, { noticed }] of Object.entries(yesterday?.slots ?? {})) {
    const place = shelvesOf(c).byId.get(slot)?.place;
    const product = place && slotAt(state.shop, place)?.product;
    if (!product || !products.has(product) || noticed === 0) continue;
    const { group } = products.get(product);
    if (noticed <= (most[group] ?? 0)) continue;
    most[group] = noticed;
    looks.places[group] = { slot, share: shareWhoFound(looks.today.lists[group]) };
  }
  looks.yesterday = looks.today;
  looks.today = emptyDayOfLooks(state.clock.day + 1);
}

/** Of those who looked for it today. Nobody did: then half of them would have. */
function shareWhoFound(row: Partial<Record<'got' | Miss, number>> = {}): number {
  const all = Object.values(row).reduce((sum, count) => sum + count, 0);
  return all === 0 ? 0.5 : Math.round(((row.got ?? 0) / all) * 100) / 100;
}
