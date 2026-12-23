/** Costs change on Mondays, fair prices creep, and tags are set by hand or follow the rule of their department. */
import { economy, seasonOfPrices } from '../../data/economy';
import { departments, products } from '../../data/index';
import type { DepartmentId, Product, ProductId } from '../../data/types';
import { SEASONS, seasonOf, weekdayOf } from '../../shared/calendar';
import { chance, createRng, range } from '../../shared/rng';
import {
  costOf, departmentOf, faceOf, fairPriceOf, priceOf, ROUNDINGS, suggestedPrice, type PriceRule, type PricesState, type TagFace,
} from '../state/prices';
import { findSlot, frontOf } from '../state/shop';
import { DONE, refuse, type SimContext, type SimSystem, type WorldState } from '../types';
import { canReach } from './player';

declare module '../types' {
  interface WorldState {
    prices: PricesState;
  }
  interface CommandMap {
    /**
     * Writes a tag: cents, a multiple of 5, or null to give it back to the rule of its department. With a `slot`
     * it is done by hand at the shelf, which has to be near; without, at the desk.
     */
    'price.set': { product: ProductId; price: number | null; slot?: string };
    /** For all tags of a department that were not written by hand. null ends the rule and leaves the tags as they are. */
    'price.rule': { department: DepartmentId; rule: PriceRule | null };
  }
  interface EventMap {
    /** `slot`: where it was done, or null at the desk and by a rule. */
    'price.changed': {
      product: ProductId;
      from: number;
      to: number;
      face: TagFace;
      faceBefore: TagFace;
      cause: 'hand' | 'rule';
      slot: string | null;
      by: number;
    };
    'price.ruled': { department: DepartmentId; rule: PriceRule | null };
    /** The price list of the suppliers, on Mondays: cents for one unit. */
    'costs.changed': { changes: { product: ProductId; from: number; to: number }[] };
  }
}

/** Gives a product its tag the first time it comes into the shop. */
function ensureTag(c: SimContext, product: ProductId): void {
  c.state.prices.tags[product] ??= { price: suggestedPrice(c.state, product), byHand: false };
}

function writeTag(c: SimContext, product: ProductId, price: number, byHand: boolean, slot: string | null, by: number): void {
  const from = priceOf(c.state, product);
  const faceBefore = faceOf(c.state, product);
  c.state.prices.tags[product] = { price, byHand };
  if (price === from) return;
  const cause = byHand ? 'hand' : 'rule';
  c.emit('price.changed', { product, from, to: price, face: faceOf(c.state, product), faceBefore, cause, slot, by });
}

/** Lets the rule of a department write the tags that are its business. */
function applyRule(c: SimContext, department: DepartmentId): void {
  for (const [product, { byHand }] of Object.entries(c.state.prices.tags)) {
    if (byHand || !products.has(product) || departmentOf(product) !== department) continue;
    writeTag(c, product, suggestedPrice(c.state, product), false, null, 0);
  }
}

/** The part of the usual fair price that the season wants on this day. */
function seasonPart(group: string, day: number): number {
  return seasonOfPrices[group]?.[SEASONS.indexOf(seasonOf(day))] ?? 1;
}

const clamp = (value: number, around: number, part: number) => Math.min(around * (1 + part), Math.max(around * (1 - part), value));

/** One morning on the market. Each product has its own dice for each day, so that new products do not change old days. */
function moveMarket(state: WorldState, { id, cost: usual, price, group }: Product, day: number): { from: number; to: number } {
  const rules = economy.prices;
  const dice = createRng(state.seed, `prices/${day}/${id}`);
  const from = costOf(state, id);
  let cost = from;
  if (weekdayOf(day) === 'mon' && chance(dice, rules.costChangeChance)) {
    const part = range(dice, rules.costChangeLeastPart, rules.costChangeMostPart);
    // The further it is from the usual cost, the more likely it turns back.
    const isUp = chance(dice, 0.5 - (from / usual - 1) / (2 * rules.costRangePart));
    cost = Math.round(clamp(from * (isUp ? 1 + part : 1 - part), usual, rules.costRangePart));
  }
  const aim = price * seasonPart(group, day) * (1 + rules.fairFollowsCostPart * (cost / usual - 1));
  const before = fairPriceOf(state, id);
  const wandered = before + (aim - before) * rules.fairStepPart + price * range(dice, -rules.fairWanderPart, rules.fairWanderPart);
  state.prices.market[id] = { cost, fair: Math.round(clamp(wandered, price, rules.fairRangePart) * 100) / 100 };
  return { from, to: cost };
}

export const prices: SimSystem = {
  id: 'prices',
  part: 'money',

  init(c) {
    const market = Object.fromEntries(products.all.map(({ id, cost, price }) => [id, { cost, fair: price }]));
    c.state.prices = { market, tags: {}, rules: {} };
    const { furniture, cartons } = c.state.shop;
    const inShop = [...Object.values(furniture).flatMap(({ slots }) => slots.flat()), ...Object.values(cartons)];
    for (const { product } of inShop) if (product) ensureTag(c, product);
  },

  on: {
    'carton.arrived'(c, { product }) {
      ensureTag(c, product);
    },
    'slot.filled'(c, { product }) {
      ensureTag(c, product);
    },
    'day.began'(c, { day }) {
      const changes = products.all
        .map((product) => ({ product: product.id, ...moveMarket(c.state, product, day) }))
        .filter(({ from, to }) => from !== to);
      if (changes.length > 0) c.emit('costs.changed', { changes });
      for (const department of Object.keys(c.state.prices.rules)) applyRule(c, department);
    },
  },

  commands: {
    'price.set'(c, { product, price, slot: at, by }) {
      if (!products.has(product)) return refuse('not_found');
      if (at !== undefined) {
        const found = findSlot(c.state.shop, at);
        if (!found || found.slot.product !== product) return refuse('not_found');
        if (!canReach(c.state, by, frontOf(found.piece, found.level, found.index))) return refuse('out_of_reach');
      }
      if (price === null) {
        const tag = c.state.prices.tags[product];
        if (!tag?.byHand) return refuse('nothing_to_do');
        writeTag(c, product, suggestedPrice(c.state, product), false, at ?? null, by ?? 0);
        return DONE;
      }
      if (!Number.isInteger(price) || price % 5 !== 0 || price < 5 || price > economy.prices.highestTagCents) return refuse('bad_value');
      if (price === priceOf(c.state, product)) return refuse('nothing_to_do');
      writeTag(c, product, price, true, at ?? null, by ?? 0);
      return DONE;
    },

    'price.rule'(c, { department, rule }) {
      if (!departments.has(department)) return refuse('not_found');
      const { rules } = c.state.prices;
      if (rule === null) {
        if (!rules[department]) return refuse('nothing_to_do');
        delete rules[department];
      } else {
        const { percent, rounding } = rule;
        const { ruleLeastPercent, ruleMostPercent } = economy.prices;
        const isInRange = Number.isInteger(percent) && percent >= ruleLeastPercent && percent <= ruleMostPercent;
        if (!isInRange || !ROUNDINGS.includes(rounding)) return refuse('bad_value');
        rules[department] = { percent, rounding };
        applyRule(c, department);
      }
      c.emit('price.ruled', { department, rule: rule && { ...rule } });
      return DONE;
    },
  },
};
