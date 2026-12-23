/** The opera glasses: both hands bring them from the chest to the eyes, and stay beside the temples, where nobody sees them. */
import type { Goal, Step } from '../limb';
import { shapeOf } from '../shape';
import { secondsTo } from '../timing';
import type { Maker } from './work';

/** Around a barrel: fingers over it, the thumb below. */
const HOLDS = shapeOf({ index: [-4, 42, 48, 26], middle: [0, 44, 50, 28], ring: [3, 50, 56, 30], little: [8, 56, 58, 32], thumb: [24, 12, 30, 18, 20], cup: 7 });

/** Where each hand holds them, as the eye sees it: at the chest, before the eyes, and beside them. */
const LOW = { x: 0.066, y: -0.27, z: -0.36 };
const HIGH = { x: 0.066, y: -0.045, z: -0.18 };
const PAST = { x: 0.1, y: -0.045, z: 0.02 };

const at = (side: 'right' | 'left', { x, y, z }: typeof LOW) => (goal: Goal) => {
  const out = side === 'right' ? 1 : -1;
  Object.assign(goal, { isSeen: true, socket: 'pinch', shape: HOLDS });
  goal.at.set(x * out, y, z);
  goal.fingers.set(-0.42 * out, 0.72, -0.55);
  goal.palm.set(-0.82 * out, -0.3, 0.3);
};

/** Both hands bring them up and stay there until `lower`, or until somebody stops it. */
export const lift: Maker = () => {
  const lands = secondsTo('lift', 'lands');
  const steps = (side: 'right' | 'left'): Step[] => [
    { takes: 0.1, lasts: 0.03, aim: at(side, LOW) },
    { takes: lands - 0.1, lasts: lands - 0.12, aim: at(side, HIGH) },
    { takes: 0.08, aim: at(side, PAST) },
  ];
  return { steps: { right: steps('right'), left: steps('left') }, again: () => true, isOver: () => false };
};

export const lower: Maker = () => {
  const lands = secondsTo('lower', 'lands');
  const steps = (side: 'right' | 'left'): Step[] => [{ takes: 0.07, lasts: 0.05, aim: at(side, HIGH) }, { takes: lands - 0.04, lasts: lands - 0.05, aim: at(side, LOW) }];
  return { steps: { right: steps('right'), left: steps('left') } };
};
