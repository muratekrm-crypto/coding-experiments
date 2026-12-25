/** Which stranger looks like whom: the memory that keeps the same face from coming in twice in a row. */

/** A recipe of the pack `people`, and how often somebody with that recipe had been here before: from that follows what they wear. */
export interface Face {
  who: string;
  nth: number;
}

export interface FacesState {
  /** Of every stranger who is about. */
  of: Record<number, Face>;
  /** Every recipe that has been here and how often, the one that came last at the end. */
  seen: { who: string; times: number }[];
}

/** So many others of their kind come before somebody comes again. */
export const APART = 4;

/**
 * Gives somebody a face from `among`, the recipes of their kind: one that has never been here, or the one that has been
 * away longest, if there is a choice one that nobody in the shop has. `luck` is a number from 0 up to 1.
 */
export function meet({ of, seen }: FacesState, id: number, among: readonly string[], luck: () => number): Face {
  const back = seen.filter(({ who }) => among.includes(who));
  const fresh = among.filter((name) => !back.some(({ who }) => who === name));
  const here = new Set(Object.values(of).map(({ who }) => who));
  const away = back.slice(0, Math.max(1, back.length - APART));
  const who = fresh.length > 0 ? fresh[Math.floor(luck() * fresh.length)] as string : (away.find((one) => !here.has(one.who)) ?? away[0] as { who: string }).who;
  const known = seen.findIndex((one) => one.who === who);
  const [last = { who, times: 0 }] = known < 0 ? [] : seen.splice(known, 1);
  seen.push({ who, times: last.times + 1 });
  return (of[id] = { who, nth: last.times });
}
