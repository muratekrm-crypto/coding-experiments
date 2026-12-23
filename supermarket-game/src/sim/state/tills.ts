/** Counters with a till: what lies on the belt, who pays, who serves. Rules are in src/sim/till and systems/tills.ts. */
import type { Clerk } from '../../data/tills';
import { furniture, packages, products } from '../../data/index';
import type { ProductId, TillSpec } from '../../data/types';
import { worthOf, type Habit, type Piece as Money } from '../../shared/coins';
import { toWorld, type Point } from '../../shared/grid';
import type { WorldState } from '../types';
import type { Unit } from './goods';
import type { Piece } from './shop';

export interface TillState {
  /** Number of the piece of furniture. */
  id: number;
  /** Who stands behind it: a body, 0 the player, null nobody. */
  operator: number | null;
  /** Set if the operator works by themselves, else every move is a command. */
  clerk: ClerkState | null;
  belt: OnBelt[];
  /** Metres from the scanner to the middle of the divider behind the goods of who is served; null without one. */
  divider: number | null;
  /** Metres the belt has run in all, for its pattern and its sound. */
  run: number;
  /** In the order of their turn: who is on the way out perhaps, who is served, who is next. */
  visits: Visit[];
  streak: { count: number; tick: number };
  /** Tick of the last useful move of an operator. */
  served: number;
  /** Goods nobody wanted in the end, in a basket on the counter. They have to go back to their shelves. */
  returns: Unit[];
}

export interface ClerkState extends Clerk {
  /** Tick from which on the next move can come. */
  ready: number;
  /** What will go wrong with the change of this customer; null until there is some to be given. */
  slip: 'none' | 'untidy' | 'short' | 'over' | 'done' | null;
}

/** A place on the belt. */
export interface BeltPlace {
  /** Metres from the end at the scanner to the middle of the thing. */
  at: number;
  /** Metres from the middle line of the belt, towards the customer. */
  side: number;
}

export interface OnBelt extends BeltPlace {
  /** A number of its own, until it is paid for. */
  id: number;
  customer: number;
  unit: Unit;
  /** Its bars cannot be read: the price has to be typed. */
  torn: boolean;
  /** The customer does not want it any more; it has to be put aside. */
  unwanted: boolean;
  /** Tick at which they will say so, or null. */
  doubts: number | null;
}

/** In the bag, but not paid for before the visit is in `goodbye`. */
export interface Rung {
  id: number;
  unit: Unit;
  price: number;
  unwanted: boolean;
  doubts: number | null;
}

/**
 * goods    from basket to belt to bag
 * purse    knows the sum and looks for the money
 * cash     money is on the tray, change is due
 * card     the card is on the tray
 * laid     the card lies in the imprinter
 * signing  the lever was pulled, the customer signs
 * signed   the slip can be torn off
 * goodbye  it is paid; who is next can be served already
 */
export type Stage = 'goods' | 'purse' | 'cash' | 'card' | 'laid' | 'signing' | 'signed' | 'goodbye';

/** What minds say about somebody who comes to the till. */
export interface Payer {
  way: Habit | 'card';
  /** Gives back what was too much, and says so if a price is too low. */
  honest: boolean;
  /** Seconds they stand waiting without service, 25 to 90. */
  patience: number;
  /** 0 to 1: how easily they leave a tip. */
  generous: number;
  /** Seconds from one thing out of the basket to the next. */
  secondsPerUnit: number;
  /** Cents they can pay by card. */
  account: number;
}

export interface Visit {
  customer: number;
  stage: Stage;
  payer: Payer;
  /** Tick at which it began. */
  since: number;
  /** Tick until which the customer is busy with what they do. */
  busy: number;
  /** Seconds of patience that are left. */
  patience: number;
  /** How many signs of impatience they have given. */
  signs: number;
  rung: Rung[];
  /** On the tray. */
  tendered: Money[];
  /** Change in the hand of the operator. */
  given: Money[];
  /** The most pieces there have been in it. */
  mostGiven: number;
  /** The bag is in the customer's hand. */
  hasBag: boolean;
  record: ServiceRecord;
}

/** What happened during a visit, for the score that minds give it. */
export interface ServiceRecord {
  units: number;
  /** Cents that were asked for. 0 if they left with nothing. */
  total: number;
  /** Longest streak. */
  streak: number;
  /** In the order in which they happened. */
  mistakes: Mistake[];
  /** Change without a piece too many. null if there was none to give. */
  neat: boolean | null;
  tip: number;
  /** Things they had second thoughts about, or not enough money for. */
  declined: number;
}

/**
 * wrong_key    another picture than what lies on the scale
 * price_high   a typed price that the customer does not accept
 * price_low    one that an honest customer puts right
 * short        too little change
 * over         too much change, given back
 * over_kept    too much change; the customer says nothing
 */
export type Mistake = 'wrong_key' | 'price_high' | 'price_low' | 'short' | 'over' | 'over_kept';

/* ------------------------------------------------------------------ questions */

export function tillSpecOf({ kind }: Pick<Piece, 'kind'>): TillSpec | null {
  return furniture.get(kind).till ?? null;
}

/** Whose turn it is: the first one who has not paid yet. */
export function servedAt(till: TillState): Visit | null {
  return till.visits.find(({ stage }) => stage !== 'goodbye') ?? null;
}

/** Who comes after that, if their goods are on the belt already. */
export function nextAt(till: TillState): Visit | null {
  return till.visits.filter(({ stage }) => stage !== 'goodbye')[1] ?? null;
}

/** Who is served and who is next: more do not find room. */
export function hasRoomAt(till: TillState): boolean {
  return nextAt(till) === null;
}

/** Where somebody pays, and how far they are. */
export function visitOf({ tills }: Pick<WorldState, 'tills'>, customer: number): { till: TillState; visit: Visit } | null {
  for (const till of Object.values(tills)) {
    const visit = till.visits.find((candidate) => candidate.customer === customer);
    if (visit) return { till, visit };
  }
  return null;
}

/** The till somebody stands behind; 0 is the player. */
export function operatedBy({ tills }: Pick<WorldState, 'tills'>, by: number): TillState | null {
  return Object.values(tills).find(({ operator }) => operator === by) ?? null;
}

/** 1 has all patience left, 0 none. */
export function patienceOf({ patience, payer }: Visit): number {
  return Math.max(0, patience / payer.patience);
}

export function totalOf({ rung }: Visit): number {
  return rung.reduce((sum, { price }) => sum + price, 0);
}

/** Change that is due: what lies on the tray above the sum. */
export function changeDue(visit: Visit): number {
  return Math.max(0, worthOf(visit.tendered) - totalOf(visit));
}

/** Change that is still missing in the operator's hand; below 0 it is too much. */
export function missingChange(visit: Visit): number {
  return worthOf(visit.tendered) - totalOf(visit) - worthOf(visit.given);
}

/** Things of a customer that are not rung up yet: on the belt, and in basket and hands. */
export function leftToRing(state: Pick<WorldState, 'bodies'>, till: TillState, customer: number): number {
  return till.belt.filter((thing) => thing.customer === customer).length + inHandsOfCustomer(state, customer).length;
}

/** What somebody still holds that is not paid for: the thing in the right hand first, then the basket. */
export function inHandsOfCustomer({ bodies }: Pick<WorldState, 'bodies'>, customer: number): Unit[] {
  const { left = null, right = null } = bodies[customer]?.hands ?? {};
  const basket = left?.kind === 'basket' ? left.goods : [];
  if (right?.kind !== 'product') return basket;
  const { kind: _, ...unit } = right;
  return [unit, ...basket];
}

/** Everything on belts and counters that is ours still. */
export function goodsAtTills({ tills }: Pick<WorldState, 'tills'>): ProductId[] {
  return Object.values(tills).flatMap(({ belt, visits, returns }) => [
    ...belt.map(({ unit }) => unit.product),
    ...visits.filter(({ stage }) => stage !== 'goodbye').flatMap(({ rung }) => rung.map(({ unit }) => unit.product)),
    ...returns.map(({ product }) => product),
  ]);
}

/** Somebody stands at it, before or behind it, so that it has to stay where it is. */
export function isInUse({ tills }: Pick<WorldState, 'tills'>, piece: number): boolean {
  const till = tills[piece];
  return till !== undefined && (till.visits.length > 0 || till.operator !== null);
}

/* ------------------------------------------------------------------ places */

export interface Place3 extends Point {
  y: number;
}

/** A place on the belt in the world: the middle of the bottom of what lies there. */
export function pointOnBelt(piece: Piece, { at, side }: BeltPlace): Place3 {
  const { belt } = tillSpecOf(piece) as TillSpec;
  return { ...toWorld({ x: belt.x - at, z: belt.z + side }, piece), y: belt.y };
}

/** How far along the belt somebody stands at this point. Below 0 it is behind the scanner. */
export function metresFromScanner(piece: Piece, point: 'customer' | 'queue'): number {
  const { belt } = tillSpecOf(piece) as TillSpec;
  return belt.x - (furniture.get(piece.kind).points?.[point]?.x ?? 0);
}

export function placeAtTill(piece: Piece, name: 'tray' | 'bag'): Place3 {
  const { x, y, z } = (tillSpecOf(piece) as TillSpec)[name];
  return { ...toWorld({ x, z }, piece), y };
}

/** A named point beside the counter. */
export function standAt(piece: Piece, name: 'operator' | 'customer' | 'queue'): Point {
  return toWorld(furniture.get(piece.kind).points?.[name] ?? { x: 0, z: 0 }, piece);
}

/** Along the belt and across it. */
export function sizeOnBelt(product: ProductId): { w: number; d: number } {
  const { w, d } = packages.get(products.get(product).package);
  return { w, d };
}
