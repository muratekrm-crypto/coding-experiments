/** A whole day: what is true of every one of them, whoever comes. */
import { describe, expect, it } from 'vitest';
import { audit } from '../../src/test/audit';
import { hashState } from '../../src/sim/kernel';
import type { SimEvent } from '../../src/sim/types';
import type { EventOf } from './minds-helpers';
import { hireClerks, labShop, playDay, quietGoods, startShop } from './minds-lab';
import { must } from './shop-helpers';

const SEED = 3;

describe('a day in an ordinary shop', () => {
  const sim = startShop(labShop(quietGoods()), { seed: SEED });
  const before = sim.state.town.reputation;
  const money: Record<number, number> = {};
  const noticed: Record<number, Set<string>> = {};
  const wrong: string[] = [];
  /** What each kind of event says about the people it is about. */
  const look = (event: SimEvent) => {
    if (event.type === 'shopper.entered') money[event.id] = sim.state.shoppers[event.id]?.money ?? 0;
    if (event.type === 'shopper.noticed') (noticed[event.id] ??= new Set()).add(event.product);
    if (event.type === 'slot.taken' && event.by in money && !noticed[event.by]?.has(event.product)) wrong.push(`${event.by} took ${event.product} without having noticed it`);
    if (event.type === 'goods.sold' && event.buyer !== null && event.total > (money[event.buyer] ?? 0)) wrong.push(`${event.buyer} paid ${event.total} and has ${money[event.buyer]}`);
    if (event.type === 'shopper.entered' && sim.state.clock.phase !== 'open') wrong.push(`${event.id} came in after closing time`);
  };
  const day = playDay(sim, 'average', (events) => events.forEach(look));

  it('nobody buys what they never noticed, pays more than they have, or comes in after the bell', () => {
    expect(day.left.length).toBeGreaterThan(20);
    expect(wrong).toEqual([]);
  });

  it('everybody who came in goes out again, a few minutes after the bell at the latest', () => {
    expect(day.left).toHaveLength(day.visitors);
    expect(sim.state.stats.days.at(-1)?.visitors).toBe(day.visitors);
    expect(Object.values(sim.state.bodies).filter(({ role }) => role === 'shopper')).toEqual([]);
    expect(day.after).toBeLessThan(150);
  });

  it('every visit has a score that its five parts add up to, and a reason for everything that was not bought', () => {
    for (const { score, needs, without, bought, cents, whims, seconds } of day.left) {
      const { total, ...parts } = score;
      expect(Math.abs(Object.values(parts).reduce((sum, part) => sum + part, 0) - total)).toBeLessThan(0.8);
      expect(total).toBeGreaterThanOrEqual(0);
      expect(total).toBeLessThanOrEqual(100);
      expect(without.length).toBeLessThanOrEqual(needs);
      expect(whims).toBeLessThanOrEqual(cents);
      expect(cents > 0).toBe(bought > 0);
      expect(seconds).toBeGreaterThan(5);
    }
    const { visits, lists } = sim.state.looks.yesterday!;
    expect(visits).toMatchObject({ count: day.left.length, without: day.left.filter((left) => left.without.length > 0).length });
    expect(Object.values(lists).flatMap((row) => Object.values(row)).reduce((sum, many) => sum + many, 0)).toBe(day.left.reduce((sum, { needs }) => sum + needs, 0));
  });

  it('nobody calls a fair price dear, or puts anything back because of it', () => {
    expect(day.remarks.filter(({ key, reason }) => key === 'dear' && reason !== 'purse')).toEqual([]);
    expect(day.left.flatMap(({ without }) => without).filter(({ why }) => why === 'dear')).toEqual([]);
    expect(day.events['slot.returned'] ?? 0).toBe(0);
  });

  it('leaves a world in which nothing is lost, and that can be written down', () => {
    expect(audit(sim)).toEqual([]);
    expect(JSON.parse(JSON.stringify(sim.state))).toEqual(sim.state);
  });

  it('in the evening the town has heard of it, everybody is home, and people remember where the tea stands', () => {
    const { town, looks, shoppers } = sim.state;
    const { score, count } = looks.yesterday!.visits;
    const change = town.reputation - before;
    expect(Math.sign(change)).toBe(Math.sign(score / count - before));
    expect(Math.abs(change)).toBeLessThan(2);
    expect(shoppers).toEqual({});
    expect(looks.today.visits.count).toBe(0);
    expect(looks.places.tea?.slot).toMatch(/^\d+:3:\d$/);
    expect(looks.places.tea?.share).toBeGreaterThan(0.5);
  });
});

it('the same seed is the same morning, and another one brings other people', () => {
  const morning = (seed: number) => {
    const sim = startShop(labShop(quietGoods()), { seed });
    must(sim, { type: 'shop.open' });
    hireClerks(sim);
    const ids: number[] = [];
    for (let i = 0; i < 1200; i++) {
      sim.tick();
      ids.push(...sim.drain().filter((event): event is EventOf<'shopper.entered'> => event.type === 'shopper.entered').map(({ id }) => id));
    }
    expect(ids.length).toBeGreaterThan(3);
    return hashState(sim.state);
  };
  const first = morning(5);
  expect(morning(5)).toBe(first);
  expect(morning(6)).not.toBe(first);
});
