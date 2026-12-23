// Layer 8, budgets (docs/SPEC.md, "Budgets"): 30 minutes of time away are
// computed in under 250 ms. Timed on a plain Node core (a child process, not
// the test runner; D116) with the whole crew at its caps (8 colonies, 8 posts,
// 8 busbots with the route planner, the swarm parked on its flag, every range
// and rate at its last level) and every zone certified: the most work an
// absence can ask for. (The fan does nothing while its caller is away.) And with
// the work in reach nearly done, so that most of the fleet waits for a block:
// the most looking an absence can ask for. Median of five runs, each on a
// fresh copy of the game.

import { describe, expect, it } from 'vitest';
import { BUDGETS, record, shown } from '../../tools/budgets.ts';
import { timeInNode } from './child.ts';

interface AwayTiming {
  crew: string;
  runs: number[];
  median: number;
  end: string;
  ticks: number;
  removed: number;
  /** Of them, by the swarm on its flag. */
  flies: number;
  /** Sprinkles left when the absence ended (on the last run). */
  left: number;
}

describe('budget: time away', () => {
  it('30 minutes of time away with the whole crew at its caps is computed in under 250 ms', () => {
    const r = timeInNode<AwayTiming>('away');
    const m = record('away', r.runs, { factor: r.speed.factor });
    console.log(`${shown(m)}\n  ${r.crew}: ${r.removed} sprinkles, ${r.flies} of them the swarm's`);
    expect(r.crew).toBe('8 colonies, 8 posts, 8 busbots, the swarm on its flag');
    // the crew worked the whole half hour: this is the full load, not an early stop
    expect(r.end).toBe('back');
    expect(r.ticks).toBe(30 * 3600);
    expect(r.removed).toBeGreaterThan(0);
    expect(r.flies).toBeGreaterThan(0);
    expect(m.figure).toBeLessThan(m.fails);
  });

  it('an absence in which five of the eight busbots wait for a block is computed in under 250 ms too', () => {
    // every tile swept but three busbots' blocks: the other five look for a block once a second of
    // the absence and find none (a full search of all 1,024 took 383 ms here before it was remembered)
    const r = timeInNode<AwayTiming>('awayWaiting');
    console.log(`away with five busbots waiting, ${r.crew} (${r.removed} sprinkles in ${(r.ticks / 3600).toFixed(1)} min): median ${r.median.toFixed(1)} ms (runs ${r.runs.map((x) => x.toFixed(1)).join(', ')})`);
    expect(r.crew).toBe('8 colonies, 8 posts, 8 busbots, no swarm');
    // the three worked until their blocks were done, minutes of it: everything in reach was swept and
    // only the protected sprinkle is left (D172: since the busbots' last speed level they take about
    // four minutes, where the five-minute floor this asked for was set by the slower fleet of M3)
    expect(r.end).toBe('idle');
    expect(r.left).toBe(1);
    expect(r.ticks).toBeGreaterThan(3 * 3600);
    expect(r.removed).toBeGreaterThan(0);
    expect(r.median).toBeLessThan(BUDGETS.away.most * r.speed.factor);
  });
});
