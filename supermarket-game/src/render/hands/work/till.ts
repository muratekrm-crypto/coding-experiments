/** Behind the counter: goods over the glass, keys, money, the card and its lever, the slip. */
import { Matrix4, Vector3 } from 'three';
import { handOn } from '../grab';
import type { Goal, Step } from '../limb';
import { but, shapeOf, SHAPES } from '../shape';
import { MOMENTS, secondsTo } from '../timing';
import { ease, put, standing, type Maker, type Tools } from './work';

const place = new Matrix4();
const at = new Vector3();
/** A closed hand around a bar or a knob, the thumb over the fingers. */
const AROUND_BAR = shapeOf({ index: [-2, 58, 74, 40], middle: [0, 60, 76, 40], ring: [2, 62, 76, 42], little: [5, 64, 74, 42], thumb: [30, 18, 34, 28, 34], cup: 8 });
const DISH_SHAPE = but(SHAPES.pinch, { cup: 5 });

/** Seconds that something falls into the bag. */
const FALLS = 0.08;

/** From the belt over the glass into the bag, in one movement with the label down. */
export const scan: Maker = (tools, order) => {
  const [from, glass, bag] = [tools.spot(order.target), tools.spot(order.over ?? order.to ?? order.target), tools.spot(order.to)];
  const grab = tools.grabOf(order);
  const { grips, reads, lands } = { grips: secondsTo('scan', 'grips'), reads: secondsTo('scan', 'reads'), lands: secondsTo('scan', 'lands') };
  const drops = lands - FALLS;
  const hold = (goal: Goal, spot: typeof from, lift: number, off: number, tilt: number) => {
    handOn(goal, grab, standing(spot.read(), at.copy(spot.at), place));
    goal.at.y += lift;
    goal.at.addScaledVector(goal.palm, -off);
    goal.palm.y -= tilt;
    goal.shape = off > 0 ? grab.open : grab.shape;
  };
  const right: Step[] = [
    { takes: grips, lasts: grips, shapes: grips * 0.7, aim: (goal, t) => hold(goal, from, 0, 0.02 * (1 - ease(t / grips)) + 1e-4, 0) },
    { takes: reads - grips, lasts: reads - grips, shapes: 0.05, bow: [0.02, 0], aim: (goal) => hold(goal, glass, 0.02, 0, 0.35), begins: () => tools.carry(order, grab) },
    { takes: drops - reads, lasts: drops - reads, bow: [0.05, 0], aim: (goal) => hold(goal, bag, Math.min(0.2, grab.thing.h * 0.5) + 0.12, 0, 0) },
    { takes: 0.12, lasts: 0.08, shapes: 0.06, aim: (goal) => hold(goal, bag, 0.22, 0.03, 0), begins: () => tools.letGo(FALLS) },
  ];
  return { steps: { right } };
};

/** One key with the forefinger. Between two keys the hand waits over them. */
export const press: Maker = (tools, { target }, hand) => {
  const spot = tools.spot(target);
  const hits = secondsTo('press', 'hits');
  const aim = (goal: Goal, off: number) => put(goal, spot.read(), {
    socket: 'index', at: [0, off * 0.8, off * 0.6], fingers: [hand === 'right' ? -0.2 : 0.2, -0.62, -0.76], palm: [0, -0.76, 0.62], shape: SHAPES.point,
  });
  return {
    steps: {
      [hand]: [
        { takes: hits, lasts: hits, hits: true, shapes: hits, bow: [0.012, 0], aim: (goal: Goal) => aim(goal, 0) },
        { takes: 0.03, lasts: 0.045, aim: (goal: Goal) => aim(goal, -0.0015) },
        { takes: 0.1, lasts: 0.38, aim: (goal: Goal) => aim(goal, 0.035) },
      ],
    },
  };
};

const palmFirst = (tools: Tools, seconds: number): Step[] => [{ takes: 0.16, lasts: seconds, aim: tools.palmUp }];

/** Out of the drawer between thumb and forefinger, into the open left hand or wherever `to` says. */
function money(action: 'coin' | 'note'): Maker {
  return (tools, order) => {
    const { target, to } = order;
    const spot = tools.spot(target);
    const goes = to === undefined ? null : tools.spot(to);
    const { grips, lands } = { grips: MOMENTS[action].grips / 1000, lands: MOMENTS[action].lands / 1000 };
    const shape = action === 'coin' ? DISH_SHAPE : but(DISH_SHAPE, { index: [-1, 40, 30, 14], middle: [0, 42, 30, 14] });
    const pinch = (goal: Goal, lift: number) => put(goal, spot.read(), { socket: 'pinch', at: [0, 0.002 + lift, 0], fingers: [-0.3, -0.62, -0.72], palm: [-0.42, -0.6, 0.62], shape });
    const lay = (goal: Goal, lift: number, isOpen: boolean) => {
      if (goes) put(goal, goes.read(), { socket: 'pinch', at: [0, 0.004 + lift, 0], fingers: [-0.3, -0.62, -0.72], palm: [-0.42, -0.6, 0.62], shape });
      else {
        tools.palmUp(goal);
        // Over the middle of the palm; both are seen from the eye. Then out of the way, so that one sees what lies there.
        goal.at.y += 0.02 + lift;
        goal.at.x += 0.012 + lift * 1.6;
        goal.at.z -= 0.01 + lift * 0.5;
        goal.fingers.set(-0.6, -0.16, -0.78);
        goal.palm.set(-0.3, -0.94, 0.1);
        goal.socket = 'pinch';
      }
      goal.shape = isOpen ? SHAPES.loose : shape;
    };
    return {
      steps: {
        right: [
          { takes: grips, lasts: grips, shapes: grips, aim: (goal) => pinch(goal, 0) },
          { takes: lands - grips, lasts: lands - grips, bow: [0.02, 0], aim: (goal) => lay(goal, 0, false), begins: () => tools.carry(order, spot) },
          { takes: 0.12, lasts: 0.3, shapes: 0.1, aim: (goal) => lay(goal, 0.05, true), begins: () => tools.letGo() },
        ],
        ...(goes ? {} : { left: palmFirst(tools, 1.1) }),
      },
    };
  };
}
export const coin = money('coin');
export const note = money('note');

/** The left hand with what lies in it goes to the customer, tips it out and comes back. */
export const give: Maker = (tools, { target, to }) => {
  const spot = tools.spot(to ?? target);
  const lands = secondsTo('give', 'lands');
  const offer = (goal: Goal, tip: number) => put(goal, spot.read(), {
    socket: 'palm', at: [-0.01, 0.045 + tip * 0.02, 0.02], fingers: [0.2, -0.12 - 0.55 * tip, -0.95], palm: [0.55 * tip, 1 - 0.5 * tip, -0.75 * tip], shape: DISH,
  });
  return {
    steps: {
      left: [
        { takes: lands, lasts: lands, bow: [0.03, 0], aim: (goal) => offer(goal, 0) },
        { takes: 0.12, lasts: 0.2, aim: (goal) => offer(goal, 1) },
      ],
    },
  };
};

/** The hollow of a hand that has something in it. */
export const DISH = shapeOf({ index: [-3, 24, 20, 14], middle: [0, 28, 24, 16], ring: [2, 32, 28, 18], little: [5, 36, 30, 18], thumb: [8, -6, 8, 8, 10], cup: 16 });

/** A card, a slip, a divider: gripped at its edge and laid down somewhere else. */
export const card: Maker = (tools, order) => {
  const { target, to } = order;
  const [from, goes] = [tools.spot(target), tools.spot(to ?? target)];
  const { grips, lands } = { grips: secondsTo('card', 'grips'), lands: secondsTo('card', 'lands') };
  const hold = (goal: Goal, spot: typeof from, lift: number, isOpen: boolean) =>
    put(goal, spot.read(), { socket: 'pinch', at: [0.02, 0.004 + lift, 0.012], fingers: [-0.4, -0.55, -0.72], palm: [-0.25, -0.75, 0.55], shape: isOpen ? SHAPES.open : SHAPES.pinch });
  return {
    steps: {
      right: [
        { takes: grips, lasts: grips, aim: (goal) => hold(goal, from, 0, false) },
        { takes: lands - grips, lasts: lands - grips, bow: [0.03, 0], aim: (goal) => hold(goal, goes, 0, false), begins: () => tools.carry(order, from) },
        { takes: 0.1, lasts: 0.08, aim: (goal) => hold(goal, goes, 0.025, true), begins: () => tools.letGo() },
      ],
    },
  };
};

/** Closes around a lever or a handle, takes it all the way over and back, and lets go. */
export const pull: Maker = (tools, { target, moves }) => {
  const spot = tools.spot(target);
  const [grips, lands] = [secondsTo('pull', 'grips'), secondsTo('pull', 'lands')];
  let passed = 0;
  const hold = (goal: Goal, off: number) =>
    put(goal, spot.read(), { socket: 'palm', at: [0.012 * (off > 0 ? 1 : 0), 0.012 + off, 0.004], fingers: [-0.5, -0.28, -0.82], palm: [-0.2, -0.96, 0.12], shape: off > 0 ? SHAPES.open : AROUND_BAR });
  return {
    steps: {
      right: [
        { takes: grips, lasts: grips, shapes: grips, aim: (goal) => hold(goal, 0) },
        { takes: 0.05, lasts: (lands - grips) * 2, shapes: 0.05, aim: (goal) => hold(goal, 0) },
        { takes: 0.1, lasts: 0.07, aim: (goal) => hold(goal, 0.04) },
      ],
    },
    frame(dt) {
      passed += dt;
      const share = 1 - Math.abs(Math.min(2, Math.max(0, (passed - grips) / (lands - grips))) - 1);
      moves?.(ease(share));
    },
    ends: () => moves?.(0),
  };
};

/** Paper is gripped at its edge and torn off across, away from the left hand, which holds the rest. */
export const tear: Maker = (tools, order) => {
  const { target, to, way: side = 1 } = order;
  const [spot, goes] = [tools.spot(target), to === undefined ? null : tools.spot(to)];
  const { grips, tears, lands } = { grips: secondsTo('tear', 'grips'), tears: secondsTo('tear', 'tears'), lands: secondsTo('tear', 'lands') };
  const hold = (goal: Goal, off: number, roll: number) =>
    put(goal, spot.read(), { socket: 'pinch', at: [0.09 * off * side, 0.05 * off, 0.05 * off], fingers: [-0.5 + 0.35 * roll, -0.35 + 0.45 * roll, -0.8], palm: [-0.55, -0.7 - 0.25 * roll, 0.45], shape: SHAPES.pinch });
  return {
    steps: {
      right: [
        { takes: grips, lasts: grips, aim: (goal) => hold(goal, 0, 0) },
        { takes: tears - grips, lasts: tears - grips, hits: true, aim: (goal) => hold(goal, 1, 1), begins: () => tools.carry(order, spot) },
        {
          takes: lands - tears, lasts: lands - tears,
          aim(goal) {
            if (goes) put(goal, goes.read(), { socket: 'pinch', at: [0, 0.004, 0], fingers: [-0.3, -0.62, -0.72], palm: [-0.42, -0.6, 0.62], shape: SHAPES.pinch });
            else hold(goal, 1.7, 0.7);
          },
        },
        { ...tools.home('right'), lasts: 0.02, begins: () => tools.letGo() },
      ],
    },
  };
};
