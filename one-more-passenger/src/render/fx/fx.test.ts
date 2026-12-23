import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Rng } from '../../engine/rng.ts';
import { LooseProps, PROPS, support } from './loose.ts';
import { MAX_FLYING, planFares } from './plan.ts';
import { TimeWarp } from './warp.ts';

test('fares: exact sums, right length, landings speed up', () => {
  for (const [count, total, points] of [[1, 1, 1], [3, 7, 2], [10, 25, 8], [100, 260, 40], [1000, 2999, 150], [50000, 1234567, 30], [12, 0, 5], [40, 3, 9]] as const) {
    const p = planFares(count, total, points, new Rng(count));
    const sum = p.fares.reduce((s, f) => s + f.amount, 0);
    assert.equal(sum, total);
    assert.ok(p.fares.length <= MAX_FLYING);
    if (count >= 10) assert.ok(p.length >= 1.5 && p.length <= 2.5);
    let before = 0;
    const gaps: number[] = [];
    for (const f of p.fares) {
      assert.ok(f.start > -1e-9 && f.toss > 0 && f.land >= before, `${count}: ${JSON.stringify(f)}`);
      assert.ok(f.amount >= 0);
      assert.ok(f.via.every((v) => v >= 0 && v < points));
      if (before) gaps.push(f.land - before);
      before = f.land;
    }
    if (gaps.length > 4) assert.ok(gaps.at(-1)! < gaps[0]! * 0.6);
    assert.ok(Math.abs(before - p.length) < 1e-6);
  }
});

test('loose things: always come to rest on the street, inside the walls, the same way twice', () => {
  const run = (): string => {
    const rng = new Rng(5);
    const l = new LooseProps(rng, 200);
    l.left = 0;
    l.right = 1920;
    for (let i = 0; i < 120; i++) l.throw(PROPS[i % PROPS.length]!, 900, 500, rng.range(-1800, 1800), rng.range(-1700, 200), 960 + rng.range(0, 60), i % 5 === 0 ? 0.4 : 0);
    let t = 0;
    for (; t < 8 && !l.settled; t += 1 / 60) l.update(1 / 60);
    assert.ok(l.settled, 'not at rest after 8 s');
    for (const p of l.list) {
      assert.ok(Number.isFinite(p.x + p.y + p.rot + p.squash));
      assert.ok(p.x >= -80 && p.x <= 2000, `x ${p.x}`);
      assert.ok(Math.abs(p.y + support(p) - p.ground) < 0.5);
    }
    return JSON.stringify(l.list);
  };
  assert.equal(run(), run());
});

test('time warp: stops, slows, comes back; whole steps', () => {
  const w = new TimeWarp();
  w.hitStop(0.05);
  w.slow(0.25, 0.5, 0.2);
  let sim = 0;
  const log: number[] = [];
  for (let i = 0; i < 120; i++) {
    sim += w.steps(1 / 120);
    log.push(w.speed);
  }
  assert.equal(log[3], 0);
  assert.equal(log[30], 0.25);
  assert.equal(log[119], 1);
  assert.ok(sim > 35 && sim < 70, String(sim));
});
