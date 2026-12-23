// Layer 8, budgets and soak (docs/SPEC.md, "Budgets"; M3 exit, "a soak of
// crew at scale inside the tick budget"): a simulation tick with every crew
// type maxed and the fan firing takes 1.5 ms on average in Node. Timed on a
// plain Node core (a child process, not the test runner; D116) over ten
// simulated minutes with the heaviest state the rules allow, reached from the
// reference player's own game at 2:00 (so the frosting near the Pass is
// worked, as it is when the Glazier arrives): every row of the catalog raised
// to its last level, every perk held, every zone certified, and 8 tube inlets,
// 8 colonies, 8 suction posts and 8 busbots with the route planner out; the
// swarm split, half parked on its flag and half following the player; and a
// gust from the Fan Remote every time the fan has cooled down. The player is
// the reference player itself (the balance simulator's steady model) carrying
// on, playing the real rules through the input frame as in every balance run;
// only the rules' own step is timed, not the bot's thinking. After each tick
// the events, effects and changed tiles are drained, as the client does every
// frame. The soak checks the world stays whole all along: the count is
// conserved, nothing is NaN, and every crew type, the fan and the player are
// still removing in the last minute.

import { describe, expect, it } from 'vitest';
import { record, shown } from '../../tools/budgets.ts';
import { timeInNode } from './child.ts';

type Removed = Record<'player' | 'ants' | 'bots' | 'posts' | 'fliesFollowing' | 'fliesParked' | 'fan' | 'gusts', number>;

interface TickTiming {
  units: { inlets: number; posts: number; colonies: number; bots: number; flag: boolean };
  minutes: number;
  /** Seconds between two gusts. */
  cooldown: number;
  mean: number;
  perMinute: number[];
  /** The longest single tick, ms. */
  longest: number;
  removed: Removed;
  lastMinute: Removed;
}

describe('budget: a tick with the crew at its caps', () => {
  it('ten minutes with every crew type maxed, the fan firing and the reference player at work average under 1.5 ms a tick, and the world stays whole', () => {
    // the conservation and health checks run in the child, every simulated minute; a failure ends it with an error
    const r = timeInNode<TickTiming>('tick');
    const fmt = (x: Removed): string => Object.entries(x).map(([k, n]) => `${k} ${n}`).join(', ');
    const m = record('tick', r.perMinute, { factor: r.speed.factor, note: `${r.removed.gusts} gusts in ${r.minutes} min; mean ${r.mean.toFixed(3)} ms, longest tick ${r.longest.toFixed(0)} ms` });
    console.log(`${shown(m)}\n  removed: ${fmt(r.removed)}\n  in the last minute: ${fmt(r.lastMinute)}`);
    expect(r.units).toEqual({ inlets: 8, posts: 8, colonies: 8, bots: 8, flag: true });
    // the fan fired as often as its cooldown allows: a gust each time it had cooled (within a second of it)
    expect(r.removed.gusts).toBeGreaterThanOrEqual(Math.floor((r.minutes * 60) / (r.cooldown + 1)));
    // every crew type (the swarm both ways at once), the fan and the player kept working to the end of the soak
    for (const [who, n] of Object.entries(r.lastMinute)) expect(n, who).toBeGreaterThan(0);
    // the brief's figure is an average: the mean of all ten minutes, and the median minute's
    expect(r.mean).toBeLessThan(m.fails);
    expect(m.figure).toBeLessThan(m.fails);
  });
});
