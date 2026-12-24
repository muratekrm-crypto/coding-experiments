/**
 * A child whose arm is too short for a board hops for what stands there, and has it in the hand at the highest point.
 * Tiptoes, shoulder and back are the business of hands.ts; this is what still lacks after that. Nobody hops at a counter:
 * what is too far away there is laid down nearer by.
 */
import type { Cast, Figure } from './cast';

/** Metres that a shoulder rises over a counter, the part of its height by which it does so under a board, and metres that the hips go ahead of where somebody stands, with a step. */
const RISES = 0.11;
const STRETCHES = 0.24;
const AHEAD = 0.22;
/** Metres that the middle of a held thing is away from the wrist. */
const HAND = 0.07;
/** And that the tips of the fingers get further up. */
const TIPS = 0.06;
/** Metres of a hop, at most, and what is not worth one. */
const HOPS = 0.56;
const LEAST = 0.03;
/** Half of what falls, in metres per second squared: a hop takes as long as it must. */
const FALLS = 4.9;
/** Metres that a thing is held over a counter, that a bent back brings, and that a shoulder has to be over the counter for that: from this on, and for all of it. */
const HELD = 0.06;
const BENT = 0.36;
const TALL = [0.02, 0.27] as const;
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

/** Metres that lack to something `y` above the floor and `flat` away from the shoulder. `tips` is how much of it the tips of the fingers do. */
export function lacksTo(y: number, flat: number, { shoulder, arm }: Reach, tips = 0): number {
  const over = y - TIPS * tips - shoulder * (1 + STRETCHES) - Math.sqrt(Math.max(0, arm * arm - Math.max(0, flat - AHEAD) ** 2));
  return over > LEAST ? Math.min(HOPS, over) : 0;
}

/** How much a back that bends helps over a counter, 0 to 1. Whoever is hardly taller than that would only have the nose on it. */
export function tallOver({ shoulder }: Reach, top: number): number {
  const [none, all] = TALL;
  const part = Math.min(1, Math.max(0, (shoulder - top - none) / (all - none)));
  return part * part * (3 - 2 * part);
}

/** Metres from the middle of the body to where such an arm can lay something on a counter that is `top` high. */
export function farOver(reach: Reach, top: number): number {
  const { shoulder, arm } = reach;
  return AHEAD + BENT * tallOver(reach, top) + Math.sqrt(Math.max(0, arm ** 2 - Math.max(0, top + HELD - shoulder - RISES) ** 2));
}

/** Metres above the floor so many seconds after the highest point of a hop; below 0 it is how far the knees give. */
export function hopAt(since: number, high: number): number {
  if (high <= 0) return 0;
  const half = Math.sqrt(high / FALLS);
  if (Math.abs(since) < half) return high - FALLS * since * since;
  const [part, deep] = since < 0 ? [(since + half + BENDS.long) / BENDS.long, BENDS.deep] : [(since - half) / BENDS.long, BENDS.deep * BENDS.after];
  return part <= 0 || part >= 1 ? 0 : -deep * Math.sin(Math.PI * part);
}
