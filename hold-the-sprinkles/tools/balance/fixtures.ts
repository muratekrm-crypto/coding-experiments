// Fixtures (docs/SPEC.md, "Test hooks"): the game at fixed points of the
// reference player's shift. Each one is built by playing the reference policy
// from a fresh game to that point, every time, never from a stored file, so
// that it follows every retune. The policy is deterministic (its choices come
// from the state and a generator seeded like the world), so this is the same
// as replaying its command log. The test hooks load fixtures in the page
// (window.__hts.fixture); the Node tests build the same ones and compare hashes.

import { HOUSE_SEED } from '../../src/content/zones.ts';
import { createSim, generateWorld, neutralInput, refreshDerived, step, type InputFrame, type Sim } from '../../src/sim/index.ts';
import { Bot } from './bot.ts';
import { MODELS } from './models.ts';
import { settleTick } from './sim-run.ts';

export type FixtureName = '5min' | '30min' | '2h' | '4h' | 'last';

/** Where each fixture stops: seconds of game time, or with one sprinkle left. */
export const FIXTURES: Readonly<Record<FixtureName, number | 'last'>> = {
  '5min': 5 * 60,
  '30min': 30 * 60,
  '2h': 2 * 3600,
  '4h': 4 * 3600,
  last: 'last',
};

/** The longest the 'last' fixture plays before it calls the point unreachable (game seconds). */
export const LAST_CAP_SECS = 6 * 3600;

export interface Fixture {
  sim: Sim;
  /** The reference player's last input: where it was looking when the fixture stopped. */
  input: InputFrame;
}

/** Play the reference player (the steady model) from a fresh game on `seed` to the fixture's point. */
export function buildFixture(name: FixtureName, seed: number = HOUSE_SEED): Fixture {
  const until = FIXTURES[name];
  const sim = createSim({ seed, world: generateWorld(seed) });
  refreshDerived(sim);
  const bot = new Bot(sim, MODELS.steady, seed);
  const s = sim.s;
  let input: InputFrame | null = null;
  if (until === 'last') {
    const cap = LAST_CAP_SECS * 60;
    while (s.remaining > 1 && s.tick < cap) {
      input = bot.tick();
      step(sim, input);
      settleTick(sim, bot);
    }
    if (s.remaining !== 1) {
      throw new Error(
        s.remaining > 1
          ? `fixture 'last': the reference player still had ${s.remaining} sprinkles left after ${LAST_CAP_SECS / 3600} h of game time`
          : "fixture 'last': the reference player removed the last two sprinkles in the same tick",
      );
    }
  } else {
    const ticks = Math.round(until * 60);
    while (s.tick < ticks) {
      input = bot.tick();
      step(sim, input);
      settleTick(sim, bot);
    }
  }
  return { sim, input: input ?? neutralInput(s.p.yaw) };
}
