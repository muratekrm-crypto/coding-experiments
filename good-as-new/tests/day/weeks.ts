/** A life in four lines. */
import type { GameEvent } from '../../src/sim/index.ts';
import type { Played } from './play.ts';

export interface Week {
  visits: number;
  /** Came back because of something you did. */
  back: number;
  /** Of those, how many on the tow truck. */
  hook: number;
  /** Went to the other side of the street, in this week and in the weeks after it. */
  across: number;
  took: number;
  gave: number;
  tin: number;
}

/** Every visit is one, except that whoever has come for the rest of it has been counted already. */
export const isVisit = (event: GameEvent): boolean => event.type === 'day.arrives' && event.why !== 'unfinished';

export function weeks({ own, tin }: Played): Week[] {
  const all: Week[] = [0, 1, 2, 3].map((i) => ({ visits: 0, back: 0, hook: 0, across: 0, took: 0, gave: 0, tin: tin[i * 5 + 4] ?? tin.at(-1)! }));
  let week = all[0]!;
  for (const event of own.heard) {
    if (event.type === 'day.began') week = all[Math.floor((event.number - 1) / 5)]!;
    else if (event.type === 'day.arrives' && isVisit(event)) {
      week.visits++;
      if (event.why !== 'back') continue;
      week.back++;
      if (event.how === 'towed') week.hook++;
    } else if (event.type === 'day.across') week.across++;
    else if (event.type === 'money.moved' && event.what !== 'tin') week[event.amount > 0 ? 'took' : 'gave'] += Math.abs(event.amount);
  }
  return all;
}
