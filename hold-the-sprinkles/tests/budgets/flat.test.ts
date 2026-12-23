// Layer 8, budgets: no code whose cost grows with lifetime totals (docs/SPEC.md, "Drawing tens of millions of
// sprinkles"; job M7-10). The rules' step costs the same late in a shift as early in it, given the same equipment.
// What a crew costs is what it has bought, so the reference player's shift at half an hour and at four hours are both
// raised to every cap first; then a quarter of the sprinkles left, eight times the ticks, and all the shift's
// purchases, tiles and finds behind the late one may not show in its time. Timed as the other budgets are (time.ts).
// That nothing is kept that grows is tests/rules/growth.test.ts's; frames in the browser, tests/e2e/allocation.spec.ts's.

import { describe, expect, it } from 'vitest';
import { timeInNode } from './child.ts';

/** How much more the late shift's tick may cost than the early one's: a noisy machine's share, not a growing cost's. */
const MOST = 1.6;

interface Shift {
  name: string;
  tick: number;
  remaining: number;
  left: number;
  perMinute: number[];
  median: number;
}

describe('budget: the rules cost the same late in a shift', () => {
  it('a tick at four hours costs what a tick at half an hour does, with the same equipment', () => {
    const { shifts } = timeInNode<{ shifts: Shift[] }>('flat');
    const [early, late] = shifts;
    for (const x of shifts) {
      console.log(`${x.name} (tick ${x.tick}, ${x.remaining} left, then ${x.left}): median ${(x.median * 1000).toFixed(1)} µs a tick; by minute ${x.perMinute.map((v) => (v * 1000).toFixed(1)).join(', ')}`);
      // both had work all along
      expect(x.left).toBeGreaterThan(1_000_000);
      expect(x.left).toBeLessThan(x.remaining);
    }
    expect(late.tick).toBeGreaterThanOrEqual(8 * early.tick);
    expect(late.median / early.median, 'a late tick, in early ticks').toBeLessThan(MOST);
  });
});
