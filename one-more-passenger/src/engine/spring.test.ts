import assert from 'node:assert/strict';
import { test } from 'node:test';
import { approach, Spring } from './spring.ts';
import { ease, Tweens } from './tween.ts';

const near = (a: number, b: number, eps = 1e-6): void => assert.ok(Math.abs(a - b) < eps, `${a} is not ${b}`);

for (const damping of [0, 0.15, 0.5, 0.99999, 1, 1.00001, 1.5, 4]) {
  test(`spring, damping ${damping}: the size of dt does not matter`, () => {
    const run = (dt: number, n: number): Spring => {
      const s = new Spring(10, { freq: 3, damping });
      s.target = 2;
      s.kick(50);
      for (let i = 0; i < n; i++) s.step(dt);
      return s;
    };
    const fine = run(0.001, 400);
    for (const [dt, n] of [[0.4, 1], [0.1, 4], [1 / 60, 24]] as const) {
      near(run(dt, n).value, fine.value, 0.01);
      near(run(dt, n).velocity, fine.velocity, 0.2);
    }
  });
}

test('springs stay finite and arrive, even with absurd stiffness and dt', () => {
  for (const damping of [0.05, 1, 3])
    for (const freq of [0.1, 10, 1000])
      for (const dt of [1e-4, 1 / 60, 1, 100]) {
        const s = new Spring(1, { freq, damping });
        s.target = 0;
        for (let i = 0; i < 200; i++) assert.ok(Math.abs(s.step(dt)) <= 1.0001);
        assert.ok(Number.isFinite(s.velocity));
      }
  const s = new Spring(0, { freq: 3 });
  s.target = 100;
  for (let i = 0; i < 180; i++) s.step(1 / 60);
  assert.ok(s.settled());
});

test('critical does not overshoot, bouncy does, dt 0 changes nothing', () => {
  const peak = (damping: number): number => {
    const s = new Spring(0, { freq: 2, damping });
    s.target = 1;
    let max = 0;
    for (let i = 0; i < 300; i++) max = Math.max(max, s.step(1 / 120));
    return max;
  };
  assert.ok(peak(1) <= 1 + 1e-9);
  assert.ok(peak(0.2) > 1.4);
  const s = new Spring(3);
  s.target = 9;
  s.kick(4);
  s.step(0);
  assert.equal(s.value, 3);
  assert.equal(s.velocity, 4);
});

test('approach is the same at any frame rate', () => {
  let x = 0;
  for (let i = 0; i < 10; i++) x = approach(x, 1, 0.1, 0.02);
  near(x, approach(0, 1, 0.1, 0.2));
  near(x, 0.75);
});

test('eases start at 0 and end at 1', () => {
  for (const [name, f] of Object.entries(ease)) {
    near(f(0), 0, 2e-3);
    near(f(1), 1, 1e-9);
    assert.ok(Number.isFinite(f(0.5)), name);
  }
});

test('tweens: a chain ends at the same moment at any dt', () => {
  const run = (dt: number, n: number): { x: number; log: string[] } => {
    const tw = new Tweens();
    const o = { x: 0 };
    const log: string[] = [];
    tw.to(o, { x: 10 }, 0.25, {
      ease: ease.linear,
      onDone: () => {
        log.push('up');
        tw.to(o, { x: 0 }, 0.5, { ease: ease.linear, onDone: () => log.push('down') });
      },
    });
    tw.after(0.3, () => log.push('bell'));
    for (let i = 0; i < n; i++) tw.update(dt);
    return { x: o.x, log };
  };
  near(run(0.5, 1).x, 5);
  near(run(0.01, 50).x, 5);
  assert.deepEqual(run(2, 1), { x: 0, log: ['up', 'bell', 'down'] });
});

test('tweens: delay reads the start late, cancel and kill stop in place', () => {
  const tw = new Tweens();
  const o = { x: 0, y: 0 };
  tw.to(o, { x: 10 }, 1, { delay: 1, ease: ease.linear });
  o.x = 8;
  tw.update(1.5);
  near(o.x, 9);
  tw.kill(o);
  tw.update(1);
  near(o.x, 9);
  let rang = false;
  tw.after(1, () => (rang = true))();
  tw.update(5);
  assert.equal(rang, false);
  assert.equal(tw.active, 0);
});
