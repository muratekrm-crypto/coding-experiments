// The heaviest state the M3 rules can be asked to run, shared by the budget
// tests: every crew row at its last level (8 colonies, 8 suction posts, 8
// busbots with the route planner, every range and rate), every zone
// certified, and every unit placed. With `everything`, also every built row of
// the other branches at its last level (all the tools, the Glazier among them,
// the hookup, the tube pass and all eight inlet permits) and all eight tube
// inlets placed.

import { CATALOG, levelCount } from '../../src/content/catalog.ts';
import { BOT_TUNING } from '../../src/content/crew.ts';
import { TILES, TU_SHIFT } from '../../src/sim/geom.ts';
import { BLOCKS_U, SRC_TWEEZERS, applyCommand, colonyCap, freeToPlace, postCap, sweepTile, syncBots, type Sim } from '../../src/sim/index.ts';
import { goodSpot, newSim, own } from '../rules/helpers.ts';

// Plain Node, not the test runner: the budgets are timed in a child process (see time.ts).
function must(ok: boolean, what: string): void {
  if (!ok) throw new Error('staging failed: ' + what);
}

/**
 * Raise `sim` to the caps: the levels above, then every colony, post (and
 * inlet) placed and the fleet synced. `certs` is the certificates owned
 * (every one unless given).
 */
export function maxOut(sim: Sim, everything = false, certs = -1): void {
  const levels: Record<string, number> = {};
  for (const item of CATALOG) {
    if (item.planned) continue;
    if ((item.branch === 'crew' && item.group !== 'flies') || everything) levels[item.id] = levelCount(item);
  }
  levels['paper.cert'] = certs >= 0 ? certs : levelCount(CATALOG.find((i) => i.id === 'paper.cert')!);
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
  return withBlocks(newSim(), everything, -1);
}

/**
 * The crew at its caps near the end of the work in reach: every tile already
 * swept but those of the first three busbots' blocks. The other five finish
 * their blocks at once and wait, their route planner looking for a block once
 * a second (and once a second of an absence) while the three sweep on: the
 * case where waiting is most of what the fleet does.
 */
export function crewWaiting(): Sim {
  const sim = crewAtScale();
  const side = BOT_TUNING.blockTiles;
  const keep = new Set<number>();
  for (let i = 0; i < 3; i++) {
    const b = sim.s.bots[i].block;
    const bi = b % BLOCKS_U;
    const bj = Math.floor(b / BLOCKS_U);
    for (let tj = bj * side; tj < (bj + 1) * side; tj++) for (let ti = bi * side; ti < (bi + 1) * side; ti++) keep.add((tj << TU_SHIFT) | ti);
  }
  for (let t = 0; t < TILES; t++) if (!keep.has(t)) sweepTile(sim, t, SRC_TWEEZERS);
  sim.ev.length = 0;
  sim.fx.n = 0;
  return sim;
}

function withBlocks(sim: Sim, everything: boolean, certs: number): Sim {
  maxOut(sim, everything, certs);
  for (let i = 0; i < sim.s.bots.length; i++) must(applyCommand(sim, { t: 'assign', bot: i, block: 300 + 37 * i }), 'busbot ' + i);
  sim.ev.length = 0;
  return sim;
}
