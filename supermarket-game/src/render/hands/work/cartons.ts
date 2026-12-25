/** Both hands at a carton or tray: take it, put it down, open it, pour out of it and sweep into it, stamp it flat. */
import { Matrix4, Quaternion, Vector3 } from 'three';
import { cartonPacking, trayPacking } from '../../../data/fitting';
import { LEANS, onArm, tossed } from '../../goods/cards';
import { apart, CATCHES, flatAt, FOLD, POURS, PUT, REACHES, STORE, TAKE, TUCK } from '../../goods/pace';
import { BEFORE, copyPose, createPose, flyIn, flyOut, overEdges, poseOf, standAt, within, type Pose } from '../../goods/pose';
import { handOn } from '../grab';
import type { Goal, Step } from '../limb';
import { mixShapes, shapeOf, SHAPES } from '../shape';
import { secondsTo } from '../timing';
import type { Order } from '../types';
import { ease, put, SOME, type Maker, type Tools } from './work';

const UP = new Vector3(0, 1, 0);
const ONE = new Vector3(1, 1, 1);
const [v, turned] = [new Vector3(), new Quaternion()];
/** Palm down, fingers together, bent back: the heel comes first. */
const STAMP = shapeOf({ index: [-4, -8, 14, 8], middle: [0, -10, 14, 8], ring: [3, -8, 16, 9], little: [9, -4, 18, 10], thumb: [-4, -10, 0, 4, 6] });
/** Pushes a flap: the fingers a little bent, pads ahead. */
const PUSH = shapeOf({ index: [-4, 14, 18, 10], middle: [0, 16, 20, 10], ring: [3, 18, 22, 12], little: [8, 20, 24, 12], thumb: [2, 0, 8, 6, 8] });

/** They go to it while it comes, and then they have it. One that is still on its way down they have not let go of yet. */
export const take: Maker = ({ carton, onCarton }) => {
  const step = (side: 'right' | 'left'): Step => ({ takes: secondsTo('take', 'grips'), lasts: secondsTo('take', 'grips'), keeps: !carton.isIn, aim: (goal) => onCarton(side, goal) });
  return { steps: { right: [step('right')], left: [step('left')] } };
};

/** Down to where it stands, along the way the goods give it, and out of the picture with open hands. */
function setDown(seconds: number): Maker {
  return (tools, { target }) => {
    const from = tools.carton.place.clone();
    const spot = tools.spot(target);
    const place = new Matrix4();
    const [start, turn, end] = [new Quaternion().setFromRotationMatrix(from), new Quaternion(), new Quaternion()];
    const follow = (seconds_: number) => {
      const t = ease(seconds_ / seconds);
      const { at, out } = spot.read();
      end.setFromAxisAngle(UP, Math.atan2(out.x, out.z));
      v.setFromMatrixPosition(from).lerp(at, t);
      v.y += 0.05 * Math.sin(Math.PI * t);
      return place.makeRotationFromQuaternion(turn.slerpQuaternions(start, end, t)).setPosition(v);
    };
    const steps = (side: 'right' | 'left'): Step[] => [
      { takes: 0.05, lasts: seconds, keeps: true, aim: (goal, t) => tools.onCarton(side, goal, follow(t)) },
      {
        takes: 0.13, lasts: 0.09, shapes: 0.08,
        aim(goal) {
          tools.onCarton(side, goal, follow(1));
          // Off the card before they come back.
          goal.on = null;
          goal.at.addScaledVector(goal.palm, -0.05).addScaledVector(UP, 0.03);
          goal.shape = SHAPES.open;
        },
      },
    ];
    return { steps: { right: steps('right'), left: steps('left') } };
  };
}
export const putDown = setDown(PUT);
export const store = setDown(STORE);

/** The tape is torn off to the right, then one hand pushes the far flap over and the other lifts the near one. */
export const open: Maker = (tools, { target }) => {
  const { carton, onCarton } = tools;
  const { grips, tears } = { grips: secondsTo('open', 'grips'), tears: secondsTo('open', 'tears') };
  const isHeld = target === undefined;
  const spot = tools.spot(target);
  /** In the space of the carton, wherever it is. */
  const at = (goal: Goal, [x, y, z]: readonly [number, number, number], fingers: readonly [number, number, number], palm: readonly [number, number, number]) => {
    if (isHeld) {
      goal.at.set(x, y, z).applyMatrix4(carton.place);
      goal.fingers.set(...fingers).transformDirection(carton.place);
      goal.palm.set(...palm).transformDirection(carton.place);
    } else put(goal, spot, { socket: goal.socket, at: [x, y - carton.size.h, z], fingers, palm, shape: goal.shape });
  };
  const { w, h, d } = carton.size;
  const tape = (goal: Goal, x: number, lift: number) => {
    Object.assign(goal, { socket: 'pinch', shape: SHAPES.pinch });
    at(goal, [x, h + 0.006 + lift, 0.004], [-0.35, -0.72, -0.6], [-0.3, -0.45, 0.8]);
  };
  const right: Step[] = [
    { takes: grips, lasts: grips, hits: true, aim: (goal) => tape(goal, -0.02, 0) },
    { takes: tears - grips, lasts: tears - grips + 0.02, aim: (goal) => tape(goal, w * 0.42, 0.045) },
  ];
  if (!isHeld) return { steps: { right: [...right, { takes: 0.12, lasts: 0.1, aim: (goal) => tape(goal, w * 0.5, 0.12) }] } };
  right.push({
    takes: 0.12, lasts: 0.15, shapes: 0.08,
    aim(goal, t) {
      Object.assign(goal, { socket: 'pads', shape: PUSH });
      const far = ease(t / 0.15);
      at(goal, [w * 0.22, h + 0.075 * Math.sin(Math.PI * (0.15 + 0.75 * far)), -d * (0.05 + 0.5 * far)], [-0.25, 0.1, -1], [-0.1, -0.55 + 0.4 * far, -0.8]);
    },
  });
  const left: Step[] = [
    { takes: tears, lasts: tears, aim: (goal) => onCarton('left', goal) },
    {
      takes: 0.11, lasts: 0.15, shapes: 0.08,
      aim(goal, t) {
        Object.assign(goal, { socket: 'pads', shape: PUSH });
        const near = ease(t / 0.15);
        at(goal, [-w * 0.24, h + 0.07 * Math.sin(Math.PI * (0.15 + 0.75 * near)), d * (0.05 + 0.42 * near)], [0.5, -0.1, -0.85], [0.1, -0.75, 0.6]);
      },
    },
  ];
  return { steps: { right, left } };
};

/* ------------------------------------------------------------------ the stream between carton and shelf */

/** Seconds of the way back with an empty hand, and how long it stays with what it has brought. */
const BACK = 0.2;
const STAYS = 0.03;
/** Metres from the edge of the carton up to a wrist that reaches in. */
const OVER = 0.02;
/** So much longer than it takes from one package to the next, and no more will come. */
const ENOUGH = 1.4;

/** One package on its way, as src/render/goods shows it. */
interface Flight {
  leaves: number;
  lands: number;
  inCarton: number;
  onBoard: Pose;
  deep: number;
}

/**
 * Twelve packages a second go by themselves, and a hand goes with one of them, comes back, and goes with another: from
 * the first to the last. It takes them out of the carton from above and has them in front of itself on the board. The
 * other hand holds the carton, which leans over.
 */
function stream(tools: Tools, order: Order, isOut: boolean): ReturnType<Maker> {
  const product = order.product;
  const { thing } = product ? tools.grabs.of(product) : tools.grabs.around(SOME);
  const spec = { ...thing, carton: product ? cartonPacking(product) : null, tray: product ? trayPacking(product) : null };
  const grabs = [tools.grabs.from(thing, 'above'), tools.grabs.from(thing, 'side')] as const;
  const spot = tools.spot(order.target);
  const flights: Flight[] = [];
  const shape = SHAPES.open.slice();
  const [inBox, start, pose, place] = [createPose(), createPose(), createPose(), new Matrix4()];
  const [at, fingers, palm] = [new Vector3(), new Vector3(), new Vector3()];
  let now = 0;
  let told = 0;
  /** What the hand goes with. Without one it is on its way back since `freed`. */
  let ride: Flight | null = null;
  let freed = 0;
  let ends = Infinity;

  /** Where a package lies in the carton, wherever that is now. */
  function placeInCarton(index: number, into: Pose): Pose {
    const { places, lean } = (tools.carton.isTray ? spec.tray : spec.carton) ?? { places: [], lean: 0 };
    const { x, y, z } = places[index] ?? places[0] ?? { x: 0.05, y: 0.12, z: 0 };
    return within(poseOf(tools.carton.place.elements, inBox), standAt(pose, x, y, z, 0, lean), into);
  }

  /** The hand with the package of a flight at this moment: 0 at the carton, 1 at the board. */
  function goWith(goal: Goal, flight: Flight, time: number): void {
    const { leaves, lands, inCarton, onBoard, deep } = flight;
    const { x, z } = spot.out;
    placeInCarton(inCarton, start);
    const over = overEdges(inBox, tools.carton.size);
    const share = Math.min(1, Math.max(0, (time - leaves) / (lands - leaves)));
    const out = thing.d / 2 + BEFORE + deep;
    if (isOut) flyIn(start, onBoard, time - leaves, lands - leaves, out, x, z, pose, over);
    else flyOut(onBoard, start, share, out, x, z, pose, over);
    hold(goal, isOut ? share : 1 - share);
  }

  /** The hand on what is at `pose`, from above in the carton and from its side on the board. */
  function hold(goal: Goal, share: number, isEmpty = 0): void {
    place.compose(at.set(pose.x, pose.y, pose.z), turned.set(pose.qx, pose.qy, pose.qz, pose.qw), ONE);
    const mix = ease((share - 0.15) / 0.6);
    const [above, side] = grabs;
    handOn(goal, above, place);
    at.copy(goal.at);
    fingers.copy(goal.fingers);
    palm.copy(goal.palm);
    handOn(goal, side, place);
    goal.at.lerpVectors(at, goal.at, mix);
    goal.fingers.lerpVectors(fingers, goal.fingers, mix);
    goal.palm.lerpVectors(palm, goal.palm, mix);
    // Into a deep carton one does not reach further than over its edge: the last bit it drops, or comes up to the hand.
    const edge = v.set(0, tools.carton.size.h + OVER, 0).applyMatrix4(tools.carton.place).y;
    goal.at.y += Math.max(0, edge - goal.at.y) * (1 - mix);
    mixShapes(mixShapes(above.shape, side.shape, mix, shape), mix < 0.5 ? above.open : side.open, isEmpty, shape);
    Object.assign(goal, { shape, depth: 1 - 0.05 * mix, rise: 0.3 - 0.42 * mix });
  }

  function add({ target, inCarton = 0, later = 0 }: Order): Flight {
    spot.aim(target);
    const { x, y, z } = spot.at;
    const leaves = now + later + (isOut ? 0 : REACHES);
    const deep = target && typeof target !== 'function' ? (target.deep ?? 0) : 0;
    const flight = { leaves, lands: leaves + (isOut ? POURS : TAKE), inCarton, deep, onBoard: standAt(createPose(), x, y, z, Math.atan2(spot.out.x, spot.out.z)) };
    flights.push(flight);
    told = now + later;
    return flight;
  }

  /** Goes to it, is there when it leaves, and stays with it. */
  function along(flight: Flight): Step {
    ride = flight;
    const began = now;
    return { takes: Math.max(CATCHES, flight.leaves - now), shapes: Math.max(CATCHES, flight.leaves - now), aim: (goal, t) => goWith(goal, flight, began + t) };
  }

  /** Open, to where the next one will leave. */
  const back = (last: Flight): Step => ({
    takes: BACK, shapes: 0.1, bow: [0.03, 0.02],
    aim(goal) {
      if (isOut) placeInCarton(last.inCarton, pose);
      else copyPose(last.onBoard, pose);
      hold(goal, isOut ? 0 : 1, 1);
    },
  });

  /** One more look after the last one: it goes there to be the hand from which it lands. */
  function finish(last: Flight): Step {
    const takes = Math.min(0.2, Math.max(0.09, last.lands - now));
    ends = Math.max(now + takes, last.lands) + STAYS;
    const began = now;
    return { takes, shapes: takes, aim: (goal, t) => goWith(goal, last, Math.max(began + t, last.lands - 0.02)) };
  }

  return {
    steps: { right: [along(add(order))] },
    leans: true,
    again(next) {
      if (next.product !== product) return false;
      const flight = add(next);
      ends = Infinity;
      if (!ride && flight.leaves - freed > BACK) tools.go(along(flight));
      return true;
    },
    frame(dt) {
      now += dt;
      const last = flights.at(-1) as Flight;
      const isDone = now - told > ENOUGH * apart(flights.length - 1);
      if (ride && now >= ride.lands + STAYS) {
        const had = ride;
        ride = null;
        freed = now;
        if (had !== last || !isDone) tools.go(isDone ? finish(last) : back(last));
        else ends = now;
      } else if (!ride && isDone && ends === Infinity) tools.go(finish(last));
    },
    isOver: () => now >= ends,
  };
}
export const pour: Maker = (tools, order) => stream(tools, order, true);
export const sweep: Maker = (tools, order) => stream(tools, order, false);

/* ------------------------------------------------------------------ flat */

/** How high the top of a carton is that is being folded, as src/render/goods/cards.ts folds it. */
function topAfter(seconds: number, h: number): number {
  const low = h * (1 - 0.95 * flatAt(seconds));
  return (h - low) * 0.3 + low;
}

/** Metres a hand goes along with cardboard that it lets go of. */
const GOES_ALONG = 0.2;

/** The heel of the right hand comes down on it. Then the left one tucks it under the arm, or sends it on its way `to` somewhere. */
export const flatten: Maker = (tools, { target, to }) => {
  const { carton, onCarton } = tools;
  const away = tools.spot(to);
  const hits = secondsTo('flatten', 'hits');
  const isHeld = target === undefined;
  const spot = tools.spot(target);
  const place = carton.place.clone();
  const { h } = carton.size;
  const heel = (goal: Goal, height: number, tilt: number) => {
    Object.assign(goal, { socket: 'heel', shape: STAMP });
    if (isHeld) {
      goal.at.set(0.02, height, 0.03).applyMatrix4(place);
      goal.fingers.set(-0.42, 0.1 + tilt, -0.9).transformDirection(place);
      goal.palm.set(0, -1, 0).transformDirection(place);
    } else put(goal, spot, { socket: 'heel', at: [0.02, height - h, 0.02], fingers: [-0.42, 0.1 + tilt, -0.9], palm: [0, -1, 0], shape: STAMP });
  };
  const right: Step[] = [
    { takes: hits * 0.62, lasts: hits * 0.62, aim: (goal, t) => heel(goal, topAfter(t, h) + 0.11, 0.35) },
    { takes: hits * 0.38, lasts: hits * 0.38, hits: true, aim: (goal, t) => heel(goal, topAfter(t + hits * 0.62, h) + 0.002, 0.05) },
    { takes: 0.03, lasts: FOLD - hits + 0.03, aim: (goal, t) => heel(goal, topAfter(t + hits, h), 0) },
    // And with the same swing it pushes the card under the arm.
    { takes: 0.12, lasts: 0.08, aim: (goal) => heel(goal, h * 0.36 + 0.05, 0.2) },
  ];
  if (!isHeld) return { steps: { right } };
  const left: Step[] = [
    {
      takes: 0.06, lasts: FOLD,
      aim(goal, t) {
        onCarton('left', goal, place);
        // It goes down with the side it holds.
        goal.at.y += (topAfter(t, h) - h) * 0.9;
        goal.shape = mixed(goal.shape, ease(t / FOLD));
      },
    },
    to ? {
      takes: TUCK - FOLD, lasts: TUCK - FOLD - 0.03, shapes: 0.1,
      aim(goal, t) {
        onCarton('left', goal, place);
        goal.at.y += (topAfter(FOLD, h) - h) * 0.9;
        goal.at.addScaledVector(v.copy(away.at).sub(goal.at).normalize(), GOES_ALONG * ease(t / (TUCK - FOLD)));
        goal.shape = SHAPES.open;
      },
    } : { ...tools.home('left'), takes: TUCK - FOLD, lasts: TUCK - FOLD },
  ];
  const flat = SHAPES.flat;
  const shape = flat.slice();
  const mixed = (hold: Float64Array, share: number) => mixShapes(hold, flat, share * 0.7, shape);
  // What has fallen lies there: nobody waits over it with open hands.
  return { steps: { right, left }, ...(to && { leaves: 'both' }) };
};

/** Cardboard from under the left arm: the flat of the hand on it all the way, and a last push. */
export const drop: Maker = ({ cards, onCards, spot }, { target }) => {
  const { at, out } = spot(target);
  const lands = secondsTo('drop', 'lands');
  const to = standAt(createPose(), at.x, at.y, at.z, Math.atan2(out.x, out.z), LEANS - Math.PI / 2);
  // If there are none it only goes there.
  const has = cards.count > 0;
  const from = has ? within(poseOf(cards.place.elements, createPose()), onArm(cards.count - 1, createPose()), createPose()) : to;
  const [pose, outermost] = [createPose(), { place: new Matrix4(), count: 1 }];
  const [ahead, up] = [out.clone().multiplyScalar(-0.86).setY(-0.5), out.clone().multiplyScalar(-0.4).setY(0.9)];
  const follow = (goal: Goal, t: number) => {
    const { x, y, z, qx, qy, qz, qw } = tossed(from, to, t, pose);
    outermost.place.compose(v.set(x, y, z), turned.set(qx, qy, qz, qw), ONE);
    onCards(goal, outermost);
    goal.isHeld = false;
    // The fingers look ahead under the arm, and up when it stands.
    goal.fingers.lerpVectors(ahead, up, ease(t));
  };
  return {
    steps: {
      left: [
        { takes: has ? 0.05 : lands, lasts: lands, keeps: has, aim: (goal, t) => follow(goal, has ? t / lands : 1) },
        {
          takes: 0.12, lasts: 0.08, shapes: 0.08,
          aim(goal) {
            follow(goal, 1);
            goal.at.addScaledVector(goal.palm, -0.05);
            goal.shape = SHAPES.open;
          },
        },
      ],
    },
  };
};
