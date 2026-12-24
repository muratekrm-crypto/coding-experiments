import { nightSeed, play, startNight, type NightResult } from '../../src/core/index.ts';
import type { NightCity } from '../../src/core/acts/night.ts';
import { Human } from './human.ts';
import { BOTS } from './roster.ts';

export interface NightRun extends NightResult {
  bot: string;
  night: number;
  /** The end was reached, and after how many seconds. */
  done: boolean;
  seconds: number;
  /** Each trip: seconds from the open door to the cord or the burst, which rules, and what it brought. */
  stops: { seconds: number; rules: string; coins: number; people: number; burst: boolean }[];
  bought: number;
  giants: number;
  wished: { id: string; n: number; granted: boolean }[];
}

/** Whoever comes to the night has played the whole city: the rules are not new to them. */
const knows = (bot: string): (typeof BOTS)[string] => {
  const h = BOTS[bot]!;
  return h.learns ? { ...h, learns: bot === 'careless' ? [15, 40] : [3, 8] } : h;
};

export function nightRun(bot: string, night: number): NightRun {
  const game = startNight(nightSeed(night));
  const stops: NightRun['stops'] = [];
  let from = 0;
  let bought = 0;
  const over = (coins: number, people: number, burst: boolean): void => void stops.push({ seconds: game.state.time - from, rules: rules, coins, people, burst });
  let rules = '';
  game.watch((e) => {
    if (e.type === 'phase' && e.level === 0 && e.phase === 'board') [from, rules] = [game.state.time, game.city!.rules.join('+')];
    if (e.type === 'paid') over(e.receipt.total, e.receipt.people, false);
    if (e.type === 'burst' && e.level === 0) over(e.coins, e.people, true);
    if (e.type === 'bought') bought++;
  });
  const { done, seconds } = play(game, new Human(bot, knows(bot), night), { until: (g) => (g as typeof game).night!.result !== null, most: 1200, dt: 1 / 40 });
  const s = (game.state.layers as unknown as { city: NightCity }).city;
  const r = game.night!.result ?? { seed: 0, score: 0, home: 0, trips: 0, bursts: 0, wishes: [], title: '', met: [] };
  return { ...r, bot, night, done, seconds, stops, bought, giants: s.night.tally['giants'] ?? 0, wished: s.night.wishes.map((x) => ({ id: x.id, n: x.n, granted: x.state === 1 })) };
}

const mean = (list: readonly number[]): number => list.reduce((a, b) => a + b, 0) / Math.max(1, list.length);
const middle = (list: readonly number[]): number => [...list].sort((a, b) => a - b)[list.length >> 1] ?? 0;

/** So many nights for each of these, on one line each; then how often each wish came true. */
export function nightTable(bots: readonly string[], nights: number): string {
  const all = bots.map((bot) => ({ bot, runs: Array.from({ length: nights }, (_, i) => nightRun(bot, i + 1)) }));
  const f = (x: number, d = 1): string => x.toFixed(d).padStart(8);
  const lines = [`${nights} nights each, means\n`, `${''.padEnd(10)}   score  lowest highest   stops  bursts  giants    home  wishes strange  things trip, s longest`];
  for (const { bot, runs } of all) {
    const of = (k: (r: NightRun) => number): number => mean(runs.map(k));
    const long = runs.flatMap((r) => r.stops.map((s) => s.seconds));
    lines.push(`${bot.padEnd(10)}${f(of((r) => r.score), 0)}${f(Math.min(...runs.map((r) => r.score)), 0)}${f(Math.max(...runs.map((r) => r.score)), 0)}${f(of((r) => r.trips))}${f(of((r) => r.bursts))}${f(of((r) => r.giants))}${f(of((r) => r.home), 0)}${f(of((r) => r.wishes.filter(Boolean).length), 2)}${f(of((r) => r.met.length))}${f(of((r) => r.bought))}${f(middle(long), 0)}${f(Math.max(...long), 0)}${runs.every((r) => r.done) ? '' : '   STUCK'}`);
  }
  const wishes = new Map<string, [number, number]>();
  for (const { runs } of all) for (const r of runs) for (const w of r.wished) {
    const [a, b] = wishes.get(`${w.id} ${w.n}`) ?? [0, 0];
    wishes.set(`${w.id} ${w.n}`, [a + (w.granted ? 1 : 0), b + 1]);
  }
  lines.push('', 'Wishes granted, all players: ' + [...wishes].sort().map(([k, [a, b]]) => `${k}: ${a} of ${b}`).join(', '));
  return lines.join('\n');
}
