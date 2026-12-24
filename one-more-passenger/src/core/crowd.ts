import { PARCEL } from './content.ts';
import type { Party } from './state.ts';

/** Above this many parties the two oldest of a sort become one. The sums stay the same, so counts stay exact. */
export const MOST_PARTIES = 240;

export function join(list: Party[], party: Party): void {
  list.push(party);
  if (list.length <= MOST_PARTIES) return;
  const first = new Map<string, number>();
  for (let i = 0; i < list.length; i++) {
    const p = list[i]!;
    if (p.kind === PARCEL) continue;
    const sort = `${p.kind} ${p.season}`;
    const k = first.get(sort);
    if (k === undefined) {
      first.set(sort, i);
      continue;
    }
    const q = list[k]!;
    list[k] = { ...q, people: q.people + p.people, load: q.load + p.load, fare: q.fare + p.fare };
    list.splice(i, 1);
    return;
  }
}

export function heads(list: readonly Party[]): number {
  let n = 0;
  for (const p of list) n += p.people;
  return n;
}

export function room(list: readonly Party[]): number {
  let n = 0;
  for (const p of list) n += p.load;
  return n;
}
