// Fixtures (docs/SPEC.md, "Test hooks"): the game at fixed points of the
// reference player's shift. Each one is built by playing the reference policy
// from a fresh game to that point, every time, never from a stored file, so
// that it follows every retune. The policy is deterministic (its choices come
// from the state and a generator seeded like the world), so this is the same
// as replaying its command log. The test hooks load fixtures in the page
// (window.__hts.fixture); the Node tests build the same ones and compare hashes.

import { HOUSE_SEED } from '../../src/content/zones.ts';
import { createSim, generateWorld, neutralInput, refreshDerived, step, type InputFrame, type Sim } from '../../src/sim/index.ts';
import { lastCallAt } from '../../src/sim/endgame.ts';
import { Bot } from './bot.ts';
import { MODELS } from './models.ts';
import { settleTick } from './sim-run.ts';

export type FixtureName = '5min' | '30min' | '2h' | '3h' | '4h' | 'lastCall' | 'last';

/** Where each fixture stops: seconds of game time, just short of Last Call, or with one sprinkle left. */
export const FIXTURES: Readonly<Record<FixtureName, number | 'lastCall' | 'last'>> = {
  '5min': 5 * 60,
  '30min': 30 * 60,
  '2h': 2 * 3600,
  // not one of the brief's five: golden hour (10% to 50% removed) for the time-of-day screens
  '3h': 3 * 3600,
  '4h': 4 * 3600,
  // not one of the brief's five: just short of Last Call, so that a screen plays into it through the
  // game's own path (the banner, the bells, the beacons, the glow, the map's list)
  lastCall: 'lastCall',
  last: 'last',
};

/**
 * The 'lastCall' fixture stops once no more than this many sprinkles stand between the count and Last Call: some
 * seconds of the crew's work with the player standing still (about 2,000 a second that late in the shift), so that
 * what a test stages first does not run into it.
 */
export const LAST_CALL_SHORT = 10_000;

/** The longest the 'last' fixture plays before it calls the point unreachable (game seconds). */
export const LAST_CAP_SECS = 6 * 3600;

export interface Fixture {
  sim: Sim;
  /** The reference player's last input: where it was looking when the fixture stopped. */
  input: InputFrame;
}

/** The longest a fixture plays on past its point for a ticket to print (game seconds). */
export const TICKET_CAP_SECS = 20 * 60;

/**
 * Play the reference player (the steady model) from a fresh game on `seed` to
 * the fixture's point. With `ticket`, play on from there until an order ticket
 * is on the rail (the reference player fills each within minutes, so at a
 * given moment the rail is as often empty as not): for staging a screen.
 */
export function buildFixture(name: FixtureName, seed: number = HOUSE_SEED, opts: { ticket?: boolean } = {}): Fixture {
  const until = FIXTURES[name];
  const sim = createSim({ seed, world: generateWorld(seed) });
  refreshDerived(sim);
  const bot = new Bot(sim, MODELS.steady, seed);
  const s = sim.s;
  let input: InputFrame | null = null;
  if (until === 'lastCall') {
    const cap = LAST_CAP_SECS * 60;
    while (s.remaining - lastCallAt(sim) > LAST_CALL_SHORT && s.tick < cap) {
      input = bot.tick();
      step(sim, input);
      settleTick(sim, bot);
    }
    if (s.lastCall >= 0 || s.remaining - lastCallAt(sim) > LAST_CALL_SHORT) {
      throw new Error(
        s.lastCall >= 0
          ? `fixture 'lastCall': Last Call began in the tick that came within ${LAST_CALL_SHORT} sprinkles of it`
          : `fixture 'lastCall': the reference player was still ${s.remaining - lastCallAt(sim)} sprinkles short of Last Call after ${LAST_CAP_SECS / 3600} h of game time`,
      );
    }
    // a gust the reference called a moment ago would take the count past Last Call within a few frames: it is let go
    s.gust = null;
  } else if (until === 'last') {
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
  if (opts.ticket) {
    const cap = s.tick + TICKET_CAP_SECS * 60;
    while (s.rail.length === 0 && s.tick < cap) {
      input = bot.tick();
      step(sim, input);
      settleTick(sim, bot);
    }
    if (s.rail.length === 0) throw new Error(`fixture '${name}': no order ticket printed in the ${TICKET_CAP_SECS / 60} minutes after it`);
  }
  return { sim, input: input ?? neutralInput(s.p.yaw) };
}
