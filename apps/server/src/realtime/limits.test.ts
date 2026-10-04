import fc from 'fast-check';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FixedWindow, KeyedThrottle } from './limits';

describe('FixedWindow', () => {
  it('allows exactly `limit` hits per window and resets afterwards', () => {
    const w = new FixedWindow(3, 1000);
    expect([w.hit(0), w.hit(10), w.hit(20), w.hit(30)]).toEqual([true, true, true, false]);
    expect(w.hit(999)).toBe(false);
    expect(w.hit(1000)).toBe(true);
  });

  it('bounds throughput: never more than 2×limit allowed in any window-long interval, and the first `limit` hits always pass (property)', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 20 }),
        fc.integer({ min: 1, max: 5000 }),
        fc.array(fc.integer({ min: 0, max: 1000 }), { maxLength: 200 }),
        (limit, windowMs, gaps) => {
          const w = new FixedWindow(limit, windowMs);
          const allowedAt: number[] = [];
          let t = 0;
          gaps.forEach((gap, i) => {
            t += gap;
            const ok = w.hit(t);
            if (i < limit) expect(ok).toBe(true);
            if (ok) allowedAt.push(t);
          });
          for (const start of allowedAt) {
            const inInterval = allowedAt.filter((x) => x >= start && x < start + windowMs);
            expect(inInterval.length).toBeLessThanOrEqual(2 * limit);
          }
        },
      ),
    );
  });

  it('treats a clock going backwards as a new window instead of locking the client out', () => {
    const w = new FixedWindow(1, 1000);
    expect(w.hit(5000)).toBe(true);
    expect(w.hit(5001)).toBe(false);
    expect(w.hit(100)).toBe(true);
  });
});

describe('KeyedThrottle', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('runs the first call immediately and coalesces a burst into one trailing run', () => {
    vi.useFakeTimers();
    const runs: string[] = [];
    const throttle = new KeyedThrottle(
      500,
      (k) => runs.push(k),
      () => Date.now(),
    );
    throttle.schedule('a');
    throttle.schedule('a');
    throttle.schedule('a');
    throttle.schedule('b');
    expect(runs).toEqual(['a', 'b']);
    vi.advanceTimersByTime(499);
    expect(runs).toEqual(['a', 'b']);
    vi.advanceTimersByTime(1);
    expect(runs).toEqual(['a', 'b', 'a']);
    vi.advanceTimersByTime(5000);
    expect(runs).toEqual(['a', 'b', 'a']);
  });

  it('runs again immediately once the interval elapsed', () => {
    vi.useFakeTimers();
    const runs: string[] = [];
    const throttle = new KeyedThrottle(
      100,
      (k) => runs.push(k),
      () => Date.now(),
    );
    throttle.schedule('a');
    vi.advanceTimersByTime(150);
    throttle.schedule('a');
    expect(runs).toEqual(['a', 'a']);
  });

  it('cancelAll drops pending trailing runs', () => {
    vi.useFakeTimers();
    const runs: string[] = [];
    const throttle = new KeyedThrottle(
      100,
      (k) => runs.push(k),
      () => Date.now(),
    );
    throttle.schedule('a');
    throttle.schedule('a');
    throttle.cancelAll();
    vi.advanceTimersByTime(1000);
    expect(runs).toEqual(['a']);
  });
});
