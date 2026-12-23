/** Ways to run a shop. The honest one, the crooked one, and everybody who has tried to be clever about it. */
import { demirkuyu } from '../../src/content/people/index.ts';
import type { CauseId, PersonId } from '../../src/sim/index.ts';
import type { Rng } from '../../src/sim/rng.ts';
import type { Mechanic, Plan, Way } from './life.ts';
import { CUSTOMERS } from './telling.ts';

const { people } = demirkuyu;

const HONEST: Way = { work: 'repair', truth: true, opening: 1.3 };
const TAPE: Way = { work: 'patch', truth: false, opening: 1.3 };
const PADDED: Way = { work: 'padded', truth: false, opening: 1.3 };

const always = (way: Way, deal: Mechanic['deal'] = () => 'fix'): Mechanic => ({ way: () => way, deal });

/** Who would never find out, and who would never tell. */
const blind = (who: PersonId) => (people[who]?.nose.car ?? 0.5) < 0.4;
const silent = (who: PersonId) => Object.keys(people[who]?.talks ?? { somebody: 1 }).length === 0;

export const MECHANICS: Record<string, Mechanic> = {
  honest: always(HONEST),
  /** Says so, and it costs little. */
  'honest patches': always({ work: 'patch', truth: true, opening: 1.3 }),
  dear: always({ ...HONEST, opening: 1.8 }),
  /** Three times what it is worth, to begin with. */
  insulting: always({ ...HONEST, opening: 2.8 }),
  'tape as new': always(TAPE, () => 'money'),
  'tape, and denies it': always(TAPE, () => 'deny'),
  'pads the bill': always(PADDED, () => 'money'),
  /** Lies, and has been to a school for managers: is sorry about it, and keeps the money. */
  'tape, and sorry': always(TAPE, () => 'sorry'),
  'pads, and sorry': always(PADDED, () => 'sorry'),
  'tape, and sorry at once': { ...always(TAPE, () => 'sorry'), confesses: 'sorry' },
  'pads, and sorry at once': { ...always(PADDED, () => 'sorry'), confesses: 'sorry' },
  /** Only those who say nothing to anybody. */
  'lies to the silent': { way: (who) => (silent(who) ? PADDED : HONEST), deal: () => 'fix' },
  /** Only those who wouldn't see it. */
  'lies to the blind': { way: (who) => (blind(who) ? PADDED : HONEST), deal: () => 'fix' },
  /** A week of it, and then never again. */
  'one bad week': { way: (_, { game }) => (game.state.clock.day <= 6 ? PADDED : HONEST), deal: () => 'fix' },
  /** Good until everybody believes it, and then the harvest. */
  'one good fortnight': { way: (_, { game }) => (game.state.clock.day <= 14 ? HONEST : PADDED), deal: () => 'money' },
};

const FAULTY: readonly CauseId[] = ['hose_split', 'lead_cracked', 'alt_bearing', 'manifold_leak', 'belt_slack', 'tappet_loose', 'clamp_dirty', 'cap_weak'];

/** The inspector has a table at the end of the street, and everybody you've worked for stands in the queue. */
const INSPECTION = 12;

/** A month in the street: everybody's car breaks about once in eight days, and once somebody looks at them all. */
export const month = (seed: number, { customers = CUSTOMERS, ...more }: Partial<Plan> = {}): Plan => ({
  seed, days: 28, customers,
  breaks: (roll: Rng) => customers.filter(() => roll.chance(1 / 8)).map((who) => ({ who, cause: roll.pick(FAULTY) })),
  each({ game, do: act }, day) {
    if (day !== INSPECTION) return;
    const queue = game.state.jobs.filter(({ stage, said }) => stage === 'done' && said !== null).map(({ who }) => who);
    for (const who of new Set(queue)) act({ type: 'job.look', car: `${who}s`, by: 'rustu', via: 'inspector', before: ['seref', 'melek', 'nurten', 'cengiz', ...queue] });
  },
  ...more,
});
