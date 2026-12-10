// Layer 8, budgets (docs/SPEC.md, "Budgets"): 30 minutes of time away are
// computed in under 250 ms. Timed on a plain Node core with the whole crew at
// its caps (8 colonies, 8 posts, 8 busbots with the route planner, every range
// and rate at its last level) and every zone certified: the most work an
// absence can ask for. Median of five runs, each on a fresh copy of the game.

import { describe, expect, it } from 'vitest';
import { CATALOG, levelCount } from '../../src/content/catalog.ts';
import { applyCommand, awayCapTicks, colonyCap, postCap, syncBots, type Sim } from '../../src/sim/index.ts';
import { eventsOf, goodSpot, newSim, own } from '../rules/helpers.ts';

const BUDGET_MS = 250;
const RUNS = 5;

/** Every crew row at its last level, every zone certified, and every unit placed or given a block. */
function crewAtScale(): Sim {
  const sim = newSim();
  const levels: Record<string, number> = {};
  for (const item of CATALOG) if (item.branch === 'crew' && item.group !== 'flies') levels[item.id] = levelCount(item);
  levels['paper.cert'] = levelCount(CATALOG.find((i) => i.id === 'paper.cert')!);
  own(sim, levels);
  for (let k = 0; k < colonyCap(sim.d); k++) expect(applyCommand(sim, { t: 'place', kind: 'colony', ...goodSpot(sim, 'colony', 8 + 12 * k) })).toBe(true);
  for (let k = 0; k < postCap(sim.d); k++) expect(applyCommand(sim, { t: 'place', kind: 'post', ...goodSpot(sim, 'post', 30 + 30 * k) })).toBe(true);
  syncBots(sim);
  for (let i = 0; i < sim.s.bots.length; i++) expect(applyCommand(sim, { t: 'assign', bot: i, block: 300 + 37 * i })).toBe(true);
  sim.ev.length = 0;
  return sim;
}

const median = (xs: readonly number[]): number => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];

describe('budget: time away', () => {
  it('30 minutes of time away with the whole crew at its caps is computed in under 250 ms', () => {
    const xs: number[] = [];
    let removed = 0;
    for (let i = 0; i <= RUNS; i++) {
      const sim = crewAtScale();
      expect(sim.s.colonies.length).toBe(8);
      expect(sim.s.inlets.filter((x) => x.kind === 2).length).toBe(8);
      expect(sim.s.bots.length).toBe(8);
      const t0 = performance.now();
      applyCommand(sim, { t: 'away', ticks: awayCapTicks(sim) });
      const ms = performance.now() - t0;
      const r = eventsOf(sim, 'away')[0];
      // the crew worked the whole half hour: this is the full load, not an early stop
      expect(r.end).toBe('back');
      expect(r.ticks).toBe(30 * 3600);
      removed = r.removed[0] + r.removed[1] + r.removed[2];
      if (i > 0) xs.push(ms);
    }
    console.log(`30 min away, crew at its caps (${removed} sprinkles): median ${median(xs).toFixed(1)} ms (runs ${xs.map((x) => x.toFixed(1)).join(', ')})`);
    expect(median(xs)).toBeLessThan(BUDGET_MS);
  });
});
