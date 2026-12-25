/**
 * Who thanks you, for what, and how. They thank you for what you said you did. A job gets in here only
 * through `asSaid`, which takes from it what its owner could tell a friend, and what was really done to
 * the car isn't among it: a lie that holds is thanked for like good work, by name, and only you know
 * the difference. `tests/people/thanks.test.ts` holds this file to that.
 */
import type { CarId, KindId } from '../car/types.ts';
import type { Job } from '../job/types.ts';
import type { Rng } from '../rng.ts';
import type { Action, Sentence } from './lines.ts';
import type { SignKind } from './notice.ts';
import { TUNE } from './tune.ts';
import type { Character, Need, PersonId, Way } from './types.ts';

/** A car that has left, as its owner would tell it, until you have heard how it went. */
export interface Left {
  job: number;
  who: PersonId;
  car: CarId;
  /** The night it left on, and which working day that was. */
  day: number;
  number: number;
  /** What you said you did, and what it cost them. */
  part: KindId | null;
  action: Action;
  say: Sentence;
  price: number;
  /** What had brought them here and is gone, as far as they can tell. */
  gone: SignKind | null;
  need: Need;
  /** When it will have done what they need it for. */
  until: number | null;
  /** The working day from which on you may hear of it. */
  due: number;
  /** They won't say anything. If at all, their car goes past. */
  quiet: boolean;
}

/** What the thanks are for. */
export type Why = 'work' | 'holds' | 'nothing' | 'free';

export const whyOf = ({ action, say }: Pick<Left, 'action' | 'say'>): Why =>
  (say === 'free' ? 'free' : action === 'nothing' ? 'nothing' : action === 'mend' || say === 'holds' ? 'holds' : 'work');

/** Something that has got to you lately, so that the next thing is another one. */
export interface Past {
  number: number;
  what: string;
}

/** What two thank yous have in common that anybody would call the same. */
export const alike = (way: Way, left: Left): string => (way === 'passes' || way === 'hoots' ? `${way} ${left.who}` : `${way} ${whyOf(left) === 'work' ? left.part : whyOf(left)}`);

type Told = Pick<Job, 'id' | 'who' | 'car' | 'claim' | 'said' | 'paid' | 'signs'>;

/** Everything about a job that may play a part in who thanks you, and when. */
export function asSaid({ id: job, who, car, claim, said, paid, signs }: Told, number: number, { what: need, until }: { what: Need; until: number | null }, roll: Rng): Left {
  const { part, action } = claim!;
  const { say, day } = said!;
  const T = TUNE.echo;
  const dear = Math.min(1, paid / T.dear);
  return {
    job, who, car, day, number, part, action, say, price: paid, gone: signs[0]?.what ?? null, need, until: until === null ? null : day + until,
    // What has cost them a lot is on their mind the next morning.
    due: number + (roll.chance(dear) ? 1 : 1 + roll.int(T.thinks)), quiet: !roll.chance(T.speaks.cheap + (T.speaks.dear - T.speaks.cheap) * dear),
  };
}

/** Ways in which something is said, or put into your hand. There is one of these a day. */
export const SPOKEN: readonly Way[] = ['crosses', 'visit', 'friend', 'leaves'];

export interface Street {
  number: number;
  lately: readonly Past[];
  characterOf(who: PersonId): Pick<Character, 'thanks'>;
  /** They were only passing through, and have gone home. */
  isAway(left: Left): boolean;
  /** Whether their car could drive past your door now. If not, nobody says how well it runs either. */
  drives(left: Left): boolean;
  /** Whoever has heard it from them and has only to walk over. */
  friendOf(left: Left): PersonId | null;
  /** The last one only drove past. If somebody can say it for the next one, let them. */
  isMute: boolean;
}

/** Whether it would be news: not the same way for the same reason within a week, nor two days running. */
export const fresh = (way: Way, left: Left, { number, lately }: Pick<Street, 'number' | 'lately'>): boolean =>
  !lately.some(({ what }) => what === alike(way, left)) && !(SPOKEN.includes(way) && lately.some((one) => one.number === number - 1 && one.what.startsWith(`${way} `)));

/** The ways they would choose that are open to them today. */
function waysOf(left: Left, street: Street): Way[] {
  const { characterOf, isAway, drives, friendOf, isMute } = street;
  if (isAway(left)) return left.quiet || !fresh('leaves', left, street) ? [] : ['leaves'];
  const own = left.quiet ? [] : characterOf(left.who).thanks ?? TUNE.echo.anybody;
  // There is only one road through town. Everybody drives past sooner or later.
  return [...new Set([...own, ...(isMute ? ['friend' as const] : []), 'passes' as const])].filter((way) => way !== 'visit' && fresh(way, left, street)
    && (way === 'leaves' || drives(left)) && (way !== 'friend' || friendOf(left) !== null));
}

/** Who has waited longest, and paid most. */
const presses = (left: Left, number: number): number => number - left.number + Math.min(1, left.price / TUNE.echo.dear);

/** One of those who could let you know today. `spoken`: in words or with something in their hand, or only on the road. */
export function pick(out: readonly Left[], street: Street, spoken: boolean): { left: Left; way: Way } | null {
  const all = out.filter(({ due }) => due <= street.number)
    .flatMap((left) => {
      const way = waysOf(left, street).find((one) => SPOKEN.includes(one) === spoken);
      return way === undefined ? [] : [{ left, way }];
    });
  const loud = street.isMute ? all.filter(({ way }) => way !== 'passes') : [];
  return (loud.length > 0 ? loud : all).reduce<{ left: Left; way: Way } | null>((a, b) => (a === null || presses(b.left, street.number) > presses(a.left, street.number) ? b : a), null);
}
