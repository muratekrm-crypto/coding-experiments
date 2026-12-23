// When a pour is held up by the inlet (docs/SPEC.md, "The core loop and the friction chain": "No inlet is ever a hard
// cap on income. An inlet has an intake rate only as an early friction link; it is cheap to upgrade, more inlets can be
// placed, and the heads-up display says so when one is saturated"; LOOP-019). The intake multiplies the funnel's rate
// (sim/inlets.ts, D107), so an inlet takes all it can on every pour; what the player feels is a pour that takes a while.
// The display says so on those, by the word it has for the pour, as long as a bigger intake or a wider funnel is there
// to buy; and never with instant deposit, where no pour takes any time. No DOM: src/ui/hud.ts shows the words, and
// tests/rules/pourdata.test.ts checks this against the rules.

import { catalogIndex } from '../content/catalog.ts';
import { itemState } from '../sim/catalog.ts';
import { pourSpeed } from '../sim/inlets.ts';
import type { Sim } from '../sim/state.ts';

/**
 * A pour that takes this many seconds at the inlet's own rate is one the player stands waiting for. Chosen from the
 * reference's first hour: 5 to 7 of its pours on the five matrix seeds take that long, all in the first 4:15, while
 * the pouch has outgrown the first funnel; then the funnel's levels keep every pour under it (the casual player waits
 * so twice, the expert nine times). At one second it would show on 23 to 32 pours, half of them no wait at all.
 */
export const POUR_HELD_SECS = 2;

/** The rows whose next level makes every pour faster. */
const FASTER: readonly number[] = [catalogIndex('carry.funnel'), catalogIndex('carry.intake')];

/** Is a level of the funnel or the intake on offer now (whether or not there is money for it)? */
function fasterForSale(sim: Sim): boolean {
  for (let k = 0; k < FASTER.length; k++) {
    const st = itemState(sim, FASTER[k]);
    if (st === 'affordable' || st === 'short') return true;
  }
  return false;
}

/**
 * Does the inlet hold the player up now? While a pour runs that takes POUR_HELD_SECS or more from its start to its
 * end (what has gone down and what is left, at the rate it goes), so that the line stays up as long as the pour does.
 */
export function intakeHolds(sim: Sim): boolean {
  const s = sim.s;
  if (s.pourInlet < 0 || s.pouchN <= 0) return false;
  const speed = pourSpeed(sim);
  if (speed === Infinity || s.pourRunN + s.pouchN < speed * POUR_HELD_SECS) return false;
  return fasterForSale(sim);
}
