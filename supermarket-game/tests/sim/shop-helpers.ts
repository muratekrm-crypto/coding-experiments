/** What the tests of the shop have in common. */
import { expect } from 'vitest';
import { products } from '../../src/data/index';
import { loseGoods, sellGoods } from '../../src/sim/systems/money';
import { putEverythingDown, soakCartons } from '../../src/sim/systems/cartons';
import { handsOf } from '../../src/sim/systems/player';
import { systems } from '../../src/sim/systems/index';
import { addBody, removeBody } from '../../src/sim/systems/bodies';
import { countVisitor } from '../../src/sim/systems/stats';
import type { Unit } from '../../src/sim/state/goods';
import { frontOf, slotId, type Carton, type Piece } from '../../src/sim/state/shop';
import { priceOfUnit } from '../../src/sim/state/prices';
import {
  DONE, refuse, type CommandOf, type CommandResult, type CommandType, type ReasonCode, type Sim, type SimContext, type SimEvent, type SimSystem,
} from '../../src/sim/types';

declare module '../../src/sim/types' {
  interface CommandMap {
    /** A shopper with a basket comes in and stands here. */
    'test.enter': { x: number; z: number };
    /** Everything in the basket is paid for, at the price on the tag, and goes into a bag. */
    'test.checkout': { customer: number };
    /** Somebody walks out: puts down what is ours, and what they have not paid for is stolen. */
    'test.leave': { body: number };
    'test.rain': { hours: number };
  }
  interface ResultMap {
    'test.enter': { id: number };
  }
}

/** Stands in for the tills, the people and the weather, which are other tasks. It uses what they will use. */
export const outside: SimSystem = {
  id: 'outside',
  part: 'tills',
  commands: {
    'test.enter'(c, { x, z }) {
      countVisitor(c);
      return { ok: true, id: addBody(c, { x, z, hands: { left: { kind: 'basket', goods: [] }, right: null } }).id };
    },
    'test.checkout'(c, { customer }) {
      const hands = handsOf(c.state, customer);
      if (hands?.left?.kind !== 'basket' || hands.left.goods.length === 0) return refuse('nothing_in_hands');
      const { goods } = hands.left;
      sellGoods(c, goods.map((unit) => ({ unit, price: priceOfUnit(c.state, unit) })), { buyer: customer });
      hands.left = { kind: 'bag', goods };
      return DONE;
    },
    'test.leave'(c, { body }) {
      const hands = handsOf(c.state, body);
      if (!body || !hands) return refuse('not_found');
      putEverythingDown(c, body);
      for (const { product } of goodsIn(c, body)) loseGoods(c, product, 1, 'stolen', body);
      removeBody(c, body);
      return DONE;
    },
    'test.rain'(c, { hours }) {
      soakCartons(c, hours);
      return DONE;
    },
  },
};

function goodsIn(c: SimContext, body: number): Unit[] {
  const { left = null, right = null } = handsOf(c.state, body) ?? {};
  return [left, right].flatMap((held) => (held?.kind === 'basket' ? held.goods : held?.kind === 'product' ? [held] : []));
}

/** Nothing on our shelves goes off yet, so for a test some of it does. Lasts as long as the test file. */
export function letGoOff(product: string, days: number): void {
  (products.get(product) as { keeps: number | null }).keeps = days;
}

export const withOutside = [...systems, outside];

/** Gives a command that has to work, and returns what it gives back. */
export function must<K extends CommandType>(sim: Sim, command: CommandOf<K>): Extract<CommandResult<K>, { ok: true }> {
  const result = sim.do(command);
  if (!result.ok) throw new Error(`${JSON.stringify(command)} was refused: ${result.reason}`);
  return result as Extract<CommandResult<K>, { ok: true }>;
}

/** Gives a command that has to be refused for this reason and must not have changed anything. */
export function refused(sim: Sim, command: CommandOf<CommandType>, reason: ReasonCode): void {
  const before = JSON.stringify(sim.state);
  sim.drain();
  expect({ command, ...sim.do(command) }).toEqual({ command, ok: false, reason });
  expect(JSON.stringify(sim.state)).toBe(before);
  expect(sim.drain()).toEqual([]);
}

export function eventsOf<K extends SimEvent['type']>(sim: Sim, type: K): Extract<SimEvent, { type: K }>[] {
  return sim.drain().filter((event): event is Extract<SimEvent, { type: K }> => event.type === type);
}

export function pieceOf(sim: Sim, kind: string): Piece {
  const piece = Object.values(sim.state.shop.furniture).find((candidate) => candidate.kind === kind);
  if (!piece) throw new Error(`There is no ${kind}`);
  return piece;
}

export function cartonOf(sim: Sim, product: string): Carton {
  const carton = Object.values(sim.state.shop.cartons).find((candidate) => candidate.product === product);
  if (!carton) throw new Error(`There is no carton of ${product}`);
  return carton;
}

/** The player goes there, half a metre in front of the slot. */
export function goTo(sim: Sim, slot: string): void {
  const [number = 0, level = 0, index = 0] = slot.split(':').map(Number);
  const piece = sim.state.shop.furniture[number];
  if (!piece) throw new Error(`There is no ${slot}`);
  const { x, z, rot } = frontOf(piece, level, index);
  const ahead = { x: [0, 1, 0, -1][rot] ?? 0, z: [1, 0, -1, 0][rot] ?? 0 };
  must(sim, { type: 'player.pose', x: x + ahead.x / 2, z: z + ahead.z / 2, heading: 0, pitch: 0, crouched: false });
}

export { slotId };
