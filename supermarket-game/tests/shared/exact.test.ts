/** exact.ts is as good as Math wherever the game goes, and its results are the same bits in every engine. */
import { describe, expect, it } from 'vitest';
import * as exact from '../../src/shared/exact';
import { hash } from '../../src/shared/hash';

/** So many numbers from one to the other, both included. */
const between = (from: number, to: number, count: number) => Array.from({ length: count + 1 }, (_, i) => from + ((to - from) * i) / count);
/** Every order of size up to this one, and both signs. */
const sizes = (most: number) => between(-300, most, 4000).flatMap((power) => [10 ** power, -(10 ** power)]);
/** The largest difference to what Math says, and how much of the result that is. */
const worst = (pairs: Iterable<[ours: number, theirs: number]>) => {
  let [apart, share] = [0, 0];
  for (const [ours, theirs] of pairs) {
    const far = Object.is(ours, theirs) ? 0 : Math.abs(ours - theirs);
    // Not `max`: something that is no number has to be noticed.
    if (!(far <= apart)) apart = far;
    if (theirs !== 0 && !(far / Math.abs(theirs) <= share)) share = far / Math.abs(theirs);
  }
  return { apart, share };
};
const EIGHTH = Math.PI / 4;

describe('angles', () => {
  const headings = [...between(-20, 20, 40_000), ...sizes(1)];

  it.each([['sin', exact.sin, Math.sin], ['cos', exact.cos, Math.cos]] as const)('%s is right all the way round, and round again', (_, ours, theirs) => {
    expect(worst(headings.map((angle) => [ours(angle), theirs(angle)])).apart).toBeLessThan(1e-15);
    expect(worst(sizes(1).map((angle) => [ours(angle), theirs(angle)])).share).toBeLessThan(1e-15);
    expect(worst(between(-1e6, 1e6, 20_000).map((angle) => [ours(angle), theirs(angle)])).apart).toBeLessThan(1e-14);
  });

  it('has no seam where one series takes over from the other', () => {
    for (let eighth = -40; eighth <= 40; eighth++) {
      const seam = eighth * EIGHTH;
      const near = between(seam - 1e-9, seam + 1e-9, 20);
      expect(worst(near.map((angle) => [exact.sin(angle), Math.sin(angle)])).apart).toBeLessThan(1e-15);
      expect(worst(near.map((angle) => [exact.cos(angle), Math.cos(angle)])).apart).toBeLessThan(1e-15);
    }
  });

  it('atan2 is right in all directions, near and far', () => {
    const points = between(-Math.PI, Math.PI, 20_000).flatMap((angle, i) => {
      const far = 10 ** ((i % 13) - 6);
      return [[Math.sin(angle) * far, Math.cos(angle) * far]] as [number, number][];
    });
    expect(worst(points.map(([y, x]) => [exact.atan2(y, x), Math.atan2(y, x)])).apart).toBeLessThan(1e-15);
    expect(worst(sizes(6).map((y) => [exact.atan2(y, 1), Math.atan2(y, 1)])).share).toBeLessThan(1e-15);
  });

  it('atan2 knows the main directions, and nowhere', () => {
    const quarter = Math.PI / 2;
    expect([[0, 1], [1, 0], [0, -1], [-1, 0], [1, 1], [-1, -1], [0, 0]].map(([y = 0, x = 0]) => exact.atan2(y, x))).toEqual([0, quarter, Math.PI, -quarter, EIGHTH, -3 * EIGHTH, 0]);
  });

  it('atan2 makes no difference between 0 and −0, which a saved game does not know', () => {
    expect([exact.atan2(-0, 1), exact.atan2(-0, -1), exact.atan2(0, -0), exact.atan2(1, -0)]).toEqual([0, Math.PI, 0, Math.PI / 2]);
  });
});

describe('lengths and powers', () => {
  it('measures the floor and the room', () => {
    const steps = [...between(-60, 60, 200), 1e-9, -1e-9, 0];
    expect(worst(steps.flatMap((x) => steps.map((z): [number, number] => [exact.length(x, z), Math.hypot(x, z)]))).share).toBeLessThan(1e-15);
    expect([exact.length(3, -4), exact.length3(2, 3, 6), exact.length(0, 0), exact.square(-1.5)]).toEqual([5, 7, 0, 2.25]);
  });

  it('exp and log are right over all sizes', () => {
    expect(worst(between(-700, 709, 20_000).map((x) => [exact.exp(x), Math.exp(x)])).share).toBeLessThan(1e-15);
    const positive = [...sizes(300).filter((x) => x > 0), ...between(0.4, 2.2, 20_000)];
    expect(worst(positive.map((x) => [exact.log(x), Math.log(x)])).share).toBeLessThan(1e-15);
    expect(worst(positive.map((x) => [exact.log2(x), Math.log2(x)])).share).toBeLessThan(1e-14);
  });

  it('pow is right to twelve digits for what the rules ask of it, and far beyond', () => {
    const bases = [...between(0.001, 3, 200), 1e-6, 1e6];
    const powers = [...between(-12, 12, 100), 1 / 3, 40];
    expect(worst(bases.flatMap((base) => powers.map((power): [number, number] => [exact.pow(base, power), base ** power]))).share).toBeLessThan(1e-13);
  });

  it('agrees with Math at the ends of the numbers', () => {
    expect([0, 1, 5e-324, Infinity, -1, NaN].map(exact.log)).toEqual([-Infinity, 0, Math.log(5e-324), Infinity, NaN, NaN]);
    expect([0, 800, -800, Infinity, -Infinity, NaN].map(exact.exp)).toEqual([1, Infinity, 0, Infinity, 0, NaN]);
    for (const [base, power] of [[0, 2], [0, 0], [0, -1], [1, 1e9], [7, 0], [2, 5000], [2, -5000]] as const) expect(exact.pow(base, power)).toBe(base ** power);
    for (const strange of [NaN, Infinity, -Infinity]) expect([exact.sin(strange), exact.cos(strange)]).toEqual([NaN, NaN]);
    expect([exact.atan2(NaN, 1), exact.atan2(1, NaN), exact.pow(NaN, 2), exact.length(NaN, 1)]).toEqual([NaN, NaN, NaN, NaN]);
  });
});

it('gives the same bits as always, whatever engine reads this', () => {
  let x = 0.1234567;
  const results = Array.from({ length: 4000 }, () => {
    x = (x * 1.6180339 + 0.7312) % 12.7;
    const y = 3.1 - x / 3;
    return [exact.sin(x), exact.cos(x), exact.atan2(x, y), exact.atan2(y, -x), exact.length(x, y), exact.length3(x, y, 0.3), exact.exp(y), exact.log(x), exact.log2(x), exact.pow(x, 1.37)];
  });
  // Changes only together with exact.ts itself, and then every day of the game changes, too.
  expect(hash(results)).toBe('abaaf575de0b5584');
});
