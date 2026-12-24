/** One hand at a shelf: face up, turn a price, take a package and put it back. */
import { Matrix4, Vector3 } from 'three';
import { PUSH } from '../../goods/pace';
import { BEFORE } from '../../goods/pose';
import { handOn } from '../grab';
import type { Goal, Step } from '../limb';
import { shapeOf } from '../shape';
import { secondsTo } from '../timing';
import { ease, put, standing, type Maker } from './work';

/** Hands at a shelf are drawn a little nearer, or the edge of a board would cut the fingers. */
const DEPTH = 0.95;
/** Fingers bent like a rake, behind what they pull. */
const RAKE = shapeOf({ index: [-4, 34, 44, 26], middle: [0, 36, 46, 26], ring: [2, 38, 48, 28], little: [7, 40, 48, 28], thumb: [4, -4, 8, 10, 14] });
/** The corner of a card between thumb and the side of the forefinger. */
const CORNER = shapeOf({ index: [-1, 46, 52, 30], middle: [0, 58, 66, 36], ring: [3, 64, 72, 38], little: [7, 68, 72, 38], thumb: [14, 2, 30, 16, 16], cup: 6 });

const smooth = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);

/** The finger tips lie behind the front row and pull it to the edge. Along a shelf they glide on from slot to slot. */
export const face: Maker = (tools, order) => {
  const spot = tools.spot(order.target);
  const grips = secondsTo('face', 'grips');
  let tall = 0;
  let since = 0;
  /** Metres that the finger tips are behind the edge. */
  let deep = 0.075;
  let high = 0;
  const heightOf = (size: { h: number } | undefined) => Math.min(0.24, size?.h ?? 0.11);
  tall = high = heightOf(order.size);
  const step: Step = {
    takes: grips, shapes: grips,
    aim: (goal) => put(goal, spot, {
      socket: 'pads', at: [0.02, high + 0.004, -deep], fingers: [-0.34, -0.3, -0.9], palm: [-0.12, -0.92, 0.3], shape: RAKE, depth: DEPTH,
    }),
  };
  return {
    steps: { right: [step] },
    again(next) {
      spot.aim(next.target);
      tall = heightOf(next.size);
      // It reaches in again, but not as far as the first time: there is no time for more while it goes along.
      since = grips - 0.03;
      return true;
    },
    frame(dt) {
      since += dt;
      spot.glide(dt, 17);
      high += (tall - high) * smooth(17, dt);
      const goal = since < grips ? 0.075 : 0.012;
      deep += (goal - deep) * smooth(goal > deep ? 30 : 15, dt);
    },
    isOver: () => since > grips + 0.2,
  };
};

/** Turns over a price tag, once for each step of the price; quick steps become a small flicker of the wrist. */
export const price: Maker = (tools, order) => {
  const spot = tools.spot(order.target);
  const { w, h } = order.size ?? { w: 0.05, h: 0.03 };
  const grips = secondsTo('price', 'grips');
  let [turns, shown, since] = [order.way ?? 1, 0, -grips];
  /** 0 to 1: one turn after the other. Then the fingers stay at the lower edge, or they would lie over the last digit for as long as that goes on. */
  let row = 0;
  let isRow = false;
  const step: Step = {
    takes: grips, shapes: grips,
    aim(goal) {
      // There and back for every step.
      const flick = Math.sin(Math.PI * shown);
      const on = Math.min(1, Math.abs(flick) * 1.6);
      const bend = 0.5 * flick;
      // At its lower right corner and from below, and off it between two turns: one wants to see the number.
      const off = Math.max(1 - on, row);
      put(goal, spot, {
        socket: 'pinch', at: [w / 2 + 0.036 + 0.01 * off + 0.006 * row, -h / 2 - 0.004 - 0.016 * off - 0.01 * row, 0.006 + 0.012 * off],
        fingers: [-0.34 + bend * 0.2, 0.52, -0.78 + bend * 0.3], palm: [-0.3, -0.78 + bend * 0.4, -0.5 - bend * 0.4], shape: CORNER, depth: DEPTH,
      });
    },
  };
  return {
    steps: { right: [step] },
    again(next) {
      spot.aim(next.target);
      turns += next.way ?? 1;
      isRow = true;
      since = Math.min(since, 0);
      return true;
    },
    frame(dt) {
      since += dt;
      spot.glide(dt, 24);
      row += (Number(isRow) - row) * smooth(20, dt);
      if (since > 0) shown += (turns - shown) * smooth(22, dt);
    },
    isOver: () => since > 0.42,
  };
};

const place = new Matrix4();
const at = new Vector3();

/** The hand reaches for a package. Whoever holds it afterwards decides where it goes. */
export const pick: Maker = (tools, order) => {
  const spot = tools.spot(order.target);
  const grab = tools.grabOf(order);
  tools.fetch(standing(spot, spot.at, new Matrix4()));
  const grips = secondsTo('pick', 'grips');
  const reach = (goal: Goal, off: number) => {
    handOn(goal, grab, standing(spot.read(), at.copy(spot.at), place));
    goal.at.addScaledVector(goal.palm, -off);
    Object.assign(goal, { depth: DEPTH, shape: off > 0 ? grab.open : grab.shape });
  };
  return {
    steps: {
      right: [
        { takes: grips, lasts: grips, shapes: grips * 0.8, aim: (goal, t) => reach(goal, 0.02 * (1 - ease(t / grips)) + 1e-4) },
        { takes: 0.05, lasts: 0.05, shapes: 0.05, aim: (goal) => reach(goal, 0), begins: () => tools.carry(order, grab) },
      ],
    },
  };
};

/** From the hand to the front edge of the board, and in with a push: then it belongs to the shelf. */
export const set: Maker = (tools, order) => {
  const spot = tools.spot(order.target);
  const grab = tools.grabOf(order);
  const lands = secondsTo('place', 'lands');
  const deep = order.target && typeof order.target !== 'function' ? (order.target.deep ?? 0) : 0;
  const edge = grab.thing.d / 2 + BEFORE + deep;
  const stand = (goal: Goal, before: number, off: number, isOpen: boolean) => {
    handOn(goal, grab, standing(spot.read(), at.copy(spot.at).addScaledVector(spot.out, before), place));
    goal.at.addScaledVector(goal.palm, -off).addScaledVector(spot.out, off * 0.6);
    Object.assign(goal, { depth: DEPTH, shape: isOpen ? grab.open : grab.shape });
  };
  return {
    steps: {
      right: [
        { takes: lands - PUSH, lasts: lands - PUSH, bow: [0.02, 0.02], aim: (goal) => stand(goal, edge, 0, false) },
        { takes: PUSH, lasts: PUSH, aim: (goal) => stand(goal, 0, 0, false), begins: () => tools.letGo() },
        { takes: 0.1, lasts: 0.09, shapes: 0.07, aim: (goal) => stand(goal, 0, 0.03, true) },
      ],
    },
  };
};
