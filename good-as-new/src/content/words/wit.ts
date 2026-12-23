/**
 * How often anybody may wink. One joke lands because nobody saw it coming, ten in a row are an author.
 * So a visit has room for a few, they never stand next to each other, and the last one is kept for the
 * end, where people laugh, and not spent on the price, where they count.
 */
import type { PersonId } from '../../sim/people/types.ts';
import type { About, Tag, Told } from './types.ts';

/** In one visit. Whoever isn't named here shares what is left with all the others. */
export const MOST: Readonly<Record<PersonId, number>> = { hayri: 3, fikret: 4 };
export const OTHERS = 2;
/** Whoever has come back about something isn't in the mood. */
export const BACK = 1;

/** So many visits can be going on at the same time. */
const OPEN = 4;

/** A visit as a number. What is said between visits belongs to the day. */
export const visitOf = ({ visit, day }: About): number => visit ?? -day;

const purse = (who: PersonId): string => `${MOST[who] === undefined ? 'others' : who}~wit`;
/** Whether the last thing anybody said was one, and on which day. */
const LAST = 'last~wit';

/** Pairs of visit and number, the latest first. */
const pairs = (flat: readonly number[] = []): [number, number][] =>
  Array.from({ length: flat.length / 2 }, (_, i) => [flat[2 * i]!, flat[2 * i + 1]!]);

const spentBy = (who: PersonId, about: About, told: Told): number =>
  pairs(told[purse(who)]).find(([visit]) => visit === visitOf(about))?.[1] ?? 0;

/** How many have to be left over after this line, for whoever has some of their own. */
function kept(line: string, most: number): number {
  if (most <= 1) return /^shake\./.test(line) ? 1 : 0;
  if (line === 'gossip.tells') return most - 1;
  if (/^(claim|proof|shake)\./.test(line)) return 2;
  return /^(hand|amends|street)\.|\.(leaves|overhears)$/.test(line) ? 0 : 1;
}

/** Whether there is room for a wink at this point. `line` is a line or a group of scenes. */
export function room(who: PersonId, line: string, about: About, told: Told): boolean {
  const [day, winked] = told[LAST] ?? [];
  if (winked === 1 && day === about.day) return false;
  const own = MOST[who];
  if (own === undefined) return spentBy(who, about, told) < OTHERS;
  const most = about.back ? BACK : own;
  return spentBy(who, about, told) < most - kept(line, most);
}

export function enter(who: PersonId, tags: readonly Tag[], about: About, told: Told): void {
  const wink = tags.includes('joke');
  told[LAST] = [about.day, Number(wink)];
  if (!wink) return;
  const visit = visitOf(about);
  const others = pairs(told[purse(who)]).filter(([one]) => one !== visit);
  told[purse(who)] = [[visit, spentBy(who, about, told) + 1], ...others].slice(0, OPEN).flat();
}
