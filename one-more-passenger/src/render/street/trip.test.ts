import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dressOf, trip } from './trip.ts';

test('a trip starts and ends at rest, exactly at the stops', () => {
  for (const [t, way] of [[0, 0], [1, 1]] as const) {
    const r = trip(t);
    assert.ok(Math.abs(r.way - way) < 1e-9);
    assert.ok(Math.abs(r.speed) + Math.abs(r.busX) + Math.abs(r.pitch) < 1e-9);
    assert.equal(r.phase, 'stopped');
  }
});

test('the way has no jumps', () => {
  let last = trip(0);
  for (let i = 1; i <= 1000; i++) {
    const r = trip(i / 1000);
    assert.ok(Math.abs(r.way - last.way) < 0.003, `at ${i}`);
    assert.ok(Math.abs(r.busX - last.busX) < 1.2, `at ${i}`);
    last = r;
  }
});

test('neighbouring stops are dressed differently and all dresses come by', () => {
  for (const n of [2, 3, 4, 5, 6]) {
    const seen = new Set<number>();
    for (let p = 0; p < 200; p++) {
      assert.notEqual(dressOf(p, n), dressOf(p + 1, n), `n ${n}, place ${p}`);
      if (p < n) seen.add(dressOf(p, n));
    }
    assert.equal(seen.size, n);
  }
});
