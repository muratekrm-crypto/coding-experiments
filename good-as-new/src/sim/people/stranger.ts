/** Passers-by: made from the same numbers as everybody, a little of this one and a little of that one. */
import type { Rng } from '../rng.ts';
import { TUNE } from './tune.ts';
import type { Character, PersonId } from './types.ts';

export function stranger(name: PersonId, people: Record<PersonId, Character>, roll: Rng): Character {
  const all = Object.values(people).filter(({ driver, marries }) => driver !== null && marries === undefined);
  const one = () => roll.pick(all);
  const a = one();
  const { witness } = one();
  const { manner, patience, body } = one();
  const mix = (x: number) => Math.max(0, Math.min(1, x + 0.15 * roll.wobble()));
  // They have one gap at most. Whoever shares the car keeps track of it, and whoever can't say when it does
  // that remembers the day it began: nobody comes to you with three times "I don't know".
  const shares = a.shares === true;
  const vague = witness.when < TUNE.senses.when;
  return {
    name, from: 'town', shoes: mix(a.shoes), cars: mix(a.cars), nose: { car: mix(a.nose.car), you: mix(a.nose.you) },
    honest: mix(a.honest), drama: mix(one().drama), hurry: mix(one().hurry), patience, purse: Math.round(roll.range(8, 40)) * 10,
    manner, body: { ...body }, hands: 0.5, word: 0.5, witness: { ...witness, when: shares ? Math.max(TUNE.senses.since, witness.when) : witness.when }, believes: { ...a.believes },
    // They live elsewhere. What they think of you, they tell the man with the tea, if anybody.
    talks: roll.chance(0.5) ? { seref: 1 } : {}, credit: 0.6, wants: { ...a.wants },
    driver: a.driver, way: a.way, ...(shares ? { shares: true } : vague ? { dates: true } : {}),
  };
}
