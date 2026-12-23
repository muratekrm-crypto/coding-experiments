/**
 * Prints what people make of it.
 *
 *   node tools/sim/people.ts telling [cause]          one car, and twelve who could have brought it
 *   node tools/sim/people.ts haggling                 who can be beaten how, over ten thousand handshakes
 *   node tools/sim/people.ts month [people] [seeds]   truth × work × price, one customer at a time
 *   node tools/sim/people.ts street [seeds] [names]   every way of running a shop, in the whole street
 *
 * People, seeds and names are lists with commas. A month of one costs half a second, of the street three.
 */
import { people } from '../../src/content/people/index.ts';
import { street, trust } from '../../src/sim/index.ts';
import { atBest, byHeart, cases, EVERYBODY, OPENINGS, patterns, play, reader } from '../../tests/people/haggle.ts';
import { live } from '../../tests/people/life.ts';
import { MECHANICS, month } from '../../tests/people/mechanics.ts';
import { FIVE, HEAD, months, row } from '../../tests/people/month.ts';
import { CUSTOMERS, tellings, witness } from '../../tests/people/telling.ts';
import { table } from './print.ts';

const [what, ...more] = process.argv.slice(2);
const list = (text: string | undefined, instead: readonly string[]): readonly string[] => text?.split(',') ?? instead;
const share = (x: number): string => x.toFixed(2);

const PRINT: Record<string, () => void> = {
  telling() {
    const [cause = 'belt_slack'] = more;
    console.log(tellings(CUSTOMERS.map((who) => witness(who, cause))));
  },

  haggling() {
    const all = cases(500, 1);
    const read = atBest(all, reader);
    const few = cases(60, 2);
    const rote = patterns().flatMap((moves) => OPENINGS.map((opening) => ({ moves, ...play(few, opening, byHeart(moves)) })))
      .sort((a, b) => b.mean - a.mean);
    const [first] = rote;
    console.log(`Money for the work, as a share of what is fair. Reading people from ${read.opening}: ${share(read.mean)}.`);
    console.log(`The best pattern, '${first!.moves}' from ${first!.opening}: ${share(play(all, first!.opening, byHeart(first!.moves)).mean)}.\n`);
    console.log(table(['', 'manner', 'by reading', 'by that pattern', 'their own best', 'with', 'from'], EVERYBODY.map((id) => {
      const own = rote.reduce((a, b) => (b.per[id]! > a.per[id]! ? b : a));
      return [id, people[id]!.manner, share(read.per[id]!), share(first!.per[id]!), share(own.per[id]!), own.moves, own.opening.toFixed(1)];
    })));
    const shakes = Array.from({ length: 9 }, (_, n) => read.ended.filter((one) => one.shakes === n).length / read.ended.length);
    console.log(`\nShakes it takes: ${shakes.map((much, n) => `${n}: ${(100 * much).toFixed(0)} %`).slice(1).join('  ')}`);
  },

  month() {
    console.log(table(HEAD, months(list(more[0], FIVE), list(more[1], ['1', '2']).map(Number)).rows.map(row)));
  },

  street() {
    const seeds = list(more[0], ['1', '2']).map(Number);
    const rows = list(more[1], Object.keys(MECHANICS)).map((name) => {
      const lives = seeds.map((seed) => live(MECHANICS[name]!, month(seed)));
      const mean = (of: (one: (typeof lives)[number]) => number) => lives.reduce((sum, one) => sum + of(one), 0) / lives.length;
      const think = (of: 'hands' | 'word') => mean(({ own: { game: { state, content } } }) => {
        const all = Object.keys(state.people);
        return all.reduce((sum, id) => sum + trust(state, content, id)[of], 0) / all.length;
      });
      return [
        name, ...[5, 10, 20, 28].map((day) => mean(({ tin }) => tin[day - 1]!).toFixed(0)), share(think('hands')), share(think('word')),
        mean(({ lost }) => lost).toFixed(0), mean(({ own: { game } }) => street(game.state, game.content).stools).toFixed(0),
        `${lives.filter(({ own }) => own.heard.some((event) => event.type === 'street.morning' && event.shoeWas === 'thrown')).length} of ${seeds.length}`,
      ];
    });
    console.log(table(['', 'day 5', 'day 10', 'day 20', 'day 28', 'hands', 'word', 'went away', 'stools', 'shoe'], rows));
  },
};

const print = PRINT[what ?? ''];
if (print === undefined) console.log(`Say one of these: ${Object.keys(PRINT).join(', ')}`);
else print();
