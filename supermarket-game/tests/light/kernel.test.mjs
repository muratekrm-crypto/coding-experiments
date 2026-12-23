/** The fast part of the light: is it the one whose source we have, and is it fast? */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { source } from '../../src/render/light/kernel/binary';
import { createSolver } from '../../src/render/light/solver';
import { describeOnce, SIM } from '../lib/once.mjs';
import { planFor, shopOf, skyAt } from './lab';

describe('the kernel', () => {
  it('was made from the source next to it', () => {
    const text = readFileSync(new URL('../../src/render/light/kernel/kernel.c', import.meta.url));
    expect(createHash('sha256').update(text).digest('hex').slice(0, 16)).toBe(source);
  });
});

describeOnce('the speed of the kernel', [...SIM, 'src/render', 'tests/light'], () => {
  it('works out an hour in less than a second and a half for the whole plot, and in a quarter of that for the first shop', () => {
    const solver = createSolver();
    // Processor time, because others use this machine too. The first runs also compile.
    const time = (preset) => {
      solver.enter(planFor(shopOf(preset)));
      return Math.min(...[8, 12].map((hour) => {
        const before = process.cpuUsage();
        solver.day(skyAt(hour), 'fine');
        const { user, system } = process.cpuUsage(before);
        return (user + system) / 1000;
      }));
    };
    expect(time('full_shop')).toBeLessThan(1500);
    expect(time('slice')).toBeLessThan(375);
  });
});
