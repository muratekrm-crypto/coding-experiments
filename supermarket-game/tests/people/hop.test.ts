import { describe, expect, it } from 'vitest';
import { hopAt, lacksTo } from '../../src/render/people/hop';

describe('a hop', () => {
  const times = Array.from({ length: 241 }, (_, k) => (k - 120) / 120);

  it('is highest when the hand has to be there, and begins and ends on the floor with bent knees', () => {
    const all = times.map((time) => hopAt(time, 0.3));
    expect(Math.max(...all)).toBe(0.3);
    expect(all[120]).toBe(0.3);
    expect(Math.min(...all)).toBeLessThan(-0.05);
    expect([all[0], all.at(-1)]).toEqual([0, 0]);
    // No jumps: nothing falls faster than that.
    all.slice(1).forEach((now, k) => expect(Math.abs(now - (all[k] as number))).toBeLessThan(2.5 / 120));
  });

  it('is not needed for what an arm can reach', () => {
    const child = { shoulder: 0.8, arm: 0.38 };
    expect(lacksTo(0.9, 0.45, child)).toBe(0);
    expect(lacksTo(1.45, 0.45, child)).toBeGreaterThan(0.1);
    // The tips of the fingers get further.
    expect(lacksTo(1.45, 0.45, child, 1)).toBeLessThan(lacksTo(1.45, 0.45, child));
    expect(lacksTo(3, 0.45, child)).toBeLessThan(0.6);
    expect(hopAt(0, 0)).toBe(0);
  });
});
