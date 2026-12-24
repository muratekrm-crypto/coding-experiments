/**
 * A child whose arm is too short for a board hops for what stands there, and has it in the hand at the highest point.
 * Tiptoes, shoulder and back are the business of hands.ts; this is what still lacks after that.
 */
import type { Cast, Figure } from './cast';

/** Metres that a shoulder rises with toes and a bent back, and that the hips go ahead of the feet. */
const RISES = 0.11;
const AHEAD = 0.12;
/** Metres that the middle of a held thing is away from the wrist. */
const HAND = 0.07;
/** Metres of a hop, at most, and what is not worth one. */
const HOPS = 0.42;
const LEAST = 0.03;
/** Half of what falls, in metres per second squared: a hop takes as long as it must. */
const FALLS = 4.9;
/** Before it the knees give, for so many seconds and metres; after it, too, but less. */
const BENDS = { long: 0.2, deep: 0.075, after: 0.7 };

export interface Reach {
  shoulder: number;
  arm: number;
}

/** How high a shoulder is, and how far a hand comes from it. */
export function reachOf({ rig: { joints, parents, at } }: Pick<Cast, 'rig'>, { limbs, legs, floor }: Figure): Reach {
  const [upper, lower, hand] = ['upperarm_r', 'lowerarm_r', 'hand_r'].map((name) => joints.indexOf(name)) as [number, number, number];
  let shoulder = (at[0]?.[1] ?? 0) * legs - floor;
  for (let joint = upper; joint > 0; joint = parents[joint] as number) shoulder += limbs[joint]?.y ?? 0;
  return { shoulder, arm: ((limbs[lower]?.length() ?? 0) + (limbs[hand]?.length() ?? 0)) * 0.97 + HAND };
}

/** Metres that lack to something `y` above the floor and `flat` away from the shoulder. */
export function lacksTo(y: number, flat: number, { shoulder, arm }: Reach): number {
  const over = y - shoulder - RISES - Math.sqrt(Math.max(0, arm * arm - Math.max(0, flat - AHEAD) ** 2));
  return over > LEAST ? Math.min(HOPS, over) : 0;
}

/** Metres above the floor so many seconds after the highest point of a hop; below 0 it is how far the knees give. */
export function hopAt(since: number, high: number): number {
  if (high <= 0) return 0;
  const half = Math.sqrt(high / FALLS);
  if (Math.abs(since) < half) return high - FALLS * since * since;
  const [part, deep] = since < 0 ? [(since + half + BENDS.long) / BENDS.long, BENDS.deep] : [(since - half) / BENDS.long, BENDS.deep * BENDS.after];
  return part <= 0 || part >= 1 ? 0 : -deep * Math.sin(Math.PI * part);
}
