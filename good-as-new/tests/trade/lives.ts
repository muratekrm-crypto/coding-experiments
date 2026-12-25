/** Twenty days with a shelf, and what came of how somebody shops. */
import { market } from '../../src/content/stock.ts';
import type { GameEvent, ToolId } from '../../src/sim/index.ts';
import { HABITS } from '../day/habits.ts';
import type { HabitName } from '../day/habits.ts';
import { play } from '../day/play.ts';
import { agreedFor } from '../../src/sim/job/bill.ts';
import { newFor } from '../../src/sim/trade/nurten.ts';
import type { Shop } from '../people/shop.ts';
import { supplies } from './hands.ts';
import type { Taste } from './hands.ts';

/** What Sabri wants. */
export const PRICE = 2500;

export interface Lived {
  seed: number;
  /** What was in the tin every evening, and what stands in the book after the last one. */
  tin: number[];
  owes: number;
  /** On which working day each tool was bought. */
  bought: Partial<Record<ToolId, number>>;
  /** What has gone out for parts. */
  parts: number;
  /** Who came back about something. */
  backs: number;
  /** How often somebody asked "another one?", and how often there was a part to pay and nothing to pay it with. */
  again: number;
  stuck: number;
  /** How many parts came from each neighbour. */
  from: Record<string, number>;
  /**
   * What it has brought to have taken the box from the factory and not the other one: what somebody paid more
   * for it, less what it cost more. Where nobody paid for the part it has only cost more. `more`: what that was.
   */
  dearer: { more: number; brought: number };
}

function dearerOf({ heard, game }: Shop): Lived['dearer'] {
  const { prices, cars } = game.content;
  const sum = { more: 0, brought: 0 };
  for (const [i, event] of heard.entries()) {
    if (event.type !== 'part.fitted' || event.thing === undefined) continue;
    const got = heard.find((one) => one.type === 'trade.got' && one.thing === event.thing);
    if (got?.type !== 'trade.got' || got.grade !== 'original') continue;
    const handed = heard.slice(i).find((one) => one.type === 'job.handed' && game.state.jobs.find(({ id }) => id === one.job)!.car === event.car);
    const job = handed?.type === 'job.handed' ? game.state.jobs.find(({ id }) => id === handed.job) : undefined;
    const line = [job?.claim, ...(job?.also ?? [])].find((one) => one?.slot === event.slot && one.action === 'replace');
    const { kind } = cars['keklik']!.slots[event.slot]!;
    const { original, copy } = prices!.kinds[kind]!.part;
    const more = newFor(market, kind, 'original') - newFor(market, kind, 'copy');
    sum.more += more;
    // Less what they have beaten you down by.
    if (line?.grade === 'original' && job !== undefined) sum.brought += ((original - copy) * agreedFor(job, line)) / line.fair;
    sum.brought -= more;
  }
  return sum;
}

export function lived(name: HabitName, seed: number, taste: Taste, until?: number): Lived {
  const { own, tin } = play(HABITS[name], seed, { content: market, supplies: supplies(taste), ...(until === undefined ? {} : { until }) });
  const life: Lived = { seed, tin, owes: own.game.state.trade!.book.owes, bought: {}, parts: 0, backs: 0, again: 0, stuck: 0, from: {}, dearer: dearerOf(own) };
  let day = 0;
  const count = (event: GameEvent): void => {
    switch (event.type) {
      case 'day.began': day = event.number; break;
      case 'trade.tool': if (event.paid > 0) life.bought[event.tool] = day; break;
      case 'trade.got': life.from[event.from] = (life.from[event.from] ?? 0) + 1; break;
      case 'money.moved': if (event.what === 'part' || event.what === 'book') life.parts -= event.amount; break;
      case 'day.arrives': if (event.why === 'back') life.backs++; break;
      case 'job.again': life.again++; break;
      case 'trade.stuck': life.stuck++; break;
      default:
    }
  };
  own.heard.forEach(count);
  return life;
}

/** What the better box has brought for every lira more that it has cost. */
export function returned(all: readonly Lived[]): number {
  const sum = (of: 'more' | 'brought'): number => all.reduce((total, { dearer }) => total + dearer[of], 0);
  return sum('brought') / sum('more');
}

/** What somebody has in the end, less what they owe. */
export const end = ({ tin, owes }: Lived): number => tin.at(-1)! - owes;

export const HEAD = ['seed', 'in the end', 'least in the tin', 'for parts', 'came back', 'another one?', 'stuck', 'tools', 'on day'];
export const row = (one: Lived): string[] => [
  String(one.seed), String(end(one)), String(Math.min(...one.tin)), String(one.parts), String(one.backs), String(one.again), String(one.stuck),
  Object.keys(one.bought).join(' '), Object.values(one.bought).join(' '),
];
