/** What a line may know besides its facts, taken from the state of the game. */
import type { GameState, Said } from '../../sim/index.ts';
import type { PersonId } from '../../sim/people/types.ts';
import { aroundOf, DEGREES } from './around.ts';
import type { About, Weather } from './types.ts';

/** `at`: when it was, if the clock has gone on since, and how warm, if somebody has a thermometer. */
export function aboutOf(
  state: GameState, said: Pick<Said, 'who' | 'job'>,
  names: Readonly<Record<PersonId, { name: string }>>, weather: Weather, car = 'Keklik',
  at: { readonly day?: number; readonly minute?: number; readonly degrees?: number } = {},
): About {
  const { seed, jobs, people } = state;
  const { day, minute } = { ...state.clock, ...at };
  const now = jobs.find(({ id }) => id === said.job);
  const before = jobs.filter((one) => one.who === said.who && one.said !== null && one.unfound !== true && one.id !== said.job);
  // Whoever has come back about something means that, and not what came after it.
  const last = before.find(({ id }) => id === now?.back) ?? before.at(-1);
  const strangers = Object.entries(people).flatMap(([id, { character }]) => (character === undefined ? [] : [[id, character] as const]));
  return {
    seed,
    names: Object.fromEntries([...Object.entries(names), ...strangers].map(([id, { name }]) => [id, name])),
    day, minute, weather, car, visit: said.job,
    siftah: !jobs.some((one) => one.id !== said.job && one.said?.day === day && one.paid > 0),
    back: now?.back != null,
    last: last === undefined ? null : { say: last.said!.say, tea: last.tea, settled: last.outcome === 'settled', feast: people[said.who]?.feast === last.opened.day },
    drove: now !== undefined && now.opened.day === day && now.how === undefined && state.days.callers.find(({ job }) => job === now.id)?.how !== 'foot',
    since: now?.since ?? 0,
    around: aroundOf(state, said.who, day, at.degrees ?? DEGREES[weather]),
  };
}
