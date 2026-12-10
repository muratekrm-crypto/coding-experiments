// Layer 8, budgets and soak (docs/SPEC.md, "Budgets"; M3 exit, "a soak of
// crew at scale inside the tick budget"): a simulation tick with every crew
// type maxed takes 1.5 ms on average in Node. Timed on a plain Node core (a
// child process, not the test runner; D116) over ten simulated minutes with
// the heaviest state the M3 rules allow, reached from the reference player's
// own game at 2:00 (so the frosting near the Pass is worked, as it is when the
// Glazier arrives): every crew row and every
// built tool row raised to its last level, every zone certified, and 8 tube
// inlets, 8 colonies, 8 suction posts and 8 busbots with the route planner
// out. The player is the reference player itself (the balance simulator's
// steady model) carrying on, playing the real rules through the input frame
// as in every balance run; only the rules' own step is timed, not the bot's
// thinking. After each tick the events, effects and changed tiles are
// drained, as the client does every frame. (The fan and the swarm join this
// budget when they are built, in M5.) The soak checks the world stays whole
// all along: the count is conserved, nothing is NaN, and every crew type and
// the player are still removing in the last minute.

import { describe, expect, it } from 'vitest';
import { timeInNode } from './child.ts';

const BUDGET_MS = 1.5;

interface Removed {
  player: number;
  ants: number;
  bots: number;
  posts: number;
}

interface TickTiming {
  units: { inlets: number; posts: number; colonies: number; bots: number };
  minutes: number;
  mean: number;
  perMinute: number[];
  removed: Removed;
  lastMinute: Removed;
}

describe('budget: a tick with the crew at its caps', () => {
  it('ten minutes with every crew type maxed and the reference player at work average under 1.5 ms a tick, and the world stays whole', () => {
    // the conservation and health checks run in the child, every simulated minute; a failure ends it with an error
    const r = timeInNode<TickTiming>('tick');
    const fmt = (x: Removed): string => `player ${x.player}, ants ${x.ants}, busbots ${x.bots}, posts ${x.posts}`;
    console.log(
      `crew at its caps for ${r.minutes} min: mean ${r.mean.toFixed(3)} ms a tick; by minute ${r.perMinute.map((x) => x.toFixed(3)).join(', ')}; ` +
        `removed: ${fmt(r.removed)}; in the last minute: ${fmt(r.lastMinute)}`,
    );
    expect(r.units).toEqual({ inlets: 8, posts: 8, colonies: 8, bots: 8 });
    // every crew type and the player kept working to the end of the soak
    expect(r.lastMinute.player).toBeGreaterThan(0);
    expect(r.lastMinute.ants).toBeGreaterThan(0);
    expect(r.lastMinute.bots).toBeGreaterThan(0);
    expect(r.lastMinute.posts).toBeGreaterThan(0);
    expect(r.mean).toBeLessThan(BUDGET_MS);
  });
});
