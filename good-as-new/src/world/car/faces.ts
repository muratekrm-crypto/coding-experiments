/**
 * Which face a part shows when its model has more than one: children of a slot called `is:<face>`, with
 * anything after a second colon, because a pack holds every name only once. What hangs on the slot
 * itself is there with every face.
 *
 * A slot that has `is:new` shows exactly one of its faces, everything else is something that is added:
 * scale on a cap doesn't mend the crack in it.
 *
 * `is:<face>:<slot>_stain` is the skin of the part once more, with what has soaked into it. Whatever is
 * painted on the part is painted on that as well.
 */
import type { CarState, PartState } from '../../sim/index.ts';

/** What brings out a face that isn't a matter of wear and damage alone. The first that fits wins. */
const WHEN: Readonly<Record<string, (part: PartState) => boolean>> = {
  soldered: ({ patch }) => patch?.material === 'solder',
  open: ({ damage, adjust }) => damage > 0.25 && adjust > 0.5,
  // A gasket counts its places from the front.
  port1: ({ damage, adjust }) => damage > 0.25 && adjust < 2.5,
  port4: ({ damage, adjust }) => damage > 0.25 && adjust >= 2.5,
  coppered: ({ damage }) => damage > 0.25,
  clogged: ({ dirt }) => dirt > 0.5,
  sooty: ({ dirt }) => dirt > 0.45,
  corroded: ({ dirt }) => dirt > 0.4,
  // A belt on the counter. The one that runs draws itself by its numbers: `belt.ts`.
  snapped: ({ damage }) => damage >= 1,
  frayed: ({ damage }) => damage > 0.25,
  glazed: ({ wear }) => wear > 0.55,
};
/** Nothing in a car says these yet: whoever makes the rule for one adds it above. */
export const NOT_YET = ['oily', 'white', 'nest', 'creamy', 'torn'] as const;

/** Whether a slot with the faces `has` shows this one. */
export function shows(face: string, has: ReadonlySet<string>, part: PartState): boolean {
  const { wear, damage } = part;
  const plain = damage > 0.25 && has.has('broken') ? 'broken' : (wear > 0.55 || damage > 0.25) && has.has('worn') ? 'worn' : 'new';
  if (!has.has('new')) return face === plain || (WHEN[face]?.(part) ?? false);
  for (const [name, fits] of Object.entries(WHEN)) if (has.has(name) && fits(part)) return face === name;
  return face === plain;
}

export const faceOf = (name: string): string => /^is:([^:]+)/.exec(name)?.[1] ?? '';

/** A part nobody has ever heard of is a good one. */
const GOOD = { wear: 0, damage: 0, dirt: 0, adjust: 0, patch: null } as unknown as PartState;

/** The numbers of a part that its model has faces for. What such a face shows the paint needn't say once more. */
export const facesOf = (has: Iterable<string>): ReadonlySet<Kind> => new Set([...has].flatMap((face) => FOR[face] ?? []));
export type Kind = 'wear' | 'damage' | 'dirt';
const FOR: Readonly<Record<string, Kind>> = {
  worn: 'wear', glazed: 'wear', broken: 'damage', open: 'damage', port1: 'damage', port4: 'damage', coppered: 'damage', frayed: 'damage', snapped: 'damage',
  clogged: 'dirt', sooty: 'dirt', corroded: 'dirt',
};

/** Faces somebody has asked for by name, for pages that show a car without a game. */
export type Forced = Map<string, string>;

/** Says when a face is seen. */
export function faceWhen(slot: string, face: string, has: ReadonlySet<string>, forced: Forced): (car: CarState) => boolean {
  return ({ parts }) => {
    const asked = forced.get(slot);
    return asked === undefined ? shows(face, has, parts[slot] ?? GOOD) : face === asked;
  };
}
