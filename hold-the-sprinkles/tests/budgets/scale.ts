// The heaviest state the M3 rules can be asked to run, shared by the budget
// tests: every crew row at its last level (8 colonies, 8 suction posts, 8
// busbots with the route planner, every range and rate), every zone
// certified, and every unit placed. With `everything`, also every built row of
// the other branches at its last level (all the tools, the Glazier among them,
// the hookup, the tube pass and all eight inlet permits) and all eight tube
// inlets placed.

import { CATALOG, levelCount } from '../../src/content/catalog.ts';
import { applyCommand, colonyCap, freeToPlace, postCap, syncBots, type Sim } from '../../src/sim/index.ts';
import { goodSpot, newSim, own } from '../rules/helpers.ts';

// Plain Node, not the test runner: the budgets are timed in a child process (see time.ts).
function must(ok: boolean, what: string): void {
  if (!ok) throw new Error('staging failed: ' + what);
}

/** Raise `sim` to the caps: the levels above, then every colony, post (and inlet) placed and the fleet synced. */
export function maxOut(sim: Sim, everything = false): void {
  const levels: Record<string, number> = {};
  for (const item of CATALOG) {
    if (item.planned) continue;
    if ((item.branch === 'crew' && item.group !== 'flies') || everything) levels[item.id] = levelCount(item);
  }
  levels['paper.cert'] = levelCount(CATALOG.find((i) => i.id === 'paper.cert')!);
  own(sim, levels);
  for (let k = 0; sim.s.colonies.length < colonyCap(sim.d); k++) must(applyCommand(sim, { t: 'place', kind: 'colony', ...goodSpot(sim, 'colony', 8 + 12 * k) }), 'colony ' + k);
  for (let k = 0; freeToPlace(sim, 'post') > 0; k++) must(applyCommand(sim, { t: 'place', kind: 'post', ...goodSpot(sim, 'post', 30 + 30 * k) }), 'post ' + k);
  if (everything) for (let k = 0; freeToPlace(sim, 'inlet') > 0; k++) must(applyCommand(sim, { t: 'place', kind: 'inlet', ...goodSpot(sim, 'inlet', 20 + 27 * k) }), 'inlet ' + k);
  must(colonyCap(sim.d) === 8 && postCap(sim.d) === 8, 'the caps are 8 colonies and 8 posts');
  syncBots(sim);
  sim.ev.length = 0;
}

/** A new game raised to the caps, with each busbot given a block of its own. */
export function crewAtScale(everything = false): Sim {
  const sim = newSim();
  maxOut(sim, everything);
  for (let i = 0; i < sim.s.bots.length; i++) must(applyCommand(sim, { t: 'assign', bot: i, block: 300 + 37 * i }), 'busbot ' + i);
  sim.ev.length = 0;
  return sim;
}
