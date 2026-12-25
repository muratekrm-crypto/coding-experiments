/** How the fingers lie on what they feel. What is solid was closed round it once and for all (`rounds.ts`). */
import { Vector3 } from 'three';
import type { Closed } from '../../closing.ts';
import { GRIPS } from '../../grips.ts';
import type { Grip } from '../../grips.ts';
import { BOTTLE, HOLLOW } from '../../holds.ts';
import type { Hold } from '../../holds.ts';
import { JOINTS, jointsOf } from '../../pose.ts';
import type { Finger } from '../../pose.ts';
import { ROUNDS } from './rounds.ts';

const NOTHING = { thumb: 0, index: 0, middle: 0, ring: 0, little: 0, palm: 0 } as const;

function known(name: string, grip: Grip): Hold {
  const row = ROUNDS[name];
  if (row === undefined) return { grip, round: null };
  return { grip, round: { open: Float64Array.from(row.slice(0, JOINTS)), joints: Float64Array.from(row.slice(JOINTS)), gaps: NOTHING } };
}

/** First and second finger side by side, on the rim of a wheel. */
export const TWO: Hold = {
  grip: {
    ...GRIPS.press, holds: ['index', 'middle'],
    open: { ...GRIPS.press.open, middle: [16, 24, 8, 1] },
    shut: { ...GRIPS.press.shut, index: [19, 16, -6, -2], middle: [22, 20, -4, 1] },
  },
  round: null,
};
/** Between the two tips. */
export const TWO_TIPS = new Vector3(-0.0215, -0.0315, -0.192);

/** Radius of the thin hose at the back, and where its axis runs through the hand. */
export const HEATER = 0.0144;
export const HEATER_HOLLOW = new Vector3(-0.006, -0.0365, -0.086);
const THICK = { hold: BOTTLE, hollow: HOLLOW };
const THIN = { hold: known('heater', GRIPS.hose), hollow: HEATER_HOLLOW };
/** A fist round a hose of that radius. */
export const roundHose = (radius: number): { readonly hold: Hold; readonly hollow: Vector3 } => (radius > 0.019 ? THICK : THIN);

const FOUR: readonly Finger[] = ['index', 'middle', 'ring', 'little'];
/** Degrees that each joint goes on when what it lies round gives way for good. */
const SINKS = [15, 17, 9] as const;

/** The same fist, sunk in by a share of what soft rubber lets it. */
export function sunk({ grip, round }: Hold, much: number): Hold {
  if (round === null) return { grip, round };
  const joints = Float64Array.from(round.joints);
  for (const finger of FOUR) {
    const [first] = jointsOf(finger);
    SINKS.forEach((degrees, i) => { joints[first + i]! += degrees * much; });
  }
  // The thumb comes against them from the other side.
  const [, last] = jointsOf('thumb');
  joints[last - 2]! += 12 * much;
  joints[last - 1]! += 10 * much;
  return { grip, round: { ...round, joints } satisfies Closed };
}

/** A thin pipe between thumb and first finger. */
export const PIPE: Hold = known('pipe', GRIPS.nut);
export const ROD: Hold = known('rod', GRIPS.rod);
export const BOTTLES: Readonly<Record<string, Hold>> = Object.fromEntries(
  ['water_bottle', 'soapy_water', 'oil_can', 'coolant', 'petrol', 'cleaner'].map((name) => [name, known(name, GRIPS.bottle)]));
