import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Rng } from './rng.ts';

const take = (r: Rng, n = 8): number[] => Array.from({ length: n }, () => r.next());

test('same seed, same numbers; other seed, other numbers', () => {
  assert.deepEqual(take(new Rng(7)), take(new Rng(7)));
  assert.notDeepEqual(take(new Rng(7)), take(new Rng(8)));
  assert.notDeepEqual(take(new Rng(0)), take(new Rng(1)));
  assert.deepEqual(take(new Rng('minibus')), take(new Rng('minibus')));
});

test('the state survives JSON and gives the same future', () => {
  const a = new Rng(42);
  take(a, 100);
  const b = Rng.from(JSON.parse(JSON.stringify(a.state)));
  assert.deepEqual(b.state, a.state);
  assert.deepEqual(take(a, 50), take(b, 50));
});

test('evenly spread, in range', () => {
  const r = new Rng(3);
  const bins = new Array<number>(10).fill(0);
  for (let i = 0; i < 100_000; i++) {
    const x = r.next();
    assert.ok(x >= 0 && x < 1);
    bins[Math.floor(x * 10)]!++;
  }
  for (const n of bins) assert.ok(Math.abs(n - 10_000) < 450, `bin of ${n}`);
  for (let i = 0; i < 1000; i++) assert.ok([0, 1, 2].includes(r.int(3)));
});

test('normal, weighted and shuffle', () => {
  const r = new Rng(9);
  let sum = 0;
  let sq = 0;
  for (let i = 0; i < 50_000; i++) {
    const x = r.normal(5, 2);
    sum += x;
    sq += (x - 5) ** 2;
  }
  assert.ok(Math.abs(sum / 50_000 - 5) < 0.05);
  assert.ok(Math.abs(Math.sqrt(sq / 50_000) - 2) < 0.05);

  const got = { a: 0, b: 0, c: 0 };
  for (let i = 0; i < 40_000; i++) got[r.weighted(['a', 'b', 'c'] as const, (k) => ({ a: 1, b: 0, c: 3 })[k])]++;
  assert.equal(got.b, 0);
  assert.ok(Math.abs(got.c / got.a - 3) < 0.2);
  assert.throws(() => r.weighted(['a'], () => 0));

  assert.deepEqual(r.shuffle([1, 2, 3, 4, 5]).sort(), [1, 2, 3, 4, 5]);
});

test('fork: repeatable, separate by label, does not advance the parent', () => {
  const r = new Rng(5);
  const before = r.state;
  const queue = take(r.fork('queue'));
  assert.deepEqual(take(r.fork('queue')), queue);
  assert.notDeepEqual(take(r.fork('faces')), queue);
  assert.deepEqual(r.state, before);
  take(r, 1);
  assert.notDeepEqual(take(r.fork('queue')), queue);
});
