import { describe, expect, it } from 'vitest';
import { hash, stableStringify } from '../../src/shared/hash';
import { chance, createRng, int, normal, pick, random, range, shuffle, weighted } from '../../src/shared/rng';

const many = <T>(count: number, make: () => T): T[] => Array.from({ length: count }, make);
const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;

describe('random streams', () => {
  it('give the same numbers for the same seed and name, and others for another', () => {
    const first = (seed: number, name: string) => {
      const rng = createRng(seed, name);
      return many(5, () => random(rng));
    };
    expect(first(7, 'minds')).toEqual(first(7, 'minds'));
    expect(first(7, 'minds')).not.toEqual(first(8, 'minds'));
    expect(first(7, 'minds')).not.toEqual(first(7, 'weather'));
  });

  it('go on where they were after being saved', () => {
    const rng = createRng(3, 'x');
    many(10, () => random(rng));
    const saved = JSON.parse(JSON.stringify(rng));
    expect(many(20, () => random(rng))).toEqual(many(20, () => random(saved)));
  });

  it('are evenly spread', () => {
    const rng = createRng(1);
    const counts = Array<number>(10).fill(0);
    many(100_000, () => counts[Math.floor(random(rng) * 10)]!++);
    for (const count of counts) expect(Math.abs(count - 10_000)).toBeLessThan(400);
  });

  it('keep to their limits, both ends of int() included', () => {
    const rng = createRng(2);
    expect(new Set(many(500, () => int(rng, 1, 6)))).toEqual(new Set([1, 2, 3, 4, 5, 6]));
    expect(many(500, () => range(rng, -2, 3)).every((value) => value >= -2 && value < 3)).toBe(true);
    expect(many(100, () => chance(rng, 0))).not.toContain(true);
    expect(many(100, () => chance(rng, 1))).not.toContain(false);
  });

  it('pick by weight, and never what weighs nothing', () => {
    const rng = createRng(4);
    const weights: Record<string, number> = { tea: 3, jam: 1, soap: 0 };
    const picked = many(8000, () => weighted(rng, Object.keys(weights), (item) => weights[item] ?? 0));
    expect(picked.filter((item) => item === 'tea').length / 8000).toBeCloseTo(0.75, 1);
    expect(picked).not.toContain('soap');
    expect(() => weighted(rng, ['soap'], () => 0)).toThrow(RangeError);
    expect(() => pick(rng, [])).toThrow(RangeError);
  });

  it('make a bell curve', () => {
    const rng = createRng(5);
    const values = many(20_000, () => normal(rng, 10, 2));
    const middle = mean(values);
    expect(middle).toBeCloseTo(10, 1);
    expect(Math.sqrt(mean(values.map((value) => (value - middle) ** 2)))).toBeCloseTo(2, 1);
  });

  it('shuffle without losing anything, and leave the original alone', () => {
    const cards = [1, 2, 3, 4, 5, 6, 7, 8];
    const mixed = shuffle(createRng(6), cards);
    expect(mixed).not.toEqual(cards);
    expect(mixed.toSorted()).toEqual(cards);
    expect(cards).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });
});

describe('hash', () => {
  it('does not depend on the order of fields, but on that of lists', () => {
    expect(hash({ a: 1, b: { c: [1, 2], d: null } })).toBe(hash({ b: { d: null, c: [1, 2] }, a: 1 }));
    expect(hash([1, 2])).not.toBe(hash([2, 1]));
    expect(hash({})).toMatch(/^[0-9a-f]{16}$/);
  });

  it.each([
    ['undefined', { shop: { slots: [{ product: undefined }] } }, 'shop.slots[0].product'],
    ['NaN', { clock: { time: NaN } }, 'clock.time'],
    ['a Map', { people: new Map() }, 'people'],
    ['a function', { tick: () => 0 }, 'tick'],
  ])('refuses %s and says where it is', (_, value, place) => {
    expect(() => stableStringify(value)).toThrow(place);
  });

  it('refuses cycles', () => {
    const loop: Record<string, unknown> = {};
    loop.self = loop;
    expect(() => stableStringify(loop)).toThrow('cycle');
  });
});
