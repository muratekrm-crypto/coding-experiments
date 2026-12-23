/** What goods cost, what people think is fair, and what the tags say. Prices belong to products, not to slots. */
import { economy } from '../../data/economy';
import { lines, products } from '../../data/index';
import type { DepartmentId, ProductId } from '../../data/types';
import { roundTo5 } from '../../shared/money';
import type { WorldState } from '../types';
import type { Unit } from './goods';

export interface PricesState {
  market: Record<ProductId, Market>;
  /** Of every product that was ever in the shop. */
  tags: Record<ProductId, Tag>;
  /** How the tags of a department follow the fair price. Without a rule they stay as they are. */
  rules: Partial<Record<DepartmentId, PriceRule>>;
}

export interface Market {
  /** Cents we pay for one now. */
  cost: number;
  /** Cents people expect to pay. Not rounded, because it moves by less than a cent a day. */
  fair: number;
}

export interface Tag {
  /** Cents, a multiple of 5. */
  price: number;
  /** Set by hand: no rule changes it. */
  byHand: boolean;
}

export interface PriceRule {
  /** Added to the fair price; below 0 taken from it. */
  percent: number;
  rounding: Rounding;
}

/**
 * 5, 10: to the nearest multiple. 95: to the nearest price that ends in 95 if that is close, else to one that ends in 5.
 */
export const ROUNDINGS = [5, 10, 95] as const;
export type Rounding = (typeof ROUNDINGS)[number];

/** What the paper face on the tag shows. */
export type TagFace = 'bargain' | 'fair' | 'dear';

/** 95 is close if it changes the price by no more than this part. */
const CLOSE = 0.08;

function marketOf({ prices }: WorldState, product: ProductId): Market {
  const known = prices.market[product];
  if (known) return known;
  // Goods that are newer than the saved game.
  const { cost, price } = products.get(product);
  return { cost, fair: price };
}

/** Cents we pay for one unit now. */
export function costOf(state: WorldState, product: ProductId): number {
  return marketOf(state, product).cost;
}

/** Cents people expect to pay for one unit now. */
export function fairPriceOf(state: WorldState, product: ProductId): number {
  return marketOf(state, product).fair;
}

/** Cents on the tag of a product, or what the tag would say if it was never in the shop. */
export function priceOf(state: WorldState, product: ProductId): number {
  return state.prices.tags[product]?.price ?? suggestedPrice(state, product);
}

/** Cents for this very unit: its sticker, or else the tag. */
export function priceOfUnit(state: WorldState, { product, sticker }: Unit): number {
  return sticker ?? priceOf(state, product);
}

/** Cents a customer pays for it at the till: if the tag was changed after they took it, the lower price. */
export function priceAtTill(state: WorldState, unit: Unit): number {
  return Math.min(priceOfUnit(state, unit), unit.seen ?? Infinity);
}

/** What the rule of its department makes of the fair price, or the fair price itself. */
export function suggestedPrice(state: WorldState, product: ProductId): number {
  const { percent, rounding } = state.prices.rules[departmentOf(product)] ?? { percent: 0, rounding: 5 };
  return roundPrice((fairPriceOf(state, product) * (100 + percent)) / 100, rounding);
}

export function roundPrice(cents: number, rounding: Rounding): number {
  let price = rounding === 95 ? nearest(cents, 100, 95) : nearest(cents, rounding, 0);
  if (rounding === 95 && Math.abs(price - cents) > cents * CLOSE) price = nearest(cents, 10, 5);
  return Math.min(economy.prices.highestTagCents, Math.max(5, price));
}

/** The nearest of `rest`, `rest` + `step`, `rest` + 2 × `step`, … */
function nearest(cents: number, step: number, rest: number): number {
  return Math.max(0, Math.round((cents - rest) / step)) * step + rest;
}

/** How this price, or that on the tag, looks to people. */
export function faceOf(state: WorldState, product: ProductId, price = priceOf(state, product)): TagFace {
  const part = price / fairPriceOf(state, product);
  return part <= economy.prices.bargainUpTo ? 'bargain' : part >= economy.prices.dearFrom ? 'dear' : 'fair';
}

export function departmentOf(product: ProductId): DepartmentId {
  return lines.get(products.get(product).line).department;
}

/** Half the price, for the yellow sticker. */
export function stickerPriceOf(state: WorldState, product: ProductId): number {
  return Math.max(5, roundTo5(priceOf(state, product) / 2));
}
