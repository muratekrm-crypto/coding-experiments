/**
 * A monkey for the whole simulation: it gives thousands of commands without sense. Whatever happens, no can of peas and
 * no cent may come from nowhere or get lost.
 *
 * A new system adds a tribe to `tribes`: what may be done (`makers`), where one has to stand for it (`goTo`), and what
 * has to have happened at least once, so that the test proves that it got that far (`proof`).
 */
import { expect } from 'vitest';
import { furniture, groups, lines, products, rooms } from '../../src/data/index';
import { kinds, type KindId } from '../../src/data/kinds';
import { usualClerk } from '../../src/data/tills';
import type { FurnitureKind, ProductId, RoomId } from '../../src/data/types';
import { PIECES } from '../../src/shared/coins';
import { toTurn, type Point } from '../../src/shared/grid';
import { chance, createRng, int, pick, range, type Rng } from '../../src/shared/rng';
import { createSim, hashState, loadSim, replay } from '../../src/sim/kernel';
import { exitPoint } from '../../src/sim/nav/places';
import type { Hands } from '../../src/sim/state/people';
import { slotId, type Carton, type Piece } from '../../src/sim/state/shop';
import { inHandsOfCustomer, operatedBy, standAt } from '../../src/sim/state/tills';
import type { Exit, Goal } from '../../src/sim/state/walking';
import { nextMove } from '../../src/sim/till/clerk';
import type { Command, Sim, SimEvent } from '../../src/sim/types';
import { audit } from '../../src/test/audit';
import { presets } from '../../src/test/presets';
import { withOutside } from './shop-helpers';

/** How often it comes, compared with the others, and what it is. */
type Maker = [weight: number, make: () => Command];

export interface Tribe {
  name: string;
  makers(at: Moment): Maker[];
  /** Puts whoever acts where the command needs them. False if that is not the business of this tribe. */
  goTo?(at: Moment, command: Command): boolean;
  /** What is counted, by the name under which it is reported. */
  proof: Record<string, (event: SimEvent) => boolean>;
  /** The same for commands that have to be refused. */
  refused?: Record<string, (command: Command, reason: string) => boolean>;
  /** What is wrong with the world, besides what `audit` finds. */
  mistakes?(sim: Sim): string[];
}

/* ------------------------------------------------------------------ what a maker can choose from */

type Moment = ReturnType<typeof momentOf>;

/** The world as it is, who acts next, and dice that find something sensible more often than not. */
function momentOf(sim: Sim, dice: Rng) {
  const { shop, bodies, player } = sim.state;
  const people = Object.keys(bodies).map(Number);
  const pieces = Object.values(shop.furniture);
  const cartons = Object.values(shop.cartons);
  const some = <T>(list: readonly T[], other: T): T => (list.length > 0 && !chance(dice, 0.03) ? pick(dice, list) : other);
  const by = chance(dice, 0.3) ? some(people, 9999) : 0;
  const hands: Hands | undefined = by ? bodies[by]?.hands : player.hands;
  const heldCarton: Carton | undefined = hands?.right?.kind === 'carton' ? shop.cartons[hands.right.carton] : undefined;
  const somePiece = (): number => some<Piece | undefined>(pieces, undefined)?.id ?? 9999;
  const slot = (): string => {
    const piece = some<Piece | undefined>(pieces.filter(({ slots }) => slots.some((level) => level.length > 0)), undefined);
    return piece ? slotId(piece.id, int(dice, 0, piece.slots.length - 1), int(dice, 0, 1)) : '0:0:0';
  };
  return {
    sim, dice, people, pieces, cartons, some, by, hands, heldCarton, somePiece, slot,
    /** A slot with the goods that are in the hands, or any. */
    slotFor(product: ProductId | undefined): string {
      const own = pieces.flatMap((piece) => piece.slots.flatMap((level, l) => level.map((content, i) => ({ content, name: slotId(piece.id, l, i) }))));
      const fitting = own.filter(({ content }) => content.product === product || content.count === 0);
      return fitting.length > 0 && chance(dice, 0.7) ? pick(dice, fitting).name : slot();
    },
    product: (): ProductId => some(products.all.map(({ id }) => id), 'moon_cheese'),
    carton: () => some<Carton | undefined>(cartons, undefined)?.id ?? 9999,
    body: () => some(people, 9999),
    /** Somebody with goods that are not paid for, if there is anybody. */
    shopper: () => some(people.filter((id) => inHandsOfCustomer(sim.state, id).length > 0), people[0] ?? 9999),
    spot: (): Point => (chance(dice, 0.5) ? { x: range(dice, 0, 8), z: range(dice, -9.5, 3) } : { x: range(dice, 0, 21), z: range(dice, -21, 3.5) }),
    /** On or beside another carton. */
    nextTo(): Point {
      const { at } = pick(dice, cartons);
      return 'x' in at ? { x: at.x + range(dice, -0.3, 0.3), z: at.z + range(dice, -0.3, 0.3) } : { x: 3, z: 1.5 };
    },
    count: () => (chance(dice, 0.4) ? {} : { count: int(dice, chance(dice, 0.1) ? -1 : 1, 40) }),
    grid: (from: number, to: number) => int(dice, from * 4, to * 4) / 4,
    /** The player or a body stands there now. */
    place(who: number, { x, z }: Point): void {
      if (who) sim.do({ type: 'body.place', body: { id: who, x, z } });
      else sim.do({ type: 'player.pose', x, z, heading: 0, pitch: 0, crouched: chance(dice, 0.3) });
    },
  };
}

/* ------------------------------------------------------------------ tribes */

const goods: Tribe = {
  name: 'goods',
  makers: ({ dice, cartons, by, hands, heldCarton, somePiece, slot, slotFor, product, carton, spot, nextTo, count }) => [
    [14, () => ({ type: 'slot.pour', slot: slotFor(heldCarton?.product), by, ...count(), ...(chance(dice, 0.3) ? { carton: carton() } : {}) })],
    [6, () => ({ type: 'slot.sweep', slot: slot(), by, ...count() })],
    [12, () => ({ type: 'slot.take', slot: slot(), by, ...count(), into: chance(dice, 0.7) ? 'basket' : 'hand' })],
    [6, () => ({ type: 'slot.putBack', slot: slotFor(hands?.right?.kind === 'product' ? hands.right.product : undefined), by })],
    [3, () => ({ type: 'slot.face', slot: slot(), by })],
    [3, () => ({ type: 'slot.swap', a: slot(), b: slot(), by })],
    [heldCarton?.kind === 'tray' ? 12 : 1, () => ({ type: 'slot.exchange', slot: slot(), ...(chance(dice, 0.5) && { to: slot() }), by })],
    [2, () => ({ type: 'slot.reserve', slot: slot(), product: chance(dice, 0.3) ? null : product() })],
    [2, () => ({ type: 'goods.discard', by, what: chance(dice, 0.5) ? 'all' : 'spoiled', ...pick(dice, [{}, { slot: slot() }, { carton: carton() }]) })],
    [1, () => ({ type: 'slot.fill', slot: slot(), product: product(), count: int(dice, 0, 30), pulled: int(dice, 0, 3) })],
    [8, () => ({ type: 'carton.take', carton: carton(), by })],
    [heldCarton ? 14 : 2, () => ({ type: 'carton.put', ...(chance(dice, 0.4) && cartons.length > 0 ? nextTo() : spot()), heading: range(dice, 0, 6), by })],
    [heldCarton ? 14 : 1, () => ({ type: 'carton.store', place: slotId(somePiece(), int(dice, 0, 4), int(dice, 0, 1)), by })],
    [heldCarton && !heldCarton.open ? 10 : 1, () => ({ type: 'carton.open', by, ...(chance(dice, 0.3) ? { carton: carton() } : {}) })],
    [heldCarton?.count === 0 ? 10 : 2, () => ({ type: 'carton.flatten', by, ...(chance(dice, 0.5) ? { carton: carton() } : {}) })],
    [hands?.left?.kind === 'cards' ? 4 : 1, () => ({ type: 'cards.drop', by })],
  ],
  goTo({ sim, dice, place }, command) {
    const { shop } = sim.state;
    const { slot, a, place: rack, carton, by = 0, x, z } = command as { slot?: string; a?: string; place?: string; carton?: number; by?: number; x?: number; z?: number };
    const at = carton === undefined ? undefined : shop.cartons[carton]?.at;
    const goal =
      shop.furniture[Number((slot ?? a ?? rack ?? '').split(':')[0])] ??
      (at && 'x' in at ? at : at?.where === 'rack' ? shop.furniture[at.piece] : x !== undefined && z !== undefined ? { x, z } : undefined);
    if (!goal || command.type.startsWith('furniture')) return false;
    const [angle, far] = [range(dice, 0, 6.28), range(dice, 0.7, 1.5)];
    place(by, { x: goal.x + far * Math.sin(angle), z: goal.z + far * Math.cos(angle) });
    return true;
  },
  proof: {
    'poured into a slot': ({ type }) => type === 'slot.poured',
    'taken into a basket': (event) => event.type === 'slot.taken' && event.into === 'basket',
    'put back': ({ type }) => type === 'slot.returned',
    'goods from the tray in place of others': (event) => event.type === 'slot.poured' && event.count > 1 && event.left === 0,
    'thrown away': ({ type }) => type === 'goods.discarded',
    'gone off': (event) => event.type === 'goods.lost' && event.why === 'spoiled',
    'carton stored in a rack': ({ type }) => type === 'carton.stored',
    'cards dropped': ({ type }) => type === 'cards.dropped',
  },
};

const house: Tribe = {
  name: 'house',
  makers: ({ dice, by, somePiece, some, grid }) => {
    const kind = () => some<string>(furniture.all.map(({ id }) => id), 'throne') as FurnitureKind;
    return [
      [7, () => ({ type: 'furniture.buy', kind: kind(), x: grid(0, 21), z: grid(-21, 3), rot: toTurn(int(dice, 0, 3)) })],
      [2, () => ({ type: 'furniture.move', piece: somePiece(), x: grid(0, 8), z: grid(-9, 0), rot: toTurn(int(dice, 0, 3)) })],
      [0.5, () => ({ type: 'furniture.sell', piece: somePiece() })],
      [0.3, () => ({ type: 'furniture.switch', piece: somePiece(), on: chance(dice, 0.5), by })],
      [0.5, () => ({ type: 'room.buy', room: pick(dice, rooms.all).id as RoomId })],
      [0.2, () => ({ type: 'room.use', room: pick(dice, rooms.all).id as RoomId, use: chance(dice, 0.5) ? 'sales' : 'storage' })],
    ];
  },
  proof: {
    'furniture bought': ({ type }) => type === 'furniture.bought',
    'furniture moved': ({ type }) => type === 'furniture.moved',
    'furniture sold': ({ type }) => type === 'furniture.sold',
  },
};

const trade: Tribe = {
  name: 'trade',
  makers: ({ sim, dice, product }) => [
    [0.5, () => ({ type: 'line.open', line: pick(dice, lines.all).id })],
    [6, () => ({ type: 'order.write', product: chance(dice, 0.8) ? pick(dice, products.all.filter(({ line }) => sim.state.orders.open.includes(line))).id : product(), cartons: int(dice, 0, 4) })],
    [1.5, () => ({ type: 'order.send' })],
    [0.5, () => ({ type: 'order.repeat' })],
    [0.3, () => ({ type: 'order.clear' })],
    [1, () => ({ type: 'order.express', product: product() })],
    [1, () => ({ type: 'price.set', product: product(), price: chance(dice, 0.2) ? null : int(dice, 0, 60) * 5 })],
    [0.5, () => ({ type: 'price.rule', department: pick(dice, ['groceries', 'sweets', 'dairy']), rule: chance(dice, 0.2) ? null : { percent: int(dice, -60, 50), rounding: pick(dice, [5, 10, 95] as const) } })],
  ],
  proof: {
    'order arrived': ({ type }) => type === 'order.arrived',
    'price changed': ({ type }) => type === 'price.changed',
  },
};

/** Days, and people who come and go. */
const days: Tribe = {
  name: 'days',
  makers: ({ sim, dice, people, body, spot, slot }) => {
    const { phase } = sim.state.clock;
    return [
      [people.length < 5 ? 1 : 0, () => ({ type: 'body.place', body: { role: 'staff', ...spot() } })],
      [people.length < 6 ? 5 : 0, () => ({ type: 'test.enter', ...spot() })],
      [12, () => ({ type: 'slot.take', slot: slot(), by: body(), into: 'basket', count: int(dice, 1, 3) })],
      [1, () => ({ type: 'test.checkout', customer: body() })],
      [phase === 'closing' ? 20 : 1.5, () => ({ type: 'test.leave', body: body() })],
      [1, () => ({ type: 'test.rain', hours: range(dice, 0, 1.5) })],
      [phase === 'morning' ? 5 : 0.5, () => ({ type: 'shop.open' })],
      [0.3, () => ({ type: 'shop.close' })],
      [phase === 'evening' ? 20 : 0.5, () => ({ type: 'day.end' })],
    ];
  },
  proof: {
    'day closed': ({ type }) => type === 'day.closed',
    sold: ({ type }) => type === 'goods.sold',
    stolen: (event) => event.type === 'goods.lost' && event.why === 'stolen',
  },
};

const tills: Tribe = {
  name: 'tills',
  makers({ sim, dice, by, body, shopper, some, slot }) {
    const all = Object.values(sim.state.tills);
    const paying = all.flatMap(({ visits }) => visits).filter(({ stage }) => stage !== 'goods' && stage !== 'goodbye');
    const till = some(all, undefined);
    const at = till?.id ?? 9999;
    const unit = some(all.flatMap(({ belt, visits }) => [...belt, ...visits.flatMap(({ rung }) => rung)]), undefined)?.id ?? 77_777;
    const who = chance(dice, 0.7) ? (till?.operator ?? 0) : by;
    const right = till && nextMove(sim.state, till);
    const payer = () => ({ way: pick(dice, ['round', 'exact', 'small', 'card', 'card'] as const), honest: chance(dice, 0.5), patience: int(dice, 1, 90), generous: 1 });
    return [
      [14, () => ({ type: 'till.join', till: at, by: shopper(), payer: chance(dice, 0.2) ? {} : payer() })],
      [6, () => ({ type: 'till.enter', till: at, by, ...(chance(dice, 0.3) ? { clerk: { ...usualClerk, mistakes: 0.3 } } : {}) })],
      [1.5, () => ({ type: 'till.leave', by: who })],
      [0.7, () => ({ type: 'till.quit', by: body() })],
      // One thing more while the money is counted.
      [paying.length > 0 ? 4 : 0, () => ({ type: 'slot.take', slot: slot(), by: pick(dice, paying).customer, into: 'basket' })],
      [40, () => (right ? { ...right, by: who } : { type: 'till.scan', unit, by: who })],
      [4, () => ({ type: 'till.scan', unit, by: who })],
      [3, () => ({ type: 'till.weigh', unit, as: some(products.all.filter(({ loose }) => loose).map(({ id }) => id), 'moon_cheese'), by: who })],
      [3, () => ({ type: 'till.type', unit, price: int(dice, -1, 60) * 5, by: who })],
      [1, () => ({ type: 'till.ask', unit, by: who })],
      [3, () => ({ type: 'till.putAside', unit, by: who })],
      [4, () => ({ type: 'till.give', piece: pick(dice, PIECES), by: who })],
      [2, () => ({ type: 'till.takeBack', piece: pick(dice, PIECES), by: who })],
      [3, () => ({ type: 'till.handOver', by: who })],
      [1, () => ({ type: 'till.layCard', by: who })],
      [1, () => ({ type: 'till.pullLever', by: who })],
      [1, () => ({ type: 'till.tearSlip', by: who })],
      [4, () => ({ type: 'till.collect', till: at, by })],
      [3, () => ({ type: 'till.deposit', till: at, by })],
    ];
  },
  goTo({ sim, place }, command) {
    if (!command.type.startsWith('till.')) return false;
    const { till: number, by = 0 } = command as { till?: number; by?: number };
    const till = number === undefined ? operatedBy(sim.state, by) : sim.state.tills[number];
    const counter = sim.state.shop.furniture[till?.id ?? 0];
    if (!counter || !till) return false;
    // Customers wander about as well, and come back.
    for (const { customer } of till.visits) if (sim.state.bodies[customer]) place(customer, standAt(counter, 'customer'));
    place(by, standAt(counter, command.type !== 'till.join' ? 'operator' : till.visits.length > 0 ? 'queue' : 'customer'));
    return true;
  },
  proof: {
    'paid in cash': (event) => event.type === 'till.paid' && event.way !== 'card',
    'paid by card': (event) => event.type === 'till.paid' && event.way === 'card',
    'weighed': (event) => event.type === 'till.rung' && event.how === 'weigh',
    'abandoned': ({ type }) => type === 'till.abandoned',
    'left behind at payment': ({ type }) => type === 'till.leftBehind',
    'collected from the counter': ({ type }) => type === 'till.collected',
    'basket thrown away': ({ type }) => type === 'basket.discarded',
  },
};

const EXITS: Exit[] = ['left', 'right', 'far_left', 'far_right', 'side'];

/** People who are sent about, stopped, turned and taken away while others trade, build and pay. */
const walkers: Tribe = {
  name: 'walkers',
  makers({ sim, dice, people, pieces, some, by, body, somePiece, slot, spot, grid }) {
    const counter = some(pieces.filter(({ id }) => sim.state.tills[id]), undefined);
    const till = () => counter?.id ?? 9999;
    const goal = (): Goal =>
      pick<() => Goal>(dice, [
        () => ({ to: 'slot', slot: slot() }),
        () => ({ to: 'slot', slot: slot() }),
        () => ({ to: 'queue', piece: till() }),
        () => ({ to: 'queue', piece: till() }),
        () => ({ to: 'side', piece: somePiece(), ...(chance(dice, 0.5) ? { side: toTurn(int(dice, 0, 3)) } : {}) }),
        () => ({ to: 'stand', piece: chance(dice, 0.7) ? till() : somePiece(), point: pick(dice, ['customer', 'operator', 'throne']) }),
        () => ({ to: 'door', door: pick(dice, ['shop_door', 'shop_back', 'trapdoor']), side: pick(dice, ['in', 'out']) }),
        () => ({ to: 'away', ...(chance(dice, 0.5) ? { way: pick(dice, EXITS) } : {}) }),
        () => ({ to: 'point', ...spot(), ...(chance(dice, 0.3) ? { pass: true } : {}), ...(chance(dice, 0.3) ? { heading: range(dice, -4, 4) } : {}) }),
        () => ({ to: 'body', body: chance(dice, 0.2) ? 0 : body() }),
      ])();
    const role = pick(dice, ['shopper', 'shopper', 'staff', 'pedestrian'] as const);
    // Whoever pays is only rarely called away, or nobody would get that far.
    const paying = new Set(Object.values(sim.state.tills).flatMap(({ visits }) => visits.map(({ customer }) => customer)));
    const walker = () => (chance(dice, 0.1) ? body() : some(people.filter((id) => !paying.has(id)), 9999));
    return [
      [people.length < 12 ? 4 : 0, () => ({ type: 'test.enter', ...exitPoint(pick(dice, EXITS)) })],
      [people.length < 12 ? 3 : 0, () => ({ type: 'body.place', body: { role, radius: chance(dice, 0.15) ? 0.5 : range(dice, 0.24, 0.3), ...exitPoint(pick(dice, EXITS)) } })],
      [18, () => ({ type: 'body.walk', id: walker(), goal: goal(), ...(chance(dice, 0.2) ? { pace: range(dice, -0.2, 2.5) } : {}) })],
      [1.5, () => ({ type: 'body.stop', id: walker() })],
      [1.5, () => ({ type: 'body.turn', id: walker(), heading: chance(dice, 0.05) ? Number.NaN : range(dice, -7, 7) })],
      [people.length > 8 ? 0.7 : 0, () => ({ type: 'body.remove', id: walker() })],
      [counter ? 1 : 0, () => ({ type: 'furniture.move', piece: till(), x: (counter?.x ?? 0) + grid(-1, 1), z: (counter?.z ?? 0) + grid(-1, 1), rot: toTurn(int(dice, 0, 3)) })],
      [0.5, () => ({ type: 'player.pose', ...spot(), heading: 0, pitch: 0, crouched: by > 0 })],
      // With so many people about, those at the till would hardly ever have second thoughts.
      [paying.size > 0 ? 16 : 0, () => ({ type: 'slot.take', slot: slot(), by: some([...paying], 9999), into: 'basket', count: 1 })],
    ];
  },
  proof: {
    'arrived at a shelf': (event) => event.type === 'walk.arrived' && event.goal.to === 'slot',
    'arrived beside somebody': (event) => event.type === 'walk.arrived' && event.goal.to === 'body',
    'gone out of sight': (event) => event.type === 'walk.arrived' && event.goal.to === 'away',
    'walked up to the till': (event) => event.type === 'queue.reached' && event.place === 0,
    'left the line': ({ type }) => type === 'queue.left',
    'through the door': ({ type }) => type === 'door.passed',
    'found no way': (event) => event.type === 'walk.failed' && event.reason === 'unreachable',
    'found nothing any more': (event) => event.type === 'walk.failed' && event.reason === 'gone',
    'asked to be let through': ({ type }) => type === 'walk.excused',
    'out from under a shelf': ({ type }) => type === 'walk.rescued',
  },
  refused: {
    'counter in use not moved': (command, reason) => command.type === 'furniture.move' && reason === 'in_use',
    'pace of nobody': (command, reason) => command.type === 'body.walk' && reason === 'bad_value',
  },
  mistakes({ state }) {
    const { bodies, walking } = state;
    const found: string[] = [];
    for (const { id, x, z, heading, speed } of Object.values(bodies)) {
      if (![x, z, heading, speed].every(Number.isFinite)) found.push(`${id} is nowhere: ${x}, ${z}, ${heading}, ${speed}`);
      // People are put down where the street ends. Two on the very same spot are apart again after one step, however
      // slowly they walk. Anywhere else nobody is that fast.
      const isNew = EXITS.some((exit) => Math.hypot(exitPoint(exit).x - x, exitPoint(exit).z - z) < 0.8);
      const isPushed = isNew && Object.values(bodies).some((other) => other.id !== id && Math.hypot(other.x - x, other.z - z) < 1.2);
      if (speed > (isPushed ? 5.4 : 2.6)) found.push(`${id} runs at ${speed} m/s`);
    }
    for (const id in walking.walks) if (!bodies[Number(id)]) found.push(`${id} has gone, and still walks`);
    const waiting = Object.entries(walking.queues).flatMap(([piece, { line }]) => line.map(({ id }) => ({ id, piece: Number(piece) })));
    for (const { id, piece } of waiting) {
      const goal = walking.walks[id]?.goal;
      // Who was removed or sent elsewhere since the last tick leaves the line at the next one.
      if (goal && goal.to === 'queue' && goal.piece !== piece) found.push(`${id} stands in line at ${piece} and wants to go to ${goal.piece}`);
    }
    if (new Set(waiting.map(({ id }) => id)).size < waiting.length) found.push('Somebody stands in two lines');
    return found;
  },
};

const music: Tribe = {
  name: 'music',
  makers: ({ dice, by }) => [
    [0.4, () => ({ type: 'radio.switch', on: chance(dice, 0.5), by })],
    [0.4, () => ({ type: 'radio.turn', volume: int(dice, -1, 11) / 10, by })],
  ],
  proof: {
    'radio switched': ({ type }) => type === 'radio.switched',
    'volume turned': ({ type }) => type === 'radio.turned',
  },
};

/** People who come by themselves, and some more. The other tribes push them about, fill their hands and move the shelves. */
const shoppers: Tribe = {
  name: 'shoppers',
  makers({ sim, dice, some }) {
    const kind = () => some<string>(kinds.all.map(({ id }) => id), 'ghost') as KindId;
    const need = () => ({ group: some(groups.all.map(({ id }) => id), 'moonlight'), units: int(dice, chance(dice, 0.05) ? 0 : 1, 3) });
    const more = () => ({
      ...(chance(dice, 0.3) ? { needs: Array.from({ length: int(dice, 0, 4) }, need) } : {}),
      ...(chance(dice, 0.2) ? { money: int(dice, -1, 600) * (chance(dice, 0.9) ? 5 : 3) } : {}),
    });
    return [[Object.keys(sim.state.shoppers).length < 3 ? 4 : 0, () => ({ type: 'shopper.send', kind: kind(), luck: int(dice, 0, 1e6), ...more() })]];
  },
  proof: {
    'noticed something': ({ type }) => type === 'shopper.noticed',
    'said something': ({ type }) => type === 'shopper.remarked',
    'went home without something': (event) => event.type === 'shopper.left' && event.without.length > 0,
  },
};

/** Everybody. Where several say where to stand, the first one is right. */
export const tribes: readonly Tribe[] = [tills, goods, house, trade, days, walkers, music, shoppers];

/* ------------------------------------------------------------------ the run */

export interface Run {
  seed: number;
  preset: keyof typeof presets;
  bot: boolean;
  commands: number;
  /** Looks for mistakes after every command and not after every hundredth, to find the guilty one. Slow. */
  isFine?: boolean;
}

/** Lives through it, complains about whatever is wrong, and returns how often everything in `proof` has happened. */
export function letLoose({ seed, preset, bot, commands, isFine = false }: Run): Map<string, number> {
  const dice = createRng(seed, 'monkey');
  // Few people by themselves: nobody serves here for long, and a full shop takes its time.
  const sim = createSim({ seed, ...presets[preset].game, bot, visitors: 0.25, cash: 200_000 }, { systems: withOutside, record: true });
  sim.do({ type: 'clock.pace', pace: 60 });
  const reload = () => loadSim(JSON.parse(JSON.stringify(sim.state)), { systems: withOutside });
  const answers = new Map<string, number>();
  const done = new Set<string>();
  const seen = new Map<string, number>();
  const proofs = tribes.flatMap(({ proof }) => Object.entries(proof));
  const refusals = tribes.flatMap(({ refused = {} }) => Object.entries(refused));
  const count = (counts: Map<string, number>, name: string) => counts.set(name, (counts.get(name) ?? 0) + 1);

  for (let i = 0; i < commands; i++) {
    if (i % 10 === 0) for (let ticks = int(dice, 0, 40); ticks > 0; ticks--) sim.tick();
    const moment = momentOf(sim, dice);
    const command = choose(dice, tribes.flatMap((tribe) => tribe.makers(moment)));
    if (chance(dice, 0.85)) tribes.some((tribe) => tribe.goTo?.(moment, command));
    const about = `command ${i}, ${JSON.stringify(command)}`;

    const before = isFine || i % 25 === 0 ? JSON.stringify(sim.state) : null;
    const result = sim.do(command);
    count(answers, result.ok ? 'ok' : result.reason);
    if (result.ok) done.add(command.type);
    else if (before) expect(JSON.stringify(sim.state) === before, `${about} was refused, but changed something`).toBe(true);
    if (!result.ok) {
      expect(['internal_error', 'unknown_command'], about).not.toContain(result.reason);
      for (const [name, is] of refusals) if (is(command, result.reason)) count(seen, name);
    }
    for (const event of sim.drain()) for (const [name, is] of proofs) if (is(event)) count(seen, name);

    if (isFine || i % 100 === 99) expect([...audit(sim), ...tribes.flatMap(({ mistakes }) => mistakes?.(sim) ?? [])], `after ${about}`).toEqual([]);
    // What is kept while cartons move is still what a loaded game works out.
    if (i % 100 === 99) expect({ ...sim.derived }, `after ${about}`).toEqual({ ...reload().derived });
  }

  // It did not only walk about.
  expect(answers.get('ok')).toBeGreaterThan(commands / 10);
  expect(done.size).toBeGreaterThan(30);
  const fingerprint = hashState(sim.state);
  if (sim.recording) expect(hashState(replay(sim.recording, { systems: withOutside }).state)).toBe(fingerprint);
  expect(hashState(reload().state)).toBe(fingerprint);
  return seen;
}

function choose(dice: Rng, makers: readonly Maker[]): Command {
  let point = range(dice, 0, makers.reduce((sum, [weight]) => sum + weight, 0));
  for (const [weight, make] of makers) if ((point -= weight) < 0) return make();
  return { type: 'day.end' };
}
