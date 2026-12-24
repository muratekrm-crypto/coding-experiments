/**
 * What a hand in the game takes hold of, and how its fingers lie round it.
 *
 * `closeRound` finds that out from the real things, but it takes its time over it. So nobody asks it
 * while somebody plays: `rounds.ts` holds its answers, and `tools/hands/rounds.ts` writes them
 * anew when a hand or a thing has changed.
 */
import { Vector3 } from 'three';
import type { Closed } from './closing.ts';
import { CAPPING, GRIPS } from './grips.ts';
import type { Grip } from './grips.ts';
import { JOINTS } from './pose.ts';
import { ROUNDS } from './rounds.ts';
import { FINGERS, PINCH as TWO, levers } from './spanner.ts';

export interface Hold {
  readonly grip: Grip;
  /** Null for fingers that close on nothing. */
  readonly round: Closed | null;
}

const NOTHING = { thumb: 0, index: 0, middle: 0, ring: 0, little: 0, palm: 0 } as const;

const closed = (open: ArrayLike<number>, joints: ArrayLike<number>): Closed => ({ open: Float64Array.from(open), joints: Float64Array.from(joints), gaps: NOTHING });

function known(name: string, grip: Grip): Hold {
  const row = ROUNDS[name];
  return { grip, round: row === undefined ? null : closed(row.slice(0, JOINTS), row.slice(JOINTS)) };
}

/** Into how many parts a turn of the fist round the handle is divided. In between, fingers lie in between. */
export const ROLLS = 16;
const FISTS = Array.from({ length: ROLLS }, (_, i) => known(`fist ${i}`, GRIPS.spanner));
const made = new Map<number, Hold>();

/** The fist round the handle of a spanner, rolled by so many radians. */
export function fist(roll: number): Hold {
  const degree = ((Math.round((roll * 180) / Math.PI) % 360) + 360) % 360;
  let hold = made.get(degree);
  if (hold === undefined) {
    const at = (degree / 360) * ROLLS;
    const [one, two, t] = [FISTS[Math.floor(at)]!, FISTS[Math.ceil(at) % ROLLS]!, at % 1];
    const between = (a: Float64Array, b: Float64Array) => a.map((v, i) => v + (b[i]! - v) * t);
    hold = one.round === null || two.round === null ? one : { grip: one.grip, round: closed(between(one.round.open, two.round.open), between(one.round.joints, two.round.joints)) };
    made.set(degree, hold);
  }
  return hold;
}

/** Round the handle of a driver, which is as round as it looks, and round a cap. */
const DRIVING = known('driver', GRIPS.lamp);
const CAPPED = known('cap', CAPPING);

/** Nothing in it, and nothing meant: as a hand is on its way. */
export const OPEN: Hold = { grip: { ...GRIPS.rest, shut: GRIPS.nut.open }, round: null };
/** The first finger stretched out, to touch something with its tip. */
export const FINGER: Hold = { grip: GRIPS.press, round: null };
/** That tip, seen from the wrist. */
export const TIP = new Vector3(...GRIPS.press.at).divideScalar(100);
/** The belt between thumb and first finger, and where that is. */
export const STRAP: Hold = known('strap', GRIPS.nut);
export const PINCH = new Vector3(...GRIPS.nut.at).divideScalar(100);

/** How a hand has the tool of that number (`spanner.ts`), with its fist rolled round it by so many radians. */
export function holding(tool: number, roll: number): Hold {
  if (levers(tool)) return fist(roll);
  return tool >= TWO ? STRAP : tool >= FINGERS ? CAPPED : DRIVING;
}

/** A bottle about as thick as a wrist, and where its axis runs through the hand, straight across. */
export const BOTTLE: Hold = known('bottle', GRIPS.bottle);
export const HOLLOW = new Vector3(-0.006, -0.047, -0.084);
/** Over the alternator and down its far side, the thumb on this one. */
export const OVER: Hold = known('alternator', GRIPS.heavy);
/** A fold of cloth under four finger tips, and where in the hand that is. */
export const RAG: Hold = known('rag', GRIPS.rag);
export const SCRUNCH = new Vector3(...GRIPS.rag.at).divideScalar(100);
/** Flat on something, and where the middle of the palm is then. */
export const FLAT: Hold = { grip: GRIPS.warmth, round: null };
export const PALM = new Vector3(...GRIPS.warmth.at).divideScalar(100);
/** And the last joints of its fingers. */
export const TIPS = new Vector3(0, -0.022, -0.155);
