// The counter's wheels (src/ui/counterdata.ts), sampled every millisecond. The brief: pillar 1, "The
// number only goes down, and it is honest"; "Counter digits roll in about 400 ms with a slight
// overshoot"; the feedback table's Milestone row, "Counter digits flip with overshoot". Read with each
// wheel at its nearest digit, the counter is never above what it showed just before and never below
// the true count, and the overshoot and the flip stay a wobble of less than half a digit, so no wheel
// shows another digit on the way (M5 review B, finding 7: the old flourish turned every wheel a whole
// turn and showed 39,157,933 and 95,725,722 on its way back to 31,414,722).

import { describe, expect, it } from 'vitest';
import { MILESTONES, milestoneRemoved } from '../../src/content/milestones.ts';
import { TOTAL_SPRINKLES } from '../../src/sim/geom.ts';
import { CounterMotion, DIGITS, FLIP_SECONDS, FLIP_STAGGER, WOBBLE, flipKick, readWheels, wheelPositions } from '../../src/ui/counterdata.ts';

const MS = 0.001;
const fmt = (n: number): string => n.toLocaleString('en');
const digitsOf = (n: number): number[] => Array.from({ length: DIGITS }, (_, i) => Math.floor(n / 10 ** (DIGITS - 1 - i)) % 10);
/** How far each wheel stands from the digit it shows (signed, in digits). */
const offsets = (pos: readonly number[]): number[] => pos.map((x) => x - Math.round(x));

/** A tolerance for sums such as 9 + 0.49. */
const EPS = 1e-9;

interface Watch {
  reads: number[];
  /** The deepest each wheel went toward the next digit down, and the furthest the other way, while it read the count. */
  low: number[];
  high: number[];
  /** Seconds until the counter last moved, and until any wheel was last more than 0.05 / 0.01 from its digit. */
  moving: number;
  loose05: number;
  loose01: number;
  pos: number[];
}

/**
 * Runs the motion from `start` (shown at once) for `secs`, calling `cue(m, ms)` before each millisecond,
 * and reads the wheels after each one: every wheel within WOBBLE of a digit, the number read is the
 * motion's own, and it moves only toward the true count and never past it (counting down: never above
 * the number read just before, never below the count).
 */
function watch(start: number, secs: number, cue: (m: CounterMotion, ms: number) => void, frame = MS): Watch {
  const m = new CounterMotion();
  m.set(start, true);
  const pos = new Array<number>(DIGITS).fill(0);
  const w: Watch = { reads: [], low: new Array<number>(DIGITS).fill(0), high: new Array<number>(DIGITS).fill(0), moving: 0, loose05: 0, loose01: 0, pos };
  let prev = start;
  const steps = Math.round(secs / frame);
  for (let k = 0; k < steps; k++) {
    const ms = Math.round(k * frame * 1000);
    cue(m, ms);
    if (m.step(frame)) w.moving = (k + 1) * frame;
    m.positions(pos);
    const r = readWheels(pos);
    const off = offsets(pos);
    for (let i = 0; i < DIGITS; i++) {
      if (Math.abs(off[i]) > WOBBLE + EPS) throw new Error(`wheel ${i} stands ${off[i].toFixed(4)} from a digit at ${ms + 1} ms`);
    }
    if (r !== m.shown) throw new Error(`the wheels read ${fmt(r)} but the counter shows ${fmt(m.shown)} at ${ms + 1} ms`);
    const t = m.target;
    // on the count: how far past its digit each wheel runs (the overshoot, or a flip)
    if (r === t) {
      for (let i = 0; i < DIGITS; i++) {
        w.low[i] = Math.min(w.low[i], off[i]);
        w.high[i] = Math.max(w.high[i], off[i]);
      }
    }
    const ok = prev >= t ? r <= prev && r >= t : r >= prev && r <= t;
    if (!ok) throw new Error(`read ${fmt(r)} after ${fmt(prev)}, the count ${fmt(t)}, at ${ms + 1} ms`);
    if (off.some((o) => Math.abs(o) > 0.05)) w.loose05 = (k + 1) * frame;
    if (off.some((o) => Math.abs(o) > 0.01)) w.loose01 = (k + 1) * frame;
    w.reads.push(r);
    prev = r;
  }
  return w;
}

/** At rest on `n`: every wheel exactly on its digit. */
function onDigits(w: Watch, n: number): void {
  expect(w.pos).toEqual(digitsOf(n));
  expect(w.reads[w.reads.length - 1]).toBe(n);
}

/** A small seeded random source, so a failure can be run again. */
function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

describe('the wheels as numbers', () => {
  it('read every number the driving value rounds to, whatever the carry, and stand within half a digit of it', () => {
    const out = new Array<number>(DIGITS).fill(0);
    const r = rng(1);
    const cases = [0, 1, 9, 10, 99, 100, 919, 920, 999_999, 1_000_000, 9_999_999, 10_000_000, 29_999_999, 30_000_000, TOTAL_SPRINKLES];
    for (let k = 0; k < 2000; k++) cases.push(Math.floor(r() * (TOTAL_SPRINKLES + 1)));
    for (const n of cases) {
      for (const roll of [-0.5, -0.4999, -0.3, -0.01, 0, 0.01, 0.3, 0.4999]) {
        wheelPositions(n, roll, [], out);
        expect(readWheels(out)).toBe(n);
        for (const o of offsets(out)) expect(Math.abs(o)).toBeLessThanOrEqual(WOBBLE + EPS);
      }
      wheelPositions(n, 0, [], out);
      expect(out).toEqual(digitsOf(n));
    }
    // a carry: every wheel turning over moves with the last one, the others stay put
    wheelPositions(920, -0.3, [], out);
    expect(out.slice(5).map((x) => +x.toFixed(6))).toEqual([9, 1.7, -0.3]);
    wheelPositions(29_999_999, 0.3, [], out);
    expect(out.map((x) => +x.toFixed(6))).toEqual([2.3, 9.3, 9.3, 9.3, 9.3, 9.3, 9.3, 9.3]);
    wheelPositions(31_415_926, 0.3, [], out);
    expect(out.map((x) => +x.toFixed(6))).toEqual([3, 1, 4, 1, 5, 9, 2, 6.3]);
  });

  it("keep a flip's kick within half a digit, and let it take only the room a roll leaves", () => {
    for (let a = -0.1; a < FLIP_SECONDS + 0.1; a += 0.0005) expect(Math.abs(flipKick(a))).toBeLessThan(WOBBLE);
    const out = new Array<number>(DIGITS).fill(0);
    // two flips at once and a wheel half turned: still within WOBBLE, still reading the number
    for (let a = 0; a < FLIP_SECONDS; a += 0.003) {
      for (const roll of [-0.49, -0.2, 0, 0.35, 0.49]) {
        wheelPositions(31_414_920, roll, [a, a + 0.04], out);
        expect(readWheels(out)).toBe(31_414_920);
        for (const o of offsets(out)) expect(Math.abs(o)).toBeLessThanOrEqual(WOBBLE + EPS);
      }
    }
  });
});

describe("a milestone's flip", () => {
  it('flips every wheel toward the next digit and back past its own, from the right, and never shows another number', () => {
    const at = 31_414_722;
    const w = watch(at, FLIP_SECONDS + 0.3, (m, ms) => {
      if (ms === 0) m.flip();
    });
    expect(new Set(w.reads)).toEqual(new Set([at]));
    for (let i = 0; i < DIGITS; i++) {
      // a flip: nearly half a digit toward the next one down, and an overshoot past its own digit
      expect(w.low[i], `wheel ${i}`).toBeLessThan(-0.4);
      expect(w.high[i], `wheel ${i}`).toBeGreaterThan(0.08);
    }
    // it lasts as long as the old whole turn did: the last wheel was at rest 1.16 s after the milestone
    // and stopped visibly moving between 0.81 and 0.88 s
    expect(FLIP_SECONDS).toBeGreaterThan(1.1);
    expect(FLIP_SECONDS).toBeLessThan(1.25);
    expect(w.moving).toBeCloseTo(FLIP_SECONDS, 2);
    expect(w.loose01).toBeGreaterThan(0.75);
    expect(w.loose01).toBeLessThan(0.95);
    onDigits(w, at);
  });

  it('starts with the last digit and goes left 35 ms a wheel', () => {
    const m = new CounterMotion();
    m.set(31_414_722, true);
    m.flip();
    const pos = new Array<number>(DIGITS).fill(0);
    const deepest = new Array<number>(DIGITS).fill(0);
    const when = new Array<number>(DIGITS).fill(0);
    for (let k = 1; k <= 800; k++) {
      m.step(MS);
      m.positions(pos);
      const off = offsets(pos);
      for (let i = 0; i < DIGITS; i++) {
        if (off[i] < deepest[i]) {
          deepest[i] = off[i];
          when[i] = k;
        }
      }
    }
    for (let i = 0; i < DIGITS - 1; i++) expect(Math.abs(when[i] - when[i + 1] - FLIP_STAGGER * 1000), `wheel ${i}`).toBeLessThanOrEqual(1);
    expect(when[DIGITS - 1]).toBeGreaterThan(50);
    expect(when[DIGITS - 1]).toBeLessThan(110);
  });

  it('rolls through the first milestones and the countdown with the flip, never above the number before nor below the count', () => {
    const first = MILESTONES.slice(0, 4).map((m) => TOTAL_SPRINKLES - milestoneRemoved(m, TOTAL_SPRINKLES));
    const countdown = MILESTONES.filter((m) => m.kind === 'countdown').map((m) => m.n);
    expect(first).toEqual([31_414_926, 31_413_926, 31_410_926, 31_405_926]);
    expect(countdown).toEqual([1_000_000, 100_000, 10_000, 1_000, 100, 10]);
    for (const to of [...first, ...countdown]) {
      // passed by a pluck, by a stroke of the brush and by a crew's big bite (the browser test removes 1,000 at once)
      for (const by of [1, 23, 1000]) {
        const w = watch(to + by, FLIP_SECONDS + 0.4, (m, ms) => {
          if (ms === 0) {
            m.set(to, false);
            m.flip();
          }
        });
        expect(Math.max(...w.reads)).toBeLessThanOrEqual(to + by);
        expect(Math.min(...w.reads)).toBe(to);
        onDigits(w, to);
      }
    }
  });
});

describe('the roll', () => {
  it('carries across many digits without showing a number above the last nor below the count', () => {
    const pairs: [number, number][] = [
      [30_000_000, 29_999_999],
      [10_000_000, 9_999_999],
      [1_000_000, 999_999],
      [100_000, 99_999],
      [1_000_001, 999_990],
      [31_415_926, 31_415_919],
      [31_415_926, 31_415_839],
      [100, 87],
      [31_415_926, 25_000_000],
      [31_415_926, 0],
    ];
    for (const [from, to] of pairs) {
      const w = watch(from, 1.5, (m, ms) => {
        if (ms === 0) m.set(to, false);
      });
      expect(Math.max(...w.reads), `${fmt(from)} to ${fmt(to)}`).toBeLessThanOrEqual(from);
      onDigits(w, to);
    }
  });

  it('counts the last few sprinkles down one at a time, faster and slower than a roll, to 0', () => {
    for (const gap of [40, 120, 400, 700]) {
      const w = watch(11, 11 * (gap / 1000) + 1.2, (m, ms) => {
        if (ms % gap === 0 && ms / gap <= 11) m.set(11 - ms / gap, false);
        if (ms === gap) m.flip(); // 10 to go
      });
      // every number on the way is shown, in order
      const seen = w.reads.filter((r, i) => i === 0 || r !== w.reads[i - 1]);
      expect(seen, `one every ${gap} ms`).toEqual([11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0]);
      onDigits(w, 0);
    }
  });

  it('rolls one sprinkle in about 400 ms with a slight overshoot', () => {
    let changed = -1;
    const w = watch(31_415_926, 1, (m, ms) => {
      if (ms === 0) m.set(31_415_925, false);
      if (changed < 0 && m.shown === 31_415_925) changed = ms;
    });
    // the digit read changes a tenth of a second in, as the wheel passes half way
    expect(changed).toBeGreaterThan(50);
    expect(changed).toBeLessThan(150);
    // the last wheel runs past its digit and comes back: visible (more than a pixel at 46 px a digit), slight
    const last = DIGITS - 1;
    expect(w.low[last]).toBeLessThan(-0.04);
    expect(w.low[last]).toBeGreaterThan(-0.15);
    // within 0.05 of its digit by 0.4 s, within 0.01 by 0.5 s, and at rest (drawn for the last time) by 0.9 s
    expect(w.loose05).toBeLessThan(0.42);
    expect(w.loose01).toBeLessThan(0.5);
    expect(w.moving).toBeLessThan(0.9);
    onDigits(w, 31_415_925);
  });

  it('takes about as long for a stroke as for a million, and never overshoots by half a digit', () => {
    for (const by of [7, 100, 1000, 1_000_000, TOTAL_SPRINKLES - 1]) {
      const from = TOTAL_SPRINKLES;
      const w = watch(from, 1.5, (m, ms) => {
        if (ms === 0) m.set(from - by, false);
      });
      expect(w.loose05, `${fmt(by)}`).toBeLessThan(0.62);
      expect(w.moving, `${fmt(by)}`).toBeLessThan(1.1);
      expect(w.low[DIGITS - 1], `${fmt(by)}`).toBeGreaterThan(-0.3);
      onDigits(w, from - by);
    }
  });

  it('follows a count that keeps falling, with flips on the way, at any frame rate', () => {
    const r = rng(20261216);
    // the spring's own overshoot past the count, over the trials without flips
    let overshoot = 0;
    for (let trial = 0; trial < 160; trial++) {
      const fps = [30, 60, 144, 1000][trial % 4];
      const flips = trial % 8 < 4;
      const frame = 1 / fps;
      const rate = 10 ** (r() * 5.5); // 1 to 300,000 a second
      let count = 1 + Math.floor(r() * TOTAL_SPRINKLES);
      const stopAt = Math.floor(r() * 4000);
      const w = watch(
        count,
        5.5,
        (m, ms) => {
          // the count drops on some frames, by a varying amount, then stops
          if (ms < stopAt && r() < 0.6) {
            count = Math.max(0, count - Math.floor(r() * 2 * rate * frame + 0.5));
            m.set(count, false);
          }
          if (flips && r() < 0.004) m.flip();
        },
        frame,
      );
      if (!flips) overshoot = Math.min(overshoot, w.low[DIGITS - 1]);
      expect(w.reads[w.reads.length - 1], `trial ${trial}`).toBe(count);
    }
    expect(overshoot).toBeGreaterThan(-0.3);
  });

  it('stands on the count at once when asked (the first time, and with reduced motion)', () => {
    const m = new CounterMotion();
    m.set(31_415_926, true);
    expect(m.moving).toBe(false);
    m.set(31_414_000, false);
    m.step(0.05);
    expect(m.moving).toBe(true);
    m.set(31_413_000, true);
    expect(m.moving).toBe(false);
    expect(m.shown).toBe(31_413_000);
    const pos = new Array<number>(DIGITS).fill(0);
    m.positions(pos);
    expect(pos).toEqual(digitsOf(31_413_000));
  });

  it("rolls up to another shift's count, never past it", () => {
    // a Second Helping after the end, and a save loaded while the counter was rolling down
    const up = watch(0, 1.5, (m, ms) => {
      if (ms === 0) m.set(TOTAL_SPRINKLES, false);
    });
    expect(Math.max(...up.reads)).toBe(TOTAL_SPRINKLES);
    onDigits(up, TOTAL_SPRINKLES);
    const turn = watch(20_000_000, 1.5, (m, ms) => {
      if (ms === 0) m.set(19_999_000, false);
      if (ms === 60) m.set(25_000_000, false);
    });
    onDigits(turn, 25_000_000);
  });
});
