// The Node budgets' timed parts, run as plain Node (`node tests/budgets/time.ts
// away|tick|flat`), and printed as one line of JSON for the budget tests to check.
// The brief times these budgets "on a plain Node core": inside the test
// runner every import becomes a getter on a module object, which made the
// crew's hot loops three to five times slower than plain Node or the bundled
// game, so the tests start this script as a child process instead (D116).

import { HOUSE_SEED } from '../../src/content/zones.ts';
import { SRC_ANTS, SRC_BOTS, SRC_POSTS, applyCommand, awayCapTicks, isPlayerSource, step, type Sim, type SimEvent } from '../../src/sim/index.ts';
import { Bot } from '../../tools/balance/bot.ts';
import { buildFixture } from '../../tools/balance/fixtures.ts';
import { MODELS } from '../../tools/balance/models.ts';
import { settleTick } from '../../tools/balance/sim-run.ts';
import { assertConservation, assertHealthy } from '../rules/helpers.ts';
import { crewAtScale, crewWaiting, maxOut } from './scale.ts';

const median = (xs: readonly number[]): number => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];

/**
 * 30 minutes away with the crew at its caps (or another staging), on a fresh
 * copy each time: the first run warms up, the next five are timed.
 */
export function timeAway(build: () => Sim = crewAtScale): Record<string, unknown> {
  const xs: number[] = [];
  let receipt: Extract<SimEvent, { t: 'away' }> | null = null;
  let crew = '';
  let left = 0;
  for (let i = 0; i <= 5; i++) {
    const sim = build();
    crew = `${sim.s.colonies.length} colonies, ${sim.s.inlets.filter((x) => x.kind === 2).length} posts, ${sim.s.bots.length} busbots`;
    const t0 = performance.now();
    applyCommand(sim, { t: 'away', ticks: awayCapTicks(sim) });
    const ms = performance.now() - t0;
    receipt = sim.ev.find((e): e is Extract<SimEvent, { t: 'away' }> => e.t === 'away') ?? null;
    left = sim.s.remaining;
    if (i > 0) xs.push(ms);
  }
  return { crew, runs: xs, median: median(xs), end: receipt?.end, ticks: receipt?.ticks, removed: receipt ? receipt.removed.reduce((a, b) => a + b, 0) : 0, left };
}

/**
 * Ten simulated minutes with every crew type at its caps and the reference
 * player at work (see tick.test.ts); only the rules' step is timed.
 */
export function timeTicks(minutes = 10): Record<string, unknown> {
  const PER_MINUTE = 3600;
  const { sim } = buildFixture('2h');
  maxOut(sim, true);
  const s = sim.s;
  const units = { inlets: s.inlets.filter((x) => x.kind === 1).length, posts: s.inlets.filter((x) => x.kind === 2).length, colonies: s.colonies.length, bots: s.bots.length };
  const bot = new Bot(sim, MODELS.steady, HOUSE_SEED);
  const player = (): number => s.removedBy.reduce((a, n, src) => (isPlayerSource(src) ? a + n : a), 0);
  const count = (): Record<string, number> => ({ player: player(), ants: s.removedBy[SRC_ANTS], bots: s.removedBy[SRC_BOTS], posts: s.removedBy[SRC_POSTS] });
  const less = (a: Record<string, number>, b: Record<string, number>): Record<string, number> => Object.fromEntries(Object.keys(a).map((k) => [k, a[k] - b[k]]));

  // a minute of warm-up (the JIT, the first plans), not timed
  for (let i = 0; i < PER_MINUTE; i++) {
    step(sim, bot.tick());
    settleTick(sim, bot);
  }
  const first = count();
  let lastStart = first;
  const perMinute: number[] = [];
  let total = 0;
  for (let m = 0; m < minutes; m++) {
    lastStart = count();
    let ms = 0;
    for (let i = 0; i < PER_MINUTE; i++) {
      const inp = bot.tick();
      const t0 = performance.now();
      step(sim, inp);
      ms += performance.now() - t0;
      settleTick(sim, bot);
    }
    total += ms;
    perMinute.push(ms / PER_MINUTE);
    assertConservation(sim);
  }
  assertHealthy(sim);
  const end = count();
  return { units, minutes, mean: total / (minutes * PER_MINUTE), perMinute, removed: less(end, first), lastMinute: less(end, lastStart) };
}

/**
 * The rules' step with the same equipment early in a shift and late in it: the reference player's shift at half an hour
 * and at four hours, both raised to the same caps, played on by turns a minute at a time (so what else the machine
 * does falls on both), the first minute of each a warm-up. The late one has twenty million fewer sprinkles left, eight
 * times the ticks and all of the shift's purchases, snapshots and finds behind it.
 */
export function timeFlat(minutes = 6): Record<string, unknown> {
  const PER_MINUTE = 3600;
  const shifts = (['30min', '4h'] as const).map((name) => {
    const { sim } = buildFixture(name);
    const { tick, remaining } = sim.s;
    maxOut(sim, true);
    return { name, tick, remaining, sim, bot: new Bot(sim, MODELS.steady, HOUSE_SEED), perMinute: [] as number[] };
  });
  for (let m = 0; m <= minutes; m++) {
    for (const x of shifts) {
      let ms = 0;
      for (let i = 0; i < PER_MINUTE; i++) {
        const inp = x.bot.tick();
        const t0 = performance.now();
        step(x.sim, inp);
        ms += performance.now() - t0;
        settleTick(x.sim, x.bot);
      }
      if (m > 0) x.perMinute.push(ms / PER_MINUTE);
    }
  }
  return { shifts: shifts.map(({ name, tick, remaining, sim, perMinute }) => ({ name, tick, remaining, left: sim.s.remaining, perMinute, median: median(perMinute) })) };
}

if (import.meta.main) {
  const which = process.argv[2];
  const out = which === 'away' ? timeAway() : which === 'awayWaiting' ? timeAway(crewWaiting) : which === 'tick' ? timeTicks() : which === 'flat' ? timeFlat() : null;
  if (!out) throw new Error('usage: node tests/budgets/time.ts away|awayWaiting|tick|flat');
  console.log(JSON.stringify(out));
}
