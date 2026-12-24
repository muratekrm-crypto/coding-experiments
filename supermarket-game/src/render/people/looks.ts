/**
 * Who looks like whom. A regular looks like themselves. A stranger gets a recipe of their own kind, the same one as long as
 * they are about, and one that nobody else in sight has while there is another. After that they differ in colours, and
 * in whether there are spectacles. No three.js here.
 */
import { kinds, type KindId } from '../../data/kinds';
import type { Ink } from '../../data/types';
import { hashText } from '../../shared/hash';
import type { Body } from '../../sim/state/people';
import type { Person } from './cast';
import { chance } from './manner';

/** So many bodies are remembered: more than there are in a day. */
const REMEMBERS = 600;
/** So many ways to dress are thought of before the one is taken that differs most from the others. */
const TRIES = 8;

export interface Look {
  /** The recipe. */
  who: string;
  /** Which choice it is in every row of `vary`. */
  choice: readonly number[];
}

export interface Looks {
  /** `others`: the looks of everybody else who is there. */
  of(body: Pick<Body, 'id' | 'person' | 'look'>, others: readonly Look[]): Look;
}

export function createLooks(people: Record<string, Pick<Person, 'kind' | 'vary'>>): Looks {
  const given = new Map<number, Look>();
  const strangers = Object.keys(people).filter((name) => people[name]?.kind);

  /** Whoever is of no kind of passers-by may look like any of them. */
  function candidates(look: string): string[] {
    const kind = look.slice(0, Math.max(0, look.indexOf('-')));
    const same = kinds.has(kind) ? strangers.filter((name) => people[name]?.kind === (kind as KindId)) : [];
    return same.length > 0 ? same : strangers.length > 0 ? strangers : Object.keys(people);
  }

  function chosenBy(id: number, look: string, others: readonly Look[]): Look {
    const [number] = hashText(`${id} ${look}`);
    const [first] = candidates(look)
      .map((name, count) => ({ name, twins: others.filter(({ who }) => who === name), luck: chance(number, count) }))
      .toSorted((a, b) => a.twins.length - b.twins.length || a.luck - b.luck);
    const { name: who, twins } = first as { name: string; twins: Look[] };
    const rows = people[who]?.vary ?? [];
    let best: Look = { who, choice: [] };
    let most = -1;
    for (let k = 0; k < TRIES && most < rows.length; k++) {
      const choice = rows.map((choices, row) => Math.floor(chance(number, 40 + k * rows.length + row) * choices.length));
      const differs = Math.min(rows.length, ...twins.map((twin) => choice.filter((option, row) => option !== twin.choice[row]).length));
      if (differs > most) [best, most] = [{ who, choice }, differs];
    }
    return best;
  }

  return {
    of({ id, person, look }, others) {
      if (person && person in people) return { who: person, choice: [] };
      // For stages and pictures: `commuter_cape`, or with its choices `commuter_cape#2,1`.
      const [who = '', choice] = look.split('#');
      if (who in people) return { who, choice: choice?.split(',').map(Number) ?? [] };
      const known = given.get(id);
      if (known) return known;
      const chosen = chosenBy(id, look, others);
      given.set(id, chosen);
      if (given.size > REMEMBERS) given.delete(given.keys().next().value as number);
      return chosen;
    },
  };
}

/** The inks of every part of somebody, null for a part that they do not wear. */
export function dress({ parts, vary = [] }: Pick<Person, 'parts' | 'vary'>, choice: Look['choice']): ((Ink | null)[] | null)[] {
  const inks: ((Ink | null)[] | null)[] = parts.map((part) => part.inks);
  vary.forEach((choices, row) => {
    for (const [part, own] of choices[choice[row] ?? 0] ?? []) inks[part] = own;
  });
  return inks;
}
