import { lookAhead, makeReady } from '../../src/core/boarding.ts';
import { Game, play, SteadyHand, WHOLE } from '../../src/core/index.ts';
import { Human } from './human.ts';
import { BOTS } from './roster.ts';

// What a stop with a mood is worth against a plain one: to a player who does what it asks for, and to one who takes no notice.

/** Well behind a milestone: just before one, people take risks that say nothing about the stop. */
const SIZES: Readonly<Record<number, readonly number[]>> = { 1: [22, 46, 70], 2: [240, 730, 1300] };
/** Evenings that got so far, each with other parts and people. */
const EVENINGS = 5;

/** One trip from the open door to the next: coins of the trip, of the mood alone, and seconds. */
function trip(save: string, mood: string | null, bot: string, minds: boolean, seed: number): { coins: number; won: number; seconds: number; burst: boolean } {
  const got = Game.load(save, WHOLE);
  if (!got.ok) throw new Error(got.why);
  const { game } = got;
  game.tamper((s, w) => {
    s.seed += seed * 7919;
    s.moods.wait = 99;
    s.bus.riders = [];
    s.bus.hand = null;
    w.touch();
    lookAhead(w, s.bus, s.bus.place);
    s.bus.trip.debut = null;
    s.bus.trip.mood = mood;
    s.bus.queue = [];
    w.touch();
    for (const x of w.live(s.bus).effects) x.rule.comes?.(x.effect, x, w, s.bus);
    makeReady(w, s.bus, null, mood);
    [s.bus.phase, s.bus.since, s.bus.scream, s.bus.shock] = ['arrive', 0, null, {}];
    s.moods.wait = 99;
  });
  const out = { coins: -1, won: 0, seconds: 0, burst: false };
  let doors = 0;
  game.watch((e) => {
    if (e.type === 'paid') [out.coins, out.won] = [e.receipt.total, e.receipt.mood];
    if (e.type === 'burst') [out.coins, out.burst] = [e.coins, true];
    if (e.type === 'phase' && e.phase === 'board') doors++;
  });
  const from = game.state.time;
  // Nobody goes shopping: only the trip counts.
  play(game, new Human(bot, { ...BOTS[bot]!, minds, shops: 'never', wander: { every: 1e9, long: [0, 0] } }, seed), { until: () => doors >= 2, most: 300 });
  out.seconds = game.state.time - from;
  return out;
}

export function moodTable(seeds: number, act: number, only: readonly string[] = WHOLE.acts.slice(0, act).flatMap((a) => (a.content.moods ?? []).map((m) => m.id))): string {
  const lines: string[] = [];
  const sizes = SIZES[act]!;
  const saves = sizes.map((best) => Array.from({ length: EVENINGS }, (_, i) => {
    const game = Game.start(best + i, WHOLE);
    play(game, new SteadyHand(best + i), { until: (g) => g.state.best >= best && g.bus.phase === 'board', most: 6 * 3600 });
    return game.save();
  }));
  const mean = (list: { coins: number; won: number; seconds: number; burst: boolean }[]) => ({
    coins: list.reduce((n, x) => n + x.coins, 0) / list.length, rate: list.reduce((n, x) => n + x.coins, 0) / list.reduce((n, x) => n + x.seconds, 0),
    won: list.filter((x) => x.won > 0).length / list.length, burst: list.filter((x) => x.burst).length / list.length,
  });
  const pct = (x: number): string => `${Math.round(x * 100)}%`.padStart(5);
  lines.push(`Coins of a trip and coins a second against a plain stop, ${seeds} trips each. "won" = share of trips with something in the pot.\n`);
  lines.push(`${''.padEnd(12)}${sizes.map((s) => `at ${s} people: average minds it   | expert minds it     | nobody cares (average, careless)`.padEnd(100)).join('')}`);
  for (const id of only) {
    const cells = saves.map((evenings) => {
      const all = (mood: string | null, bot: string, minds: boolean) => mean(Array.from({ length: seeds }, (_, i) => trip(evenings[i % EVENINGS]!, mood, bot, minds, i + 1)));
      const [a0, e0, c0] = [all(null, 'average', true), all(null, 'expert', true), all(null, 'careless', false)];
      const [a, e, i, c] = [all(id, 'average', true), all(id, 'expert', true), all(id, 'average', false), all(id, 'careless', false)];
      const good = (x: typeof a, y: typeof a): string => `${pct(x.coins / y.coins)} ${pct(x.rate / y.rate)} won${pct(x.won)}`;
      return `${good(a, a0)} | ${good(e, e0)} | ${pct(i.coins / a0.coins)} ${pct(i.rate / a0.rate)}  ${pct(c.coins / c0.coins)} ${pct(c.rate / c0.rate)} bursts ${pct(i.burst - a0.burst)} ${pct(c.burst - c0.burst)}`.padEnd(100);
    });
    lines.push(`${id.padEnd(12)}${cells.join('')}`);
  }
  return lines.join('\n');
}
