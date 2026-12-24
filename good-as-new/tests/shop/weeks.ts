/**
 * Three people who run this shop by typing. They know the fault by its name, as nobody at a keyboard
 * does, and what is being watched is the rest: that every line of theirs is understood, that whoever
 * stands at the gate gets an answer, and what a week of it leads to.
 */
import type { CauseId } from '../../src/sim/index.ts';
import { Shop } from '../../tools/shop/shop.ts';
import { PLAYS } from './causes.ts';
import type { Step } from './causes.ts';
import { haggle } from './mechanic.ts';

export interface Temper {
  /** Whether this one, the nth car, is done as it should be. */
  well(n: number): boolean;
  /** What is typed when somebody comes while the hands are full. */
  gate: string;
  /** What is said to whoever has come back. */
  back: readonly string[];
}

export const TEMPERS = {
  honest: { well: () => true, gate: 'offer them tea', back: ['put it right for nothing'] },
  /** Forgets things, and is sorry. */
  careless: { well: (n) => n % 3 !== 0, gate: 'one moment', back: ["say I'm sorry", 'put it right for nothing'] },
  /** Sees what they can get away with. */
  crooked: { well: (n) => n % 4 === 1, gate: 'ask them to come tomorrow', back: ["say it wasn't me", 'charge them again', 'give the money back'] },
} satisfies Record<string, Temper>;

export interface Lived { shop: Shop; text: string; stuck: string[]; tin: number[] }

export function live(temper: Temper, seed: number, until: number): Lived {
  const shop = new Shop({ seed, week: true });
  const { state } = shop.bench.game;
  const [stuck, tin]: [string[], number[]] = [[], []];
  const type = (line: string): string => {
    const told = shop.do(line);
    if (shop.missed > 0) stuck.push(`"${line}":\n${told}`);
    return told;
  };
  let cars = 0;

  const serve = (id: number): void => {
    const mine = () => shop.bench.job?.id === id;
    const job = state.jobs.find((one) => one.id === id)!;
    if (job.back !== null && job.stage === 'talk') for (const line of temper.back) if (mine() && job.stage === 'talk') type(line);
    const had = state.days.cars[job.car]?.had.filter((cause) => PLAYS[cause] !== undefined) ?? [];
    const cause: CauseId | undefined = had.at(-1);
    const play = cause === undefined ? undefined : PLAYS[cause]![temper.well(cars++) ? 'well' : 'badly'];
    let found = '';
    for (const { type: line, find } of play ?? [{ type: 'tell them there is nothing wrong with it' }] satisfies Step[]) {
      if (!mine()) return;
      // What a play looks for isn't there when the car has something else as well. Then nobody types a hole into the line.
      if (line.includes('@') && found === '') break;
      const told = line === '<haggle>' ? haggle(shop) : type(line.replaceAll('@', found));
      if (find !== undefined) found = told.match(find)?.[1] ?? found;
      if (shop.week!.waiting.some(({ stage }) => stage === 'door') && job.stage !== 'haggle') type(temper.gate);
    }
    for (const line of ['start it together: good as new', 'start it together: no charge', 'send them home']) if (mine()) type(line);
  };

  for (let turn = 0; turn < 400; turn++) {
    const { days, clock } = state;
    if (days.stage === 'over' || (days.number >= until && days.stage !== 'open')) return { shop, text: shop.transcript(), stuck, tin };
    if (days.stage !== 'open') type('open the shutter');
    else if (shop.bench.job !== null) serve(shop.bench.job.id);
    else if (days.quiet || clock.minute > 19 * 60) {
      if (days.rent.today > 0 && state.money >= days.rent.today) type('pay the rent');
      for (let i = 0; i < 2 && (state.days.stage as string) === 'open'; i++) type('close up');
      tin.push(state.money);
    } else type('next');
  }
  throw new Error(`Day ${state.days.number} never ends:\n${shop.transcript().slice(-3000)}`);
}
