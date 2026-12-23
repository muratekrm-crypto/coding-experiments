/** Hands that touch the house, and hands that say something: a switch, a knob, the sign in the door, the glasses, a wave. */
import { Vector3 } from 'three';
import type { Goal, Step } from '../limb';
import { shapeOf, SHAPES } from '../shape';
import { secondsTo } from '../timing';
import { ease, put, type Maker } from './work';

/** A flat greeting hand, the fingers a little apart. */
const WAVES = shapeOf({ index: [-9, 4, 8, 6], middle: [-2, 3, 8, 6], ring: [5, 5, 9, 6], little: [15, 8, 10, 7], thumb: [-8, -14, 0, 2, 4] });
/** Around the barrel of the glasses: fingers over it, the thumb below. */
const HOLDS = shapeOf({ index: [-4, 42, 48, 26], middle: [0, 44, 50, 28], ring: [3, 50, 56, 30], little: [8, 56, 58, 32], thumb: [24, 12, 30, 18, 20], cup: 7 });

/** A switch or a button. What hangs high up has a cord: it is pulled. */
export const tap: Maker = (tools, { target }) => {
  const spot = tools.spot(target);
  const hits = secondsTo('tap', 'hits');
  const isHigh = spot.at.y > tools.eye.position.y + 0.25;
  const press = (goal: Goal, off: number) =>
    put(goal, spot.read(), { socket: 'index', at: [0, off * 0.3, off], fingers: [-0.22, 0.02, -0.97], palm: [-0.25, -0.95, 0.1], shape: SHAPES.point, depth: 0.96 });
  const cord = (goal: Goal, off: number) =>
    put(goal, spot.read(), { socket: 'pinch', at: [0, off, 0], fingers: [-0.18, 0.84, -0.5], palm: [-0.6, 0.35, -0.5], shape: SHAPES.pinch, depth: 0.96 });
  const right: Step[] = isHigh
    ? [
        { takes: hits, lasts: hits, aim: (goal) => cord(goal, 0) },
        { takes: 0.09, lasts: 0.1, aim: (goal) => cord(goal, -0.07) },
        { takes: 0.12, lasts: 0.05, aim: (goal) => cord(goal, -0.03) },
      ]
    : [
        { takes: hits, lasts: hits, hits: true, aim: (goal) => press(goal, 0) },
        { takes: 0.03, lasts: 0.06, aim: (goal) => press(goal, -0.002) },
        { takes: 0.1, lasts: 0.05, aim: (goal) => press(goal, 0.05) },
      ];
  return { steps: { right } };
};

/** A knob between thumb and two fingers. Each call turns it a little further. */
export const turn: Maker = (tools, order) => {
  const spot = tools.spot(order.target);
  const grips = secondsTo('turn', 'grips');
  let [turns, shown, since] = [order.way ?? 1, 0, -grips];
  return {
    steps: {
      right: [{
        takes: grips, shapes: grips,
        aim(goal) {
          // A wrist does not go on turning: it creeps back while the fingers are loose.
          const angle = 0.55 * Math.sin(shown * 0.9);
          put(goal, spot.read(), { socket: 'pinch', at: [0, 0, 0.012], fingers: [-0.28, -0.12, -0.95], palm: [-0.35 + 0.8 * angle, -0.9, 0.05], shape: SHAPES.pinch, depth: 0.96 });
        },
      }],
    },
    again(next) {
      spot.aim(next.target);
      turns += next.way ?? 1;
      since = Math.min(since, 0);
      return true;
    },
    frame(dt) {
      since += dt;
      if (since > 0) shown += (turns - shown) * (1 - Math.exp(-20 * dt));
    },
    isOver: () => since > 0.4,
  };
};

/** The right hand takes the sign at its right edge and brings that round to the left; the left hand does the opposite. */
export const flip: Maker = (tools, { target, moves, size = { w: 0.3, h: 0.2 } }, hand) => {
  const spot = tools.spot(target);
  const { grips, lands } = { grips: secondsTo('flip', 'grips'), lands: secondsTo('flip', 'lands') };
  const half = size.w / 2 - 0.012;
  const out = hand === 'right' ? 1 : -1;
  const hold = (goal: Goal, share: number, off: number) => {
    const angle = Math.PI * share;
    put(goal, spot.read(), {
      socket: 'pinch', at: [out * half * Math.cos(angle), -size.h * 0.32 - off * 0.5, half * Math.sin(angle) * 0.9 + 0.008 + off],
      fingers: [out * (-0.45 - 0.2 * Math.sin(angle)), 0.3, -0.8], palm: [out * (-0.6 + 0.5 * share), -0.55, 0.45 - 0.5 * share], shape: off > 0 ? SHAPES.open : SHAPES.pinch, depth: 0.96,
    });
  };
  let passed = 0;
  return {
    steps: {
      [hand]: [
        { takes: grips, lasts: grips, aim: (goal: Goal) => hold(goal, 0, 0) },
        { takes: 0.05, lasts: lands - grips, aim: (goal: Goal, t: number) => hold(goal, ease(t / (lands - grips)), 0) },
        { takes: 0.12, lasts: 0.09, aim: (goal: Goal) => hold(goal, 1, 0.05) },
      ],
    },
    frame(dt) {
      passed += dt;
      moves?.(ease((passed - grips) / (lands - grips)));
    },
    ends: () => moves?.(1),
  };
};

/* ------------------------------------------------------------------ before the eyes */

/** Where each hand holds the glasses, as the eye sees it: at the chest and at the eyes. */
const LOW = { x: 0.082, y: -0.3, z: -0.34 };
const HIGH = { x: 0.092, y: -0.052, z: -0.175 };

const holdGlasses = (side: 'right' | 'left', { x, y, z }: typeof LOW) => (goal: Goal) => {
  const out = side === 'right' ? 1 : -1;
  Object.assign(goal, { isSeen: true, socket: 'pinch', shape: HOLDS });
  goal.at.set(x * out, y, z);
  goal.fingers.set(-0.42 * out, 0.72, -0.55);
  goal.palm.set(-0.82 * out, -0.3, 0.3);
};

/** Both hands bring them up and stay there until `lower`, or until somebody stops it. */
export const lift: Maker = () => {
  const lands = secondsTo('lift', 'lands');
  const steps = (side: 'right' | 'left'): Step[] => [{ takes: 0.09, lasts: 0.05, aim: holdGlasses(side, LOW) }, { takes: lands - 0.05, aim: holdGlasses(side, HIGH) }];
  return { steps: { right: steps('right'), left: steps('left') }, again: () => true, isOver: () => false };
};

export const lower: Maker = () => {
  const lands = secondsTo('lower', 'lands');
  const steps = (side: 'right' | 'left'): Step[] => [{ takes: lands, lasts: lands, aim: holdGlasses(side, LOW) }];
  return { steps: { right: steps('right'), left: steps('left') } };
};

const TO_AND_FRO = 2.3;

export const wave: Maker = () => ({
  steps: {
    right: [{
      takes: secondsTo('wave', 'greets'), lasts: 1.25, shapes: 0.16,
      aim(goal, t) {
        const swing = Math.sin(2 * Math.PI * TO_AND_FRO * t) * Math.min(1, t / 0.15) * (1 - ease((t - 0.95) / 0.3));
        Object.assign(goal, { isSeen: true, socket: 'heel', shape: WAVES });
        goal.at.set(0.235 + 0.012 * swing, -0.135, -0.5);
        goal.fingers.set(0.1 + 0.42 * swing, 1, -0.12);
        goal.palm.set(-0.25, 0, -1);
      },
    }],
  },
});

/** Metres from the eye at which the finger would meet the line of sight. */
const CROSSES = 1.3;
const [line, side, up] = [new Vector3(), new Vector3(), new Vector3(0, 1, 0)];

/**
 * From beside the line of sight and across to it: a finger that points straight ahead would be hidden by its own hand, and
 * the hand would hide what is meant.
 */
export const point: Maker = (tools, { target }) => {
  const spot = tools.spot(target);
  const shows = secondsTo('point', 'shows');
  const aim = (goal: Goal, far: number) => {
    const { eye } = tools;
    line.subVectors(spot.read().at, eye.position).normalize();
    side.crossVectors(line, up).normalize();
    Object.assign(goal, { socket: 'index', shape: SHAPES.point });
    goal.at.copy(eye.position).addScaledVector(line, far).addScaledVector(side, 0.15).addScaledVector(up, -0.12);
    goal.fingers.copy(eye.position).addScaledVector(line, CROSSES).sub(goal.at);
    goal.palm.copy(side).multiplyScalar(-0.45).addScaledVector(up, -1);
  };
  return {
    steps: {
      right: [
        { takes: shows, lasts: 0.75, aim: (goal, t) => aim(goal, 0.58 + 0.03 * Math.exp(-t * 6) * Math.sin(t * 22)) },
      ],
    },
  };
};
