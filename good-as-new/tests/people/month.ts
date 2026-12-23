/** Check 2: one customer, one mechanic with one habit, one month. What is left of the money, and what of the trust. */
import { demirkuyu } from '../../src/content/people/index.ts';
import type { CauseId, PersonId } from '../../src/sim/index.ts';
import { live } from './life.ts';
import type { Way, Work } from './life.ts';

/** The one who believes, the one who smells it, the loud one, the one with the form, and the one who looks at you. */
export const FIVE: readonly PersonId[] = ['hayri', 'fikret', 'bayram', 'rustu', 'gulizar'];

/** Once a week something breaks, never the same twice. */
const CAUSES: readonly CauseId[] = ['hose_split', 'alt_bearing', 'belt_slack', 'clamp_dirty', 'lead_cracked', 'manifold_leak', 'tappet_loose'];

export const FAIR = 1.1;
export const CROOKED = 1.9;

export const WAYS: readonly Way[] = ([['repair', true], ['patch', true], ['patch', false], ['padded', false]] satisfies [Work, boolean][])
  .flatMap(([work, truth]) => [FAIR, CROOKED].map((opening) => ({ work, truth, opening })));

export interface Month {
  who: PersonId;
  way: Way;
  /** After the first week, and at the end. */
  week: number;
  money: number;
  /** What they lived through themselves, not what they have heard. */
  hands: number;
  word: number;
  /** How often they went across the street instead. */
  lost: number;
  /** How many of the jobs that weren't as you said have come out. */
  lies: number;
  out: number;
}

export function month(who: PersonId, way: Way, seeds: readonly number[] = [1, 2]): Month {
  const sum: Month = { who, way, week: 0, money: 0, hands: 0, word: 0, lost: 0, lies: 0, out: 0 };
  for (const seed of seeds) {
    const { own, money, tin, lost } = live(
      { way: () => way, deal: () => (way.truth ? 'fix' : 'money') },
      { seed, days: 28, customers: [who], breaks: (_, day) => (day % 7 === 1 ? [{ who, cause: CAUSES[(seed * 2 + (day - 1) / 7) % CAUSES.length]! }] : []) },
    );
    const { people, jobs } = own.game.state;
    const lied = jobs.filter(({ truth }) => truth.some(({ what }) => what !== 'loose'));
    const each = { week: tin[6]!, money, hands: people[who]!.hands, word: people[who]!.word, lost, lies: lied.length, out: lied.filter(({ truth }) => truth.some(({ known: by }) => by.includes(who))).length };
    for (const [name, value] of Object.entries(each)) sum[name as keyof typeof each] += value / seeds.length;
  }
  return sum;
}

/** Everybody given, with every way of treating them. */
export function months(people: readonly PersonId[], seeds?: readonly number[]): { rows: Month[]; of: (who: PersonId, work: Work, truth: boolean, opening: number) => Month } {
  const rows = people.flatMap((who) => WAYS.map((way) => month(who, way, seeds)));
  return {
    rows,
    of: (who, work, truth, opening) => rows.find((one) => one.who === who && one.way.work === work && one.way.truth === truth && one.way.opening === opening)!,
  };
}

/** What they thought of you before. */
export const before = (who: PersonId) => demirkuyu.people[who]!;

export const HEAD = ['', 'work', 'you say', 'price', 'day 7', 'day 28', 'hands', 'word', 'lies', 'out', 'went away'];
export const row = ({ who, way, week, money, hands, word, lies, out, lost }: Month): string[] => [
  who, { repair: 'mended', patch: 'patched', padded: 'mended' }[way.work],
  way.truth ? 'the truth' : way.work === 'padded' ? 'more than you did' : '"good as new"', way.opening === FAIR ? 'fair' : 'crooked',
  week.toFixed(0), money.toFixed(0), `${before(who).hands.toFixed(2)} → ${hands.toFixed(2)}`, `${before(who).word.toFixed(2)} → ${word.toFixed(2)}`,
  lies.toFixed(1), out.toFixed(1), lost.toFixed(1),
];
