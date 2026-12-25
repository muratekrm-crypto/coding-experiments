import { readFileSync } from 'node:fs';
import { DISTRICTS } from '../../src/core/data/act4.ts';
import { Game, play, WHOLE } from '../../src/core/index.ts';
import { cityScene } from '../../src/core/testing.ts';
import { Human, type Habits } from './human.ts';
import { BOTS } from './roster.ts';

// What a district pays, by how it is played: hammering, the shove on the breath that one has learnt in Act I, and its own rule.
// The same hands, the same garage, the same nerve: only what they make of the place differs.

const { average } = BOTS as { average: Habits };
const alike: Habits = { ...average, dough: null, dive: null, tricks: null, shops: 'never', wander: { every: 1e9, long: [0, 0] }, look: [0.4, 0.8], awe: [0, 0], roam: 0 };
const HANDS: Readonly<Record<string, Habits>> = {
  mash: { ...alike, ear: 'none', press: [0.02, 0.1], rest: [0.03, 0.08], learns: null },
  timed: { ...alike, learns: null },
  rule: { ...alike, learns: [0, 0] },
};

/** What hangs on the bus of an average player by the time so many districts are empty. */
const GARAGE: readonly [part: string, from: number][] = [
  ['lane', 0], ['hangar', 0], ['wrecking-ball', 1], ['crane', 1], ['return-tickets', 1], ['lane', 1], ['confetti', 2], ['windmill', 2], ['lane', 3], ['red-carpet', 3], ['hangar', 3], ['tow-rope', 3], ['coffee-urn', 4],
  ['oil-can', 4], ['lane', 5], ['soap-bucket', 5], ['wrecking-ball', 5], ['hooter', 6], ['steamroller', 6], ['turnstile', 7], ['lane', 7], ['triplicate', 8], ['air-bag', 9], ['lane', 9],
];

/** People a minute, over so many seconds from the first shove on, or until nobody is left. */
export function pay(hand: string, at: string, seed: number, seconds: number): number {
  const read = Game.load(readFileSync(`src/core/save/old/v4-at-50000${['', '-b', '-c'][seed % 3]}.txt`, 'utf8'), WHOLE);
  if (!read.ok) throw new Error(read.why);
  const index = DISTRICTS.findIndex((d) => d.id === at);
  const parts: Record<string, number> = { ...read.game.state.parts };
  for (const [id, from] of GARAGE) if (index >= from) parts[id] = (parts[id] ?? 0) + 1;
  const game = cityScene({ at, parts, seed });
  const aboard = (): number => game.city!.map[index]!.aboard;
  const { seconds: took } = play(game, new Human(hand, HANDS[hand]!, seed), { until: () => aboard() >= game.city!.map[index]!.people, most: seconds, dt: 1 / 60 });
  return (aboard() * 60) / took;
}

export function payTable(seeds: number, seconds = 150, only: readonly string[] = DISTRICTS.map((d) => d.id)): string {
  const lines = [`People a minute, over ${seconds} s, mean of ${seeds} games (and the worst and best of the rule)`, `${'district'.padEnd(16)}${Object.keys(HANDS).map((h) => h.padStart(9)).join('')}   timed/mash  rule/timed`];
  for (const { id } of DISTRICTS) {
    if (!only.includes(id)) continue;
    const all = Object.keys(HANDS).map((hand) => Array.from({ length: seeds }, (_, i) => pay(hand, id, i + 1, seconds)));
    const [mash, timed, rule] = all.map((list) => list.reduce((a, b) => a + b, 0) / list.length) as [number, number, number];
    lines.push(`${id.padEnd(16)}${[mash, timed, rule].map((n) => String(Math.round(n)).padStart(9)).join('')}${(timed / mash).toFixed(2).padStart(13)}${(rule / timed).toFixed(2).padStart(12)}   ${Math.round(Math.min(...all[2]!))}-${Math.round(Math.max(...all[2]!))}`);
  }
  return lines.join('\n');
}
