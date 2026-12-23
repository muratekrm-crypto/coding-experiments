/** Behind the counter: goods over the glass, keys, money, the card and its lever, the slip. */
import { Matrix4, Vector3 } from 'three';
import { handOn } from '../grab';
import type { Goal, Step } from '../limb';
import { but, shapeOf, SHAPES } from '../shape';
import { hurry, MOMENTS, secondsTo } from '../timing';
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
  const share = hurry(order.quick);
  const { grips, reads, lands } = { grips: secondsTo('scan', 'grips') * share, reads: secondsTo('scan', 'reads') * share, lands: secondsTo('scan', 'lands') * share };
  const falls = FALLS * share;
  const drops = lands - falls;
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
    { takes: 0.12, lasts: 0.08, shapes: 0.06, aim: (goal) => hold(goal, bag, 0.22, 0.03, 0), begins: () => tools.letGo(falls) },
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
    // A note is long: let go from higher up, no corner of it goes through the hand below.
    const above = action === 'coin' ? 0.02 : 0.045;
    const pinch = (goal: Goal, lift: number) => put(goal, spot.read(), { socket: 'pinch', at: [0, 0.002 + lift, 0], fingers: [-0.3, -0.62, -0.72], palm: [-0.42, -0.6, 0.62], shape });
    const lay = (goal: Goal, lift: number, isOpen: boolean) => {
      if (goes) put(goal, goes.read(), { socket: 'pinch', at: [0, 0.004 + lift, 0], fingers: [-0.3, -0.62, -0.72], palm: [-0.42, -0.6, 0.62], shape });
      else {
        tools.palmUp(goal);
        // Over the middle of the palm; both are seen from the eye. Then out of the way, so that one sees what lies there.
        goal.at.y += above + lift;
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
  let [passed, share] = [0, 0];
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
      if (passed < grips) return;
      share = ease(1 - Math.abs(Math.min(2, (passed - grips) / (lands - grips)) - 1));
      moves?.(share);
    },
    // Let go of on the way, it springs back.
    ends: () => moves && tools.runOut(moves, share, 0, SPRINGS * share),
  };
};
/** Seconds a lever needs for all of its way back. */
const SPRINGS = 0.2;

/** The flat of the hand against the front of a drawer, until it is in. */
export const shut: Maker = (tools, { target, moves }) => {
  const spot = tools.spot(target);
  const [grips, lands] = [secondsTo('shut', 'grips'), secondsTo('shut', 'lands')];
  let [passed, share] = [0, 0];
  const push = (goal: Goal, off: number) =>
    put(goal, spot.read(), { socket: 'palm', at: [0.02, 0.004, 0.004 + off], fingers: [-0.34, 0.62, -0.7], palm: [0.12, -0.7, -0.7], shape: off > 0.01 ? SHAPES.loose : SHAPES.flat });
  return {
    steps: {
      right: [
        { takes: grips, lasts: grips, shapes: grips, aim: (goal) => push(goal, 0) },
        { takes: 0.04, lasts: lands - grips + 0.03, aim: (goal) => push(goal, 0) },
        { takes: 0.14, lasts: 0.06, aim: (goal) => push(goal, 0.07) },
      ],
    },
    frame(dt) {
      passed += dt;
      if (passed < grips) return;
      // It rolls by itself at the end, and is stopped by the wall behind it.
      share = Math.min(1, (passed - grips) / (lands - grips)) ** 1.4;
      moves?.(share);
    },
    ends: () => moves && tools.runOut(moves, share, 1, Math.max(0.02, lands - passed)),
  };
};

/** A fist around the cords of a bag. It hangs below, and is set down where it belongs. */
export const carry: Maker = (tools, order) => {
  const [from, goes] = [tools.spot(order.target), tools.spot(order.to ?? order.target)];
  const [grips, lands] = [secondsTo('carry', 'grips'), secondsTo('carry', 'lands')];
  const hold = (goal: Goal, spot: typeof from, lift: number, isOpen: boolean) =>
    put(goal, spot.read(), { socket: 'palm', at: [0, 0.011 + lift, 0.006], fingers: [-0.25, -0.12, -0.96], palm: [-0.1, -0.98, 0.14], shape: isOpen ? SHAPES.open : HOOK });
  const [low, fingers, palm] = [new Vector3(), new Vector3(), new Vector3()];
  /** Straight up until its foot is higher than where it will stand, then over, and down. */
  const over = (goal: Goal, share: number) => {
    hold(goal, from, 0, false);
    low.copy(goal.at);
    fingers.copy(goal.fingers);
    palm.copy(goal.palm);
    hold(goal, goes, 0, false);
    const high = Math.max(low.y, goal.at.y) + CLEARS;
    const across = ease((share - 0.42) / 0.58);
    const y = low.y + (high - low.y) * ease(share / 0.52) - (high - goal.at.y) * ease((share - 0.68) / 0.32);
    goal.at.lerpVectors(low, goal.at, across).setY(y);
    goal.fingers.lerpVectors(fingers, goal.fingers, across);
    goal.palm.lerpVectors(palm, goal.palm, across);
  };
  return {
    steps: {
      right: [
        { takes: grips, lasts: grips, shapes: grips, aim: (goal) => hold(goal, from, 0, false) },
        { takes: 0.05, lasts: lands - grips, aim: (goal, t) => over(goal, t / (lands - grips)), begins: () => tools.carry(order, from, 'hangs') },
        { takes: 0.12, lasts: 0.09, shapes: 0.05, aim: (goal) => hold(goal, goes, 0.05, true), begins: () => tools.letGo() },
      ],
    },
  };
};
/** Metres between the foot of a bag and what it is lifted over. */
const CLEARS = 0.04;
/** Four fingers around something thin that pulls downwards. */
const HOOK = but(SHAPES.fist, { thumb: [24, 26, 30, 24, 30] });

/** Fingers over the tray from the far side, closing around what lies there; over the drawer they open. */
export const gather: Maker = (tools, order) => {
  const [from, goes] = [tools.spot(order.target), tools.spot(order.to ?? order.target)];
  const [grips, lands] = [secondsTo('gather', 'grips'), secondsTo('gather', 'lands')];
  const rake = (goal: Goal, off: number) =>
    put(goal, from.read(), { socket: 'pads', at: [0, 0.003, -off], fingers: [-0.2, -0.5, -0.84], palm: [-0.05, -0.84, 0.54], shape: off > 0 ? RAKED : FULL });
  return {
    steps: {
      right: [
        { takes: grips * 0.6, lasts: grips * 0.6, shapes: grips * 0.6, aim: (goal) => rake(goal, DRAWS) },
        { takes: grips * 0.4, lasts: grips * 0.4, shapes: grips * 0.5, aim: (goal) => rake(goal, 0) },
        {
          takes: lands - grips - DROPS, lasts: lands - grips - DROPS, bow: [0.04, 0], begins: () => tools.carry(order, from),
          aim: (goal) => put(goal, goes.read(), { socket: 'pads', at: [0, 0.075, 0], fingers: [-0.2, -0.5, -0.84], palm: [-0.05, -0.84, 0.54], shape: FULL }),
        },
        {
          takes: 0.09, lasts: DROPS + 0.06, shapes: 0.05, begins: () => tools.letGo(DROPS),
          aim: (goal) => put(goal, goes.read(), { socket: 'pads', at: [0, 0.09, 0.01], fingers: [-0.2, -0.42, -0.88], palm: [-0.05, -0.88, 0.46], shape: SHAPES.open }),
        },
      ],
    },
  };
};
/** Metres the fingers draw towards the player, and seconds what they hold falls. */
const DRAWS = 0.05;
const DROPS = 0.06;
const RAKED = shapeOf({ index: [-5, 30, 34, 20], middle: [-1, 32, 36, 20], ring: [3, 34, 38, 22], little: [8, 36, 38, 22], thumb: [-2, -4, 6, 6, 8] });
const FULL = shapeOf({ index: [-1, 46, 52, 28], middle: [0, 48, 54, 28], ring: [1, 50, 56, 30], little: [4, 52, 56, 30], thumb: [24, 0, 26, 14, 16], cup: 8 });

/** Taken by its knob, down on the card with the weight of the arm, and back to where it stood. */
export const stamp: Maker = (tools, order) => {
  const [stands, paper] = [tools.spot(order.target), tools.spot(order.over ?? order.target)];
  const grab = tools.grabs.from(KNOB, 'above');
  const [grips, hits, lands] = [secondsTo('stamp', 'grips'), secondsTo('stamp', 'hits'), secondsTo('stamp', 'lands')];
  const hold = (goal: Goal, spot: typeof stands, lift: number, isOpen = false) => {
    handOn(goal, grab, standing(spot.read(), at.copy(spot.at), place));
    goal.at.y += lift;
    goal.shape = isOpen ? grab.open : grab.shape;
  };
  return {
    steps: {
      right: [
        { takes: grips, lasts: grips, shapes: grips, aim: (goal) => hold(goal, stands, 0) },
        { takes: RISES, lasts: RISES, aim: (goal) => hold(goal, paper, 0.075), begins: () => tools.carry(order, grab, 'lands') },
        { takes: hits - grips - RISES, lasts: hits - grips - RISES, hits: true, aim: (goal) => hold(goal, paper, 0) },
        // It stays there until the ink has taken.
        { takes: 0.02, lasts: STAYS, aim: (goal) => hold(goal, paper, 0) },
        { takes: lands - hits - STAYS, lasts: lands - hits - STAYS, bow: [0.05, 0], aim: (goal) => hold(goal, stands, 0) },
        { takes: 0.1, lasts: 0.07, shapes: 0.05, aim: (goal) => hold(goal, stands, 0.05, true), begins: () => tools.letGo() },
      ],
    },
  };
};
/** The knob of a stamp, up to its top. */
const KNOB = { w: 0.028, h: 0.078, d: 0.028, round: true };
const RISES = 0.1;
const STAYS = 0.05;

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
