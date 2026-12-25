/** One car, one fault, and everybody who could have brought it. For the test and for the table. */
import { cars } from '../../src/content/cars/index.ts';
import { demirkuyu } from '../../src/content/people/index.ts';
import type { CauseId, Impression, Notice, PersonId } from '../../src/sim/index.ts';
import { notice } from '../../src/sim/people/notice.ts';
import { tell } from '../../src/sim/people/tell.ts';
import type { Saying } from '../../src/sim/people/tell.ts';
import { stream } from '../../src/sim/rng.ts';
import { bring } from '../../tools/sim/lab.ts';
import { table } from '../../tools/sim/print.ts';

export const CUSTOMERS: readonly PersonId[] = Object.entries(demirkuyu.people).filter(([, { from, marries }]) => from === 'town' && marries === undefined).map(([id]) => id);
export const TEN: readonly PersonId[] = CUSTOMERS.filter((id) => id !== 'nevzat' && id !== 'zeki');

export interface Witnessed {
  who: PersonId;
  /** What there was to notice, and what they made of it. */
  signs: Notice[];
  said: Saying[];
}

export function witness(who: PersonId, cause: CauseId | null, seed = 3): Witnessed {
  const run = bring(cause, seed, 'hayri', 3);
  const character = demirkuyu.people[who]!;
  const driver = demirkuyu.drivers[character.driver ?? 'hayri']!;
  const signs = notice({ ...run, kit: cars }, driver, []);
  return { who, signs, said: tell(character, signs, 4, false, stream({ told: seed }, 'told')) };
}

/** The noise and the condition, if there is one in what they say. */
export function gist({ said }: Witnessed): { impression: Impression | null; when: string | null; place: string | null } {
  for (const { facts } of said) {
    if ('when' in facts) return { impression: 'impression' in facts ? facts.impression : null, when: facts.when, place: facts.place };
  }
  return { impression: null, when: null, place: null };
}

/** Which parts of it are as they were. */
export function right(one: Witnessed): string[] {
  const { impression, when, place } = gist(one);
  const [sign] = one.signs;
  if (sign === undefined) return [];
  return [
    ...(impression === null && one.said[0]!.line === `telling.${sign.what}` ? ['what'] : []),
    ...(impression !== null && impression.kind === sign.noise?.kind ? ['kind'] : []),
    ...(impression !== null && impression.rhythm === sign.noise?.rhythm ? ['rhythm'] : []),
    ...(impression !== null && Math.abs(impression.rate / Math.max(0.01, sign.noise!.rate) - 1) < 0.05 ? ['rate'] : []),
    ...(impression !== null && Math.abs(impression.loud - sign.noise!.loud) < 0.05 ? ['loud'] : []),
    ...(when === sign.when[0] ? ['when'] : []),
    ...(place !== null ? ['place'] : []),
    ...(one.said.some(({ line }) => line === 'telling.notes') ? ['since'] : []),
  ];
}

const row = (one: Witnessed): string[] => {
  const { impression, when, place } = gist(one);
  const more = one.said.slice(1).map(({ line, facts }) => `${line.slice(8)} ${Object.values(facts).join(' ')}`).join(', ');
  return [one.who, impression === null ? one.said[0]!.line.slice(8) : `${impression.kind}, ${impression.rhythm}`,
    impression?.rate.toFixed(1) ?? '', impression?.loud.toFixed(2) ?? '', impression?.sure.toFixed(1) ?? '',
    `${when ?? '…'}${place === null ? '' : `, ${place}`}`, more, right(one).join(' ')];
};

export const tellings = (all: readonly Witnessed[]): string => table(['', 'noise', 'a second', 'loud', 'sure', 'when', 'and', 'right'], all.map(row));
