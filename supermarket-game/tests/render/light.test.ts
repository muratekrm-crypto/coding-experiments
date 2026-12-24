/** The light of the hours, and how the eye takes it. The light in the rooms has its own tests in tests/light. */
import { describe, expect, it } from 'vitest';
import { usedTo } from '../../src/render/daylight';
import { createHours, emptyHour, type HourNow } from '../../src/render/look/hours';
import { hours } from '../../src/render/look/day';

const at = createHours(hours);
const NUMBERS = ['indoors', 'outdoors', 'lamps', 'stars'] as const;
const COLOURS = ['sun', 'zenith', 'horizon', 'street'] as const;
const all = (now: HourNow) => [...NUMBERS.map((key) => now[key]), ...COLOURS.flatMap((key) => now[key].toArray())];

describe('the hours', () => {
  it('hit what was written down, and go smoothly and without overshooting in between', () => {
    const now = emptyHour();
    for (const key of hours.keys) {
      at(key.at, now);
      expect(NUMBERS.map((name) => now[name])).toEqual(NUMBERS.map((name) => expect.closeTo(key[name], 9)));
      // Close to the horizon the sun loses its light, whatever is written down.
      if (key.height >= 4) expect(now.sun.toArray()).toEqual(key.sun.map((value) => expect.closeTo(value, 9)));
    }
    const { keys } = hours;
    for (let i = 0; i + 1 < keys.length; i++) {
      const [from, to] = [keys[i]!, keys[i + 1]!];
      const [a, b] = [all(at(from.at, emptyHour())), all(at(to.at, emptyHour()))];
      for (let t = 0; t <= 1; t += 0.05) {
        const between = all(at(from.at + t * (to.at - from.at), now));
        between.forEach((value, k) => {
          expect(value).toBeGreaterThanOrEqual(Math.min(a[k]!, b[k]!) - 1e-9);
          expect(value).toBeLessThanOrEqual(Math.max(a[k]!, b[k]!) + 1e-9);
        });
      }
    }
  });

  it('leave no light to a sun below the horizon', () => {
    for (let hour = 5; hour <= 23; hour += 1 / 60) {
      const now = at(hour, emptyHour());
      if (now.sunward.y <= 0) expect(now.sun.length()).toBe(0);
    }
    expect(at(19.5, emptyHour()).sun.x).toBeGreaterThan(0.5);
  });

  it('have no jumps: a minute changes little', () => {
    let before = all(at(5, emptyHour()));
    for (let hour = 5; hour <= 23; hour += 1 / 60) {
      const now = all(at(hour, emptyHour()));
      now.forEach((value, k) => expect(Math.abs(value - before[k]!)).toBeLessThan(0.12));
      before = now;
    }
  });

  it('let the sun wander from the right to the left while the shop is open, and never climb', () => {
    let turn = Infinity;
    for (let hour = 7; hour <= 19; hour += 0.25) {
      const { sunward } = at(hour, emptyHour());
      const now = Math.atan2(sunward.x, sunward.z);
      expect(now).toBeLessThan(turn);
      turn = now;
      expect(sunward.y).toBeGreaterThan(0);
      expect(Math.asin(sunward.y)).toBeLessThan((26 * Math.PI) / 180);
    }
  });

  it('let the sun shine in through the front all day, and stop before the first and after the last key', () => {
    const now = emptyHour();
    for (let hour = 7; hour <= 19; hour += 0.5) expect(at(hour, now).sunward.z).toBeGreaterThan(0.1);
    expect(at(21, now).sunward.y).toBeLessThan(0);
    expect(all(at(2, now))).toEqual(all(at(5, emptyHour())));
    expect(all(at(24, now))).toEqual(all(at(23, emptyHour())));
  });
});

describe('the eye', () => {
  it('gets used to bright and to dim rooms, but brighter ones stay brighter', () => {
    const shown = (white: number) => white * usedTo(white);
    for (let white = 0.02; white < 5; white *= 1.05) expect(shown(white * 1.05)).toBeGreaterThan(shown(white));
    expect(shown(0.8)).toBe(0.8);
    expect(shown(2)).toBeLessThan(1.2);
    expect(shown(0.2)).toBeLessThan(0.35);
  });
});
