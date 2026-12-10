// Layer 8, budgets (docs/SPEC.md, "Budgets"): 30 minutes of time away are
// computed in under 250 ms. Timed on a plain Node core (a child process, not
// the test runner; D116) with the whole crew at its caps (8 colonies, 8 posts,
// 8 busbots with the route planner, every range and rate at its last level)
// and every zone certified: the most work an absence can ask for. Median of
// five runs, each on a fresh copy of the game.

import { describe, expect, it } from 'vitest';
import { timeInNode } from './child.ts';

const BUDGET_MS = 250;

interface AwayTiming {
  crew: string;
  runs: number[];
  median: number;
  end: string;
  ticks: number;
  removed: number;
}

describe('budget: time away', () => {
  it('30 minutes of time away with the whole crew at its caps is computed in under 250 ms', () => {
    const r = timeInNode<AwayTiming>('away');
    console.log(`30 min away, ${r.crew} (${r.removed} sprinkles): median ${r.median.toFixed(1)} ms (runs ${r.runs.map((x) => x.toFixed(1)).join(', ')})`);
    expect(r.crew).toBe('8 colonies, 8 posts, 8 busbots');
    // the crew worked the whole half hour: this is the full load, not an early stop
    expect(r.end).toBe('back');
    expect(r.ticks).toBe(30 * 3600);
    expect(r.removed).toBeGreaterThan(0);
    expect(r.median).toBeLessThan(BUDGET_MS);
  });
});
