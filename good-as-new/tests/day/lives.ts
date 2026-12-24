/** Whole lives, and somebody who counts: nobody forgotten, no day too empty or too full, never three cars at once. */
import type { CarId, Game, GameEvent, PersonId } from '../../src/sim/index.ts';
import { HABITS } from './habits.ts';
import type { HabitName } from './habits.ts';
import { play } from './play.ts';
import type { Played } from './play.ts';
import { isVisit, weeks } from './weeks.ts';
import type { Week } from './weeks.ts';

/** How somebody who had something to say to you got it off their chest. */
type Ending = 'your door' | 'across the street' | 'made good' | 'not over yet';

export interface Life extends Played {
  name: HabitName;
  seed: number;
  weeks: Week[];
  visits: number;
  /** Who came back, on which working day and why, in one word each. */
  backs: string[];
  /** Visits of each day. */
  days: number[];
  /** The most cars that were open at once. */
  open: number;
  endings: Record<Ending, number>;
  /** Everything that must not happen, in words. */
  wrong: string[];
  /** The longest that somebody waited for you to have time, in working days. */
  waited: number;
}

interface Waiting {
  car: CarId;
  who: PersonId;
  /** The working day on which they first could have come. */
  from: number;
}

export function lived(name: HabitName, seed: number): Life {
  const days: number[] = [];
  const backs: string[] = [];
  const wrong: string[] = [];
  const endings: Record<Ending, number> = { 'your door': 0, 'across the street': 0, 'made good': 0, 'not over yet': 0 };
  const due = new Map<string, Waiting>();
  /** What has happened to each car last, among what ends a story. */
  const last = new Map<CarId, Ending>();
  let open = 0;
  let waited = 0;

  const tell = (event: GameEvent, { state, content }: Game): void => {
    const { number, callers } = state.days;
    switch (event.type) {
      case 'day.began': days.push(0); break;
      case 'day.arrives':
        if (isVisit(event)) days[days.length - 1]!++;
        if (event.why === 'back') backs.push(`${number} ${event.who} ${event.how}`);
        break;
      case 'job.opened': last.set(event.car, 'your door'); break;
      case 'day.across': last.set(event.car, 'across the street'); break;
      case 'day.mended': last.set(event.car, event.by === 'you' ? 'made good' : 'across the street'); break;
      case 'job.settled': last.set(state.jobs.find(({ id }) => id === event.job)!.car, 'made good'); break;
      default:
    }
    open = Math.max(open, callers.filter(({ stage, job }) => stage === 'in' && state.jobs.find(({ id }) => id === job)?.stage !== 'done').length);
    if (state.money < 0) wrong.push(`${state.money} in the tin on day ${number}`);

    // Whoever has two reasons to come comes once.
    const key = (one: { who: PersonId; car: CarId }): string => `${one.who} in ${one.car}`;
    const now = new Set(state.desk.due.map(key));
    for (const [name, { car, from }] of due) {
      const how = last.get(car);
      // What became of it comes in one of the next events, or never.
      if (now.has(name) || how === undefined) continue;
      due.delete(name);
      waited = Math.max(waited, number - from);
      endings[how]++;
    }
    for (const one of state.desk.due) {
      const { car, who, day } = one;
      if (due.has(key(one))) continue;
      const could = content.plan!.days.findIndex(({ on }) => on >= day);
      due.set(key(one), { car, who, from: could < 0 ? Infinity : could + 1 });
      last.delete(car);
    }
  };
  const played = play(HABITS[name], seed, { tell });
  for (const { car, who, from } of due.values()) {
    const how = last.get(car);
    // What somebody finds out on the last evening nobody will ever hear.
    endings[how ?? 'not over yet']++;
    if (how === undefined && from <= 20) wrong.push(`${who} was forgotten on day ${from}`);
  }
  return { ...played, name, seed, weeks: weeks(played), visits: days.reduce((a, b) => a + b, 0), backs, days, open, endings, wrong, waited };
}

export const mean = (all: readonly number[]): number => all.reduce((a, b) => a + b, 0) / all.length;

export const ROW = ['', 'seed', 'visits', 'came back', 'at the end', 'most', 'on day', 'your door', 'across', 'made good', 'waited'];
export const row = ({ name, seed, visits, backs, tin, endings, waited }: Life): string[] => [
  name, String(seed), String(visits), String(backs.length), String(tin.at(-1)), String(Math.max(...tin)), String(tin.indexOf(Math.max(...tin)) + 1),
  String(endings['your door']), String(endings['across the street']), String(endings['made good']), String(waited),
];

/** What is true of every life, whatever it was like. */
export function troubles({ days, open, wrong, name, seed }: Life): string[] {
  return [
    ...wrong,
    ...days.flatMap((visits, i) => (visits < 1 || visits > 3 ? [`${visits} visits on day ${i + 1}`] : [])),
    ...(days.length === 20 ? [] : [`${days.length} days`]),
    ...(open <= 2 ? [] : [`${open} cars at once`]),
  ].map((what) => `${name} ${seed}: ${what}`);
}
