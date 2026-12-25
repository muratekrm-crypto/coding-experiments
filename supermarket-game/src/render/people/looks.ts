/**
 * Who looks like whom. A regular looks like themselves. A stranger has the face the simulation gave them (src/sim/state/faces.ts):
 * a recipe of their own kind, and the number of times it has been here. From that number follows what they wear, so that two
 * with the same recipe are two people who go to the same tailor. No three.js here.
 */
import { kinds, type KindId } from '../../data/kinds';
import type { Ink, MaterialName } from '../../data/types';
import { hashText } from '../../shared/hash';
import { meet, type Face, type FacesState } from '../../sim/state/faces';
import type { Body } from '../../sim/state/people';
import type { Person } from './cast';
import { chance } from './manner';

/** So many bodies without a face of the simulation are remembered: those on stages and in pictures. */
const REMEMBERS = 600;
/** What somebody wears differs from what the last so many with the same recipe wore, as much as it can. */
const LATELY = 3;

export interface Look {
  /** The recipe. */
  who: string;
  /** Which choice it is in every row of `vary`. */
  choice: readonly number[];
}

export interface Looks {
  /** `face`: what the simulation knows about a stranger. */
  of(body: Pick<Body, 'id' | 'person' | 'look'>, face?: Face): Look;
}

type Choices = readonly number[];

/**
 * Every way to dress, in the order in which people come in them: first the recipe itself, and then always what differs most
 * from the last few. The first row of `vary` counts most, the last one least; nobody comes in the same choice of the first
 * row twice running as long as there is another left.
 */
export function outfits(vary: Person['vary'] = []): Choices[] {
  const all = vary.reduce<Choices[]>((some, row) => some.flatMap((choice) => row.map((_, option) => [...choice, option])), [[]]);
  const [first = [], ...rest] = all;
  const order: Choices[] = [first];
  const left = new Set(rest);
  const apart = (a: Choices, b: Choices) => a.reduce((sum, option, row) => sum + (option === b[row] ? 0 : a.length - row), 0);
  while (left.size > 0) {
    const last = order.slice(-LATELY);
    let best: Choices = [];
    let most = -1;
    for (const choice of left) {
      const other = choice[0] === last.at(-1)?.[0] ? 0 : 100;
      const far = other + Math.min(...last.map((one) => apart(choice, one)));
      if (far > most) [best, most] = [choice, far];
    }
    order.push(best);
    left.delete(best);
  }
  return order;
}

export function createLooks(people: Record<string, Pick<Person, 'kind' | 'vary'>>): Looks {
  const wardrobes = new Map<string, Choices[]>();
  const own: FacesState = { of: {}, seen: [] };
  const known: number[] = [];
  const strangers = Object.keys(people).filter((name) => people[name]?.kind);

  /** Whoever is of no kind of passers-by may look like any of them. */
  function candidates(look: string): string[] {
    const kind = look.slice(0, Math.max(0, look.indexOf('-')));
    const same = kinds.has(kind) ? strangers.filter((name) => people[name]?.kind === (kind as KindId)) : [];
    return same.length > 0 ? same : strangers.length > 0 ? strangers : Object.keys(people);
  }

  function faceOf(id: number, look: string): Face {
    if (!own.of[id] && known.push(id) > REMEMBERS) delete own.of[known.shift() as number];
    return own.of[id] ?? meet(own, id, candidates(look), () => chance(hashText(`${id} ${look}`)[0], 0));
  }

  return {
    of({ id, person, look }, face) {
      if (person && person in people) return { who: person, choice: [] };
      // For stages and pictures: `commuter_cape`, or with its choices `commuter_cape#2,1`.
      const [name = '', choice] = look.split('#');
      if (name in people) return { who: name, choice: choice?.split(',').map(Number) ?? [] };
      const { who, nth } = face && face.who in people ? face : faceOf(id, look);
      const wardrobe = wardrobes.get(who) ?? outfits(people[who]?.vary);
      wardrobes.set(who, wardrobe);
      return { who, choice: wardrobe[nth % wardrobe.length] as Choices };
    },
  };
}

export interface Worn {
  inks: readonly (Ink | null)[];
  pattern: MaterialName | null;
}

/** What every part of somebody looks like, null for a part that they do not wear. */
export function dress({ parts, vary = [] }: Pick<Person, 'parts' | 'vary'>, choice: Look['choice']): (Worn | null)[] {
  const looks: Worn[] = parts.map(({ inks, pattern = null }) => ({ inks, pattern }));
  const isWorn = parts.map(({ off }) => !off);
  vary.forEach((choices, row) => {
    for (const [part, how, pattern] of choices[choice[row] ?? 0] ?? []) {
      if (how === null || how === true) isWorn[part] = how === true;
      else looks[part] = { inks: how, pattern: pattern === undefined ? (looks[part] as Worn).pattern : pattern };
    }
  });
  return looks.map((look, part) => (isWorn[part] ? look : null));
}
