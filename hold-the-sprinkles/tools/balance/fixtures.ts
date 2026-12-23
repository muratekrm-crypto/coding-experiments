// Fixtures (docs/SPEC.md, "Test hooks"): the game at fixed points of the
// reference player's shift. Each one is built by playing the reference policy
// from a fresh game to that point, every time, never from a stored file, so
// that it follows every retune. The policy is deterministic (its choices come
// from the state and a generator seeded like the world), so this is the same
// as replaying its command log. The test hooks load fixtures in the page
// (window.__hts.fixture); the Node tests build the same ones and compare hashes.
//
// A run of the browser tests may play the shift once, before they start, and hand
// each page the points it passed (playPoints; tests/e2e/played.ts), rather than
// have every page play it again: the same states, hash for hash, out of the same
// policy played in the same run, and nothing kept for the next one (job M7-12).

import { HOUSE_SEED } from '../../src/content/zones.ts';
import { createSim, generateWorld, neutralInput, refreshDerived, step, type InputFrame, type Sim } from '../../src/sim/index.ts';
import { lastCallAt } from '../../src/sim/endgame.ts';
import { Bot } from './bot.ts';
import { MODELS } from './models.ts';
import { settleTick } from './sim-run.ts';

export type FixtureName = '5min' | '30min' | '2h' | '3h' | '4h' | 'lastCall' | 'last';
/** A point besides the fixtures: the tick the reference player is certified for zone N (2 to 10), all of it still untouched and the crew that of the time. */
export type PointName = FixtureName | `zone${number}`;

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
 * seconds of the crew's work with the player standing still (about 2,000 a second that late in the shift). It is
 * handed over with no gust going: the reference player's last one would carry the count past the line while a
 * test sets its scene.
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

/** A fixture's name in a set of them: `ticket` ones apart. */
export const pointKey = (name: PointName, ticket = false): string => (ticket ? `${name}+ticket` : name);

/** What a point waits for: what FIXTURES says, or a zone's certificate. */
type Until = number | 'lastCall' | 'last' | { zone: number };
const untilOf = (name: PointName): Until => (name in FIXTURES ? FIXTURES[name as FixtureName] : { zone: Number(name.slice('zone'.length)) });

/** Whether the shift has come to `until`; throws once it cannot be reached any more. */
function reached(sim: Sim, until: Until): boolean {
  const s = sim.s;
  const cap = LAST_CAP_SECS * 60;
  if (typeof until === 'object') {
    if (s.zoneCert[until.zone] === 1) return true;
    if (!(s.tick < cap)) throw new Error(`the reference player had no certificate for zone ${until.zone} after ${LAST_CAP_SECS / 3600} h of game time`);
    return false;
  }
  if (until === 'lastCall') {
    const short = s.remaining - lastCallAt(sim);
    if (s.lastCall >= 0) throw new Error(`fixture 'lastCall': Last Call began in the tick that came within ${LAST_CALL_SHORT} sprinkles of it`);
    if (short <= LAST_CALL_SHORT) return true;
    if (s.tick >= cap) throw new Error(`fixture 'lastCall': the reference player was still ${short} sprinkles short of Last Call after ${LAST_CAP_SECS / 3600} h of game time`);
    return false;
  }
  if (until === 'last') {
    if (s.remaining === 1) return true;
    if (s.remaining < 1) throw new Error("fixture 'last': the reference player removed the last two sprinkles in the same tick");
    if (s.tick >= cap) throw new Error(`fixture 'last': the reference player still had ${s.remaining} sprinkles left after ${LAST_CAP_SECS / 3600} h of game time`);
    return false;
  }
  return s.tick >= Math.round(until * 60);
}

/**
 * Play the reference player's shift once from a fresh game on `seed` through every point of `points`, and call `at` at each with the
 * shift as it stands (to be read there and then: it plays on). What a point finds is what buildFixture() builds for it, and
 * looking changes nothing for the points after it.
 */
export function playPoints(points: readonly { name: PointName; ticket?: boolean }[], at: (key: string, f: Fixture) => void, seed: number = HOUSE_SEED): void {
  const sim = createSim({ seed, world: generateWorld(seed) });
  refreshDerived(sim);
  const bot = new Bot(sim, MODELS.steady, seed);
  const s = sim.s;
  let input: InputFrame | null = null;
  /** The points still ahead; `since`: the tick a ticket point was come to, from which it waits for its ticket. */
  let ahead = points.map((p) => ({ name: p.name, until: untilOf(p.name), ticket: p.ticket ?? false, since: -1 }));
  for (;;) {
    const gust = s.gust;
    ahead = ahead.filter((p) => {
      if (p.since < 0) {
        if (!reached(sim, p.until)) return true;
        p.since = s.tick;
      }
      if (p.ticket && s.rail.length === 0) {
        if (s.tick >= p.since + TICKET_CAP_SECS * 60) throw new Error(`fixture '${p.name}': no order ticket printed in the ${TICKET_CAP_SECS / 60} minutes after it`);
        return true;
      }
      s.gust = p.name === 'lastCall' ? null : gust;
      at(pointKey(p.name, p.ticket), { sim, input: input ?? neutralInput(s.p.yaw) });
      return false;
    });
    // (the last point's state is left as it was handed over: buildFixture() gives it away)
    if (ahead.length === 0) return;
    s.gust = gust;
    input = bot.tick();
    step(sim, input);
    settleTick(sim, bot);
  }
}

/**
 * Play the reference player (the steady model) from a fresh game on `seed` to
 * the fixture's point. With `ticket`, play on from there until an order ticket
 * is on the rail (the reference player fills each within minutes, so at a
 * given moment the rail is as often empty as not): for staging a screen.
 */
export function buildFixture(name: PointName, seed: number = HOUSE_SEED, opts: { ticket?: boolean } = {}): Fixture {
  let out: Fixture | null = null;
  playPoints(
    [{ name, ticket: opts.ticket }],
    (_key, f) => {
      out = f;
    },
    seed,
  );
  return out!;
}
