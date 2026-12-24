/** What a line may know besides its facts, taken from the state of the game. */
import type { GameState, Said } from '../../sim/index.ts';
import type { PersonId } from '../../sim/people/types.ts';
import type { About, Weather } from './types.ts';

export function aboutOf(
  { seed, jobs, clock: { day, minute }, people }: GameState, said: Pick<Said, 'who' | 'job'>,
  names: Readonly<Record<PersonId, { name: string }>>, weather: Weather, car = 'Keklik',
): About {
  const now = jobs.find(({ id }) => id === said.job);
  const before = jobs.filter((one) => one.who === said.who && one.said !== null && one.id !== said.job);
  // Whoever has come back about something means that, and not what came after it.
  const last = before.find(({ id }) => id === now?.back) ?? before.at(-1);
  const strangers = Object.entries(people).flatMap(([id, { character }]) => (character === undefined ? [] : [[id, character] as const]));
  return {
    seed,
    names: Object.fromEntries([...Object.entries(names), ...strangers].map(([id, { name }]) => [id, name])),
    day, minute, weather, car, visit: said.job,
    siftah: !jobs.some((one) => one.id !== said.job && one.said?.day === day && one.paid > 0),
    back: now?.back != null,
    last: last === undefined ? null : { say: last.said!.say, tea: last.tea, settled: last.outcome === 'settled' },
  };
}
