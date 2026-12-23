/** The tables of attention and minds: complete for all groups there will ever be, and without a word that means nothing. */
import { describe, expect, it } from 'vitest';
import { appetite, displays, doorway, eyes, facings, height, lightSteps, nearness, order, pairs } from '../../src/data/attention';
import { furniture, groups } from '../../src/data/index';
import { kinds } from '../../src/data/kinds';
import { arrivals, score } from '../../src/data/minds';
import { remarkKeys } from '../../src/data/text/remarks.keys';
import { aisles, wants } from '../../src/data/wants';
import { misses } from '../../src/sim/state/looks';
import { carelessGoods, quietGoods, thoughtfulGoods, type Goods } from './minds-lab';

const all = groups.all.map(({ id }) => id).toSorted();
const isKnown = (ids: string[]) => ids.filter((id) => !groups.has(id));

describe('every group of goods', () => {
  it('has a number for being needed and for being tempting, and an aisle where people look for it', () => {
    expect(all).toHaveLength(50);
    expect(Object.keys(wants).toSorted()).toEqual(all);
    expect([...new Set(Object.values(aisles).flat())].toSorted()).toEqual(all);
    for (const [group, { need, whim, units, seasons, hours }] of Object.entries(wants)) {
      expect(need, group).toBeGreaterThanOrEqual(0);
      expect(whim, group).toBeGreaterThanOrEqual(0);
      expect(need + whim, `${group} is wanted by nobody`).toBeGreaterThan(0);
      expect(units[0], group).toBeGreaterThanOrEqual(1);
      expect(units[1], group).toBeGreaterThanOrEqual(units[0]);
      for (const factors of [seasons, hours]) if (factors) expect(factors, group).toHaveLength(4);
    }
  });

  it('is wanted by somebody', () => {
    for (const { id } of groups.all) {
      const { need, whim } = wants[id]!;
      expect(Math.max(...kinds.all.map(({ liking, others }) => (liking[id] ?? others) * (need + whim))), id).toBeGreaterThan(0.2);
    }
  });

  it('only known ones go together, and none with itself', () => {
    expect(isKnown(pairs.flat())).toEqual([]);
    for (const [a, b] of pairs) expect(a).not.toBe(b);
    expect(new Set(pairs.map((pair) => pair.toSorted().join())).size).toBe(pairs.length);
  });
});

describe('kinds of people', () => {
  it.each(kinds.all.map((kind) => [kind.id, kind] as const))('%s', (_, kind) => {
    expect(isKnown([...Object.keys(kind.liking), ...Object.keys(kind.child?.liking ?? {})])).toEqual([]);
    expect(kind.hours).toHaveLength(11);
    expect(kind.weekdays).toHaveLength(7);
    for (const [from, to] of [kind.height, kind.pace, kind.needs, kind.purse, kind.looks, kind.searches, kind.strolls, kind.patience, kind.thrift, kind.party, kind.generous]) expect(to).toBeGreaterThanOrEqual(from);
    for (const part of [kind.treats, kind.local, kind.knows, kind.asks, kind.honest]) {
      expect(part).toBeGreaterThanOrEqual(0);
      expect(part).toBeLessThanOrEqual(1);
    }
    expect(Object.values(kind.pays).reduce((sum, weight) => sum + weight, 0)).toBeGreaterThan(0);
  });
});

describe('the factors stay in the ranges of the design', () => {
  it('height, facings, distance, light, order, display, doorway and appetite', () => {
    expect([height.least, facings.one, facings.most, nearness.least, order.least, appetite.least, appetite.most]).toEqual([0.35, 0.5, 1.6, 0.25, 0.3, 0.2, 3]);
    expect([Math.min(...lightSteps.map(([, factor]) => factor)), Math.max(...lightSteps.map(([, factor]) => factor))]).toEqual([0.4, 1.25]);
    for (const [kind, factor] of Object.entries(displays)) {
      expect(furniture.has(kind)).toBe(true);
      expect(factor).toBeGreaterThan(1);
      expect(factor).toBeLessThanOrEqual(2);
    }
    expect(eyes.far).toBe(4.5);
    expect(doorway).toMatchObject({ metres: 2 });
    expect(doorway.factor).toBeLessThan(0.3);
  });

  it('a visit can earn a hundred points, and the week has seven days', () => {
    expect(score.found + score.price + score.waiting + score.service + score.shop).toBe(100);
    expect(arrivals.weekdays).toHaveLength(7);
  });
});

it('every remark is about something, and there is one for everything that keeps people from buying', () => {
  for (const about of Object.values(remarkKeys)) expect(['product', 'place', 'visit']).toContain(about);
  expect(new Set(misses).size).toBe(misses.length);
});

describe('the shops of the lab', () => {
  /** Units of each product, whatever board they are on. */
  const stock = (goods: Goods) => {
    const sum: Record<string, number> = {};
    for (const stand of goods.flatMap((piece) => Object.values(piece))) {
      const product = typeof stand === 'string' ? stand : stand[0];
      sum[product] = (sum[product] ?? 0) + 1;
    }
    return sum;
  };

  it('hold the same goods, so that only the layout makes the difference', () => {
    const careless = stock(carelessGoods());
    expect(Object.keys(careless).toSorted()).toEqual(Object.keys(stock(thoughtfulGoods())).toSorted());
    expect(Object.keys(careless).length).toBe(Object.keys(stock(quietGoods())).length);
  });
});
