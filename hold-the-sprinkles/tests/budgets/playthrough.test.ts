// Layer 8, budgets (docs/SPEC.md, "Budgets"): "One simulated playthrough of the reference policy | Under 3 minutes of wall
// time, so that tuning can iterate". Three whole shifts, from a new game to the bell, by the balance simulator's own runner in
// plain Node, one after another; the median of the three.
//
// "the whole policy-by-seed matrix in under an hour using all cores" is not timed here: `npm run verify` plays the matrix once,
// as its balance step, and tools/balance/run.ts hands its own time to the table of budgets (tools/budgets.ts), which fails
// without it. There is no second, coarser way to run a shift: every balance run, fixture and test steps the same rules at
// 60 ticks a second (the rule about agreeing "with the exact mode on every band to within 5%" has nothing to bite on).

import { describe, expect, it } from 'vitest';
import { record, shown } from '../../tools/budgets.ts';
import { timeInNode } from './child.ts';

describe('budget: one simulated playthrough', () => {
  it('the reference policy plays a whole shift in under three minutes of wall time', { timeout: 900_000 }, () => {
    const r = timeInNode<{ runs: number[]; finishes: (number | null)[] }>('runs');
    const m = record('playthrough', r.runs, { factor: r.speed.factor });
    console.log(shown(m));
    // whole shifts, each rung to its bell, after four hours and more of play
    expect(r.finishes).toHaveLength(3);
    for (const at of r.finishes) expect(at).toBeGreaterThan(3.5 * 3600);
    expect(m.figure).toBeLessThan(m.fails);
  });
});
