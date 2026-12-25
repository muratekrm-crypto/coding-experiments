/**
 * Rıza's table, and what is true about it.
 *
 *   node tools/sim/trade.ts table [seed] [mornings]   what he says about each part, what he doesn't, what it is
 *                                                     like, and what each way of trying it feels like. Three mornings
 *   node tools/sim/trade.ts prices                    what a kind costs new, copied, used and mended, and what its copy is worth
 *   node tools/sim/trade.ts lives [seeds] [mechanics] twenty days for each way of shopping. 1-10 are ten seeds, and a life takes ten seconds
 */
import { describe } from '../../src/content/cars/describe.ts';
import { market } from '../../src/content/stock.ts';
import { createGame, HOWS, storyOf, tryOn } from '../../src/sim/index.ts';
import type { Own, Trait } from '../../src/sim/index.ts';
import { newFor } from '../../src/sim/trade/nurten.ts';
import type { HabitName } from '../../tests/day/habits.ts';
import { mean } from '../../tests/day/lives.ts';
import { TASTES } from '../../tests/trade/hands.ts';
import { end, lived } from '../../tests/trade/lives.ts';
import { table } from './print.ts';

const [what, first = '1', second] = process.argv.slice(2);

/** What he would praise about it. The words are only for whoever tunes this. */
const PRAISE: Record<Trait, string> = { wear: 'hardly used', damage: 'never a knock', dirt: 'clean as a cup' };
const LEAVES: Record<Trait, string> = { wear: 'how long it has run', damage: 'whether it is broken', dirt: 'what is stuck to it' };
const listed = (all: readonly Trait[], words: Record<Trait, string>): string => all.map((one) => words[one]).join(', ') || 'nothing';

const cap = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

function truth({ wear, damage, dirt }: Own): string {
  const is = damage > 0.12 ? 'bad' : wear > 0.8 ? 'worn out' : wear > 0.4 ? 'tired' : 'good';
  return `${is} (wear ${wear.toFixed(2)}, damage ${damage.toFixed(2)}, dirt ${dirt.toFixed(2)})`;
}

function show(seed: number, mornings: number): void {
  const game = createGame(market, seed);
  for (let i = 1; i <= mornings; i++) {
    game.dispatch({ type: 'day.begin' });
    console.log(`\n=== Morning ${i}`);
    for (const { no, kind, own, offer, at } of game.state.trade!.things) {
      if (at !== 'riza') continue;
      const { ask, floor, doctor, life, mornings: lain } = offer!;
      const { praises, leaves } = storyOf(market, { kind, own: own! });
      console.log(`\n${no}. ${market.kinds[kind]!.name}, ${ask} lira (${floor} if he has to, new ${newFor(market, kind, 'original')})`);
      console.log(`   He says: one owner, a doctor (${doctor}; ${life})${lain > 0 ? `, and yesterday it was another one` : ''}. ${cap(listed(praises, PRAISE))}.`);
      console.log(`   He doesn't say: ${listed(leaves, LEAVES)}.`);
      console.log(`   It is: ${truth(own!)}`);
      for (const how of HOWS) {
        const seen = tryOn(market, { kind, own: own! }, how);
        console.log(`   ${how.padEnd(5)}  ${seen === null ? '-' : describe(seen)}`);
      }
    }
    // Nobody comes in, and the shutter goes down again.
    game.dispatch({ type: 'day.end' });
    for (let nights = 0; game.state.days.stage === 'gap' && nights < 60; nights++) game.dispatch({ type: 'day.pass' });
    game.drain();
  }
}

function prices(): void {
  const { copies, mends } = market.trade.stock;
  console.log(table(['', 'original', 'for you', 'copy', 'its copy is', 'used', 'mended'], Object.entries(market.prices.kinds).map(([kind, { part }]) => [
    market.kinds[kind]!.name, String(part.original), String(newFor(market, kind, 'original')), String(part.copy), copies[kind] ?? 'fair', String(part.used),
    mends[kind] === undefined ? '-' : `${mends[kind].price}, ${mends[kind].how}`,
  ])));
}

function lives(seeds: string, mechanics: string): void {
  const [from, to = from] = seeds.split('-').map(Number) as [number, number?];
  const head = ['', 'in the end', 'least in the tin', 'for parts', 'came back', 'torque wrench on day', 'tools'];
  console.log(table(head, mechanics.split(',').flatMap((name) => Object.entries(TASTES).map(([taste, how]) => {
    const all = Array.from({ length: to! - from + 1 }, (_, i) => lived(name as HabitName, from + i, how));
    const of = (number: (one: (typeof all)[number]) => number): string => mean(all.map(number)).toFixed(0);
    return [
      `${name}, ${taste}`, `${of(end)} (${Math.min(...all.map(end))} to ${Math.max(...all.map(end))})`, String(Math.min(...all.flatMap(({ tin }) => tin))),
      of(({ parts }) => parts), mean(all.map(({ backs }) => backs)).toFixed(1), all.map(({ bought }) => bought['torque'] ?? '-').join(' '), mean(all.map(({ bought }) => Object.keys(bought).length)).toFixed(1),
    ];
  }))));
}

if (what === 'table') show(Number(first), Number(second ?? 3));
else if (what === 'prices') prices();
else if (what === 'lives') lives(first, second ?? 'honest');
else console.log('table [seed] [mornings] · prices · lives [seeds] [mechanics]');
