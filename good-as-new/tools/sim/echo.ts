/**
 * What the street says, counted.
 *
 *   node tools/sim/echo.ts lives <file> [seeds] [mechanics]   plays them, a line of JSON for each life. 1-40 are forty seeds
 *   node tools/sim/echo.ts table <file> [<file>]              what came out, beside what came out before
 *   node tools/sim/echo.ts days [mechanic] [seed]             four weeks of what gets back to you, as you'd live them
 *
 * Mechanics: honest, patches, pads, tape. A life takes several seconds.
 */
import { appendFileSync, readFileSync } from 'node:fs';
import { people } from '../../src/content/people/index.ts';
import { aboutOf, words } from '../../src/content/words/index.ts';
import type { Told } from '../../src/content/words/index.ts';
import type { Game, GameEvent, PersonId } from '../../src/sim/index.ts';
import { echoed, FOUR, shareOf } from '../../tests/people/echoes.ts';
import type { Echoed, Way } from '../../tests/people/echoes.ts';
import { table } from './print.ts';

const [what, ...more] = process.argv.slice(2);

type Kept = Omit<Echoed, 'played'>;

const seedsOf = (text: string): number[] => text.split(',').flatMap((part) => {
  const [from, to = from] = part.split('-').map(Number) as [number, number?];
  return Array.from({ length: to! - from + 1 }, (_, i) => from + i);
});

const mean = (all: readonly number[]): number => all.reduce((a, b) => a + b, 0) / Math.max(1, all.length);
/** The mean, and how far a single life is from it. */
const spread = (all: readonly number[]): string => {
  const middle = mean(all);
  return `${middle.toFixed(0)} ± ${Math.sqrt(all.reduce((sum, one) => sum + (one - middle) ** 2, 0) / Math.max(1, all.length - 1)).toFixed(0)}`;
};
const percent = (share: number | null): string => (share === null ? '' : `${(100 * share).toFixed(0)} %`);
const WAYS: readonly Way[] = ['comeback', 'greeting', 'thanks', 'door', 'tea', 'wants'];

function rowOf(name: string, lives: readonly Kept[]): string[] {
  const { cars, all, lies, known } = shareOf(lives);
  const heard = lives.flatMap(({ left }) => left).filter((one) => one.way !== null);
  const things = lives.flatMap((life) => life.things);
  return [
    name, String(lives.length), (cars / lives.length).toFixed(0), percent(all), percent(lies), percent(known),
    ...WAYS.map((way) => percent(heard.filter((one) => one.way === way).length / heard.length)),
    mean(things).toFixed(1), String(Math.max(...things)), ...[4, 9, 14, 19].map((day) => spread(lives.map(({ tin }) => tin[day]!))),
  ];
}

/** Everything that is said about your work, and who is there when. What people say about their own car is left out. */
function diary(kind: string, seed: number): string[] {
  const lines: string[] = [];
  const told: Told = {};
  const nameOf = (game: Game, who: PersonId): string => (people[who] ?? game.state.people[who]?.character)?.name ?? who;
  const tell = (event: GameEvent, game: Game): void => {
    const minute = Math.round(game.state.clock.minute);
    const add = (text: string): void => { lines.push(`  ${String(Math.floor(minute / 60)).padStart(2)}:${String(minute % 60).padStart(2, '0')}  ${text}`); };
    switch (event.type) {
      case 'day.began': lines.push('', `Day ${event.number}`); return;
      case 'job.opened': return add(`${nameOf(game, event.who)} comes in${event.back === null ? '' : ', again'}.`);
      case 'job.handed': {
        const { claim, truth, owed } = game.state.jobs.find(({ id }) => id === event.job)!;
        return add(`${nameOf(game, event.who)} drives off: ${owed ? 'put right' : `${claim!.action} ${claim!.part ?? ''}, "${event.say}", ${event.paid}`}${truth.length > 0 ? ` [${truth.map((one) => one.what).join(', ')}]` : ''}`);
      }
      case 'echo.thanks':
        if (event.how === 'passes') add(`(${nameOf(game, event.who)} drives past.)`);
        if (event.how === 'hoots') add(`(${nameOf(game, event.who)} drives past, and hoots.)`);
        if (event.how === 'leaves') add(`(At the door lies ${event.with}. From ${nameOf(game, event.who)}.)`);
        return;
      case 'line.said': {
        if (!/^(thanks|street)\.|^arrive\.(heard|again|watches)|^telling\.wants|^comeback\./.test(event.line)) return;
        const { bubbles, seen } = words(event, aboutOf(game.state, event, people, 'sun'), told);
        return add(`${event.line.startsWith('thanks') ? '* ' : ''}${nameOf(game, event.who)}: ${seen === undefined ? '' : `(${seen}) `}${bubbles.join(' | ')}`);
      }
      default:
    }
  };
  echoed(kind, seed, undefined, { tell });
  return lines;
}

if (what === 'lives') {
  const [file, seeds = '1-3', kinds = Object.keys(FOUR).join(',')] = more;
  for (const seed of seedsOf(seeds)) for (const kind of kinds.split(',')) {
    const { played: _, ...kept } = echoed(kind, seed);
    appendFileSync(file!, `${JSON.stringify(kept)}\n`);
  }
} else if (what === 'table') {
  const files = more.map((file) => readFileSync(file, 'utf8').trim().split('\n').map((line) => JSON.parse(line) as Kept));
  const rows = Object.keys(FOUR).flatMap((kind) => files.map((lives, i) => rowOf(files.length === 1 ? kind : `${kind}, ${i === 0 ? 'before' : 'after'}`, lives.filter((one) => one.kind === kind))));
  console.log(table(['', 'lives', 'cars', 'heard in 3 days', 'of the lies', 'or at once', ...WAYS, 'a day', 'most', 'day 5', 'day 10', 'day 15', 'day 20'], rows));
} else if (what === 'days') {
  const [kind = 'honest', seed = '1'] = more;
  console.log(diary(kind, Number(seed)).join('\n'));
} else throw new Error(`What is '${what}'? There are: lives, table, days`);
